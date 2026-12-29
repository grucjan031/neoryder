import { bladeModel, alloy } from './bladeModel.mjs';

const { blade, plate, ring, save } = bladeModel('inferno', 1);
blade.userData.flameEdge = true;
const basalt = alloy(0x211c23);
const iron = alloy(0x4c3633);
const copper = alloy(0xf2994d, 0x552002);
const lava = alloy(0xff6804, 0xff3901);
const hot = alloy(0xffefa4, 0xffbc47);

// Ścięty grzbiet i odsłonięty żar pod pancerzem.
plate(
  lava,
  [
    [0, -28],
    [52, -52],
    [737, -50],
    [1000, 25],
    [864, 46],
    [66, 45],
    [0, 28],
  ],
  14,
);
plate(
  hot,
  [
    [28, -41],
    [64, -57],
    [737, -54],
    [1000, 25],
    [723, -40],
    [86, -42],
  ],
  8,
);
plate(
  basalt,
  [
    [0, -20],
    [57, -31],
    [718, -26],
    [951, 20],
    [847, 34],
    [45, 31],
    [0, 21],
  ],
  19,
);
plate(
  lava,
  [
    [35, -3],
    [170, -18],
    [652, -15],
    [906, 18],
    [687, -3],
    [192, -4],
    [97, 9],
  ],
  21,
);
plate(
  hot,
  [
    [106, -7],
    [184, -14],
    [612, -11],
    [695, -5],
    [174, -8],
  ],
  22,
);
// Pęknięcia w nagrzanej krawędzi i klin przy szpicu.
plate(
  hot,
  [
    [732, -45],
    [879, -13],
    [975, 20],
    [863, -12],
  ],
  16,
);
for (const [a, w] of [
  [121, 32],
  [245, 49],
  [432, 24],
  [534, 54],
  [673, 36],
]) {
  plate(
    basalt,
    [
      [a, -26],
      [a + w, -43],
      [a + 18, -30],
      [a + 32, -26],
    ],
    20,
  );
  plate(
    hot,
    [
      [a + w, -43],
      [a + w + 40, -48],
      [a + w + 9, -42],
      [a + 16, -32],
    ],
    17,
  );
}
// Rzędy płyt odsłaniają rozżarzone szczeliny pod kątem.
for (let i = 0; i < 6; i++) {
  const a = 75 + i * 119;
  plate(
    basalt,
    [
      [a, 12],
      [a + 65, 3],
      [a + 115, 48],
      [a + 41, 48],
    ],
    24,
  );
  plate(
    copper,
    [
      [a + 28, 16],
      [a + 50, 11],
      [a + 72, 18],
      [a + 49, 22],
    ],
    26,
  );
  plate(
    basalt,
    [
      [a + 42, 16],
      [a + 50, 14],
      [a + 58, 17],
      [a + 49, 19],
    ],
    28,
  );
  plate(
    iron,
    [
      [a + 25, 31],
      [a + 83, 26],
      [a + 115, 48],
      [a + 41, 48],
    ],
    25,
  );
  plate(
    copper,
    [
      [a + 36, 42],
      [a + 98, 39],
      [a + 115, 48],
      [a + 41, 48],
    ],
    26,
  );
  plate(
    lava,
    [
      [a + 68, 1],
      [a + 79, 1],
      [a + 124, 46],
      [a + 116, 46],
    ],
    25,
  );
}
plate(
  basalt,
  [
    [780, 9],
    [836, 5],
    [977, 25],
    [849, 50],
  ],
  23,
);
plate(
  copper,
  [
    [825, 34],
    [980, 25],
    [848, 50],
  ],
  24,
);
// Kołnierz emitera z trzema oknami chłodzenia.
plate(
  iron,
  [
    [0, -31],
    [82, -31],
    [140, 28],
    [62, 50],
    [0, 32],
  ],
  41,
);
plate(
  basalt,
  [
    [0, -25],
    [73, -25],
    [123, 25],
    [57, 39],
    [0, 26],
  ],
  43,
);
for (let i = 0; i < 3; i++) {
  const a = 14 + i * 21;
  plate(
    i === 0 ? hot : lava,
    [
      [a, -17],
      [a + 10, -17],
      [a + 43, 20],
      [a + 31, 20],
    ],
    45,
  );
}
ring(0, 20, 255, basalt);
for (let i = -4; i <= 4; i++) ring(i * 19, 22, 15, iron);
for (const side of [-1, 1]) {
  ring(side * 93, 24, 7, copper);
  ring(side * 107, 25, 19, basalt);
  ring(side * 118, 26, 6, lava);
  ring(side * 128, 30, 13, copper);
}
ring(-104, 26, 3, copper);
ring(-111, 26, 2, hot);
ring(-136, 32, 5, basalt);
ring(-140, 29, 4, hot);
await save();
