import { R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';
export { R, vec, box, deck };
export const hall = R(-16, 16, 12, 36);
export const tunnel = R(-4, 4, -40, 12);
const ceiling = { ceiling: true, walkable: false };

export function panel(k, row, x, y, z, w, h, turn = 0, texture = 'oc_species') {
  // Jeden wiersz obu atlasów ma 1024 × 384 px.
  w = Math.min(w, h * 8 / 3);
  h = w * 3 / 8;
  const yaw = (turn * Math.PI) / 2;
  const nx = Math.round(Math.sin(yaw)),
    nz = Math.round(Math.cos(yaw));
  box(
    k,
    x - nx * 0.031,
    y,
    z - nz * 0.031,
    nx ? 0.06 : w + 0.12,
    h + 0.12,
    nz ? 0.06 : w + 0.12,
    'res_nero_marble',
  );
  box(
    k,
    x - nx * 0.091,
    y,
    z - nz * 0.091,
    nx ? 0.06 : w + 0.2,
    h + 0.2,
    nz ? 0.06 : w + 0.2,
    'hivis',
  );
  k.decals.push({
    texture,
    textureBand: [row / 8, (row + 1) / 8],
    position: vec(x, y, z),
    size: { w, h },
    surface: 'wall',
    yaw,
    opacity: 1,
  });
}

function glass(k, x, a, b, h) {
  box(k, x, h / 2, (a + b) / 2, 0.12, h - 0.04, b - a - 0.12, 'glass_clear');
  for (const y of [0.09, h - 0.1]) {
    box(
      k,
      x,
      y,
      (a + b) / 2,
      0.34,
      0.18,
      b - a,
      'res_nero_marble',
      y > 1 ? ceiling : {},
    );
    box(
      k,
      x - Math.sign(x) * 0.1875,
      y,
      (a + b) / 2,
      0.035,
      0.04,
      b - a - 0.1,
      'light_panel',
      y > 1 ? ceiling : {},
    );
  }
  for (let z = a; z <= b; z += 8) {
    box(k, x, h / 2, z, 0.3, h, 0.18, 'metal');
    box(k, x - Math.sign(x) * 0.17, h / 2, z, 0.04, h - 0.4, 0.05, 'hivis');
  }
}

function doorWall(k, z, halfWidth, height, facing) {
  segmentedWall(
    k,
    'x',
    z,
    -halfWidth,
    halfWidth,
    0,
    height,
    'oc_wall',
    [[-2, 2, 0, 3]],
    0.4,
  );
  // Lamperia z czarnego marmuru i mosiężny gzyms na pełnych ścianach z drzwiami
  for (const s of [-1, 1]) {
    const spanW = halfWidth - 2.55;
    if (spanW > 0.6) {
      const cx = s * (2.5 + spanW / 2);
      box(k, cx, 0.55, z + facing * 0.22, spanW, 1.1, 0.08, 'res_nero_marble');
      box(k, cx, 1.13, z + facing * 0.25, spanW, 0.045, 0.06, 'hivis');
    }
    // Ościeże portalu drzwi kontraktowych
    box(
      k,
      s * 2.28,
      1.68,
      z + facing * 0.12,
      0.46,
      3.36,
      0.56,
      'res_nero_marble',
    );
    box(k, s * 2.04, 1.52, z + facing * 0.39, 0.05, 2.96, 0.05, 'light_panel');
    box(k, s * 2.48, 1.68, z + facing * 0.38, 0.05, 3.28, 0.05, 'hivis');
    for (let x = 3.6; x < halfWidth - 0.4; x += 2.6) {
      box(k, s * x, height / 2, z + facing * 0.24, 0.18, height, 0.12, 'trim');
      box(k, s * x, 0.46, z + facing * 0.32, 0.065, 0.48, 0.06, 'neon_amber');
    }
  }
  // Futurystyczne dwuskrzydłowe drzwi śluzy wejściowej z bursztynową listwą rygla i czytnikiem.
  if (facing < 0) {
    const leaf = z + 1.39;
    for (const s of [-1, 1]) {
      box(k, s * 0.99, 1.5, leaf - 0.52, 1.94, 2.96, 0.06, 'container_navy');
      box(k, s * 0.99, 2.22, leaf - 0.56, 1.62, 0.98, 0.045, 'lab_cleanroom_wall');
      box(k, s * 0.99, 0.68, leaf - 0.56, 1.62, 0.98, 0.045, 'tread_plate');
      box(k, s * 0.99, 1.46, leaf - 0.57, 1.76, 0.22, 0.05, 'machine');
      // Bursztynowe listwy ryglowania i centralna szczelina śluzy
      box(k, s * 0.98, 1.46, leaf - 0.602, 1.68, 0.055, 0.025, 'neon_amber');
      box(k, s * 0.07, 1.5, leaf - 0.602, 0.055, 2.78, 0.03, 'neon_amber');
      box(k, s * 1.84, 1.5, leaf - 0.59, 0.06, 2.78, 0.03, 'hivis');
      // Wizjer statusu i rygle mechaniczne
      box(k, s * 1.12, 2.28, leaf - 0.595, 0.58, 0.16, 0.025, 'light_panel');
      box(k, s * 0.42, 2.02, leaf - 0.595, 0.24, 0.09, 0.03, 'hivis');
      box(k, s * 0.42, 0.92, leaf - 0.595, 0.24, 0.09, 0.03, 'hivis');
    }
    // Terminal kontroli dostępu przy prawym ościeżu śluzy
    box(k, -2.68, 1.26, z - 0.34, 0.28, 0.52, 0.14, 'machine');
    box(k, -2.68, 1.34, z - 0.42, 0.18, 0.2, 0.03, 'light_panel');
    box(k, -2.68, 1.12, z - 0.42, 0.18, 0.045, 0.03, 'neon_amber');
  }
  // Nadproże portalu drzwi z bursztynową listwą kontraktową
  box(k, 0, 3.32, z + facing * 0.14, 4.96, 0.52, 0.62, 'res_nero_marble');
  box(k, 0, 3.12, z + facing * 0.44, 4.32, 0.055, 0.04, 'neon_amber');
  box(k, 0, 3.52, z + facing * 0.44, 4.86, 0.045, 0.04, 'hivis');
  box(
    k,
    0,
    height - 0.38,
    z + facing * 0.25,
    halfWidth * 2 - 0.5,
    0.09,
    0.12,
    'light_panel',
    ceiling,
  );
}

export function shell(k) {
  for (const [rect, material] of [[hall, 'off_polished_granite'], [tunnel, 'met_rubber_floor']]) {
    const strips = [];
    const strip = (x, z, width, length, finish) =>
      strips.push([R(x - width / 2, x + width / 2, z - length / 2, z + length / 2), finish]);
    for (const side of [-1, 1]) {
      if (rect === hall) {
        strip(side * 11.6, 24, 0.045, 23.8, 'hivis');
        strip(side * 3.6, 22.2, 0.04, 19.6, 'neon_amber');
      } else {
        strip(side * 2.5, -14, 0.035, 51.8, 'light_panel');
        for (let z = -39; z <= 10; z += 4)
          strip(side * 2.95, z + 1.4, 0.04, 2.4, 'neon_amber');
      }
    }
    k.p.slab({ rect, y: 0, material, thickness: 0.5, holes: strips.map(([r]) => r) });
    for (const [r, finish] of strips) deck(k, r, 0, finish, 0.5);
  }
  for (const [x, a, b, h] of [
    [-16, 12, 36, 9],
    [16, 12, 36, 9],
    [-4, -40, 12, 6.6],
    [4, -40, 12, 6.6],
  ])
    glass(k, x, a, b, h);
  doorWall(k, 36, 16, 9, -1);
  doorWall(k, -40, 4, 6.6, 1);

  // Wnęka przejmuje gracza po otwarciu drzwi kontraktowych.
  for (const z of [-40, 36]) {
    const side = Math.sign(z);
    box(k, 0, -0.15, z + side * 0.5, 4.4, 0.3, 1, 'metal', { walkable: true });
    for (const x of [-2.1, 2.1])
      box(k, x, 1.5, z + side * 0.5, 0.2, 3, 1, 'oc_wall');
    box(k, 0, 1.5, z + side * 0.95, 4, 3, 0.1, 'oc_wall');
    box(k, 0, 3.1, z + side * 0.5, 4.4, 0.2, 1, 'oc_wall', { ceiling: true });
  }

  // Pełna ściana portalu łączącego hol z tunelem: pilastry, lamperia i podświetlany fryz.
  segmentedWall(k, 'x', 12, -16, 16, 0, 9, 'oc_wall', [[-4, 4, 0, 6.6]], 0.3);
  for (const s of [-1, 1]) {
    box(k, s * 4.26, 3.35, 12.22, 0.48, 6.7, 0.52, 'res_nero_marble');
    box(k, s * 3.97, 3.25, 12.48, 0.06, 6.4, 0.08, 'light_panel');
    box(k, s * 4.52, 3.35, 12.46, 0.05, 6.6, 0.05, 'hivis');
    box(k, s * 10.2, 0.55, 12.21, 11.1, 1.1, 0.12, 'res_nero_marble');
    box(k, s * 10.2, 1.13, 12.26, 11.1, 0.045, 0.06, 'hivis');
    for (const x of [7.1, 13.8]) {
      box(k, s * x, 4.5, 12.25, 0.2, 9, 0.16, 'trim');
      box(k, s * x, 0.46, 12.35, 0.06, 0.46, 0.05, 'neon_amber');
    }
  }
  // Nadproże i kasetonowy pas świetlny nad portalem tunelu
  box(k, 0, 6.86, 12.24, 8.96, 0.46, 0.52, 'res_nero_marble', ceiling);
  box(k, 0, 6.65, 12.52, 8.2, 0.055, 0.05, 'neon_amber', ceiling);
  box(k, 0, 7.85, 12.23, 31.2, 1.1, 0.16, 'res_dark_walnut', ceiling);
  box(k, 0, 7.28, 12.33, 30.8, 0.06, 0.08, 'hivis', ceiling);
  box(k, 0, 8.43, 12.33, 30.8, 0.08, 0.1, 'light_panel', ceiling);

  // Szkło nad holem i tunelem: zwierzęta widoczne także nad głową.
  box(k, 0, 9.05, 24, 32, 0.1, 24, 'glass_clear', ceiling);
  box(k, 0, 6.67, -14, 8.0, 0.08, 52.0, 'glass_clear', ceiling);
  for (let z = -39; z <= 10; z += 4) {
    box(k, 0, 6.4, z, 7.66, 0.3, 0.24, 'metal', ceiling);
    box(k, 0, 6.23, z, 7.6, 0.04, 0.07, 'hivis', ceiling);
    for (const s of [-1, 1]) {
      box(k, s * 3.45, 6.16, z, 0.5, 0.1, 0.4, 'light_panel', ceiling);
    }
  }
  for (let z = 12; z <= 36; z += 4) {
    box(k, 0, 8.84, z, 31.66, 0.32, 0.24, 'metal', ceiling);
    box(k, 0, 8.66, z, 31.5, 0.04, 0.06, 'hivis', ceiling);
  }
  for (const x of [-10, 0, 10])
    for (let z = 14; z < 36; z += 4)
      box(k, x, 8.9, z, 0.18, 0.2, 3.76, 'metal', ceiling);

  k.rainShelters.push(
    { position: vec(0, 4.5, 24), size: vec(32, 9, 24) },
    { position: vec(0, 3.3, -14), size: vec(8, 6.6, 52) },
  );
}
