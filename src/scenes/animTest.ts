import {
  AnimationAction,
  Color,
  GridHelper,
  Group,
  HemisphereLight,
  DirectionalLight,
  SkinnedMesh,
  Vector3,
  type Scene as ThreeScene,
} from 'three';
import type { GameContext } from '../core/context';
import { enemyDefinitions } from '../enemies/registry';
import {
  createEnemyView,
  prepareEnemyView,
  type EnemyViewLike,
} from '../enemies/views';
import { createStyleLights } from '../render/lights';
import type { Scene } from './index';
import { EventBus } from '../core/events';
import { SIM_DT } from '../core/loop';
import { tuning } from '../core/tuning';
import { deathDirection, deathDuration } from '../enemies/enemyDeath';
import { advanceGait } from '../enemies/enemyAnimation';
import { DebrisSystem } from '../vfx/debris';
import { DebrisRenderer } from '../vfx/debrisRenderer';
import { EnemyShatter } from '../vfx/enemyShatter';
import {
  bindMotion,
  alertClip,
  reloadClip,
  variants,
  motionSet,
  type Strike,
} from '../enemies/animation/motionSet';
import metadata from '../data/enemyMotions.json';
import type { EnemyDefinition } from '../enemies/enemySchema';
import type { EnemySnapshot, EnemyState } from '../enemies/types';

type Direction = 'f' | 'b' | 'l' | 'r';
// Przód modelu to +Z, lewa strona postaci to +X.
const directions = { f: 0, l: 90, b: 180, r: -90 };
type Hit = {
  from: Direction;
  zone: 'chest' | 'head' | 'leg-l' | 'leg-r' | 'shoulder' | 'shoulder-r';
  lethal?: boolean;
};
type Cover = NonNullable<EnemySnapshot['cover']>;
interface Phase {
  strike?: Strike;
  attack?: EnemySnapshot['attack'];
  move?: Pick<NonNullable<EnemySnapshot['move']>, 'kind' | 'phase'>;
  finishedMove?: EnemySnapshot['finishedMove'];
  supportAction?: boolean;
  speed?: number;
  seconds: number;
  state: EnemyState;
  heading?: number;
  run?: boolean;
  turn?: boolean;
  elevation?: number;
  hit?: Hit;
  down?: boolean;
  cover?: Cover['phase'];
}
interface AnimCase {
  id: string;
  phases: Phase[];
}
const ticks = (seconds: number) => Math.round(seconds / SIM_DT);
const idle = (seconds: number): Phase => ({ seconds, state: 'idle' });
const deathPreviewS = (d: EnemyDefinition) =>
  Math.ceil(deathDuration([], tuning.enemies, d) / SIM_DT) * SIM_DT + 0.5;

