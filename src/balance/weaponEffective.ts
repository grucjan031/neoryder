import { Weapon } from '../combat/weapons/weapon';
import {
  weaponDefinitions,
  type WeaponDefinition,
} from '../combat/weapons/weaponSchema';
import { EventBus } from '../core/events';
import { SIM_DT } from '../core/loop';
import { Rng } from '../core/rng';
import { Stats } from '../core/stats';
import { tuning } from '../core/tuning';
import { enemyDefinitions, PACK_SIZE, PLAYER_STATS } from './simulator';

type Gun = Extract<WeaponDefinition, { fireMode: 'projectile' | 'spread' }>;
type Single = Extract<WeaponDefinition, { fireMode: 'projectile' }>;
/** Raport zbiorczy obejmuje broń jednopociskową; strzelby porównuje się `measure` osobno. */
export const guns = [...weaponDefinitions.values()].filter(
  (w): w is Single =>
    w.fireMode === 'projectile' &&
    w.category !== 'gadget' &&
    (w.source !== 'legendary' || w.id === 'halny'),
);
export const WEAPON_MODEL = {
  compensation: 0.6,
  width: 0.5,
  height: 0.7,
  diameter: 0.24,
  distances: [8, 20, 35, 55],
  hip: 8,
  enemies: ['gunner', 'heavyGunner', 'executor'],
  pack: PACK_SIZE,
  seed: 'R28',
  runs: 4096,
  maxSeconds: 3600,
  continuousSeconds: 60,
};
const model = WEAPON_MODEL;
export const scenarios = [
  ...model.distances.flatMap((d) =>
    [false, true].map((head) => ({ d, head, aim: 1 })),
  ),
  { d: model.hip, head: false, aim: 0 },
];
const enemies = model.enemies.map((id) => enemyDefinitions.get(id)!);
const radius = model.diameter / 2;
const offset = model.height / 2 + radius;
export function zone(x: number, y: number, head: boolean) {
  const h = y + (head ? offset : 0);
  if (x * x + (h - offset) ** 2 <= radius ** 2) return 'head';
  if (((2 * x) / model.width) ** 2 + ((2 * h) / model.height) ** 2 <= 1)
    return 'body';
  return 'miss';
}
function damage(g: Gun, d: number, e: (typeof enemies)[number]) {
  const c = g.damageFalloff;
  const progress =
    c && d > c.startM ? Math.min(1, (d - c.startM) / (c.endM - c.startM)) : 0;
  return (
    g.damage *
    (1 - progress * (1 - (c?.minScale ?? 1))) *
    (e.drone?.hurtboxMultiplier ?? 1) *
    (g.tags.includes('#gun') ? (e.damageTakenScale?.ranged ?? 1) : 1)
  );
}

