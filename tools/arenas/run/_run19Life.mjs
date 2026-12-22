// Mechanizmy biosfery Eden-7 (run19): instalacje ogrodu użyte jako broń.
import { vec } from './_runKit.mjs';

const PI = Math.PI;
const at = (deg, r, look) => {
  const a = (deg * PI) / 180;
  return {
    x: +(Math.sin(a) * r).toFixed(3),
    z: +(Math.cos(a) * r).toFixed(3),
    yaw: look > r ? a : a + PI,
  };
};
/** Szafki 1,2 × 1,56 m przodem do ścieżki: pompa jeziora, zraszacze, lampy wzrostowe. */
export const PUMPS = [
  at(44, 14.4, 17),
  at(-90, 29.2, 26),
  at(112, 14.6, 17),
  at(20, 28.9, 26),
  at(166, 15.4, 17),
];

/** Przełącznik na panelu szafki (płaszczyzna 0,25 m przed jej środkiem). */
const onPump = (look, { x, z, yaw }) => ({
  kind: 'switch',
  look,
  position: vec(
    +(x + Math.sin(yaw) * 0.25).toFixed(3),
    1.08,
    +(z + Math.cos(yaw) * 0.25).toFixed(3),
  ),
  yaw,
});

export function life(k) {
  const [lake, mist, lakeNorth, lamps, winch] = PUMPS;
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'lake-pump',
        prompt: 'lakePump',
        mode: 'repeat',
        delayS: 1,
        cooldownS: 24,
        triggers: [onPump('breaker', lake), onPump('breaker', lakeNorth)],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, 0.8, -3.5),
            size: vec(21, 1.6, 15),
            durationS: 5,
          },
        ],
      },
      {
        id: 'cooling-mist',
        prompt: 'mist',
        mode: 'repeat',
        delayS: 0.7,
        cooldownS: 22,
        triggers: [onPump('valve', mist)],
        effects: [
          {
            kind: 'zone',
            element: 'frost',
            position: vec(-24, 1.3, 0),
            size: vec(8, 2.6, 18),
            durationS: 7,
          },
        ],
      },
      {
        id: 'night-cycle',
        prompt: 'nightOn',
        promptOn: 'nightOff',
        mode: 'toggle',
        triggers: [onPump('lever', lamps)],
        effects: [
          {
            kind: 'lights',
            area: { x0: -34, x1: 34, z0: -30, z1: 30 },
            stun: true,
          },
        ],
      },
      {
        id: 'hanging-garden',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [onPump('lever', winch)],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(0, 8.5, -22),
            to: vec(0, 1, -22),
            size: vec(3, 2, 3),
            model: 'bio_hanging_garden',
            ropeTopY: 31,
            shockM: 4.5,
          },
        ],
      },
    ],
  });
}
