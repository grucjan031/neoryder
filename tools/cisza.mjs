import { readFileSync } from 'node:fs';
import { bladeModel, alloy } from './bladeModel.mjs';
const { plate, ring, save } = bladeModel('cisza', 1.05);
const { mist } = JSON.parse(
  readFileSync(
    new URL('../src/data/blades/cisza.json', import.meta.url),
    'utf8',
  ),
);
const steel = alloy(0x584e65);
const dark = alloy(0x18131f);
const bright = alloy(0xc9bed6);
const neon = alloy(mist.glow, mist.glow);
const pearl = alloy(mist.core, mist.core);
plate(
  dark,
  [
    [0, -36],
    [810, -31],
    [1050, 29],
    [1004, 37],
    [180, 39],
    [151, 31],
    [0, 38],
  ],
  15,
);
plate(
  bright,
  [
    [0, -36],
    [810, -31],
    [1050, 29],
    [1000, 10],
    [828, -40],
    [0, -47],
  ],
  8,
);
plate(
  neon,
  [
    [0, -47],
    [828, -40],
    [1000, 10],
    [1050, 29],
    [830, -33],
    [0, -39],
  ],
  10,
);
plate(
  steel,
  [
    [12, 21],
    [172, 13],
    [921, 17],
    [1004, 37],
    [179, 39],
    [143, 29],
    [12, 37],
  ],
  18,
);
plate(
  steel,
  [
    [12, -30],
    [90, -29],
    [147, 26],
    [28, 31],
  ],
  24,
);
plate(
  neon,
  [
    [86, -30],
    [96, -30],
    [152, 26],
    [142, 26],
  ],
  26,
);
plate(
  neon,
  [
    [180, 1],
    [202, -9],
    [712, -5],
    [773, 3],
    [210, 1],
  ],
  17,
);
plate(
  bright,
  [
    [216, 32],
    [245, 21],
    [849, 24],
    [878, 30],
  ],
  20,
);
// Perłowa nić na krawędzi i romby wycięte wzdłuż zbrocza.
plate(
  pearl,
  [
    [0, -47],
    [828, -40],
    [1000, 10],
    [828, -37],
    [0, -43],
  ],
  12,
);
plate(
  neon,
  [
    [110, 34],
    [183, 32],
    [918, 32],
    [1022, 30],
    [936, 37],
    [180, 39],
  ],
  21,
);
plate(
  dark,
  [
    [14, -23],
    [79, -23],
    [124, 22],
    [38, 22],
  ],
  26,
);
plate(
  neon,
  [
    [30, -15],
    [76, -13],
    [104, 15],
    [61, 12],
  ],
  28,
);
plate(
  dark,
  [
    [47, -10],
    [72, -8],
    [88, 9],
    [64, 6],
  ],
  30,
);
for (const [a, w] of [
  [209, 46],
  [285, 23],
  [657, 24],
  [760, 43],
]) {
  plate(
    neon,
    [
      [a - w, 0],
      [a, 13],
      [a + w, 0],
      [a, -16],
    ],
    22,
  );
  plate(
    dark,
    [
      [a - w * 0.68, 0],
      [a, 8],
      [a + w * 0.68, 0],
      [a, -10],
    ],
    24,
  );
  plate(
    pearl,
    [
      [a - 8, 0],
      [a, 4],
      [a + 8, 0],
      [a, -5],
    ],
    26,
  );
}
ring(0, 19, 252, dark);
for (let i = -4; i <= 4; i++) ring(i * 19, 21, 15, steel);
for (const s of [-1, 1]) {
  ring(s * 102, 23, 9, neon);
  ring(s * 119, 26, 22, dark);
  ring(s * 119, 26.5, 3, neon);
  ring(s * 133, 24, 7, bright);
}
await save();
