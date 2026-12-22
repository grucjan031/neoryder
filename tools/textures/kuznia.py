"""Zestaw kuznia (przebudowa kryjówki, XII 2026): powierzchnie, murale i rysunki z wbudowanego imagegen.

python tools/textures/kuznia.py [--partial]
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie hideout4.
"""
import sys
import dc
import pst

if __name__ == "__main__":
    dc.prepare = pst.prepare
    dc.encode = pst.encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "kuznia-prompts.json")
