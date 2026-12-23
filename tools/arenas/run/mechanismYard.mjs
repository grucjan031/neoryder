// Poligon elementów interaktywnych (docs/systems/mechanisms.md): każdy typ wyzwalacza i efektu.
// node tools/arenas/run/mechanismYard.mjs → ?scene=room-test&room=mechanismYard&debug=1
import { createArena, vec } from '../lib/arena.mjs';

const H = 16;
const arena = createArena({
  id: 'mechanismYard',
  name: 'Poligon mechanizmów',
  bounds: { minX: -H, maxX: H, minZ: -H, maxZ: H },
});
const box = (x, y, z, w, h, d, material = 'concrete', extra = {}) =>
  arena.block({
    position: vec(x, y, z),
    size: vec(w, h, d),
    material,
    ...extra,
  });

box(0, -0.5, 0, 2 * H, 1, 2 * H, 'paving', { walkable: true });
for (const s of [-1, 1]) {
  box(s * (H - 0.5), 2.5, 0, 1, 5, 2 * H);
  box(0, 2.5, s * (H - 0.5), 2 * H, 5, 1);
}
// Podest z platformą i schowek za roletą.
box(-11, 1.5, -11, 8, 3, 8, 'metal', { walkable: true });
box(8, 1.75, -9.5, 0.4, 3.5, 11, 'corrugated');
box(9.2, 1.75, -4.2, 2, 3.5, 0.4, 'corrugated');
box(14, 1.75, -4.2, 2, 3.5, 0.4, 'corrugated');
// Słupki przełączników.
const post = (x, z) => box(x, 0.9, z, 0.5, 1.8, 0.3, 'metal');
for (const x of [-8, -4, 0, 4]) post(x, 9);