export function animationCases(d: EnemyDefinition): AnimCase[] {
  const c = tuning.enemies.cover;
  const aimS = d.aimTelegraphS ?? d.telegraphS;
  const interval = d.burstIntervalS ?? SIM_DT;
  const attack = (d.burstCount ?? 1) * interval;
  const hit = (
    id: string,
    zone: Hit['zone'],
    from: Direction = 'f',
    lethal = false,
  ): AnimCase => ({
    id,
    phases: [
      ...(lethal ? [] : [idle(0.5)]),
      {
        seconds: lethal ? deathPreviewS(d) : 1,
        state: lethal ? 'dead' : 'idle',
        hit: { from, zone, lethal },
      },
    ],
  });
  const result: AnimCase[] = [{ id: 'idle', phases: [idle(2)] }];
  for (const gait of ['walk', 'run']) {
    for (const [dir, heading] of Object.entries(directions)) {
      result.push({
        id: gait + '-' + dir,
        phases: [{ state: 'chase', seconds: 2, heading, run: gait === 'run' }],
      });
    }
  }
  return result.concat([
    {
      id: 'walk-diag',
      phases: Array.from({ length: 8 }, (_, i) => ({
        state: 'chase',
        seconds: 1,
        heading: (i + 1) * 45,
      })),
    },
    {
      id: 'start-stop',
      phases: [
        idle(0.5),
        { state: 'chase', seconds: 1, heading: 0 },
        idle(0.5),
      ],
    },
    { id: 'turn-90', phases: [{ ...idle(2), turn: true }] },
    { id: 'aim', phases: [{ state: 'aim', seconds: 2 }] },
    {
      id: 'aim-walk-l',
      phases: [{ state: 'aim', seconds: 2, heading: directions.l }],
    },
    {
      id: 'aim-walk-b',
      phases: [{ state: 'aim', seconds: 2, heading: directions.b }],
    },
    { id: 'aim-up', phases: [{ state: 'aim', seconds: 2, elevation: 4 }] },
    { id: 'aim-down', phases: [{ state: 'aim', seconds: 2, elevation: -4 }] },
    {
      id: 'burst',
      phases: [
        { state: 'aim', seconds: aimS },
        { state: 'burst', seconds: attack },
        { state: 'cooldown', seconds: 0.5 },
      ],
    },
    {
      id: 'melee',
      phases: [
        { state: 'telegraph', seconds: d.telegraphS },
        { state: 'swing', seconds: d.swingActiveS },
        { state: 'recovery', seconds: d.recoveryS },
      ],
    },
    hit('hit-chest-f', 'chest'),
    hit('hit-chest-b', 'chest', 'b'),
    hit('hit-chest-l', 'chest', 'l'),
    hit('hit-chest-r', 'chest', 'r'),
    hit('hit-head', 'head'),
    hit('hit-leg-l', 'leg-l'),
    hit('hit-leg-r', 'leg-r'),
    {
      id: 'stun',
      phases: [
        idle(0.3),
        { state: 'stunned', seconds: d.stunOnHeavyS },
        idle(0.5),
      ],
    },
    {
      id: 'knockdown',
      phases: [
        { state: 'chase', seconds: 0.3 },
        {
          state: 'stunned',
          seconds: tuning.enemies.knockdownStunS,
          down: true,
        },
        { state: 'chase', seconds: 0.5 },
      ],
    },
    hit('death-f', 'chest', 'b', true),
    hit('death-b', 'chest', 'f', true),
    hit('death-head', 'head', 'f', true),
    {
      id: 'cover-low',
      phases: [
        { state: 'reposition', seconds: 1, heading: 0, cover: 'travel' },
        { ...idle(c.settleS), cover: 'settle' },
        { ...idle(c.hideMinS), cover: 'hide' },
        { state: 'aim', seconds: c.peekOutS, cover: 'peekOut' },
        {
          state: 'aim',
          seconds: Math.max(c.minTelegraphS, aimS),
          cover: 'peekHold',
        },
        { state: 'burst', seconds: attack, cover: 'peekHold' },
        { state: 'cooldown', seconds: c.peekInS, cover: 'peekIn' },
        { ...idle(c.hideMinS), cover: 'hide' },
      ],
    },
  ]);
}

