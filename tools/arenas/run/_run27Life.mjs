// Mechanizmy siedziby Kręgu Echa (run27): Dzwon Echa nad sceną, Kamień, światła sali i fundusz sekty.
import { vec } from './_runKit.mjs';

const Q = Math.PI / 2;
const sw = (look, x, y, z, yaw, size) => ({
  kind: 'switch',
  look,
  position: vec(x, y, z),
  yaw,
  ...(size ? { size: vec(...size) } : {}),
});

export function life(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'echo-bell',
        prompt: 'echoBell',
        mode: 'once',
        // Dźwignie na pilastrach portalu sceny, po obu stronach.
        triggers: [
          sw('lever', -7.6, 1.75, -14.46, 0),
          sw('lever', 7.6, 1.75, -14.46, 0),
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(0, 5, -13.35),
            to: vec(0, 1.5, -13.35),
            size: vec(2.2, 3, 2.2),
            model: 'ech_bell',
            ropeTopY: 7.5,
            shockM: 6,
          },
          { kind: 'cue', cue: 'bell', position: vec(0, 3, -13.35) },
        ],
      },
      {
        id: 'echo-stone',
        prompt: 'echoStone',
        mode: 'repeat',
        delayS: 1.1,
        cooldownS: 26,
        triggers: [sw('none', 0, 1, -7.2, 0, [1.9, 1.9, 1.7])],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, 1.2, -7.2),
            size: vec(9, 2.4, 9),
            durationS: 4,
          },
        ],
      },
      {
        id: 'sanctuary-lights',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [sw('breaker', -9.31, 1.45, -10.1, Q)],
        effects: [
          {
            kind: 'lights',
            area: { x0: -9.5, x1: 9.5, z0: -20, z1: 0 },
            stun: true,
          },
        ],
      },
      {
        id: 'sect-fund',
        prompt: 'search',
        mode: 'once',
        triggers: [sw('none', -11.4, 0.55, 18.9, Math.PI, [1.9, 1.2, 1.2])],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'sectFund' },
        ],
      },
    ],
  });
}
