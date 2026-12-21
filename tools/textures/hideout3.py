"""Zestaw hideout3 (kryjówka, audyt XII 2026), 8 obrazów z wbudowanego imagegen, generowanych kolejno.

python tools/textures/hideout3.py [--partial]
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie cmd.
"""
import sys
import dc
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "hideout3-prompts.json")
