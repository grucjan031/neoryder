"""Zestaw hideout6 (kryjówka, XII 2026), obrazy z wbudowanego imagegen, generowane kolejno.

python tools/textures/hideout6.py [--partial]
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie cmd.
"""
import sys
import dc
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "hideout6-prompts.json")