/** Pełna lista do konsoli i nagrywania, łącznie z dotychczasową serią bazową. */
export function previewCases(d: EnemyDefinition): AnimCase[] {
  const cases = animationCases(d);
  const attack = (strike: Strike): Phase[] => [
    { state: 'telegraph', seconds: d.telegraphS, strike },
    { state: 'swing', seconds: d.swingActiveS, strike },
    { state: 'recovery', seconds: d.recoveryS, strike },
  ];
  const strikes = variants(d);
  strikes.forEach((strike, i) =>
    cases.push({ id: 'melee-' + (i + 1), phases: attack(strike) }),
  );
  const t = tuning.enemies.enemyMotions;
  cases.push(
    { id: 'melee-combo', phases: strikes.slice(0, 3).flatMap(attack) },
    {
      id: 'aim-fire-reload',
      phases: [
        idle(d.telegraphS),
        { state: 'aim', seconds: d.aimTelegraphS ?? d.telegraphS },
        {
          state: 'burst',
          seconds: (d.burstCount ?? 1) * (d.burstIntervalS ?? SIM_DT),
        },
        {
          state: 'cooldown',
          seconds: Math.max(
            d.cooldownS,
            (d.id === 'shotgunner'
              ? metadata.Launcher_Fire.durationS
              : t.aimHoldS) +
              metadata[reloadClip(d)].durationS +
              t.reloadMarginS,
          ),
        },
      ],
    },
  );
  for (const [to, from] of [
    ['b', 'f'],
    ['f', 'b'],
    ['l', 'r'],
    ['r', 'l'],
  ] as const) {
    const hit: Hit = { from, zone: 'chest' };
    cases.push({
      id: 'stun-' + to,
      phases: [
        idle(d.telegraphS),
        { state: 'stunned', seconds: d.stunOnHeavyS, hit },
        idle(d.recoveryS),
      ],
    });
    if (to === 'l' || to === 'r')
      cases.push({
        id: 'death-' + to,
        phases: [
          {
            state: 'dead',
            seconds: deathPreviewS(d),
            hit: { ...hit, lethal: true },
          },
        ],
      });
  }
  const set = motionSet(d);
  const add = (id: string, ...phases: Phase[]) => cases.push({ id, phases });
  if (set && set !== 'support' && !d.boss)
    add('guard', idle(2), { ...idle(2), heading: 0 }, idle(1));
  if (set === 'pistols')
    add('pistols', ...cases.find((c) => c.id === 'aim-fire-reload')!.phases);
  if ((set === 'rifle' || set === 'pistols') && !d.boss) {
    add('cover-peek', ...cases.find((c) => c.id === 'cover-low')!.phases);
  }
  if ((set === 'rifle' || strikes.length) && !d.boss) {
    add(set === 'rifle' ? 'run-rifle' : 'run', {
      state: set === 'rifle' ? 'reposition' : 'chase',
      speed: d.moveSpeed,
      seconds: 2,
      heading: 0,
      run: true,
    });
  }
  if (set && !d.boss) {
    const alert = alertClip(set);
    add('alert', idle(t.alertWatchS), {
      state: 'chase',
      seconds: metadata[alert].durationS + t.alertWatchS,
    });
    add(
      'shaken',
      idle(0.4),
      { state: 'chase', seconds: 1.6, heading: 0 },
      idle(0.5),
    );
    if (strikes.length)
      add('taunt', idle(metadata.Melee_Taunt.durationS + 0.4));
  }
  if (set) {
    const hits: Hit['zone'][] = [
      'leg-l',
      'shoulder',
      'head',
      'leg-r',
      'shoulder-r',
      'chest',
    ];
    const reaction = (zone: Hit['zone'], seconds: number): Phase => ({
      ...idle(seconds),
      hit: { zone, from: 'f' },
    });
    hits
      .slice(0, 3)
      .forEach((zone) =>
        add('flinch-' + zone.split('-')[0], idle(0.3), reaction(zone, 1)),
      );
    add(
      'flinch-burst',
      idle(0.3),
      ...hits.map((zone, i) =>
        reaction(
          zone,
          (ticks((i + 1) * t.burstSpacingS) - ticks(i * t.burstSpacingS)) *
            SIM_DT,
        ),
      ),
      idle(1),
    );
  }
  const action: Phase = {
    state: 'cooldown',
    seconds: d.swingActiveS + d.recoveryS,
    supportAction: true,
  };
  if (d.summonAllies)
    add(
      'support-call',
      idle(0.4),
      { state: 'telegraph', seconds: d.summonAllies.telegraphS },
      action,
      idle(0.4),
    );
  if (d.deployTurret)
    add(
      'support-build',
      idle(0.4),
      { state: 'telegraph', seconds: d.deployTurret.deployS },
      idle(0.5),
    );
  if (d.shieldAlly || d.heal)
    add(
      'support-channel',
      idle(0.4),
      { state: 'telegraph', seconds: 2 },
      idle(0.5),
    );
  if (d.medic && !d.heal)
    add(
      'support-throw',
      idle(0.4),
      { state: 'telegraph', seconds: d.telegraphS },
      action,
      idle(0.4),
    );
  const move = (
    kind: NonNullable<Phase['move']>['kind'],
    phase: NonNullable<Phase['move']>['phase'],
    seconds: number,
    speed?: number,
  ): Phase => ({
    move: { kind, phase },
    seconds,
    state:
      phase === 'windup'
        ? 'telegraph'
        : phase === 'recover'
          ? 'recovery'
          : 'swing',
    speed,
    heading: speed ? 0 : undefined,
  });
  const end = (finishedMove: Phase['finishedMove']): Phase => ({
    state: 'recovery',
    seconds: d.recoveryS,
    finishedMove,
  });
  if (d.charge)
    add(
      'special',
      move('charge', 'windup', d.charge.windupS),
      move(
        'charge',
        'run',
        d.charge.maxDistanceM / d.charge.speedMS,
        d.charge.speedMS,
      ),
      end('charge'),
    );
  if (d.leap)
    add(
      'special',
      move('leap', 'windup', d.leap.windupS),
      move('leap', 'air', d.leap.airS, d.leap.minRangeM / d.leap.airS),
      move('leap', 'recover', d.leap.landRecoverS),
    );
  if (d.throw)
    add('special', move('throw', 'windup', d.throw.windupS), end('throw'));
  if (d.shockwave)
    add(
      'special',
      move('shockwave', 'windup', d.shockwave.windupS),
      move('shockwave', 'wave', d.shockwave.radiusM / d.shockwave.waveSpeedMS),
      end('shockwave'),
    );
  if (d.pull)
    add(
      'special',
      move('pull', 'windup', d.pull.windupS),
      move('pull', 'hook', d.pull.minRangeM / d.pull.hookSpeedMS),
      move('pull', 'pull', d.pull.pullS),
      end('pull'),
    );
  if (d.explode && set === 'melee')
    add('special', move('fuse', 'windup', d.explode.fuseS, d.moveSpeed));
  if (set && d.boss) {
    add('boss-idle', idle(3));
    for (const pattern of d.boss.phases.flatMap((p) => p.patterns)) {
      const { kind, telegraphS, recoveryS } = pattern;
      const id = 'boss-' + kind;
      if (cases.some((c) => c.id === id)) continue;
      const attack = { kind, telegraphS, recoveryS };
      add(
        id,
        idle(0.4),
        { state: 'telegraph', seconds: telegraphS, attack },
        { state: 'swing', seconds: d.swingActiveS, attack },
        { state: 'recovery', seconds: recoveryS, attack },
        idle(0.6),
      );
    }
  }
  return cases.filter(
    (c) =>
      !(c.id.startsWith('melee') && !strikes.length) &&
      !(
        c.id === 'aim-fire-reload' &&
        ((set !== 'rifle' && set !== 'pistols') || d.boss)
      ),
  );
}

