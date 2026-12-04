"""Kadry FPP z rzeczywistego WebGL, także na Windows bez potoków Playwright.

python tools/screens/run13Shots.py [hol-wejscie rekin plaszczka ...] --angle d3d11
Wymaga npm install, Chromium Playwright i pakietu Python websocket-client.
"""
import argparse
import base64
import json
import os
from pathlib import Path
import shutil
import socket
import sys
import subprocess
import tempfile
import time
import urllib.request
import uuid
from contextlib import ExitStack
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import websocket

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "artifacts/maps/run13"
CAPTURE_SECONDS = 120

# Chromium w trybie jednego procesu może nie dostawać sygnału vsync.
# Zegar sceny nadal pochodzi z performance.now(). Odczyt po renderze zachowuje
# obraz WebGL przed wyczyszczeniem bufora przez kompozytor.
FRAME_CLOCK = """<script>
const reviewFov = Number(new URLSearchParams(location.search).get('reviewFov'));
if (reviewFov >= 60 && reviewFov <= 110)
  localStorage.setItem('neoryder.settings', JSON.stringify({fov: reviewFov, quality: 'medium'}));
const reviewFrames = new Map(); let reviewId = 0;
window.requestAnimationFrame = cb => {reviewFrames.set(++reviewId, cb); return reviewId};
window.cancelAnimationFrame = id => reviewFrames.delete(id);
window.renderReviewFrame = capture => {
  const callbacks = Array.from(reviewFrames.values());
  reviewFrames.clear();
  for (const cb of callbacks) cb(performance.now());
  const canvas = document.querySelector('canvas');
  if (!canvas || !window.__neoryder) return 0;
  const gl = canvas.getContext('webgl2');
  gl?.finish();
  return capture ? canvas.toDataURL('image/png') : window.__neoryder.tick();
};</script>"""


class ReviewFiles(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".wasm": "application/wasm",
        ".webp": "image/webp",
        ".glb": "model/gltf-binary",
    }

    def do_GET(self):
        if self.path.split("?", 1)[0] != "/":
            return super().do_GET()
        html = (ROOT / "dist/index.html").read_text(encoding="utf-8")
        body = html.replace("<head>", "<head>" + FRAME_CLOCK, 1).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        if len(args) > 1 and str(args[1]).startswith(("4", "5")):
            super().log_message(fmt, *args)


def available_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def read_url(url):
    with urllib.request.urlopen(url, timeout=2) as response:
        return response.read()


def wait_for(get, seconds, description):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            result = get()
        except (OSError, IndexError):
            result = None
        if result:
            return result
        time.sleep(0.35)
    raise TimeoutError(description)


def node_eval(source):
    return subprocess.check_output(
        ["node", "--input-type=module", "-e", source], cwd=ROOT, encoding="utf-8"
    ).strip()


def chromium_binary():
    override = os.environ.get("CHROMIUM_EXECUTABLE")
    if override:
        binary = Path(override)
        if binary.stem not in {"chrome-headless-shell", "headless_shell"}:
            raise ValueError("Run13 wymaga Chromium headless shell.")
        return binary
    full = Path(node_eval("import {chromium} from 'playwright'; console.log(chromium.executablePath());"))
    revision = next(p for p in full.parents if p.name.startswith("chromium-"))
    shell = revision.with_name(revision.name.replace("chromium-", "chromium_headless_shell-"))
    candidates = ("chrome-headless-shell.exe", "chrome-headless-shell", "headless_shell")
    for path in shell.rglob("*"):
        if path.name in candidates and path.is_file():
            return path
    raise FileNotFoundError("Brak Chromium headless shell.")


def stop(process):
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


