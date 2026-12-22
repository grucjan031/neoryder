"""Mierzy modele miejskie i dopisuje do mapModelBounds.json tylko wpisy z podanym prefiksem (reszta bez zmian).

python tools/levels/mergeModelBounds.py kz_
"""
import json, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
path = root / "src/data/render/mapModelBounds.json"
prefix = sys.argv[1]
old = json.loads(path.read_text(encoding="utf-8"))
try:
    subprocess.run(["node", "--import", "data:text/javascript,globalThis.self=globalThis",
                    "tools/levels/mapModelBounds.mjs"], cwd=root, check=True, stdout=subprocess.DEVNULL)
    new = json.loads(path.read_text(encoding="utf-8"))
except Exception:
    path.write_text(json.dumps(old, indent=2) + "\n", encoding="utf-8")
    raise
merged = {k: (new.get(k, v) if k.startswith(prefix) else v) for k, v in old.items()}
merged.update((k, new[k]) for k in new if k.startswith(prefix) and k not in old)
# Wpis w jednym wierszu: prettier zostawia krótkie wpisy zwinięte, tak jak w repo.
lines = ",\n".join(f"{json.dumps(k)}: {json.dumps(v)}" for k, v in merged.items())
path.write_text("{\n" + lines + "\n}\n", encoding="utf-8")
subprocess.run("npx prettier --write src/data/render/mapModelBounds.json", cwd=root, shell=True, check=True, stdout=subprocess.DEVNULL)
print("dopisane:", [k for k in new if k.startswith(prefix)])