function hitDirection(hit: Hit) {
  const angle = (directions[hit.from] * Math.PI) / 180;
  return { x: -Math.sin(angle), y: 0, z: -Math.cos(angle) };
}
function impact(hit: Hit, d: EnemyDefinition, bus: EventBus) {
  const dir = hitDirection(hit);
  const headshot = hit.zone === 'head';
  const leg = hit.zone.startsWith('leg');
  const point = {
    x: hit.zone.startsWith('shoulder')
      ? (hit.zone === 'shoulder' ? 1 : -1) * (d.body?.radius ?? 0.3)
      : leg
        ? ((hit.zone === 'leg-l' ? 1 : -1) * (d.body?.radius ?? 0.3)) / 2
        : 0,
    y: hit.zone.startsWith('shoulder')
      ? (d.muzzle?.y ?? (d.body?.headY ?? 1.65) - (d.body?.headRadius ?? 0.15))
      : headshot
        ? (d.body?.headY ?? 1.65)
        : (d.body?.centerY ?? 1) * (leg ? 0.5 : 1),
    z: 0,
  };
  const tags = ['#gun'];
  bus.emit('damage_dealt', {
    target: 1,
    source: null,
    amount: hit.lethal ? d.maxHealth : tuning.vfx.enemyFlinchReferenceDamage,
    tags,
    point,
    dir,
    headshot,
    killed: !!hit.lethal,
    knockback: 0,
  });
  if (hit.lethal)
    bus.emit('enemy_killed', { id: 1, killer: null, dir, headshot, tags });
  return dir;
}

