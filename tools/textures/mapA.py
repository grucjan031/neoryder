"""Tekstury przebudowanych map run4–run10, run23–run25 i boss2 (zestaw mapA), obrazy z wbudowanego imagegen.

python tools/textures/mapA.py [--partial]
Źródła: raw/<id>.png; opisy i polecenia w mapA-prompts.json. Kontrola palety jak w zestawie pst.
"""
import sys

import dc
import mtr  # noqa: F401  (korekta barw plakatów w dc.prepare)
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "mapA-prompts.json")
