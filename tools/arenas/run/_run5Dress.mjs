import { obstacles } from './_mapWallKit.mjs';
import { box, vec, Q, COLOR } from './_run3Kit.mjs';
import { detail, monitor, portals } from './_run5Kit.mjs';
const PI = Math.PI;
// Pozycja środka nadruku, format, normalna w ćwierćobrotach i miejsce obserwacji.
const eggs = [
  ['screen_queue_404', -5, 2.55, 22.08, 2.4, 1.2, 0],
  ['poster_akord_free', 9.79, 1.6, 30.2, 1.2, 1.8, -1],
  ['card_tymon', -3.72, 0.969, 22.655, 0.32, 0.32, 0],
  ['poster_pills', -27.79, 1.6, 32.45, 1.2, 1.8, 1],
  ['note_pin_1234', -20.9, 1.6, 28.716, 0.45, 0.45, 2],
  ['eye_chart', -13, 1.65, 6.21, 1, 1.5, 0],
  ['label_mug_lind', -3.15, 1.14, 18.153, 0.29, 0.24, 2],
  ['plaque_scratch', -9.79, 1.6, 4, 0.9, 0.45, 1],
  ['plaque_k112', -19, 1.6, 0.36, 0.9, 0.45, 0],
  ['scratch_ida', -22.2, 0.9, -7.79, 1.2, 0.6, 0],
  ['nameplate_wolan', 21.8, 1.6, 5.79, 0.9, 0.45, 2],
  ['plaque_donor', -14, 1.6, -19.4, 0.9, 0.45, 0],
];
function look(name, x, z, floorY, tx, ty, tz) {
  return {
    name,
    x,
    z,
    floorY,
    yaw: (Math.atan2(x - tx, z - tz) * 180) / PI,
    pitch:
      (Math.atan2(ty - floorY - 1.65, Math.hypot(x - tx, z - tz)) * 180) / PI,
  };
}
export const shots = [
  look('g1', 0, 30, 0, -5, 1.5, 22),
  look('g2', -16, 26, 0, -27, 1.5, 25),
  look('g3', 19, 30, 0, 17, 1.3, 12),
  look('g4', -14, 15.5, 0, -19, 1.3, 13),
  look('g5', 0, 16, 0, 2.8, 1.6, 9),
  look('g6', -16, 4.7, 0, -19, 1.7, -1),
  look('g7', 19, 4.4, 0, 15, 1.5, -4),
  look('g8-szklo', -15.9, -20, 0, -33, 3.8, -42),
  look('g8-wschod', 19, -26, 0, 53, 5, -19),
  look('g8-kawiarnia', -5, -15, 0, -11, 1.3, -10),
  look('g1b', 1, 22, 0, 6, 1.4, 30),
  look('g3b', 18, 11, 0, 21, 1.6, 31),
  look('g5b', -6, 0, 0, -3, 1.8, 5),
  look('g8-galeria', 9, -10.45, 4.4, 10, 5, -55),
  look('g8-taras', 9, -33.9, 4.4, 10, -7, -62),
  look('g8-helisa', -22, -29.5, 0, -13, 4, -21),
  ...eggs.map(([, x, y, z, , , t], i) => {
    const name = 'ee' + String(i + 1).padStart(2, '0');
    if (i === 2)
      return look(name, x, z + 2 * Math.tan(PI / 180), y + 2 - 1.65, x, y, z);
    return look(
      name,
      x + 2 * Math.sin(t * Q),
      z + 2 * Math.cos(t * Q),
      y - 1.65,
      x,
      y,
      z,
    );
  }),
];
/** Donice pod ścianami tam, gdzie zostało wolne miejsce z dala od przejść. */
export function greenery(k, p, rooms) {
  const obstaclesAtFloor = obstacles(k).blocks.filter((b) => b.y0 < 1.4 && b.y1 > 0.2);
  let n = 0;
  for (const [i, [, , r]] of rooms.slice(0, 7).entries()) {
    let left = [2, 3, 2, 3, 3, 3, 3][i];
    const spots = [];
    for (let x = r.minX + 1.7; x <= r.maxX - 1.7; x += 1.1)
      spots.push([x, r.minZ + 1.7], [x, r.maxZ - 1.7]);
    for (let z = r.minZ + 2.8; z <= r.maxZ - 2.8; z += 1.1)
      spots.push([r.minX + 1.7, z], [r.maxX - 1.7, z]);
    const used = [];
    while (left-- > 0) {
      const spot = spots
        .filter(
          ([x, z]) =>
            p.free(x, z, 0, 1.75) &&
            !obstaclesAtFloor.some((b) => b.x0 < x + 1.2 && b.x1 > x - 1.2 &&
              b.z0 < z + 1.2 && b.z1 > z - 1.2) &&
            portals.every(([px, pz]) => Math.hypot(px - x, pz - z) > 4) &&
            [...k.hideSpots, ...k.civilians.map((c) => c.position)].every(
              (h) => Math.hypot(h.x - x, h.z - z) > 2.2,
            ),
        )
        .map(([x, z]) => [
          x,
          z,
          Math.min(9, ...used.map(([u, v]) => Math.hypot(u - x, v - z))),
        ])
        .sort((a, b) => b[2] - a[2])[0];
      if (!spot || spot[2] < 4) break;
      const [x, z] = spot;
      used.push(spot);
      p.reserve({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2 });
      k.deco(n++ % 2 ? 'run5_planter_b' : 'run5_planter_a', x, 0, z, n);
      for (let j = 0; j < 4; j++)
        box(k, x, 0.455, z, 2.2, 0.91, 0.92, 'metal', {
          rotation: vec(0, (j * Q) / 2, 0),
          visible: false,
        });
    }
  }
}
/**
 * Osłony na pustych posadzkach, ślad przerwanej ewakuacji: nosze, parawany i wyspy sterylizacji.
 * Każda staje w największej luce sali, z dala od linii łączących drzwi, z wolnym metrem dookoła.
 */