class Page:
    def __init__(self, address):
        self.socket = websocket.create_connection(address, timeout=CAPTURE_SECONDS, suppress_origin=True)
        self.sequence = 0

    def evaluate(self, expression):
        self.sequence += 1
        self.socket.send(json.dumps({
            "id": self.sequence, "method": "Runtime.evaluate",
            "params": {"expression": expression, "returnByValue": True},
        }))
        while True:
            message = json.loads(self.socket.recv())
            if message.get("id") != self.sequence:
                continue
            result = message.get("result", {})
            if "error" in message or "exceptionDetails" in result:
                raise RuntimeError(message)
            return result["result"].get("value")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("views", nargs="*")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--fov", type=int, default=90, help=argparse.SUPPRESS)
    parser.add_argument("--angle", choices=["d3d11"], default="d3d11")
    parser.add_argument("--single-session", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    shots = json.loads(node_eval("import {shots} from './tools/arenas/run/run13.mjs'; console.log(JSON.stringify(shots));"))
    names = {shot["name"] for shot in shots}
    if set(args.views) - names or args.width < 640:
        parser.error("Dostępne kadry: " + ", ".join(sorted(names)) + ". Minimalna szerokość 640 px.")
    OUT.mkdir(parents=True, exist_ok=True)
    if not args.single_session:
        subprocess.run(["node", "node_modules/vite/bin/vite.js", "build", "--logLevel", "error"], cwd=ROOT, check=True)
        for shot in shots:
            if args.views and shot["name"] not in args.views:
                continue
            for attempt in range(3):
                result = subprocess.run([sys.executable, __file__, shot["name"], "--width", str(args.width), "--angle", args.angle, "--fov", str(shot.get("fov", 90)), "--single-session"], cwd=ROOT)
                if result.returncode == 0:
                    break
                print(f"Ponowienie kadru {shot['name']}: {attempt + 1}/3", flush=True)
            else:
                raise RuntimeError("Nie udalo sie wykonac kadru: " + shot["name"])
        return
    with ExitStack() as stack:
        temp_root = Path(tempfile.gettempdir()).resolve()
        scratch = temp_root / ("neoryder-run13-" + uuid.uuid4().hex)
        scratch.mkdir()
        if scratch.resolve().parent != temp_root:
            raise RuntimeError("Nieoczekiwany katalog tymczasowy.")
        stack.callback(shutil.rmtree, scratch)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(ReviewFiles, directory=ROOT / "dist"))
        stack.callback(server.server_close)
        Thread(target=server.serve_forever, daemon=True).start()
        stack.callback(server.shutdown)
        base = f"http://127.0.0.1:{server.server_port}/"
        debug_port = available_port()
        profile = scratch / "profile"
        profile.mkdir()
        browser_log = stack.enter_context((scratch / "chromium.log").open("wb"))
        browser = subprocess.Popen([
            chromium_binary(), "--headless", "--no-sandbox", "--single-process", "--in-process-gpu",
            "--incognito", "--disable-gpu-compositing", f"--use-angle={args.angle}", "--use-gl=angle",
             "--disable-gpu-watchdog", "--disable-site-isolation-trials", "--disable-audio-output",
            "--disable-gpu-shader-disk-cache", "--disable-features=AudioServiceOutOfProcess",
            "--disk-cache-size=1", "--disable-background-timer-throttling",
            f"--window-size={args.width},{round(args.width * 9 / 16)}", f"--user-data-dir={profile}",
            f"--remote-debugging-port={debug_port}",
            base + f"?scene=room-test&room=run13&debug=1&seed=shots&loadout=resonancePistolero&reviewFov={args.fov}",
        ], stdout=browser_log, stderr=browser_log)
        stack.callback(stop, browser)
        def diagnostics(exc_type, exc_value, traceback):
            if exc_type is not None:
                print((scratch / "chromium.log").read_text(encoding="utf-8", errors="replace")[-2400:])
        stack.push(diagnostics)
        pages = f"http://127.0.0.1:{debug_port}/json/list"
        address = wait_for(lambda: json.loads(read_url(pages))[0]["webSocketDebuggerUrl"], 30, "Brak karty Chromium.")
        page = Page(address)
        stack.callback(page.socket.close)
        def frame():
            if browser.poll() is not None:
                raise RuntimeError(f"Chromium zakończył pracę z kodem {browser.returncode}")
            return page.evaluate("window.renderReviewFrame?.(false)") or 0

        print("Ładowanie pokoju", flush=True)
        wait_for(lambda: frame() > 30, CAPTURE_SECONDS, "Scena nie wystartowała.")
        page.evaluate("window.__neoryder.command('god on')")
        page.evaluate("window.__neoryder.command('run clear')")
        metrics_path = OUT / "metrics.json"
        metrics = json.loads(metrics_path.read_text(encoding="utf-8")) if metrics_path.exists() else {}
        for shot in shots:
            name = shot["name"]
            if args.views and name not in args.views:
                continue
            tp = "tp " + " ".join(str(shot.get(key, 0)) for key in ("x", "z", "yaw", "pitch", "floorY"))
            print(name, page.evaluate("window.__neoryder.command(" + json.dumps(tp) + ")"), flush=True)
            start = page.evaluate("window.__neoryder.tick()")
            wait_for(lambda: frame() > start + 12, CAPTURE_SECONDS, name)
            page.evaluate("window.__neoryder.command(" + json.dumps("aquarium time " + str(shot["timeS"])) + ")")
            data = page.evaluate("window.renderReviewFrame(true)")
            target = OUT / f"run13-{name}.png"
            target.write_bytes(base64.b64decode(data.split(",", 1)[1], validate=True))
            info = page.evaluate("window.__neoryder.query('renderInfo')")
            metrics[name] = {"timeS": shot["timeS"], "fov": args.fov, "renderInfo": info}
            metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
            print(target.relative_to(ROOT), info, flush=True)
            if name in {"rekin", "plaszczka", "lawica", "meduzy", "zolw"}:
                page.evaluate("window.__neoryder.command(" + json.dumps("aquarium time " + str(shot["timeS"] + 1)) + ")")
                time.sleep(1.0)
                second = page.evaluate("window.renderReviewFrame(true)")
                (OUT / f"run13-{name}-t1.png").write_bytes(base64.b64decode(second.split(",", 1)[1], validate=True))
        (OUT / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