const stats = new Stats(PLAYER_STATS);
const bus = new EventBus();
// Jeden strumień kierunków dla wszystkich nieruchomych celów w danym trybie.
// Każda paczka kończy pomiar niezależnie, dokładnie na ostatnim trafieniu.
function fire(
  g: Gun,
  aim: number,
  seed: string,
  compensation: number,
  shot: (
    pellets: readonly { x: number; y: number; damageScale: number }[],
    time: number,
    shots: number,
    locks: number,
  ) => boolean,
  limit = model.maxSeconds,
) {
  let pulses = 0;
  let pitch = 0,
    yaw = 0,
    locks = 0,
    recovery: number;
  const pellets: { x: number; y: number; damageScale: number }[] = [];
  const weapon = new Weapon(
    1,
    { rng: new Rng(seed), bus, tuning },
    stats,
    {
      projectiles: {
        spawn: ({ dir, damage }) => {
          pellets.push({
            x: dir.x / -dir.z,
            y: dir.y / -dir.z,
            damageScale: damage / g.damage,
          });
          return 1;
        },
      },
      applyAimKick: (p, h) => {
        pitch += p * (1 - compensation);
        yaw += h;
      },
      recoverAimKick: (deg) => {
        recovery = deg;
      },
    },
    g,
  );
  const input = {
    aim,
    origin: { x: 0, y: 0, z: 0 },
    dir: { x: 0, y: 0, z: -1 },
    triggerHeld: true,
  };
  const rad = Math.PI / 180;
  for (let tick = 1; tick <= limit / SIM_DT; tick++) {
    input.triggerHeld = g.automatic || tick % 2 === 1;
    input.dir.x = Math.sin(yaw * rad) * Math.cos(pitch * rad);
    input.dir.y = Math.sin(pitch * rad);
    input.dir.z = -Math.cos(yaw * rad) * Math.cos(pitch * rad);
    const locked = weapon.overheated;
    recovery = 0;
    pellets.length = 0;
    weapon.step(SIM_DT, input);
    if (pellets.length) {
      // Strzelba liczy się jako jeden strzał, seria wielu pocisków jako osobne impulsy.
      pulses += g.fireMode === 'spread' ? 1 : pellets.length;
      if (weapon.overheated && !locked) locks++;
      if (shot(pellets, tick * SIM_DT, pulses, locks)) return locks;
    } else if (pitch || yaw) {
      // Weapon zgłasza powrót tylko po puszczeniu. Gracz prowadzi też automat
      // między strzałami w tym samym tempie, bez podwójnego naliczania.
      const step = recovery || (g.recoil?.recoverDegPerS ?? 0) * SIM_DT;
      const scale = Math.max(0, 1 - step / Math.hypot(pitch, yaw));
      pitch *= scale;
      yaw *= scale;
    }
  }
  if (limit === model.maxSeconds)
    throw new Error('Nieukończona paczka ' + g.id);
  return locks;
}

export function measure(
  g: Gun,
  runs = model.runs,
  compensation = model.compensation,
  cases: typeof scenarios = scenarios,
) {
  if (!Number.isSafeInteger(runs) || runs < 2)
    throw new Error('Potrzeba co najmniej dwóch prób');
  const reachM = g.projectileSpeed * g.projectileLifetimeS;
  if (cases.some((s) => s.d > reachM))
    throw new Error('Cel poza zasięgiem broni ' + g.id);
  const totals = cases.map((s) => ({
    s,
    targets: enemies.map((e) => ({
      hp: e.maxHealth,
      loss: damage(g, s.d, e),
      left: e.maxHealth,
      kills: 0,
      time: 0,
      square: 0,
      hits: 0,
      shots: 0,
      locks: 0,
    })),
  }));
  const multiplier = g.headshotMultiplier ?? tuning.weapons.headshotMultiplier;
  for (const aim of [1, 0]) {
    const group = totals.filter((t) => t.s.aim === aim);
    for (let i = 0; i < runs; i++) {
      for (const { targets } of group)
        for (const t of targets) {
          t.left = t.hp;
          t.kills = 0;
        }
      let pending = group.length * enemies.length;
      fire(
        g,
        aim,
        model.seed + ':' + i,
        compensation,
        (pellets, time, shots, locks) => {
          for (const { x, y, damageScale } of pellets)
            for (const { s, targets } of group) {
              const hit = zone(x * s.d, y * s.d, s.head);
              if (hit === 'miss') continue;
              for (const t of targets) {
                if (t.kills === model.pack) continue;
                t.hits++;
                t.left -=
                  t.loss * damageScale * (hit === 'head' ? multiplier : 1);
                if (t.left > 0) continue;
                t.left = t.hp;
                if (++t.kills === model.pack) {
                  t.time += time;
                  t.square += time * time;
                  t.shots += shots;
                  t.locks += locks;
                  pending--;
                }
              }
            }
          return !pending;
        },
      );
    }
  }
  const cells = totals.map(({ targets }) => {
    const means = targets.map((t) => t.time / runs);
    const sum = (key: 'hits' | 'shots' | 'locks') =>
      targets.reduce((a, t) => a + t[key], 0);
    return {
      ttk: Math.pow(
        means.reduce((a, b) => a * b, 1),
        1 / means.length,
      ),
      hit:
        sum('hits') /
        (sum('shots') * (g.fireMode === 'spread' ? g.pellets : 1)),
      locks: sum('locks') / runs / targets.length,
      error: Math.max(
        ...targets.map(
          (t) =>
            1.96 *
            Math.sqrt(
              Math.max(0, (runs * t.square) / t.time ** 2 - 1) / (runs - 1),
            ),
        ),
      ),
    };
  });
  const heavy = enemyDefinitions.get('heavyGunner')!;
  return {
    g,
    cells,
    hits: Math.ceil(heavy.maxHealth / damage(g, 20, heavy)),
    locks: fire(
      g,
      1,
      model.seed,
      compensation,
      () => false,
      model.continuousSeconds,
    ),
  };
}

