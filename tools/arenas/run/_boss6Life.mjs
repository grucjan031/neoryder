// Mechanizmy jaskini Twina (boss6): stalaktyty do zestrzelenia, prąd w kałuży i agregat obozu.
import { ceilingY } from './_boss6Cave.mjs';
import { CRACK } from './_boss6Layout.mjs';

/** Stalaktyty z kryształami nad polem walki: [x, z, obrót w ćwiartkach]. Po upadku zostają jako osłony. */
export const DROPS = [
  [-5.8, -5.6, 0],
  [5.8, 0.8, 1],
  [-4.6, 4.2, 2],
];
/** Wysokość modelu `cave_stalactite_drop` i jak głęboko tkwi w sklepieniu. */
const DROP_H = 4.2;
const ROOT = 0.35;
/** Jak głęboko czubek wbija się w dno po upadku. */
const SINK = 0.9;

export function life({ v, local }) {
  /** Przełącznik na froncie urządzenia (front modelu = +Z) stojącego w (x, z) pod kątem yaw. */
  const on = (look, x, y, z, yaw, lx, lz) => {
    const [sx, sz] = local(x, z, yaw, lx, lz);
    return { kind: 'switch', look, position: v(sx, y, sz), yaw };
  };
  return [
    ...DROPS.map(([x, z, quarter], i) => {
      const top = ceilingY(x, z) + ROOT - DROP_H / 2;
      return {
        id: `stalactite-${i + 1}`,
        prompt: 'dropLoad',
        mode: 'once',
        delayS: 0.7,
        // Cel wystaje poza bryłę stalaktytu: pocisk trafia najpierw w niego.
        triggers: [
          {
            kind: 'target',
            position: v(x, top - 0.2, z),
            size: v(2.3, DROP_H, 2.3),
            health: 12,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: v(x, top, z),
            to: v(x, DROP_H / 2 - SINK, z),
            size: v(1.6, DROP_H, 1.6),
            yaw: (quarter * Math.PI) / 2,
            model: 'cave_stalactite_drop',
            shockM: 4,
          },
        ],
      };
    }),
    {
      id: 'pool-shock',
      prompt: 'pool',
      mode: 'repeat',
      delayS: 1.1,
      cooldownS: 24,
      triggers: [
        on('lever', 4.4, 0.92, -13.0, 0.45, 0, 0.13),
        on('lever', 16.2, 0.92, 3.4, -1.0, 0, 0.13),
      ],
      effects: [
        {
          kind: 'zone',
          element: 'electric',
          position: v(CRACK.x, 1.1, CRACK.z),
          size: v(7.6, 2.2, 6.4),
          durationS: 4,
        },
      ],
    },
    {
      id: 'camp-generator',
      prompt: 'generator',
      mode: 'repeat',
      holdS: 6,
      cooldownS: 30,
      triggers: [on('breaker', 6.6, 0.95, -15.4, -0.55, 0.05, 0.51)],
      effects: [
        {
          kind: 'lights',
          area: { x0: -24, x1: 24, z0: -21, z1: 21 },
          stun: true,
        },
      ],
    },
  ];
}
