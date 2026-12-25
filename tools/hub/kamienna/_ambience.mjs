// Dane ożywienia i dźwięku tła. Pozycje świateł, ognisk i przecieków muszą się zgadzać z układem,
// dlatego oba pliki powstają razem z `hideout.json`.
import { BAR, FORGE, PUMPS, SERVER, STORE } from './_shell.mjs';
import { DORM_BUNKS, DORM_STOVE, DORM_Z } from './_dorm.mjs';
import { TEA, WELL } from './_mentor.mjs';
import { ARMORY, AXIS, DOL, FLOOR, HOSPITAL, PRESS } from './_dolna.mjs';
import { DRIPS, FIRE } from './_hall.mjs';
import { BAR_FIRE, STOVE_STEAM } from './_rooms.mjs';

const mid = (r) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
const v = (x, y, z) => ({ x, y, z });

/** Światła z awaryjnym wzorem: [x, z, wzór]; pozycja co do bitu ze światła układu. */
const LAMPS = [
  [-4, -1, 'buzz'],
  [20, -1, 'fail'],
  [4, 1, 'pulse'],
];

export function buildHideoutAmbience(layout) {
  const lampAt = (x, s) =>
    layout.lights.find(
      (l) => l.cone && l.position.x === x && Math.sign(l.position.z) === s,
    ).position;
  const dust = (p, w = 3) => ({
    top: v(p.x, p.y - 0.2, p.z),
    size: v(w, Math.min(3, p.y - 0.2), w),
  });
  return {
    layoutId: 'hideout',
    train: {
      from: v(33.6, 0.35, -3.5),
      to: v(29, 0.35, -3.5),
      light: v(30, 1.2, 0),
      color: '#fff1d6',
    },
    dust: [
      { top: v(31.4, 1.6, -3.5), size: v(2.4, 2.4, 1.7) },
      dust(lampAt(-4, -1)),
      dust(v(-37.6, 3.3, 4.6)),
      dust(lampAt(4, 1)),
      // Sala zaginionych: kurz stoi w świetle jedynej lampy.
      dust(v(-21, 3.2, 17.4), 2.6),
    ],
    steam: [
      ...STOVE_STEAM.map((p) => ({ position: p, kind: 'pipe' })),
      { position: v(FIRE.x, 0.95, FIRE.z), kind: 'fire' },
      { position: v(BAR_FIRE.x, 0.95, BAR_FIRE.z), kind: 'fire' },
      { position: v(-39.7, -3.85, 36.6), kind: 'fire' },
    ],
    drips: DRIPS.map(([x, z]) => ({ from: v(x, 8.6, z), waterY: -1.12 })),
    lamps: LAMPS.map(([x, s, pattern]) => ({
      position: lampAt(x, s),
      pattern,
    })),
  };
}

export function buildSoundscape() {
  const at = (kind, x, y, z, radiusM, gain) => ({
    kind,
    position: v(x, y, z),
    radiusM,
    ...(gain !== undefined && { gain }),
  });
  const pumps = mid(PUMPS);
  const server = mid(SERVER);
  return {
    sources: [
      at('wind', 0, 6, 0, 40, 0.12),
      at('wind', 31, 1.5, 0, 18, 0.5),
      at('rumble', 31, 1.5, 0, 26, 0),
      at('water', 3, -1, 0, 20),
      at('water', -22, -1, 0, 12, 0.7),
      at('generator', FORGE.x1 - 0.9, 1.2, -8.2, 11, 0.2),
      at('generator', -37.4, 2.4, 5, 8, 0.12),
      // Kuźnia przy starcie: deszcz bębni o bramę zachodnią, a wyciąg pod sufitem mruczy.
      at('rain', FORGE.x0, 3, 0, 14, 0.16),
      at('generator', FORGE.x0 + 4, 5, 0, 13, 0.1),
      at('crowd', FIRE.x, 1.4, FIRE.z, 14, 0.5),
      at('crowd', -8, 1.4, 10, 13, 0.25),
      at('jukebox', BAR.x0 + 0.6, 1.2, -15.2, 13),
      at('crowd', -5, 1.4, -18.5, 12, 0.75),
      at('cooking', STOVE_STEAM[1].x, 1.1, STOVE_STEAM[1].z, 9),
      // Sterylizator na palniku: ten sam bulgot co w kuchni, tylko cichszy.
      at('cooking', -12.3, 1.1, 14.4, 5, 0.3),
      at('generator', server.x - 2, 1.5, server.z, 11, 0.16),
      at('radio', 11.2, 1.2, 15.3, 9),
      at('generator', pumps.x, 1.5, pumps.z + 2, 13, 0.24),
      at('water', pumps.x, 0.4, pumps.z, 9, 0.6),
      at('rain', 6, 9, -6, 14, 0.1),
      // Przecieki ze stropu słychać tam, gdzie widać krople.
      ...DRIPS.map(([x, z]) => at('drip', x, -0.6, z, 8, 0.35)),
      // Świece zaginionych: ledwie słyszalny trzask, poza nim cisza.
      at('fire', -21, 1, 18.4, 5, 0.1),
      // Czerpnia: deszcz w szybie, wielki widelec i czajnik.
      at('rain', WELL.x, 6.5, WELL.z, 8, 0.2),
      at('resonance', WELL.x, 3.2, WELL.z, 7, 0.16),
      at('drip', WELL.x, 0.4, WELL.z, 7, 0.4),
      at('cooking', TEA.x, 1.1, TEA.z, 3.5, 0.3),
      // Sypialnia: piecyk, a pod trzecią pryczą Kilof. Magazyn: chłodnia mruczy za regałem.
      at('fire', DORM_STOVE.x, 0.7, DORM_STOVE.z, 6, 0.22),
      at('snore', DORM_BUNKS[2], 0.8, DORM_Z.n, 6),
      at('generator', STORE.x1 - 1.2, 1.2, STORE.z0 + 2, 9, 0.12),
      // Kamienna Dolna: gwar słychać już z progu Kuźni, w głębi musztra, młotki i druk.
      at('murmur', AXIS, FLOOR + 4, 19, 24, 0.75),
      at('murmur', -52, FLOOR + 1.6, 34, 20, 0.5),
      at('murmur', AXIS, FLOOR + 2, 55, 20, 0.55),
      at('drill', AXIS, FLOOR + 0.4, 46.5, 24, 0.5),
      at('hammer', -56.4, FLOOR + 1, 33, 19, 0.24),
      at('hammer', -26, FLOOR + 1, ARMORY.z1 - 1, 9, 0.2),
      at('generator', -56.6, FLOOR + 0.6, 51, 14, 0.18),
      at('cooking', -55, FLOOR + 1.2, 10.8, 9, 0.35),
      at('fire', -39.7, FLOOR + 0.9, 36.6, 8, 0.45),
      at('radio', -41, FLOOR + 1.6, 57, 10, 0.3),
      at('keys', -40.6, FLOOR + 1.4, 56.4, 8, 0.25),
      at('press', -27.6, FLOOR + 1.2, 42, 13, 0.5),
      at('radio', -24, FLOOR + 1.4, PRESS.z1 - 1, 7, 0.24),
      at('beep', -28.4, FLOOR + 1.4, 31.6, 9, 0.16),
      at('hum', HOSPITAL.x1 - 1, FLOOR + 2, 28, 9, 0.1),
      at('wind', DOL.x0 + 2, FLOOR - 0.6, DOL.z1, 12, 0.3),
    ],
  };
}
