"""Zestaw mapyD (nowe mapy run28–run30, XII 2026), obrazy z imagegen Codexa.

python tools/textures/mapyD.py run28 [--partial]
Prompty: mapyDPrompts.py → <mapa>-prompts.json; źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie mapyC.
"""
import sys

import dc
import mapyC
import pst

if __name__ == "__main__":
    maps = [a for a in sys.argv[1:] if not a.startswith("--")]
    dc.prepare = mapyC.prepare
    dc.encode = mapyC.encode
    dc.verify = pst.verify
    for name in maps or ["run28", "run29", "run30"]:
        dc.build("--partial" in sys.argv, dc.process.HERE / f"{name}-prompts.json")