export type Result = ReturnType<typeof measure>;
export const rifleIds = [
  'rifle',
  'ak94',
  'ar19',
  'scarX',
  'augA9',
  'famasF3',
  'svd30',
  'm260',
  'qbz195',
  'acrX',
];
export function violations(rows: Result[]) {
  const errors: string[] = [];
  const rifles = rifleIds.map((id) => {
    const row = rows.find((r) => r.g.id === id);
    if (!row) throw new Error('Brak ' + id);
    return row;
  });
  const values = (i: number) => rifles.map((r) => r.cells[i]!.ttk);
  const best = scenarios.map((_, i) => Math.min(...values(i)));
  for (const r of rifles) {
    const id = r.g.id;
    for (const a of rifles)
      if (a !== r && r.cells.every((c, i) => c.ttk >= 1.03 * a.cells[i]!.ttk))
        errors.push(id + ' zdominowany przez ' + a.g.id);
    if (id === 'rifle') {
      if (r.cells.some((c, i) => scenarios[i]!.aim && c.ttk > 1.2 * best[i]!))
        errors.push('M417N poza 20%');
    } else if (!r.cells.some((c, i) => c.ttk <= 1.05 * best[i]!))
      errors.push('Brak niszy ' + id);
  }
  for (const [i, s] of scenarios.entries()) {
    const times = values(i);
    const time = (id: string) => times[rifleIds.indexOf(id)]!;
    const first = best[i]!,
      last = Math.max(...times);
    const mean = times.reduce((a, b) => a + b) / times.length;
    const label =
      ' ' + s.d + ' m ' + (!s.aim ? 'biodro' : s.head ? 'głowa' : 'tułów');
    if (!s.aim) {
      if (time('qbz195') !== first)
        errors.push('QBZ-195 poza pierwszym miejscem' + label);
      if (time('svd30') !== last)
        errors.push('SVD-30 poza ostatnim miejscem' + label);
    } else {
      if (s.d === 20 && !s.head && last > 1.35 * first)
        errors.push('Rozrzut ponad 35%' + label);
      if (s.d === 55 && time('svd30') !== first)
        errors.push('SVD-30 poza pierwszym miejscem' + label);
      if (
        (s.d === 8 && time('ar19') >= mean) ||
        (s.d === 55 && time('ar19') <= mean)
      )
        errors.push('AR-19 po złej stronie średniej' + label);
      if (s.head && times.filter((t) => t < time('famasF3')).length >= 3)
        errors.push('FAMAS-F3 poza top 3' + label);
    }
    const shop = Math.min(
      ...rifles
        .filter((r) => r.g.source === 'shop')
        .map((r) => r.cells[i]!.ttk),
    );
    if (first < 0.9 * shop) errors.push('Przewaga nagrody ponad 10%' + label);
  }
  const get = (id: string) => rifles.find((r) => r.g.id === id)!;
  if (rifles.some((r) => r.locks < get('m260').locks))
    errors.push('M260 przegrzewa się za często');
  if (rifles.some((r) => r.g.automatic && r.hits < get('scarX').hits))
    errors.push('SCAR-X wymaga za wielu trafień');
  return errors;
}