export function animationTrack(
  definition: EnemyDefinition,
  id: string,
  bus = new EventBus(),
) {
  const entry = previewCases(definition).find((item) => item.id === id);
  if (!entry)
    throw Error('Przypadek ' + id + ' jest niedostępny dla ' + definition.id);
  const frames = entry.phases.flatMap((phase) => {
    const count = Math.max(
      1,
      phase.strike || phase.attack || phase.move
        ? Math.ceil(phase.seconds / SIM_DT)
        : ticks(phase.seconds),
    );
    return Array.from({ length: count }, (_, i) => ({
      phase,
      i,
      t: i / Math.max(1, count - 1),
    }));
  });
  let frame = 0;
  function sample(previous?: EnemySnapshot): EnemySnapshot {
    const { phase: p, i, t } = frames[frame]!;
    const speed =
      p.speed ??
      (p.heading === undefined
        ? 0
        : p.run
          ? (definition.chimera?.sprintSpeed ?? definition.moveSpeed)
          : definition.moveSpeed *
            Math.min(1, definition.animation?.jogFromSpeedFrac ?? 0.5));
    const heading = ((p.heading ?? 0) * Math.PI) / 180;
    const stride =
      previous && !(p.move?.phase === 'run' && i === 0) ? speed * SIM_DT : 0;
    const position = {
      x: (previous?.position.x ?? 0) + stride * Math.sin(heading),
      y: 0,
      z: (previous?.position.z ?? 0) + stride * Math.cos(heading),
    };
    const yaw = p.turn
      ? (Math.max(0, Math.min(1, (frame * SIM_DT - 0.5) * 2)) * Math.PI) / 2
      : 0;
    const s: EnemySnapshot = {
      position,
      yaw,
      speed,
      state: p.state,
      distance: (previous?.distance ?? 0) + stride,
      stateTimeS:
        previous?.state === p.state ? previous.stateTimeS + SIM_DT : 0,
    };
    if (p.state === 'aim' || p.state === 'burst')
      s.aim = {
        x: position.x,
        y:
          (definition.muzzle?.y ?? tuning.player.eyeHeight) +
          (p.elevation ?? 0),
        z: position.z + (p.elevation ? 2 : 6),
      };
    if (p.state === 'burst')
      s.shotTimeS =
        (i % Math.max(1, ticks(definition.burstIntervalS ?? SIM_DT))) * SIM_DT;
    if (p.heading !== undefined) s.heading = heading;
    if (definition.shield) s.shieldUp = true;
    if (p.attack) {
      s.attack = p.attack;
      if (p.attack.kind === 'barrier' && p.state !== 'telegraph')
        s.shieldUp = true;
    }
    if (p.move) {
      s.move = { ...p.move, t: i * SIM_DT, durationS: p.seconds };
      if (p.move.kind === 'charge' && p.move.phase === 'run') {
        s.move.travelledM = i * speed * SIM_DT;
        if (!i) s.speed = 0;
      }
      if (p.move.phase === 'air')
        s.position.y = 4 * definition.leap!.apexM * t * (1 - t);
      if (p.move.kind === 'pull' && p.move.phase !== 'windup') {
        const pull = definition.pull!;
        const start = tuning.enemies.reach.hookOriginM;
        const hit = definition.body!.centerY;
        const flight = p.move.phase === 'hook';
        s.move.hook = {
          x: 0,
          y: flight ? start + (hit - start) * t : hit,
          z: flight
            ? 0.5 + (pull.minRangeM - 0.5) * t
            : pull.minRangeM + (pull.pullToM - pull.minRangeM) * t,
        };
      }
    }
    if (p.finishedMove) s.finishedMove = p.finishedMove;
    if ((id === 'alert' && p.state === 'chase') || id === 'taunt') {
      const gesture =
        id === 'taunt' ? 'Melee_Taunt' : alertClip(motionSet(definition));
      if (i * SIM_DT < metadata[gesture].durationS)
        bindMotion(s, { gesture, gestureS: i * SIM_DT });
    }
    if (id === 'shaken') s.shaken = p.state === 'chase';
    if (p.supportAction) s.supportActionS = i * SIM_DT;
    if (p.state === 'telegraph') {
      if (id === 'support-call') s.support = { summon: { progress: t } };
      if (id === 'support-build')
        s.support = { deploy: { progress: t, at: { x: 0, y: 0, z: 1 } } };
      if (id === 'support-channel') {
        const beam = {
          target: 2,
          to: { x: 1.5, y: 1.2, z: 4 },
          feet: { x: 1.5, y: 0, z: 4 },
        };
        if (definition.heal) s.healBeam = beam;
        else s.support = { shield: { ...beam, hp: 1, maxHp: 1 } };
      }
    }
    if (p.state === 'burst') s.burstAgeS = i * SIM_DT;
    if (p.state === 'cooldown' && previous?.shotTimeS !== undefined) {
      s.shotTimeS = previous.shotTimeS + SIM_DT;
      s.burstAgeS = (previous.burstAgeS ?? 0) + SIM_DT;
    }
    if (p.strike) bindMotion(s, { strike: p.strike });
    if (id === 'aim-fire-reload' && p.state === 'cooldown')
      bindMotion(s, { cooldownS: p.seconds });
    if (p.hit) {
      if (i === 0)
        lastDir = frame ? impact(p.hit, definition, bus) : hitDirection(p.hit);
      const dir = lastDir;
      bindMotion(s, { dir, headshot: p.hit.zone === 'head' && p.hit.lethal });
      if (p.hit.lethal)
        s.death = previous?.death ?? {
          dir: deathDirection(dir),
          durationS: deathDuration([], tuning.enemies, definition),
        };
    }
    if (p.down) s.knockdown = { x: 0, z: -1 };
    if (p.cover) {
      const crouch = {
        travel: 0,
        settle: t,
        hide: 1,
        peekOut: 1 - t,
        peekHold: 0,
        peekIn: t,
        blindFire: 1,
        reload: 1,
        leave: 0,
      }[p.cover];
      s.cover = {
        phase: p.cover,
        phaseT: t,
        height: 'low',
        side: 'over',
        crouch,
        yaw: 0,
      };
    }
    advanceGait(definition, previous ?? s, s);
    return s;
  }
  let lastDir: ReturnType<typeof impact> | undefined;
  const first = sample();
  // Śmierć zaczyna się w klatce 0. Widok i rozpad muszą już słuchać zdarzeń.
  let firstHit = frames[0]!.phase.hit;
  function start() {
    if (firstHit) impact(firstHit, definition, bus);
    firstHit = undefined;
  }
  // Widok wyznacza kierunek chodu z przesunięcia także w klatce 0.
  const heading = ((frames[0]!.phase.heading ?? 0) * Math.PI) / 180;
  const previous = {
    ...first,
    position: {
      x: -first.speed * SIM_DT * Math.sin(heading),
      y: 0,
      z: -first.speed * SIM_DT * Math.cos(heading),
    },
  };
  const enemy = {
    id: 1,
    definition,
    removed: false,
    previous,
    current: first,
    step() {},
    dispose() {},
  };
  return {
    enemy,
    start,
    length: frames.length,
    get frame() {
      return frame;
    },
    advance(n: number, draw?: () => void) {
      start();
      for (let j = 0; j < n && frame < frames.length - 1; j++) {
        frame++;
        enemy.previous = enemy.current;
        enemy.current = sample(enemy.previous);
        draw?.();
      }
    },
  };
}