arena.roomMeta({
  playerSpawn: vec(0, 0, 13),
  minSpawnDistance: 6,
  doors: [
    {
      id: 'entry',
      role: 'entry',
      position: vec(0, 1.5, H - 1.3),
      size: vec(3, 3, 0.4),
    },
    {
      id: 'exit',
      role: 'exit',
      position: vec(0, 1.5, -H + 1.3),
      size: vec(3, 3, 0.4),
    },
  ],
  hazards: [
    {
      kind: 'laser_gate',
      id: 'yard-laser',
      from: vec(8, 1, 11),
      to: vec(13, 1, 11),
      cycle: { onS: 30, offS: 0.1 },
    },
    { kind: 'explosive_barrel', id: 'yard-barrel', position: vec(5, 0, -8) },
  ],
  mechanisms: [
    {
      id: 'crane',
      prompt: 'dropLoad',
      mode: 'once',
      triggers: [
        {
          kind: 'switch',
          look: 'lever',
          position: vec(-8, 1.35, 9.15),
          yaw: 0,
        },
      ],
      effects: [
        {
          kind: 'mover',
          motion: 'drop',
          from: vec(-8, 7, 1),
          to: vec(-8, 1.3, 1),
          size: vec(6, 2.6, 2.4),
          model: 'port_container_20_navy',
          material: 'container_navy',
          ropeTopY: 14,
        },
      ],
    },
    {
      id: 'steam',
      prompt: 'steam',
      mode: 'repeat',
      cooldownS: 6,
      triggers: [
        { kind: 'switch', look: 'valve', position: vec(-4, 1.3, 9.15), yaw: 0 },
      ],
      effects: [
        {
          kind: 'zone',
          element: 'steam',
          position: vec(-1.5, 1, 1),
          size: vec(4, 2, 4),
        },
      ],
    },
    {
      id: 'lights',
      prompt: 'lightsOff',
      promptOn: 'lightsOn',
      mode: 'toggle',
      triggers: [
        {
          kind: 'switch',
          look: 'breaker',
          position: vec(0, 1.3, 9.15),
          yaw: 0,
        },
      ],
      effects: [
        { kind: 'lights', area: { x0: -H, x1: H, z0: -H, z1: 6 } },
        { kind: 'hazards', ids: ['yard-laser'], action: 'off' },
      ],
    },
    {
      id: 'shutter',
      prompt: 'openShutter',
      promptOn: 'closeShutter',
      mode: 'toggle',
      triggers: [
        {
          kind: 'switch',
          look: 'button',
          position: vec(4, 1.35, 9.15),
          yaw: 0,
        },
        {
          kind: 'switch',
          look: 'button',
          position: vec(14, 1.35, -3.98),
          yaw: 0,
        },
      ],
      effects: [
        {
          kind: 'mover',
          from: vec(11.6, 1.5, -4.2),
          to: vec(11.6, 4.6, -4.2),
          size: vec(2.8, 3, 0.16),
          material: 'corrugated',
        },
      ],
    },
    {
      id: 'platform',
      prompt: 'platform',
      mode: 'repeat',
      holdS: 4,
      cooldownS: 1,
      triggers: [
        {
          kind: 'switch',
          look: 'button',
          position: vec(-7.5, 1.35, -6.98),
          yaw: 0,
        },
        {
          kind: 'switch',
          look: 'button',
          position: vec(-14, 4.3, -7.32),
          yaw: Math.PI,
        },
      ],
      effects: [
        {
          kind: 'mover',
          from: vec(-11, 0.1, -5.7),
          to: vec(-11, 2.9, -5.7),
          size: vec(2.4, 0.2, 2.4),
          material: 'tread_plate',
        },
      ],
    },
    {
      id: 'tank',
      prompt: 'detonate',
      mode: 'once',
      delayS: 0.3,
      triggers: [
        {
          kind: 'target',
          position: vec(10, 0.6, 4),
          size: vec(1.2, 1.2, 1.2),
          model: 'city_generator',
        },
      ],
      effects: [
        { kind: 'blast', position: vec(10, 0.6, 4) },
        {
          kind: 'zone',
          element: 'fire',
          position: vec(10, 1, 4),
          size: vec(4, 2, 4),
          durationS: 6,
        },
        { kind: 'hazards', ids: ['yard-barrel'], action: 'detonate' },
      ],
    },
    {
      id: 'stash',
      prompt: 'search',
      mode: 'once',
      triggers: [
        {
          kind: 'switch',
          look: 'none',
          position: vec(11.5, 0.6, -13),
          yaw: 0,
          size: vec(1, 1, 1),
        },
      ],
      effects: [{ kind: 'supply', heal: true, energy: true }],
    },
    {
      id: 'jukebox',
      prompt: 'jukebox',
      promptOn: 'jukeboxOff',
      mode: 'toggle',
      triggers: [
        {
          kind: 'switch',
          look: 'none',
          position: vec(14.6, 1, 9),
          yaw: -Math.PI / 2,
          size: vec(0.9, 2, 1.2),
        },
      ],
      effects: [
        { kind: 'cue', cue: 'jukebox', position: vec(14.6, 1, 9), loop: true },
      ],
    },
  ],
});
box(-14, 3.9, -7.15, 0.5, 1.8, 0.3, 'metal');
box(11.5, 0.6, -13, 1, 1.2, 1, 'metal', { visible: false });
box(14.6, 1, 9, 0.8, 2, 0.9, 'metal', { visible: false });
arena.decor('city_crates', vec(11.5, 0, -13));
arena.decor('city_vending', vec(14.6, 0, 9), -Math.PI / 2);
for (const [x, z] of [
  [-9, 3],
  [9, 3],
  [-9, -9],
  [11, -9],
  [0, 11],
  [0, -6],
])
  arena.light(vec(x, 4.6, z), '#fff1d6', 40, 15);
for (const [x, z] of [
  [-3, -9],
  [3, -5],
  [12, 0],
  [-13, 5],
  [-4, -5],
])
  arena.spawn({ x, z });
arena
  .point('A', vec(0, 0, 5))
  .point('B', vec(4, 0, -6))
  .point('C', vec(12, 0, 8));
arena.write('src/data/rooms/mechanismYard.json');
