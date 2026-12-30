"""Strzały SG-8, PM-45 i R-90 zbudowane z nagrań ich kategorii i własnych warstw.

Uruchomienie z katalogu repo (wymaga numpy, scipy i ffmpeg):
    python tools/audio/categoryShots.py [katalog_na_wav_z_seriami]

Metoda i parametry warstw jak w `rifleShots.py`; `source` to nagranie bazowe kategorii.
Zapisuje public/assets/sfx/shot_<id>_<n>.mp3 i wypisuje `sampleGains` do sfx.json.
"""

import json
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

from rifleShots import LEVEL, SFX, SR, burst, decode, encode, loudness, build

GUNS = {
    # Sucha i szybka: urwane wybrzmienie, ostry mechanizm bębna.
    "sg8": dict(source="scatter", pitch=1.22, hold=0.028, decay=0.022, band=(220, 11000), drive=2.4,
                thump=(170, 80, 0.045, 0.9), clack=(2300, 0.07, 0.55),
                zap=(1600, 700, 0.025, 0.2), dba=-29, rate=3.2),
    # Stłumiony: bez wysokich tonów, miękkie "pff" i klik zamka.
    "pm45": dict(source="smg", pitch=0.88, hold=0.02, decay=0.026, band=(110, 1300), drive=1.1,
                 thump=(150, 85, 0.04, 0.45), clack=(2100, 0.028, 0.16),
                 zap=(520, 240, 0.03, 0.15), dba=-33, rate=9),
    # Głęboki, z długim wybrzmieniem spiżowego dzwonu.
    "r90": dict(source="revolver", pitch=0.56, hold=0.11, decay=0.3, band=(35, 4200), drive=2.6,
                thump=(95, 34, 0.3, 1.5), clack=(1100, 0.2, 0.18),
                zap=(196, 190, 1.1, 0.55), dba=-27, rate=0.9),
}


def main():
    demo = []
    for index, (gun, g) in enumerate(GUNS.items()):
        rng = np.random.default_rng(4500 + index)
        takes, gains = [], {}
        for i in (1, 2, 3):
            source = decode(SFX / f"shot_{g['source']}_{i}.mp3")
            path = SFX / f"shot_{gun}_{i}.mp3"
            encode(path, build(g, source, rng))
            x = decode(path)
            takes.append(x)
            gains[path.name] = round(10 ** ((g["dba"] - loudness(x * LEVEL)) / 20), 2)
        print(json.dumps({f"shot_{gun}": gains}))
        demo.append(burst(takes, list(gains.values()), g, rng))
    if len(sys.argv) > 1:
        out = Path(sys.argv[1])
        out.mkdir(parents=True, exist_ok=True)
        for gun, x in zip(GUNS, demo):
            wavfile.write(out / f"seria-{gun}.wav", SR, (np.clip(x * 2, -1, 1) * 32767).astype("<i2"))


if __name__ == "__main__":
    main()
