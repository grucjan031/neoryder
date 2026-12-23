/**
 * boss2 — „Cmentarz Kolosa”: złomowisko Kurogane Arms w deszczu, arena Złomiarza.
 * Boss budzi się w klatce żebrowej starego Kolosa, którego głowa patrzy zza północnego muru.
 * node tools/arenas/run/boss2.mjs  → src/data/rooms/boss2.json (deterministycznie, seed „boss2”).
 *
 * Układ (+z = południe, wejście gracza; −z = północ, dok serwisowy mecha):
 * ściana z bel zgniecionych aut dookoła, za nią hałdy złomu i opon; w środku osłony
 * (stos wraków, prasa do aut, stosy opon, kontenery na śmieci, wózek widłowy, ogniska w beczkach).
 */
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { createRng, writeJson } from '../lib/arena.mjs';

const HALF = 22; // promień pola walki (wnętrze ściany z bel)
const bounds = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    ),
    'utf8',
  ),
);
const r2 = (v) => Math.round(v * 100) / 100;
const v = (x, y, z) => ({ x: r2(x), y: r2(y), z: r2(z) });

export default function generate() {
  const rng = createRng('boss2');
  const rand = (a, b) => a + rng() * (b - a);
  const blocks = [];
  const decor = [];
  const lights = [];
  const decals = [];
  const ambientFx = [];
  const signs = [];
  const rainShelters = [];

  const block = (sx, sy, sz, x, y, z, material, extra = {}) =>
    blocks.push({
      size: v(sx, sy, sz),
      position: v(x, y, z),
      material,
      ...extra,
    });
  /** Dekoracja z kolizją z obrysu modelu (mapModelBounds). */
  const prop = (model, x, z, yaw = 0, scale = 1, y = 0, collide = true) => {
    decor.push({
      model,
      position: v(x, y, z),
      yaw: r2(yaw),
      ...(scale !== 1 ? { scale } : {}),
    });
    const b = bounds[model];
    if (!collide || !b) return;
    const sx = (b.max[0] - b.min[0]) * scale;
    const sy = (b.max[1] - b.min[1]) * scale;
    const sz = (b.max[2] - b.min[2]) * scale;
    const cx = ((b.max[0] + b.min[0]) / 2) * scale;
    const cz = ((b.max[2] + b.min[2]) / 2) * scale;
    blocks.push({
      size: v(sx, sy, sz),
      position: v(
        x + Math.cos(yaw) * cx + Math.sin(yaw) * cz,
        y + sy / 2,
        z - Math.sin(yaw) * cx + Math.cos(yaw) * cz,
      ),
      rotation: v(0, yaw, 0),
      visible: false,
    });
  };
  const light = (x, y, z, color, intensity, range) =>
    lights.push({ position: v(x, y, z), color, intensity, range });

  // Grunt: błoto z olejem, szeroko poza ścianę (hałdy stoją na nim).
  block(72, 1, 72, 0, -0.5, 0, 'junk_ground');

  // --- Ściana z bel zgniecionych aut, przerwa na wejście.
  const baleModels = ['junk_bale_a', 'junk_bale_b', 'junk_bale_c'];
  const lowerBales = ['junk_bale_b', 'junk_bale_b', 'junk_bale_c'];
  const crushedCars = [
    'junk_crushed_car_a',
    'junk_crushed_car_b',
    'junk_crushed_car_c',
  ];
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const baleRow = (axis, fixed, from, to, outward) => {
    const [sx, sz] = axis === 'x' ? [2.0, 1.6] : [1.6, 2.0];
    const across = axis === 'x' ? 0 : Math.PI / 2;
    const bale = (along, depth, y, h) => {
      const [x, z] = axis === 'x' ? [along, depth] : [depth, along];
      decor.push({
        // Dolne warstwy z ciemniejszych bel, barwne blachy na koronie.
        model: pick(y < 2.5 ? lowerBales : baleModels),
        position: v(x, y, z),
        yaw: r2(across + (rng() < 0.5 ? 0 : Math.PI) + rand(-0.1, 0.1)),
        scale: r2(h / 1.34),
      });
      block(sx, h, sz, x, y + h / 2, z, undefined, { visible: false });
    };
    for (let t = from; t < to - 0.5; t += 2.1) {
      // Para kolumn tej samej wysokości z płaskim pakietem zgniecionych aut na koronie.
      if (t + 4.2 < to - 0.5 && Math.abs(t + 2.1) < HALF - 3 && rng() < 0.3) {
        const heights = [rand(1.28, 1.4), rand(1.28, 1.4), rand(1.28, 1.4)];
        for (const k of [0, 1]) {
          let y = 0;
          for (const h of heights) {
            bale(t + 1.05 + k * 2.1, fixed + outward * 0.85, y, h);
            y += h;
          }
        }
        const [x, z] =
          axis === 'x'
            ? [t + 2.1, fixed + outward * 0.85]
            : [fixed + outward * 0.85, t + 2.1];
        let top = heights.reduce((a, b) => a + b, 0);
        for (let n = rng() < 0.4 ? 2 : 1; n > 0; n--, top += 0.56)
          decor.push({
            model: pick(crushedCars),
            position: v(x, r2(top), z),
            yaw: r2(across + (rng() < 0.5 ? 0 : Math.PI) + rand(-0.12, 0.12)),
          });
        t += 2.1;
        continue;
      }
      const layers = 3 + (rng() < 0.45 ? 1 : 0);
      let y = 0;
      for (let l = 0; l < layers; l++) {
        const h = rand(1.25, 1.42);
        bale(
          t + 1.05 + rand(-0.12, 0.12),
          fixed + outward * (0.8 + l * 0.1) + rand(-0.2, 0.2),
          y,
          h,
        );
        y += h;
      }
      // Bursztynowy sygnalizator na co trzeciej kolumnie: korona muru czytelna z daleka.
      if (rng() < 0.33) {
        const [x, z] =
          axis === 'x'
            ? [t + 1.05, fixed + outward * 0.95]
            : [fixed + outward * 0.95, t + 1.05];
        block(0.24, 0.18, 0.24, x, y + 0.09, z, 'neon_amber');
      }
    }
  };
  baleRow('x', -HALF, -HALF - 1, HALF + 1, -1); // północ
  baleRow('z', -HALF, -HALF, HALF, -1); // zachód
  baleRow('z', HALF, -HALF, HALF, 1); // wschód
  baleRow('x', HALF, -HALF - 1, -2.2, 1); // południe, lewa część
  baleRow('x', HALF, 2.2, HALF + 1, 1); // południe, prawa część
  // Niewidoczne ściany graniczne (gracz nie wejdzie na bele).
  for (const [sx, sz, x, z] of [
    [48, 1, 0, -HALF - 2],
    [1, 48, -HALF - 2, 0],
    [1, 48, HALF + 2, 0],
  ])
    block(sx, 18, sz, x, 9, z, undefined, { visible: false });
  block(22, 18, 1, -13.2, 9, HALF + 2, undefined, { visible: false });
  block(22, 18, 1, 13.2, 9, HALF + 2, undefined, { visible: false });
  // Nad bramą: z bel dało się przeskoczyć belkę i wypaść za złomowisko.
  block(4.4, 13.55, 2, 0, 11.225, HALF + 1.5, undefined, { visible: false });
  // Brama wejściowa: drzwi z colliderem i rozdarta siatka po bokach.
  block(4.4, 0.5, 0.5, 0, 4.2, HALF + 1, 'junk_rust_plate');
  for (const x of [-2.2, 2.2])
    block(0.4, 4.4, 0.4, x, 2.2, HALF + 1, 'junk_rust_plate');
  prop('ab_cage_fence_torn', -3.9, HALF - 0.45, 0, 1, 0, false);
  prop('ab_cage_fence_torn', 3.9, HALF - 0.45, Math.PI, 1, 0, false);

  // --- Hałdy złomu za ścianą (tło, bez wpływu na walkę).
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rand(-0.05, 0.05);
    // Odległość Czebyszewa: hałdy leżą za kwadratową ścianą także w narożnikach.
    const dist = rand(28, 34);
    const sx = Math.sin(a),
      sz = Math.cos(a);
    const norm = Math.max(Math.abs(sx), Math.abs(sz));
    const x = (sx / norm) * dist;
    const z = (sz / norm) * dist;
    if (z > 22 && Math.abs(x) < 6) continue; // widok z bramy zostaje otwarty na ulicę
    const roll = rng();
    if (roll < 0.45)
      prop('junk_scrap_heap_large', x, z, rand(0, 6.28), r2(rand(0.9, 1.5)));
    else if (roll < 0.6) prop('junk_car_stack', x, z, rand(0, 6.28), 1);
    else if (roll < 0.72) prop('junk_tire_pile', x, z, rand(0, 6.28), 1.4);
    else {
      const h = rand(3, 7);
      block(
        rand(3, 5),
        h,
        rand(3, 5),
        x,
        h / 2 - rand(0.5, 1.5),
        z,
        'junk_crushed_bale',
        {
          rotation: v(rand(-0.3, 0.3), rand(0, Math.PI), rand(-0.3, 0.3)),
        },
      );
    }
  }
  // Przeładowarka z elektromagnesem trzymającym auto nad północną hałdą.
  prop('junk_magnet_crane', -29, -22, Math.PI * 0.2, 1.25);

  // --- Szczątki Kolosa: żebra nad stanowiskiem mecha, głowa za murem, dłoń z wrakiem.
  const [RX, RZ] = [0, -11];
  decor.push({ model: 'boss2_ribs', position: v(RX, 0, RZ), yaw: 0 });
  for (const side of [-1, 1])
    for (const dz of [-2.6, 0, 2.6]) {
      block(1.1, 2.6, 1, RX + side * 7.5, 1.3, RZ + dz, undefined, {
        visible: false,
      });
      block(1.1, 2.6, 0.9, RX + side * 6.7, 3.9, RZ + dz, undefined, {
        visible: false,
      });
    }
  // Zerwane łańcuchy, na których wisiał mech.
  for (const [x, len] of [
    [-1.8, 3.2],
    [1.8, 2.1],
  ])
    block(0.1, len, 0.1, x, 9 - len / 2, RZ, 'junk_rust_plate');
  decor.push({
    model: 'boss2_head',
    position: v(0, 6.6, -34),
    yaw: 0,
    scale: 2.1,
  });
  block(21, 7.4, 9, 0, 3, -32.5, 'junk_crushed_bale');
  light(3, 14, -20.5, '#ffd2a0', 120, 30);
  light(-4.5, 17.5, -23, '#ffae1a', 26, 14);
  const [hx, hz] = [-16.2, -14.6];
  decor.push({ model: 'boss2_hand', position: v(hx, 0, hz), yaw: 0.75 });
  block(2.7, 3, 2.7, hx, 1.5, hz, undefined, {
    rotation: v(0, 0.75, 0),
    visible: false,
  });
  block(4, 3, 3.4, hx + 0.6, 4.4, hz + 0.6, undefined, {
    rotation: v(0, 0.75, 0),
    visible: false,
  });
  light(-13.4, 5, -11.6, '#ffd2a0', 16, 11);
  decals.push({
    texture: 'floor_hazard',
    position: v(0, 0.065, -10),
    size: { w: 7, h: 7 },
    yaw: 0,
    surface: 'floor',
    opacity: 0.55,
  });
  prop('city_generator', -4.6, -13.8, 0.2);
  prop('city_generator', 4.6, -14, -0.3);
  light(0, 6.2, -11, '#ffae1a', 18, 14);
  signs.push({
    kind: 'holo',
    texture: 'holo_kurogane',
    position: v(13, 8.2, -12.6),
    size: { w: 6, h: 3 },
    yaw: 0,
    tint: '#8a5cff',
    flicker: 0.35,
  });

  // --- Osłony w polu walki.
  // NW: stos wraków.
  prop('junk_car_stack', -12.5, -9, 0.4);
  decor.push({
    model: 'junk_crushed_car_b',
    position: v(-12.4, 2.17, -9),
    yaw: r2(0.7),
  });
  // NE: prasa do aut — podstawa, kolumny, głowica, gotowa bela.
  prop('junk_car_crusher', 13, -11, 0);
  prop('junk_bale_a', 9, -7.3, 0.25);
  prop('junk_bale_c', 10.9, -7.1, -0.2);
  decor.push({
    model: 'junk_bale_b',
    position: v(9.9, 1.34, -7.25),
    yaw: r2(0.1),
  });
  ambientFx.push({ kind: 'smoke', position: v(13, 6, -11), rate: 2 });
  ambientFx.push({ kind: 'sparks', position: v(10.3, 4.6, -9.6), rate: 0.8 });
  light(13, 3.4, -8.6, '#fff1d6', 16, 10);
  light(13, 6.2, -9, '#ffae1a', 14, 10);
  light(10, 1.2, -8.2, '#ff9a2e', 8, 6);
  ambientFx.push({ kind: 'sparks', position: v(15.6, 2.2, -9.3), rate: 0.9 });
  ambientFx.push({ kind: 'steam', position: v(16.2, 0.2, -9.5), rate: 2 });
  // W: stosy opon.
  prop('junk_tire_pile', -15, 1.5, 0.4);
  prop('junk_tire_pile', -15.2, 4.4, 2.1, 0.85);
  prop('junk_tire_pile', -11, -2, 1.2, 0.8);
  // E: kontenery na śmieci, wózek widłowy, skrzynie.
  prop('city_dumpster', 14.5, 1.5, -1.4);
  prop('city_dumpster', 15.2, 4.2, -1.7);
  prop('ab_forklift_wreck', 11.4, -0.6, 0.6);
  prop('ab_crate_broken', 12.2, 3.6, 0.2);
  // S: wrak w błocie, sterty złomu, budka złomiarza.
  prop('dock_half_sunken_car', 9.5, 12.5, 2.4);
  prop('ab_debris_pile', -6.5, 9.5, -0.6);
  prop('ab_debris_pile', 5.5, 7.5, 1.2);
  prop('hw_camp_shack', -15, 15.5, 0.5);
  prop('build_pipe_stack', 15.5, 15, 0.3);
  rainShelters.push({ position: v(-15, 1.2, 15.5), size: v(3.4, 2.4, 3) });
  // Środek: niskie osłony z dwóch sprasowanych aut (przerwy na ostrzał ciężkimi pociskami).
  for (const [x, z, yaw] of [
    [-4.5, 1.5, 0.4],
    [0.4, -1.3, -0.5],
    [0, 6.5, 0.1],
  ]) {
    decor.push({
      model: pick(crushedCars),
      position: v(x, 0, z),
      yaw: r2(yaw),
    });
    decor.push({
      model: pick(crushedCars),
      position: v(x, 0.56, z),
      yaw: r2(yaw + rand(-0.15, 0.15)),
    });
    block(3.8, 1.3, 1.9, x, 0.65, z, undefined, {
      rotation: v(0, yaw, 0),
      visible: false,
    });
  }

  // --- Ogniska w beczkach (ciepłe światło i dym), latarnie sodowe.
  for (const [x, z] of [
    [-6.4, -5.8],
    [8, 6],
    [-10, 13],
    [3, -16],
  ]) {
    prop('ab_burn_barrel', x, z, rand(0, 3));
    ambientFx.push({
      kind: 'fire',
      position: v(x, 1.0, z),
      rate: 1,
      scale: 0.6,
    });
    ambientFx.push({ kind: 'smoke', position: v(x, 1.6, z), rate: 1 });
    light(x, 1.8, z, '#ff9a2e', 10, 8);
  }
  for (const [x, z, yaw] of [
    [-20, -20, 0.8],
    [20, -20, -0.8],
    [-20, 10, Math.PI / 2],
    [20, 10, -Math.PI / 2],
  ]) {
    prop('city_street_lamp', x, z, yaw, 1.2);
    light(x * 0.92, 5.2, z * 0.92, '#ffae1a', 16, 16);
  }
  ambientFx.push({ kind: 'sparks', position: v(-18.4, 5.3, 9.2), rate: 0.5 });
  // Chłodne światło księżyca zza północnej hałdy i zielona poświata generatorów.
  light(-4.6, 1.6, -12.6, '#6dff4a', 6, 6);
  light(4.6, 1.6, -12.8, '#6dff4a', 6, 6);

  // --- Wraki starszych mechów Kurogane (cmentarzysko „braci” Złomiarza).
  prop('junk_mech_hulk_fallen', -11, 5.5, 0.7);
  ambientFx.push({ kind: 'sparks', position: v(-11, 1.4, 5.5), rate: 0.4 });
  // Klęczący olbrzym za północno-wschodnim murem, przodem do areny (sylwetka nad belami).
  prop('junk_mech_hulk_kneel', 26, -28, -Math.PI * 0.78, 2.1);
  light(22, 12, -24, '#ffae1a', 22, 18);
  ambientFx.push({ kind: 'sparks', position: v(26, 9, -27), rate: 0.5 });
  ambientFx.push({ kind: 'smoke', position: v(26, 7, -28), rate: 1 });

  // --- Skupiska w polu walki (osłony + punkty światła), pasy ruchu zostają wolne.
  for (const [x, z, yaw] of [
    [-7, 11, 0.4],
    [7.5, 2.5, -0.9],
    [-8, -3.5, 1.9],
    [9.5, 10.5, 2.6],
  ]) {
    prop(pick(crushedCars), x, z, yaw);
    prop(
      'junk_tire_pile',
      x + Math.cos(yaw) * 2.6,
      z - Math.sin(yaw) * 2.6,
      yaw + 1,
      0.55,
    );
    const [bx, bz] = [x - Math.cos(yaw) * 2.5, z + Math.sin(yaw) * 2.5];
    prop('ab_burn_barrel', bx, bz, rand(0, 3));
    ambientFx.push({
      kind: 'fire',
      position: v(bx, 1.0, bz),
      rate: 1,
      scale: 0.5,
    });
    light(bx, 1.7, bz, '#ff9a2e', 8, 7);
  }

  // --- Suwnica z elektromagnesem: belka nad areną, wrak spada na środek pola walki.
  const [mx, mz] = [5.4, -1.9];
  for (const x of [-24.4, 24.4])
    block(0.9, 21.4, 0.9, x, 10.7, mz, 'junk_rust_plate');
  block(49.7, 0.9, 0.9, 0, 21.3, mz, 'junk_rust_plate');
  for (const x of [-16, -8, 8, 16])
    block(0.3, 0.2, 0.3, x, 20.75, mz, 'neon_amber');
  decor.push({
    model: 'boss2_magnet',
    position: v(mx, 9.4, mz),
    yaw: 0,
    scale: 0.83,
  });
  light(mx, 7, mz + 1.6, '#ffae1a', 16, 12);
  // Słupki sterownicze: dźwignia magnesu przy wejściu i rozdzielnia przy żebrach.
  const post = (x, z) => {
    block(0.6, 2, 0.3, x, 1, z, 'junk_rust_plate');
    block(0.7, 0.1, 0.4, x, 2.05, z, 'neon_amber');
  };
  post(3.9, 16.4);
  post(-10.2, -6.4);
  // Baner złomowiska na wschodnim murze.
  for (const z of [-0.6, 5.4])
    block(0.3, 10.6, 0.3, 23.4, 5.3, z + 1.6, 'junk_rust_plate');
  block(0.16, 5, 7.5, 23.1, 8, 4, 'junk_rust_plate');
  decals.push({
    texture: 'boss2_banner',
    textureFolder: 'posters',
    surface: 'wall',
    position: v(23.01, 8, 4),
    yaw: r2(-Math.PI / 2),
    size: { w: 7.2, h: 4.8 },
    opacity: 1,
  });
  light(20.4, 8.4, 4, '#ffd2a0', 18, 11);

  // --- Gęsty drobny złom na ziemi (omija osłony, spawny i tor ostrzału w osi areny).
  // Robot pojawia się za żebrem. Zachowaj też przejazd za nim, wzdłuż muru.
  const botSpawn = { x: 8, z: -16 };
  const keepClear = [
    [botSpawn.x, botSpawn.z, 1.5],
    [0, 18, 3],
    [0, -9, 4.5],
    [mx, mz, 2.6],
    [3.9, 17.4, 1.2],
    [-10.2, -5.4, 1.2],
    ...[
      [-17, -2],
      [17, -6],
      [-17, 8],
      [16, 8],
      [-7, -16],
      [7, -18],
    ].map(([x, z]) => [x, z, 2]),
  ];
  const solid = () =>
    blocks
      .filter((b) => b.position.y - b.size.y / 2 < 0.05 && b.size.x < 30)
      .map((b) => {
        const yaw = b.rotation?.y ?? 0;
        const c = Math.abs(Math.cos(yaw)),
          sn = Math.abs(Math.sin(yaw));
        const hx = (b.size.x * c + b.size.z * sn) / 2;
        const hz = (b.size.x * sn + b.size.z * c) / 2;
        return [
          b.position.x - hx,
          b.position.x + hx,
          b.position.z - hz,
          b.position.z + hz,
        ];
      });
  const free = (x, z, r) =>
    Math.abs(x) < HALF - 1.5 - r &&
    Math.abs(z) < HALF - 1.5 - r &&
    keepClear.every(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) > cr + r) &&
    solid().every(
      ([a, b, c, d]) => x + r < a || x - r > b || z + r < c || z - r > d,
    );
  const scatter = (count, r, place) => {
    for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
      const x = rand(-HALF + 2, HALF - 2),
        z = rand(-HALF + 2, HALF - 2);
      if (!free(x, z, r)) continue;
      place(x, z);
      i++;
    }
  };
  // Rozrzucone pakiety aut i małe sterty opon (modele, bez płaskich płyt).
  scatter(5, 2.2, (x, z) => prop(pick(crushedCars), x, z, rand(0, 6.28)));
  scatter(6, 1.0, (x, z) => prop('junk_tire_pile', x, z, rand(0, 6.28), 0.45));
  scatter(6, 0.8, (x, z) => {
    const yaw = rand(0, 3);
    // Podstawy wież oświetleniowych w narożnikach muszą zostać wolne.
    if (Math.hypot(Math.abs(x) - 19, Math.abs(z) - 19) > 1.5)
      prop('city_trash_bags', x, z, yaw, 1, 0, false);
  });
  scatter(5, 1.2, (x, z) =>
    prop('ab_cardboard_scatter', x, z, rand(0, 3), 1, 0, false),
  );
  const sheets = [];
  scatter(5, 1.3, (x, z) => {
    sheets.push([x, z]);
    prop('ab_roof_sheet_fallen', x, z, rand(0, 3), 1, 0, false);
  });
  scatter(4, 0.7, (x, z) => prop('ab_shopping_cart', x, z, rand(0, 3)));
  scatter(4, 0.8, (x, z) => prop('ab_crate_broken', x, z, rand(0, 3)));
  scatter(4, 1.7, (x, z) => prop('junk_scrap_heap_small', x, z, rand(0, 6.28)));
  scatter(3, 2.2, (x, z) => prop(pick(crushedCars), x, z, rand(0, 6.28)));
  scatter(6, 0.4, (x, z) => {
    const yaw = rand(0, 3);
    // Pachołek nie przebija leżącej blachy.
    if (sheets.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 1.8))
      prop('city_traffic_cone', x, z, yaw, 1, 0, false);
  });
  scatter(4, 0.5, (x, z) => prop('ab_burn_barrel', x, z, rand(0, 3)));

  // --- Stalowa rama trzymająca mur z bel: słupy co ~6 m, belka ściągająca, lampka na co drugim słupie.
  const face = HALF - 0.05;
  const frame = (axis, sign, from, to) => {
    const posts = [];
    for (
      let t = from;
      t <= to + 0.01;
      t += (to - from) / Math.max(1, Math.round((to - from) / 6))
    )
      posts.push(t);
    posts.forEach((t, k) => {
      const [x, z] = axis === 'x' ? [t, sign * face] : [sign * face, t];
      block(0.3, 5.2, 0.3, x, 2.6, z, 'junk_rust_plate');
      if (k % 2 === 0) {
        block(0.4, 0.14, 0.4, x, 5.27, z, 'neon_amber');
      }
    });
    const len = to - from;
    const mid = (from + to) / 2;
    for (const y of [1.5, 3.6]) {
      const [x, z] =
        axis === 'x'
          ? [mid, sign * (face - 0.05)]
          : [sign * (face - 0.05), mid];
      const [sx, sz] = axis === 'x' ? [len, 0.12] : [0.12, len];
      block(sx, 0.38, sz, x, y, z, 'container_graphite');
    }
  };
  frame('x', -1, -HALF + 1, HALF - 1);
  frame('z', -1, -HALF + 1, HALF - 1);
  frame('z', 1, -HALF + 1, HALF - 1);
  frame('x', 1, -HALF + 1, -3);
  frame('x', 1, 3, HALF - 1);

  // --- Pas przy murze: rzadki szereg złomu u stóp bel, żeby brzeg areny nie był pusty.
  const edge = HALF - 2.4;
  for (let t = -HALF + 4; t <= HALF - 4; t += rand(3.2, 4.6))
    for (const [x, z] of [
      [t, -edge],
      [-edge, t],
      [edge, t],
      [t, edge],
    ]) {
      if (!free(x, z, 1.1) || rng() < 0.25) continue;
      const roll = rng();
      if (roll < 0.35)
        prop('junk_tire_pile', x, z, rand(0, 6.28), r2(rand(0.5, 0.7)));
      else if (roll < 0.65)
        prop('junk_scrap_heap_small', x, z, rand(0, 6.28), r2(rand(0.6, 0.8)));
      else prop(pick(baleModels), x, z, rand(0, 6.28), r2(rand(0.75, 0.95)));
    }
  // Światła robocze na koronie muru: wydobywają bele z mroku od góry.
  for (const [x, z] of [
    [-16, -21.5],
    [0, -21.8],
    [16, -21.5],
    [-21.5, -8],
    [-21.5, 10],
    [21.5, -6],
    [21.5, 10],
    [-14, 21.5],
    [14, 21.5],
  ])
    light(x, 6.2, z, '#ffd2a0', 12, 11);

  // --- Wieża z wraków przy zachodnim murze (punkt orientacyjny).
  prop('junk_car_stack', -20.6, -9, Math.PI / 2);
  decor.push({
    model: 'junk_car_stack',
    position: v(-20.6, 2.17, -9.1),
    yaw: r2(Math.PI / 2 + 0.12),
  });
  block(2.8, 4.4, 4.7, -20.55, 2.2, -9, undefined, { visible: false });

  // --- Kolorowe stosy kontenerów za murem (barwa i sylwetka tła).
  const containerMats = [
    'container_ochre',
    'container_olive',
    'container_navy',
    'container_graphite',
  ];
  for (const [x, z, yaw, n] of [
    [-27, -14, Math.PI / 2, 3],
    [-27, 4, Math.PI / 2 + 0.1, 2],
    [27, -2, Math.PI / 2, 3],
    [27, 14, Math.PI / 2 - 0.08, 2],
    [-15.5, -27, 0.05, 2],
    [15.5, -27, -0.06, 3],
  ])
    for (let l = 0; l < n; l++)
      block(
        6.1,
        2.6,
        2.44,
        x + rand(-0.3, 0.3),
        1.3 + l * 2.6,
        z + rand(-0.3, 0.3),
        containerMats[Math.floor(rng() * 4)],
        {
          rotation: v(0, yaw + rand(-0.05, 0.05), 0),
        },
      );

  // --- Dźwig wieżowy w tle (sylwetka nad złomowiskiem) z kolizją masztu.
  decor.push({
    model: 'build_tower_crane',
    position: v(31, 0, -33),
    yaw: r2(-Math.PI * 0.8),
    scale: 0.5,
  });
  block(3.2, 30, 3.2, 31, 15, -33, undefined, { visible: false });
  light(31, 31, -33, '#ffae1a', 14, 30);

  // --- Wieże oświetleniowe w narożnikach (główne światło pola walki).
  for (const [x, z] of [
    [-19, -19],
    [19, -19],
    [-19, 19],
    [19, 19],
  ]) {
    prop('port_light_tower', x, z, Math.atan2(-x, -z), 0.6);
    light(x * 0.85, 11, z * 0.85, '#cfdcff', 30, 34);
  }
  // Rozproszone ciepłe światło nad środkiem (bez widocznych opraw).
  for (const [x, z] of [
    [-6, 2],
    [7, -3],
    [0, 11],
  ])
    light(x, 8.4, z, '#ffd9a0', 16, 13);
  // Chłodny kontur muru i bossa od tyłu: bryły odcinają się od nieba.
  for (const [x, z] of [
    [-27, -4],
    [27, -4],
    [-27, 14],
    [27, 14],
  ])
    light(x, 9, z, '#3d7bff', 18, 22);
  // Punktowe światło na dużych stosach i wrakach (czytelne bryły zamiast czarnych plam).
  light(-12.5, 4, -6.5, '#cfdcff', 12, 9);
  light(-17.2, 5, -9, '#ffae1a', 12, 9);
  // Chłodny zalew muru od środka areny, na wysokości bel.
  for (const [x, z] of [
    [-18, -2],
    [-18, 12],
    [18, -2],
    [18, 12],
    [-8, 18.5],
    [8, 18.5],
  ])
    light(x, 4.5, z, '#9fb4ff', 14, 10);

  // Podświetlenie muru z bel od dołu (sodowe kinkiety na palach), żeby ściana nie ginęła w mroku.
  for (const [x, z] of [
    [-12, -20.6],
    [12, -20.6],
    [-20.6, 4],
    [-20.6, 16],
    [20.6, -12],
    [20.6, 2],
    [20.6, 15],
    [-10, 20.6],
    [10, 20.6],
  ]) {
    block(0.15, 1.6, 0.15, x, 0.8, z, 'junk_rust_plate');
    block(0.45, 0.2, 0.3, x, 1.7, z, 'light_white');
    light(x, 1.9, z, '#ffb45c', 15, 12);
  }

  // --- Regały z częściami przy murze, tam gdzie zostało miejsce.
  const parts = { w: 3.1, d: 0.5, at: HALF - 0.28 };
  const racks = [];
  for (const [axis, sign] of [
    ['x', 1],
    ['z', -1],
    ['z', 1],
    ['x', -1],
  ])
    for (let t = -17.5; t <= 17.5; t += 0.5) {
      const [x, z] = axis === 'x' ? [t, sign * parts.at] : [sign * parts.at, t];
      const ax = axis === 'x' ? parts.w / 2 : parts.d;
      const az = axis === 'x' ? parts.d : parts.w / 2;
      if (racks.some(([a, b]) => Math.hypot(a - x, b - z) < 11)) continue;
      const blocked = blocks.some((b) => {
        if (b.position.y - b.size.y / 2 > 3 || b.size.x > 30) return false;
        const p = b.position;
        // Rama i bele muru są za regałem.
        if (Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF - 0.2) return false;
        const h = Math.hypot(b.size.x, b.size.z) / 2;
        return Math.abs(p.x - x) < ax + h && Math.abs(p.z - z) < az + h;
      });
      if (blocked || (axis === 'x' && sign > 0 && Math.abs(t) < 5.5)) continue;
      racks.push([x, z]);
      prop(
        'boss2_wall_parts',
        x,
        z,
        axis === 'x' ? (sign > 0 ? Math.PI : 0) : (-sign * Math.PI) / 2,
      );
    }
  if (process.env.MAP_DEBUG) console.log('regały', racks.length);

  // --- Neonowe akcenty: pasy na prasie, belce doku i budce złomiarza.
  block(2.6, 0.08, 0.08, -15, 2.5, 14.15, 'neon_green');
  light(-15, 2.3, 13.6, '#6dff4a', 7, 7);

  // --- Naklejki: olej, kałuże, sadza, rdza.
  const floorDecal = (texture, x, z, w, h, opacity = 0.75) =>
    decals.push({
      texture,
      position: v(x, 0.015, z),
      size: { w, h },
      yaw: r2(rand(0, Math.PI)),
      surface: 'floor',
      opacity,
    });
  for (let i = 0; i < 24; i++)
    floorDecal(
      'oil_stain',
      rand(-17, 17),
      rand(-17, 17),
      rand(2, 4),
      rand(2, 4),
      0.8,
    );
  for (let i = 0; i < 30; i++)
    floorDecal(
      i % 2 ? 'puddle1' : 'puddle2',
      rand(-19, 19),
      rand(-18, 19),
      rand(3, 7),
      rand(2.5, 5),
      0.9,
    );
  for (let i = 0; i < 6; i++)
    floorDecal(
      'ab_soot_scorch',
      rand(-18, 18),
      rand(-18, 18),
      rand(2, 4),
      rand(2, 4),
      0.6,
    );
  floorDecal('ab_soot_scorch', -6.4, -5.8, 3, 3, 0.7);
  floorDecal('ab_soot_scorch', 8, 6, 3, 3, 0.7);
  floorDecal('crack_floor', 0, -6, 5, 5, 0.5);
  for (let i = 0; i < 12; i++)
    floorDecal(
      'ab_glass_shards',
      rand(-18, 18),
      rand(-18, 18),
      rand(1, 2),
      rand(1, 2),
      0.8,
    );
  for (let i = 0; i < 6; i++)
    floorDecal(
      'ab_ash_circle',
      rand(-18, 18),
      rand(-18, 18),
      rand(2, 3),
      rand(2, 3),
      0.6,
    );
  // Koleiny po przeładowarce i wózkach: długie ślady opon przez arenę.
  for (const [x, z, yaw, len] of [
    [-6, 4, 0.15, 16],
    [6, 2, -0.2, 18],
    [0, 14, 1.5, 20],
    [-12, -2, 0.9, 12],
    [12, 9, 2.3, 12],
  ])
    decals.push({
      texture: 'tire_marks',
      position: v(x, 0.016, z),
      size: { w: 2.2, h: len },
      yaw: r2(yaw),
      surface: 'floor',
      opacity: 0.85,
    });
  // Stalowe płyty drogowe i resztki betonu wyłożone w błocie (różnicują podłoże, płasko pod stopami).
  for (const [x, z, yaw, w, d, mat] of [
    [-3, 13, 0.1, 3, 6, 'junk_rust_plate'],
    [3.4, 12.5, -0.06, 3, 6, 'junk_rust_plate'],
    [-14, -3, 0.5, 4, 5, 'concrete_raw_cast'],
    [14, -3, -0.3, 3.5, 5, 'concrete_raw_cast'],
    [-9, 16, 1.2, 3, 4, 'junk_rust_plate'],
    [11, 16, 0.3, 4, 3, 'concrete_raw_cast'],
    [-2, 1, 0.8, 3, 3, 'junk_rust_plate'],
  ])
    block(w, 0.05, d, x, 0.025, z, mat, { rotation: v(0, yaw, 0) });
  // Betonowa płyta przed dokiem z żółtymi liniami: przejście z błota do stanowiska mecha.
  block(9, 0.06, 9, 0, 0.03, -8.5, 'concrete_raw_cast');
  for (const x of [-3.6, 3.6])
    decals.push({
      texture: 'floor_lane_line',
      position: v(x, 0.065, -8.5),
      size: { w: 0.5, h: 8.4 },
      yaw: 0,
      surface: 'floor',
      opacity: 0.8,
    });
  ambientFx.push({ kind: 'steam', position: v(-3, 0.05, 12), rate: 3 });
  ambientFx.push({ kind: 'drip', position: v(13, 4.4, -12.5), rate: 2 });

  return {
    id: 'boss2',
    name: 'Cmentarz Kolosa — Złomowisko Kurogane Arms',
    type: 'boss',
    theme: 'scrapyard',
    doorLook: 'shutter',
    weather: 'rain',
    bossEnemy: 'scrapMech',
    playerSpawn: v(0, 0, 18),
    blocks,
    decor,
    lights,
    decals,
    ambientFx,
    signs,
    rainShelters,
    spawnPoints: [
      { x: -17, z: -2 },
      { x: 17, z: -6 },
      { x: -17, z: 8 },
      { x: 16, z: 8 },
      { x: -7, z: -16 },
      botSpawn,
    ],
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: v(0, 1.5, HALF + 1),
        size: v(4, 3, 1),
      },
    ],
    props: [{ kind: 'bossSpawn', position: v(0, 0, -9) }],
    mechanisms: [
      {
        id: 'magnet-drop',
        prompt: 'magnetDrop',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: v(3.9, 1.35, 16.56),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: v(mx, 7.1, mz),
            to: v(mx, 0.81, mz),
            size: v(3.6, 1.5, 1.9),
            model: 'boss2_wreck',
            shockM: 4,
          },
        ],
      },
      {
        id: 'rib-current',
        prompt: 'ribCurrent',
        mode: 'repeat',
        holdS: 4,
        cooldownS: 28,
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: v(-10.2, 1.35, -6.24),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: v(RX, 1, RZ),
            size: v(13, 2, 8),
            durationS: 4,
          },
        ],
      },
    ],
    director: {
      attackTokens: 3,
      shotTokens: 3,
      maxHoldS: 4,
      reassignS: 1,
      probeHeightM: 0.5,
      slots: {
        melee: { count: 8, offsetDeg: 0 },
        shot: { count: 6, offsetDeg: 30 },
      },
    },
    maxAlive: 16,
    minSpawnDistance: 5,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeJson(
    fileURLToPath(
      new URL('../../../src/data/rooms/boss2.json', import.meta.url),
    ),
    generate(),
  );
