import { readFileSync } from 'node:fs';
import { alloy, bladeModel } from './bladeModel.mjs';

const { element } = JSON.parse(
  readFileSync(
    new URL('../src/data/blades/voltBlade.json', import.meta.url),
    'utf8',
  ),
);
const { blade, plate, ring, save } = bladeModel('volt', 1);
blade.userData.arcEdge = true;
const oxide = alloy(0x171729);
const steel = alloy(0x687292);
const silver = alloy(0xcfd2ed);
const coil = alloy(0xf1ae56, 0x743500);
const ion = alloy(element.glow, element.glow);
const white = alloy(element.core, element.core);

// Asymetryczne elektrody otaczają otwarty kanał wyładowania.
for (const side of [-1, 1]) {
  const tip = side === 1 ? 1000 : 895;
  const rail = (m, p, w) =>
    plate(
      m,
      p.map(([z, y]) => [z, y * side]),
      w,
    );
  rail(
    oxide,
    [
      [0, 0],
      [86, 0],
      [154, 24],
      [tip - 143, 24],
      [tip, 5],
      [tip - 94, 49],
      [241, 54],
      [193, 66],
      [94, 55],
      [0, 30],
    ],
    18,
  );
  rail(
    steel,
    [
      [84, 35],
      [201, 39],
      [tip - 107, 33],
      [tip, 5],
      [tip - 94, 49],
      [241, 54],
      [193, 66],
      [94, 55],
    ],
    21,
  );
  rail(
    silver,
    [
      [250, 50],
      [tip - 96, 42],
      [tip, 5],
      [tip - 94, 49],
      [241, 54],
    ],
    22,
  );
  rail(
    ion,
    [
      [70, 0],
      [85, 0],
      [157, 18],
      [tip - 142, 18],
      [tip, 5],
      [tip - 144, 31],
      [144, 33],
    ],
    20,
  );
  rail(
    white,
    [
      [125, 10],
      [160, 17],
      [tip - 143, 17],
      [tip, 5],
      [tip - 141, 22],
      [153, 23],
    ],
    21,
  );
  rail(
    ion,
    [
      [102, 49],
      [179, 49],
      [199, 55],
      [183, 59],
      [125, 54],
    ],
    23,
  );
  for (const a of [300, 525, 708]) {
    rail(
      oxide,
      [
        [a - 21, 26],
        [a + 22, 29],
        [a + 51, 54],
        [a + 8, 54],
      ],
      25,
    );
    rail(
      coil,
      [
        [a - 7, 29],
        [a + 5, 29],
        [a + 32, 54],
        [a + 20, 54],
      ],
      27,
    );
    rail(
      white,
      [
        [a - 21, 14],
        [a + 9, 14],
        [a + 21, 28],
        [a - 17, 28],
      ],
      24,
    );
  }
}
plate(
  oxide,
  [
    [0, -30],
    [90, -49],
    [156, 0],
    [90, 49],
    [0, 30],
  ],
  40,
);
plate(
  steel,
  [
    [0, -27],
    [89, -40],
    [131, 0],
    [89, 40],
    [0, 27],
  ],
  42,
);
for (const [r, m, w] of [
  [35, oxide, 44],
  [26, ion, 46],
  [18, oxide, 48],
  [9, white, 50],
]) {
  plate(
    m,
    [
      [83 - r, 0],
      [83, -r * 0.78],
      [83 + r, 0],
      [83, r * 0.78],
    ],
    w,
  );
}
for (const a of [8, 21, 34])
  plate(
    coil,
    [
      [a, -24],
      [a + 6, -25],
      [a + 6, 25],
      [a, 24],
    ],
    45,
  );
ring(0, 20, 258, oxide);
for (let i = -5; i <= 5; i++) ring(i * 17, 22, 12, steel);
for (const side of [-1, 1]) {
  ring(side * 98, 23, 9, coil);
  ring(side * 109, 26, 12, oxide);
  ring(side * 118, 25, 6, ion);
  ring(side * 128, 28, 12, steel);
  ring(side * 134, 26, 4, white);
}
await save();
