"""Zestaw bio (run25), 12 obrazów z wbudowanego imagegen, generowanych kolejno.

python tools/textures/bio.py [--partial]
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie pst.
"""
import sys
import dc
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "bio-prompts.json")