export function floorCover(k, p, rooms) {
  // [promień rezerwacji, bryły kolizji [w, h, d, przesunięcie z]]
  const kinds = {
    run5_island: [1.2, []],
    run5_gurney: [1.2, [[1.05, 1.05, 2.2, 0]]],
    run5_curtain: [1.5, []],
  };
  const wants = [
    ['run5_gurney'],
    ['run5_island', 'run5_gurney', 'run5_gurney'],
    ['run5_curtain', 'run5_gurney', 'run5_curtain', 'run5_gurney'],
    ['run5_curtain', 'run5_gurney', 'run5_gurney'],
    [
      'run5_island',
      'run5_island',
      'run5_curtain',
      'run5_gurney',
      'run5_curtain',
      'run5_gurney',
      'run5_gurney',
    ],
    ['run5_gurney', 'run5_gurney'],
    ['run5_curtain', 'run5_gurney', 'run5_gurney'],
  ];
  const toLine = (x, z, [ax, az], [bx, bz]) => {
    const dx = bx - ax,
      dz = bz - az;
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    );
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  };
  // Znak przychodni na osi bloku operacyjnego.
  for (const z of [12.2, -3])
    k.decal('med_floor_helix_logo', 0, 0.0175, z, 4.4, 4.4, 0, 'floor', 0.75);
  // Ścianki, szyby i lady stoją poza rezerwacjami: licz się z każdą bryłą w pasie od kolan do pasa.
  const walls = obstacles(k).blocks.filter(
    (b) => b.y0 < 1.4 && b.y1 > 0.2 && b.x1 - b.x0 < 40,
  );
  const open = (x, z, q) =>
    p.free(x, z, 0, q) &&
    !walls.some(
      (b) => b.x0 < x + q && b.x1 > x - q && b.z0 < z + q && b.z1 > z - q,
    );
  for (const [i, models] of wants.entries()) {
    const r = rooms[i][2];
    const doors = portals.filter((d) => d[3] === i + 1 || d[4] === i + 1);
    const used = [];
    for (const [n, model] of models.entries()) {
      const [size, solids] = kinds[model];
      const spots = [];
      for (let x = r.minX + 2; x <= r.maxX - 2; x += 0.5)
        for (let z = r.minZ + 2; z <= r.maxZ - 2; z += 0.5) {
          if (!open(x, z, size + 1)) continue;
          const lane = Math.min(
            9,
            ...doors.flatMap((a, j) =>
              doors
                .slice(j + 1)
                .filter((b) => a[0] === b[0] || a[1] === b[1])
                .map((b) => toLine(x, z, a, b)),
            ),
          );
          const door = Math.min(
            ...doors.map(([dx, dz]) => Math.hypot(dx - x, dz - z)),
          );
          const people = [
            ...k.hideSpots,
            ...k.civilians.map((c) => c.position),
            // Środek sali zostaje otwarty.
            { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 },
          ].map((h) => Math.hypot(h.x - x, h.z - z));
          if (lane < size + 0.4 || door < size + 2.4) continue;
          if (Math.min(9, ...people) < size + 1) continue;
          let gap = 1;
          while (gap < 4 && open(x, z, size + gap)) gap += 0.25;
          const apart = Math.min(
            8,
            ...used.map(([u, v]) => Math.hypot(u - x, v - z)),
          );
          spots.push([x, z, gap + apart * 0.6]);
        }
      const spot = spots.sort((a, b) => b[2] - a[2])[0];
      if (process.env.MAP_DEBUG)
        console.log('posadzka', rooms[i][1], model, spot?.slice(0, 2) ?? '–');
      if (!spot) continue;
      const [x, z] = spot;
      used.push(spot);
      p.reserve({
        minX: x - size,
        maxX: x + size,
        minZ: z - size,
        maxZ: z + size,
      });
      const yaw =
        model === 'run5_island' ? 0 : [0.35, 1.9, -0.5, 2.6][(n + i) % 4];
      k.deco(model, x, 0, z, yaw);
      for (const [w, h, d, dz] of solids)
        box(
          k,
          x + dz * Math.sin(yaw),
          h / 2,
          z + dz * Math.cos(yaw),
          w,
          h,
          d,
          'metal',
          { rotation: vec(0, yaw, 0), visible: false },
        );
    }
  }
}
export function dress(k) {
  for (const [i, [id, x, y, z, w, h, t]] of eggs.entries()) {
    if ([0, 8, 11].includes(i)) monitor(k, x, y, z, w, h, t, 'med_' + id, true);
    else {
      if (i === 2) detail(k, x, 0.976, z, 0.34, 0.006, 0.34, 'trim');
      k.decal('med_' + id, x, y, z, w, h, t * Q, i === 2 ? 'floor' : 'wall', 1);
    }
  }
  for (const z of [11, 13, 15])
    monitor(k, -27.78, 2, z, 1, 2, 1, 'med_screen_scan');
  for (const [x, z, t] of [
    [19, 33.76, 2],
    [-3.7, 2, 0],
    [4, 8.2, 0],
    [26, -7.76, 0],
  ])
    monitor(
      k,
      x,
      2.1,
      z,
      1.12,
      0.56,
      t,
      'med_screen_vitals',
      Math.abs(z) < 10 && z > 0,
    );
  for (const x of [3.8, 7.2])
    k.decal('med_poster_helixa_care', x, 1.6, 20.21, 1.2, 1.8, 0, 'wall', 1);
  k.holo('holo_helixa', -3.55, 2, 20.2, 1.45, 1.45, 0, COLOR.blue);
  // Przecinające się nadruki mają co najmniej 2 mm odstępu.
  const layers = [];
  function floorMark(texture, x, z, width, height, vertical = false) {
    const hw = (vertical ? height : width) / 2;
    const hd = (vertical ? width : height) / 2;
    const bounds = { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd };
    const overlaps = (b) =>
      Math.min(b.x1, bounds.x1) - Math.max(b.x0, bounds.x0) > 1e-6 &&
      Math.min(b.z1, bounds.z1) - Math.max(b.z0, bounds.z0) > 1e-6;
    let layer =
      texture === 'med_floor_wayline'
        ? layers.findIndex((others) => !others.some(overlaps))
        : layers.findLastIndex((others) => others.some(overlaps)) + 1;
    if (layer === -1) layer = layers.length;
    (layers[layer] ??= []).push(bounds);
    k.decal(
      texture,
      x,
      0.012 + layer * 0.0025,
      z,
      width,
      height,
      vertical ? Q : 0,
    );
  }
  // Sieć przejść. Obejścia prowadzą obok lad, skanera i kołyski.
  for (const route of [
    [
      [0, 34.4],
      [0, 20],
      [0, 14],
      [0, 13],
      [0, 10],
      [-3.2, 10],
      [-3.2, 6],
      [0, 6],
      [0, -8],
    ],
    [
      [-10, 27],
      [10, 27],
    ],
    [
      [-10, 27],
      [-17.8, 27],
      [-17.8, 23],
      [-19, 23],
      [-19, 20],
      [-19, 16],
      [-21, 16],
      [-21, 9],
      [-19, 9],
      [-19, 6],
    ],
    [
      [10, 27],
      [11.2, 27],
      [11.2, 25.6],
      [19, 25.6],
      [19, 6],
    ],
    [
      [10, 13],
      [19, 13],
    ],
    [
      [-19, 16],
      [-15, 16],
      [-15, 13],
      [0, 13],
      [10, 13],
    ],
    [
      [-19, 6],
      [-19, 5.25],
      [-21, 5.25],
      [-21, -7],
      [-19, -7],
      [-19, -8],
    ],
    [
      [-10, -1],
      [-12.5, -1],
      [-16.8, -1],
      [-16.8, -3.8],
      [-21, -3.8],
    ],
    [
      [-10, -1],
      [0, -1],
    ],
    [
      [0, 0],
      [8, 0],
      [8, -1],
      [18, -1],
      [18, 5],
      [19, 5],
      [19, 6],
    ],
    [
      [18, -1],
      [18, -7],
      [19, -7],
      [19, -8],
    ],
  ])
    for (let j = 1; j < route.length; j++) {
      const [x, z] = route[j - 1],
        [tx, tz] = route[j],
        length = Math.hypot(tx - x, tz - z),
        parts = Math.ceil(length / 4);
      for (let part = 0; part < parts; part++) {
        const f = (part + 0.5) / parts;
        floorMark(
          'med_floor_wayline',
          x + (tx - x) * f,
          z + (tz - z) * f,
          length / parts,
          0.5,
          x === tx,
        );
      }
    }
  for (const [x, z, t] of portals)
    for (const side of [-1, 1]) {
      const offset = z === 34 && side === 1 ? 0.39 : 1.05;
      const width = 1.2;
      floorMark(
        'med_floor_cross',
        x + (t ? side * offset : 0),
        z + (t ? 0 : side * offset),
        width,
        width,
      );
    }
  for (const z of [-4.3, 0.3])
    floorMark('med_quarantine_tape', 21, z, 3.4, 0.42);
  floorMark('med_floor_helix_logo', -19, -1, 4.8, 4.8);
  floorMark('med_quarantine_tape', 19, 4.6, 4.16, 0.52);
  // Pas w poprzek wejścia przyklejony do górnej belki między kopułami.
  box(k, 14, 2.39, -3.5, 0.055, 0.3, 3.1, 'trim');
  k.decal('med_quarantine_tape', 14.031, 2.39, -3.5, 3, 0.28, Q, 'wall', 1);
  for (const [id, x, z] of [
    ['scanner', -15.8, 12.4],
    ['kamerton', -19, -3.6],
  ]) {
    k.hazards.push({
      kind: 'electric_field',
      id,
      position: vec(x, 1, z),
      size: vec(3, 2, 2),
      cycle: { onS: 3, offS: 2.5 },
    });
    // Ciągłe pasy zamiast rozciągniętej tekstury decalu.
    for (const dz of [-1, 1])
      detail(k, x, 0.008, z + dz, 3, 0.012, 0.14, 'hazard', { walkable: true });
    for (const dx of [-1.5, 1.5])
      detail(k, x + dx, 0.008, z, 0.14, 0.012, 2, 'hazard', { walkable: true });
  }
  for (const [id, x, z] of [
    ['chlodnia', -22.6, 32.7],
    ['serwis', 22.6, -25.4],
  ])
    k.hazards.push({ kind: 'explosive_barrel', id, position: vec(x, 0, z) });
  lights(k);
}
function lights(k) {
  const ceiling = (x, underside, z, floorY = 0) => {
    k.deco('bw_ceiling_panel', x, underside - 0.3, z);
    k.light(x, underside - 0.8, z, COLOR.warm, floorY ? 11 : 13, 14, {
      floorY,
      groundGlow: false,
    });
  };
  for (let x = -22.5; x <= 22.5; x += 4.5) ceiling(x, 4.1, -10);
  for (const z of [-14.5, -19, -23.5, -28]) ceiling(0, 4.1, z);
  for (const x of [-9, -4.5, 0, 4.5, 9]) ceiling(x, 4.1, -32.03);
  for (const x of [-11, 11])
    for (const z of [-18, -32]) ceiling(x, 9.6, z, z === -32 ? 4.4 : 0);
  for (const s of [-1, 1]) {
    k.light(14 * s, 7.4, -20.4, COLOR.amber, 46, 17, {
      priority: 5,
      groundGlow: false,
      floorY: 0,
    });
    k.light(14 * s - 2.2, 5.2, -24.6, COLOR.warm, 34, 15, {
      priority: 5,
      groundGlow: false,
      floorY: 0,
    });
    for (const [dx, c] of [
      [-1.15, 'blue'],
      [1.15, 'violet'],
    ]) {
      k.light(14 * s + dx * 1.5, 1.1, -21.2, COLOR[c], 14, 11, {
        floorY: 0,
        groundGlow: false,
      });
    }
    for (const [x, z] of [
      [6, -16],
      [7, -27],
    ])
      k.light(s * x, 0.5, z - 1.1, COLOR.warm, 6, 8, {
        floorY: 0,
        groundGlow: false,
      });
  }
  detail(k, -26.4, 2, 25, 1.1, 0.1, 0.14, 'trim');
  detail(k, -16, 1.9, 32.3, 0.15, 0.12, 0.46, 'trim');
  for (const [x, y, z, c] of [
    [-25.9, 1.92, 25, 'green'],
    [-16, 1.81, 32.12, 'blue'],
    [-19, 1.86, 12.43, 'blue'],
    [-19, 3.23, -1, 'violet'],
    [14.586, 2.1, -2, 'green'],
    [23.414, 2.1, 1, 'green'],
  ]) {
    detail(k, x, y, z, 0.12, 0.09, 0.12, 'neon_' + c);
    k.light(x, y - 0.06, z, COLOR[c], 8, 9, {
      floorY: 0,
      groundGlow: false,
    });
  }
}
/** Trzy elementy interaktywne: skaner, automat apteczny i wiszący ogród. */
export function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'sky-garden',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(7, 1.45, -8.2),
            yaw: PI,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(8, 7.9, -23.4),
            to: vec(8, 1.32, -23.4),
            size: vec(3.4, 2.62, 3.4),
            model: 'run5_sky_garden',
            ropeTopY: 10,
            shockM: 4,
          },
        ],
      },
      {
        id: 'scanner-overload',
        prompt: 'power',
        mode: 'repeat',
        holdS: 4,
        cooldownS: 22,
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(-15.8, 1.6, 19.8),
            yaw: PI,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(-19, 0.9, 13),
            size: vec(8, 1.8, 7),
            durationS: 4,
          },
        ],
      },
      {
        id: 'pharmacy',
        prompt: 'dispense',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(-27, 1.2, 25),
            yaw: Q,
            size: vec(1.2, 2.2, 1.6),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}
