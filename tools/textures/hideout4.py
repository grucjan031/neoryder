"""Zestaw hideout4 (kryjówka, runda 9/10, XII 2026), 3 obrazy z wbudowanego imagegen, generowane kolejno.

python tools/textures/hideout4.py [--partial]
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie cmd.
"""
import sys
import dc
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "hideout4-prompts.json")