// Wysokość kostki to nie wysokość podeszwy. Zbieramy raz indeksy skóry
// przypisane stopie i palcom, a po każdej pozie mierzymy najniższy punkt.
export function shoeHeight(view: EnemyViewLike, side: string) {
  const parts: { mesh: SkinnedMesh; indices: number[] }[] = [];
  view.root.traverse((node) => {
    if (!(node instanceof SkinnedMesh)) return;
    const bones = new Set(
      node.skeleton.bones.flatMap((b, i) =>
        [
          'DEF-foot' + side,
          'DEF-toe' + side,
          'foot' + side,
          'toe' + side,
        ].includes(b.name)
          ? [i]
          : [],
      ),
    );
    if (!bones.size) return;
    const { skinIndex, skinWeight } = node.geometry.attributes;
    if (!skinIndex || !skinWeight) return;
    const indices: number[] = [];
    for (let i = 0; i < skinIndex.count; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++)
        if (bones.has(skinIndex.getComponent(i, j)))
          weight += skinWeight.getComponent(i, j);
      if (weight >= 0.5) indices.push(i);
    }
    parts.push({ mesh: node, indices });
  });
  const point = new Vector3();
  return () => {
    let y = Infinity;
    for (const { mesh, indices } of parts)
      for (const i of indices) {
        mesh.getVertexPosition(i, point);
        y = Math.min(y, point.applyMatrix4(mesh.matrixWorld).y);
      }
    return Number.isFinite(y) ? y : null;
  };
}