export function city(k) {
  box(k, 0, -2.25, -39, 58, 0.5, 2, 'metal');
  for (const s of [-1, 1]) box(k, s * 29, -2.25, -24, 2, 0.5, 28, 'metal');
  for (let x = -27; x <= 27; x += 3) {
    box(k, x, -1.96, -39.8, 0.36, 0.08, 0.14, 'neon_amber');
    if (x % 9 === 0) k.fx('drip', x, -2.05, -40.04, 0.6);
  }
  for (const s of [-1, 1])
    for (let z = -35; z <= -11; z += 4)
      box(k, s * 29.8, -1.96, z, 0.14, 0.08, 0.36, 'neon_amber');
  const towers = [
    [-28, -59, 8, -5],
    [-9, -78, 8, 15],
    [14, -65, 9, -2],
    [32, -75, 10, 24],
    [-51, -23, 10, 9],
    [53, -19, 9, 17],
  ];
  towers.forEach(([x, z, w, top], i) => {
    box(k, x, (top - 62) / 2, z, w, top + 62, 9, 'facade');
    const side = i < 4 ? 0 : x < 0 ? 1 : -1;
    const px = x + Math.sin(side * Q) * (w / 2 + 0.03),
      pz = z + Math.cos(side * Q) * 4.53;
    const ad = (j, y) => {
      const texture = [
        'holo_helixa',
        'implants',
        'holo_drink',
        'hotel',
        'holo_koi',
        'iskra',
        'holo_android',
      ][j];
      k.signs.push({
        kind: texture.startsWith('holo') ? 'holo' : 'neon',
        texture,
        position: vec(px, y, pz),
        yaw: side * Q,
        size: { w: w * 0.84, h: 3.4 },
        tint: [COLOR.blue, COLOR.amber, COLOR.green, COLOR.violet][j % 4],
        flicker: { pattern: j % 2 ? 'buzz' : 'pulse', periodS: 1.8 + j * 0.47 },
      });
    };
    ad(i, top - 3);
    if (i !== 2) ad((i + 3) % 7, [-15, 5, 0, 13, 0.8, 5.5][i]);
  });
  box(k, 0, -12.55, -52, 96, 1.1, 5.4, 'metal');
  for (const x of [-33, -9, 17, 40])
    box(k, x, -36.5, -52, 1.8, 47, 2.5, 'metal');
  for (const x of [-15, 10.6]) k.deco('rail_maglev_car', x, -12, -52);
}
