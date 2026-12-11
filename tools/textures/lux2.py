"""Zestaw cmd (run26), 14 obrazów z wbudowanego imagegen, generowanych kolejno.

python tools/textures/lux2.py [--partial]
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie pst.
"""
import sys
import dc
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "lux2-prompts.json")
