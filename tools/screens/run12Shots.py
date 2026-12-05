"""Zrzuty WebGL i koszty kadrów. python tools/screens/run12Shots.py [studio studio-iskra]"""
import argparse
import base64
import json
import shutil
import subprocess
import tempfile
import uuid
from contextlib import ExitStack
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from run14Shots import (CAPTURE_SECONDS, ROOT, Page, ReviewFiles, available_port,
                        chromium_binary, node_eval, read_url, stop, wait_for)

OUT = ROOT / "artifacts/maps/run12"


def capture(shot, base, width, angle):
    name = shot["name"]
    with ExitStack() as stack:
        scratch = Path(tempfile.gettempdir()).resolve() / ("neoryder-run12-" + uuid.uuid4().hex)
        scratch.mkdir()
        stack.callback(shutil.rmtree, scratch)
        log = stack.enter_context((scratch / "chromium.log").open("wb"))
        port = available_port()
        browser = subprocess.Popen([
            chromium_binary(), "--headless", "--no-sandbox", "--single-process", "--in-process-gpu",
            "--incognito", "--in-process-network-service", "--disable-gpu-compositing",
            f"--use-angle={angle}", "--use-gl=angle", "--enable-unsafe-swiftshader",
            "--disable-gpu-watchdog", "--disable-site-isolation-trials", "--disable-audio-output",
            "--disable-gpu-shader-disk-cache", "--disable-features=AudioServiceOutOfProcess",
            f"--user-data-dir={scratch / 'profile'}", f"--remote-debugging-port={port}",
            f"--window-size={width},{round(width * 9 / 16)}",
            base + f"?scene=map-walk&map=run12&debug=1&seed=shots&reviewFov={shot['fov']}",
        ], stdout=log, stderr=log)
        stack.callback(stop, browser)

        def alive():
            if browser.poll() is not None:
                tail = (scratch / "chromium.log").read_text(encoding="utf-8", errors="replace")[-2000:]
                raise RuntimeError(f"Chromium {browser.returncode}\n{tail}")

        def tab():
            alive()
            return json.loads(read_url(f"http://127.0.0.1:{port}/json/list"))[0]["webSocketDebuggerUrl"]

        page = Page(wait_for(tab, 30, "Brak karty Chromium."))
        stack.callback(page.socket.close)

        def frame():
            alive()
            return page.evaluate("window.renderReviewFrame?.(false)") or 0

        def command(value):
            return page.evaluate("window.__neoryder.command(" + json.dumps(value) + ")")

        wait_for(lambda: frame() > 30, CAPTURE_SECONDS, "Ładowanie mapy.")
        command("timescale 0")
        command("tp " + " ".join(str(shot[k]) for k in ("x", "z", "yaw", "pitch")) + " 0")
        if shot.get("hacked"):
            command("broadcast hack")
        state = page.evaluate("window.__neoryder.query('broadcast')")
        if state["hacked"] != shot.get("hacked", False) or len(state["screens"]) != 3:
            raise RuntimeError("Niewłaściwy stan anteny.")
        if shot.get("role"):
            crew = page.evaluate("window.__neoryder.query('civilians')")
            member = next(p for p in crew if p["definition"] == shot["role"])
            if member["state"] != "idle":
                raise RuntimeError(f"Postać opuściła stanowisko: {member}")
        start = page.evaluate("window.__neoryder.tick()")
        wait_for(lambda: frame() > start + 12, CAPTURE_SECONDS, name)
        data = page.evaluate("window.renderReviewFrame(true)")
        (OUT / f"run12-{name}.png").write_bytes(base64.b64decode(data.split(",", 1)[1], validate=True))
        return page.evaluate("window.__neoryder.query('renderInfo')")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("views", nargs="*")
    parser.add_argument("--angle", choices=["d3d11", "swiftshader"], default="d3d11")
    parser.add_argument("--width", type=int, default=1280)
    args = parser.parse_args()
    shots = json.loads(node_eval("import {shots} from './tools/arenas/run/run12.mjs'; console.log(JSON.stringify(shots));"))
    if set(args.views) - {s["name"] for s in shots} or args.width < 640:
        parser.error("Sprawdź nazwę kadru i szerokość obrazu (minimum 640 px).")
    subprocess.run(["node", "node_modules/vite/bin/vite.js", "build", "--configLoader", "runner", "--logLevel", "error"], cwd=ROOT, check=True)
    OUT.mkdir(exist_ok=True, parents=True)
    metrics = OUT / "metrics.json"
    values = json.loads(metrics.read_text(encoding="utf-8")) if metrics.exists() else {}
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(ReviewFiles, directory=ROOT / "dist")) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for shot in shots:
                name = shot["name"]
                if args.views and name not in args.views:
                    continue
                print(name, flush=True)
                values[name] = dict(fov=shot["fov"], angle=args.angle,
                                    renderInfo=capture(shot, f"http://127.0.0.1:{server.server_port}/", args.width, args.angle))
                metrics.write_text(json.dumps(values, indent=2), encoding="utf-8")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()