function probe(view: EnemyViewLike) {
  const left = shoeHeight(view, 'L'),
    right = shoeHeight(view, 'R');
  function bone(name: string) {
    const node =
      view.root.getObjectByName('DEF-' + name) ??
      view.root.getObjectByName(name);
    if (!node) return null;
    const { x, y, z } = node.getWorldPosition(new Vector3());
    return { x, y, z };
  }
  return () => {
    const actions: { name: string; weight: number }[] = [];
    const clips: unknown = Reflect.get(view, 'actions');
    if (clips instanceof Map)
      for (const action of clips.values()) {
        if (
          action instanceof AnimationAction &&
          action.isScheduled() &&
          action.enabled &&
          action.getEffectiveWeight() > 0
        )
          actions.push({
            name: action.getClip().name,
            weight: action.getEffectiveWeight(),
          });
      }
    return {
      bones: {
        footL: bone('footL'),
        footR: bone('footR'),
        hips: bone('hips'),
        head: bone('head'),
        handL: bone('handL'),
        handR: bone('handR'),
      },
      height: { footL: left(), footR: right() },
      actions,
    };
  };
}

function makeTake(d: EnemyDefinition, id: string) {
  const bus = new EventBus();
  const track = animationTrack(d, id, bus);
  const view = createEnemyView(track.enemy, true, bus);
  const root = new Group();
  root.add(view.root);
  const debris = id.startsWith('death-')
    ? new DebrisSystem({
        maxDebris: tuning.vfx.maxDebris,
        tuning: tuning.vfx,
        seed: track.enemy.id,
      })
    : undefined;
  const renderer = debris && new DebrisRenderer(debris);
  const shatter =
    debris &&
    new EnemyShatter(bus, debris, {
      tuning,
      positionOf: () => track.enemy.current.position,
      keepsBody: () => d.boss?.deathStyle === 'collapse',
      collapse: {
        tuning: tuning.enemies,
        ageOf: () => track.enemy.current.stateTimeS,
      },
    });
  if (renderer) {
    root.add(renderer.root);
    bus.emit('entity_spawned', { id: track.enemy.id, kind: d.kind });
  }
  let feet: ReturnType<typeof probe> | undefined;
  function draw() {
    if (!track.frame) track.start();
    view.render(1, track.frame === 0 ? 0 : SIM_DT);
    // EnemyView odkłada mikser do onBeforeRender. Każdy pośredni
    // krok musi zużyć tę kolejkę, również przy jednym „step 60”.
    const flush: unknown = Reflect.get(view, 'advanceAnimation');
    if (typeof flush === 'function') flush.call(view);
    view.root.updateMatrixWorld(true);
    if (track.frame) {
      debris?.step(SIM_DT);
      shatter?.step(SIM_DT);
    }
    renderer?.render(1);
  }
  function dispose() {
    root.removeFromParent();
    shatter?.dispose();
    debris?.clear();
    renderer?.dispose();
    view.dispose();
  }
  return { track, root, draw, dispose, read: () => (feet ??= probe(view))() };
}

const cameras = { front: 0, side: 90, back: 180, three: 45, player: 0 };
export function previewFrame(d: EnemyDefinition, player: boolean) {
  const height = d.body?.height ?? 1.8;
  const scale = d.boss?.modelScale ?? d.modelScale ?? 1;
  const longWeapon = d.animation?.bladeSizeM || motionSet(d) === 'hammer';
  const base = player ? 6 : height * 1.9;
  return {
    distance: base * scale * (longWeapon ? 1.25 : 1),
    target: height * 0.52 * scale,
    eye: player ? tuning.player.eyeHeight : height * 0.78 * scale,
    // Zmiana odległości ma poszerzać kadr przy stałej ogniskowej.
    fov: (Math.atan((height * 0.7) / base) * 360) / Math.PI,
  };
}
const NOIR_BACKGROUND = 0x0d121b;

export class AnimTest implements Scene {
  readonly id = 'anim-test';
  private readonly root = new Group();
  private readonly grid = new GridHelper(64, 128);
  private readonly off: (() => void)[] = [];
  private atmosphere?: { skyGradient: number; fogStrength: number };
  private camera?: GameContext['camera'];
  private angle = 0;
  private framing!: ReturnType<typeof previewFrame>;
  private auto = false;
  private take!: ReturnType<typeof makeTake>;
  private spare!: ReturnType<typeof makeTake>;
  private create!: () => ReturnType<typeof makeTake>;

