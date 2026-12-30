import { finishRun } from './_finishRuns.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fitBodies } from './_fitBodies.mjs';
import { snapToWalls } from './_snapWalls.mjs';
import { createCtx, furnish, reach, ZONES } from './_run10Zones.mjs';
import { dims } from './_run10Kit.mjs';
import { CRANE, dress, shots } from './_run10Dress.mjs';
export { shots } from './_run10Dress.mjs';

/** Spawny: [x, z, y]; ≥ 2 na strefę, zasłonięte od startu i bramy wejściowej. */
const SPAWNS = [
  [-21.25, 23.35],
  [21, 29.3],
  [-22.75, 22],
  [-28.15, 16.95],
  [-17.75, -1.15],
  [-24.6, 8.5],
  [-23.85, -7.3],
  [-4.75, -1.5],
  [21.05, 9.7],
  [22.6, 7.2],
  [17.3, -15.25],
  [5, -23.2],
  [-5.05, -4.05],
  [-3.9, 3.05],
  [-20, -30],
  [-18.25, -34.75, 4.2],
  [10.75, -30],
  [22.85, -35.5],
];

export default function generate() {
  const k = createRunRoom({
    id: 'run10',
    name: 'Opuszczona hala „Skład 7”',
    theme: 'mothDepot',
    weather: 'abandonedHall',
    bounds: R(-30, 30, -42, 42),
    startX: 0,
    exitX: 14,
  });
  const c = createCtx(k);
  // Punkty kamer zrzutów i start gracza zostają wolne od rekwizytów (promień 3 m).
  c.avoid = [...shots.map((s) => [s.x, s.z]), [5, 39.5]];
  furnish(c);
  k.arena.mapGeometry((blocks, decor) => {
    // Odsunięcie od końca leżącego regału po rozstawieniu pozostałych osłon.
    const crate = blocks.find(
      (b) =>
        b.model === 'city_crates' &&
        b.position.x === -17.9 &&
        b.position.z === -11.7,
    );
    if (!crate) throw new Error('Brak skrzyni przy słupie B2.');
    // Wysoki stos tworzył pomost z rampy na kolejne cztery przewrócone regały.
    crate.model = 'ab_crate_broken';
    const { w, h, d } = dims(crate.model);
    crate.size = vec(w, h, d);
    crate.position = vec(-18.8, h / 2, -11.75);
    // Otwórz drogę do obu końców szczeliny między kontenerem a wschodnią rampą.
    for (const b of blocks)
      if (
        b.model === 'ab_crate_broken' &&
        b.position.x === 25.5 &&
        [31.5, 37.5].includes(b.position.z)
      )
        b.position.x = 24.75;
    // Dojście wrogów do podestu na wraku od południa.
    const approach = (b) =>
      b.model === 'ab_shopping_cart' &&
      b.position.x < -26 &&
      b.position.z > 0 &&
      b.position.z < 2;
    // Blacha i skrzynia zamykały studnię między leżącym regałem a słupem B3.
    const well = (b) =>
      /^(ab_roof_sheet_fallen|city_crates)$/.test(b.model ?? '') &&
      Math.hypot(b.position.x + 10, b.position.z + 14.4) < 1.6;
    // Wózek stał w miejscu, na które spada ładunek suwnicy.
    for (const b of blocks)
      if (
        b.model === 'ab_shopping_cart' &&
        Math.hypot(b.position.x - 10, b.position.z - 17) < 2
      )
        b.position.z = 19.4;
    // Blacha zagradzała koniec leżącego regału: gracz się tam mieścił, wrogowie nie.
    for (const b of blocks)
      if (
        b.model === 'ab_roof_sheet_fallen' &&
        Math.hypot(b.position.x + 19.16, b.position.z - 9.65) < 0.5
      )
        b.position.z += 1.5;
    return { blocks: blocks.filter((b) => !well(b) && !approach(b)), decor };
  });
  // Brama wyjścia: gruz nie zwęża przejścia.
  k.arena.mapGeometry((blocks, decor) => ({
    blocks: blocks.filter(
      (b) =>
        !b.model?.startsWith('ab_debris') ||
        Math.abs(b.position.x - 14) > 3.4 ||
        b.position.z > -38,
    ),
    decor,
  }));
  const stats = dress(c);
  const { seen } = reach(c);
  const cellOk = (x, z, y) =>
    y !== 0 || seen[Math.floor(z + 42) * 60 + Math.floor(x + 30)] === 1;
  for (const [x0, z0, y = 0] of SPAWNS) {
    // Najbliższe wolne miejsce (spirala co 0,5 m) w promieniu 5 m od zamierzonego punktu.
    let spot;
    for (let r = 0; r <= 5 && !spot; r += 0.5)
      for (let a = 0; a < Math.max(1, Math.round(r * 8)) && !spot; a++) {
        const t = (a / Math.max(1, Math.round(r * 8))) * Math.PI * 2;
        const x = +(x0 + r * Math.cos(t)).toFixed(2),
          z = +(z0 + r * Math.sin(t)).toFixed(2);
        if (c.p.free(x, z, y, 0.55) && cellOk(x, z, y)) spot = [x, z];
      }
    if (!spot) throw Error('Brak miejsca na spawn ' + [x0, z0, y]);
    k.arena.floorSpawn(vec(spot[0], y, spot[1]));
  }
  k.arena.roomMeta({
    playerSpawn: vec(5, 0, 39.5),
    doors: [
      ['entry', 0, 41.5],
      ['exit', 14, -41.5],
    ].map(([role, x, z]) => ({
      id: role,
      role,
      position: vec(x, 1.5, z),
      size: vec(4, 3, 1),
    })),
  });
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    {
      id: 'forklift-fuel',
      kind: 'explosive_barrel',
      position: { x: 7.25, y: 0, z: 22.5 },
    },
    {
      id: 'container-fuel',
      kind: 'explosive_barrel',
      position: { x: -6.5, y: 0, z: -26.25 },
    },
    {
      id: 'office-rack-arc',
      kind: 'electric_field',
      position: { x: -26.75, y: 5.2, z: -37.6 },
      size: { x: 2.2, y: 2, z: 2.2 },
      cycle: { onS: 2.8, offS: 2.4 },
    },
  );
  k.arena.roomMeta({
    mechanisms: [
      {
        // Dźwignia na słupie zwalnia hak suwnicy nad przejściem z doków do niskiego składu.
        id: 'crane-hook',
        prompt: 'craneHook',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(9.77, 1.5, 24.36),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(CRANE.x, 5.9, CRANE.z),
            to: vec(CRANE.x, 1.18, CRANE.z),
            size: vec(3, 2.35, 1.83),
            model: 'run10_load',
            ropeTopY: 8.1,
            shockM: 3.6,
          },
        ],
      },
      {
        // Prąd z agregatu obozu w skrzydła ze złomu: iskry sypią się na całe obozowisko.
        id: 'wake-moth',
        prompt: 'wakeMoth',
        mode: 'repeat',
        holdS: 4,
        cooldownS: 28,
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(-0.23, 1.5, 12.36),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, 1.2, 5),
            size: vec(11, 2.4, 6.5),
            durationS: 4,
          },
        ],
      },
      {
        // Szafka kierownika na antresoli.
        id: 'manager-stash',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(-28.55, 5.3, -37.3),
            yaw: Math.PI / 2,
            size: vec(0.9, 1.4, 0.4),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
  snapToWalls(k);
  fitBodies(k, { include: ['off_office_chair'] });
  k.finish({
    points: [
      ['A', 0, 0, 3],
      ['B', -15, 0, -10],
      ['C', 21, 0, -33],
    ],
    zones: ZONES.map(([name, , rect, kind]) => [name, rect, kind]),
    maxAlive: 10,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 24 },
  });
  k.arena.arenaMeta({
    batchCellM: 40,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  k.stats = stats;
  finishRun(k.arena, 'run10');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run10.json', import.meta.url),
    ),
  );
