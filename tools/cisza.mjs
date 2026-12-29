import { MeshStandardMaterial } from 'three';
import { bladeModel } from './bladeModel.mjs';
const { plate, ring, save } = bladeModel('cisza', 1.05);
const mat = (name, color) =>
  Object.assign(new MeshStandardMaterial({ color }), { name });
const steel = mat('mat_weapon_ceramic', 0x465269);
const dark = mat('mat_weapon_ceramic', 0x121623);
const bright = mat('mat_weapon_ceramic', 0xb7cbe1);
const neon = mat('mat_player_cyan', 0x36eeff);
const gold = mat('mat_cassette_amber', 0xffb54a);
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
for (let i = 0; i < 5; i++) {
  const a = 118 + i * 17;
  plate(
    i === 0 ? gold : steel,
    [
      [a, -29],
      [a + 9, -29],
      [a + 29, -9],
      [a + 20, -9],
    ],
    19,
  );
}
for (let i = 0; i < 10; i++) {
  const z = 320 + 45 * i;
  plate(
    dark,
    [
      [z, 39],
      [z + 19, 39],
      [z + 10, 29],
      [z - 9, 29],
    ],
    21,
  );
}
ring(0, 19, 252, dark);
for (let i = -4; i <= 4; i++) ring(i * 19, 21, 15, steel);
for (const s of [-1, 1]) {
  ring(s * 102, 23, 9, neon);
  ring(s * 119, 26, 22, dark);
  ring(s * 133, 24, 7, bright);
}
await save();