  async init(ctx: GameContext, three: ThreeScene) {
    const params = new URLSearchParams(location.search);
    const id = params.get('case') ?? 'idle';
    const enemy =
      params.get('enemy') ??
      (id === 'pistols'
        ? 'pistolero'
        : id === 'aim-fire-reload' || id === 'run-rifle'
          ? 'gunner'
          : 'trooper');
    const d = enemyDefinitions.get(enemy === 'trooper' ? 'assaulter' : enemy);
    if (!d) throw Error('Nieznany wróg: ' + enemy);
    const cam = params.get('cam') ?? 'three';
    if (!Object.hasOwn(cameras, cam)) throw Error('Nieznana kamera: ' + cam);
    this.angle = (cameras[cam as keyof typeof cameras] * Math.PI) / 180;
    this.framing = previewFrame(d, cam === 'player');
    this.camera = ctx.camera;
    this.auto = params.get('auto') === '1';
    // `noir`: światła gry w ciemnym otoczeniu, bo smugi i zapowiedzi giną na jasnym tle.
    const noir = params.get('light') === 'noir';
    const game = noir || params.get('light') === 'game';
    three.background = new Color(
      noir ? NOIR_BACKGROUND : game ? ctx.tuning.render.world : 0xbcc6d1,
    );
    if (noir) {
      const { skyGradient, fogStrength } = ctx.tuning.render;
      this.atmosphere = { skyGradient, fogStrength };
      Object.assign(ctx.tuning.render, { skyGradient: 0, fogStrength: 0 });
    }
    this.grid.material.color.set(game && !noir ? 0xffffff : 0x555d67);
    this.grid.userData.noOutline = true;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.55;
    this.root.add(this.grid);
    if (game) this.root.add(createStyleLights());
    else {
      const key = new DirectionalLight(0xfff6e8, 3);
      key.position.set(3, 5, 4);
      this.root.add(new HemisphereLight(0xffffff, 0xcad9ff, 2.4), key);
    }
    await prepareEnemyView(d);
    this.create = () => makeTake(d, id);
    this.take = this.create();
    // GLB jest dołączany przez Promise. Zapasowy widok pozwala zresetować
    // mikser i nakładki synchronicznie w komendzie restart.
    this.spare = this.create();
    await Promise.resolve();
    this.root.add(this.take.root);
    three.add(this.root);
    this.take.draw();
    this.render();
    const commands = ctx.commands;
    if (commands)
      this.off.push(
        commands.register('anim list', 'anim list', () =>
          previewCases(d)
            .map((c) => c.id)
            .join(', '),
        ),
        commands.register('anim restart', 'anim restart', () => {
          this.restart();
          ctx.loop.advance(0);
          return '0';
        }),
        commands.register('anim step', 'anim step <n>', ([arg]) => {
          const n = Number(arg);
          if (!Number.isSafeInteger(n) || n < 0) return 'Użycie: anim step <n>';
          this.take.track.advance(n, this.take.draw);
          ctx.loop.advance(0);
          return String(this.take.track.frame);
        }),
      );
  }
  private restart() {
    this.take.dispose();
    this.take = this.spare;
    this.spare = this.create();
    this.root.add(this.take.root);
    this.take.draw();
  }
  step(dt: number) {
    if (!this.auto || dt <= 0) return;
    if (this.take.track.frame === this.take.track.length - 1) this.restart();
    else this.take.track.advance(1, this.take.draw);
  }
  render() {
    const camera = this.camera;
    if (!camera) return;
    const { x, y, z } = this.take.track.enemy.current.position;
    const { distance: r, target: h, eye, fov } = this.framing;
    camera.position.set(
      x + r * Math.sin(this.angle),
      y + eye,
      z + r * Math.cos(this.angle),
    );
    camera.lookAt(x, y + h, z);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  query(name: string) {
    const { track } = this.take;
    if (name === 'animLength') return track.length;
    if (name === 'animFeet')
      return {
        frame: track.frame,
        timeS: track.frame * SIM_DT,
        ...this.take.read(),
      };
    return null;
  }
  dispose() {
    for (const off of this.off) off();
    this.take?.dispose();
    this.spare?.dispose();
    this.grid.dispose();
    if (this.atmosphere) Object.assign(tuning.render, this.atmosphere);
    this.root.removeFromParent();
  }
}
