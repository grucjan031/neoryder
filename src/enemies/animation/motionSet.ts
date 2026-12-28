import { heldCue } from '../enemyDeath';
import type { EventBus } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { tuning } from '../../core/tuning';
import { PIERCE_BLOCK_TAG } from '../../combat/damage';
import metadata from '../../data/enemyMotions.json';
import { rifleman } from '../enemyAnimation';
import { stunDuration } from '../enemyKnockdown';
import type { EnemyDefinition } from '../enemySchema';
import { attackRate } from '../supportAura';
import type { Enemy, EnemySnapshot } from '../types';

export type MotionName = keyof typeof metadata;
type SetName =
  | 'melee'
  | 'rifle'
  | 'pistols'
  | 'hammer'
  | 'twin'
  | 'shield'
  | 'support'
  | 'boss'
  | 'cast';
export const motionSets: Readonly<Record<string, SetName | undefined>> = {
  enemy_absorber: 'melee',
  enemy_trooper: 'melee',
  enemy_blinker: 'melee',
  enemy_bomber: 'melee',
  enemy_broodMother: 'melee',
  enemy_chainer: 'melee',
  enemy_colossus: 'melee',
  enemy_hunter: 'melee',
  enemy_jammer: 'melee',
  enemy_leaper: 'melee',
  enemy_monk: 'melee',
  enemy_ram: 'melee',
  enemy_rozstrojony: 'melee',
  enemy_shade: 'melee',
  enemy_tunnelRat: 'melee',
  enemy_bastion: 'rifle',
  enemy_flamer: 'rifle',
  enemy_grenadier: 'rifle',
  enemy_gunner: 'rifle',
  enemy_heavy_gunner: 'rifle',
  enemy_helix_guard: 'rifle',
  enemy_illusionist: 'rifle',
  enemy_minelayer: 'rifle',
  enemy_mortarman: 'rifle',
  enemy_netter: 'rifle',
  enemy_rocketeer: 'rifle',
  enemy_shotgunner: 'rifle',
  enemy_sniper: 'rifle',
  enemy_spotter: 'rifle',
  enemy_blade_dancer: 'twin',
  enemy_crusher: 'hammer',
  enemy_pistolero: 'pistols',
  enemy_caller: 'support',
  enemy_engineer: 'support',
  enemy_helix_medic: 'support',
  enemy_poisoner: 'support',
  enemy_signaler: 'support',
  enemy_warden: 'support',
  enemy_shielder: 'shield',
  enemy_carapace: 'shield',
  enemy_executor: 'melee',
  enemy_security_chief: 'boss',
  enemy_lind: 'cast',
  enemy_orbis_director: 'rifle',
  enemy_orbis_lead: 'rifle',
};
export function motionSet(d: EnemyDefinition) {
  if (!d.model || d.boss?.view || d.chimera) return;
  if (d.id === 'paragon') return 'boss';
  const set = motionSets[d.model];
  if (set === 'rifle' && !rifleman(d)) return;
  if (set === 'melee' && d.kind !== 'assaulter' && d.kind !== 'executor')
    return;
  return set;
}
/** Klip postawy: stopy stoją w rozstawie z klipu, od niego zaczyna się i na nim kończy krok. */
export const isStance = (clip: MotionName | undefined) =>
  !!clip && /_(Idle|Ready)_Loop$/.test(clip);
export const strikes = [
  'Melee_SlashR',
  'Melee_SlashL',
  'Melee_Overhead',
  'Melee_Rising',
] as const;
const hammer = ['Hammer_Sweep', 'Hammer_Slam'] as const;
const shield = ['Shield_Bash', 'Shield_Strike', 'Shield_Bash'] as const;
const twin = [
  'Twin_Cross',
  'Melee_SlashR',
  'Twin_Open',
  'Melee_SlashL',
  'Melee_Rising',
] as const;
// Kolos i egzekutor biją własnym torem, a nie wspólną czwórką żołnierza.
// Trzeci cios to ciężkie dobicie, żeby seria miała finał.
const giant = ['Giant_Haymaker', 'Giant_Smash', 'Giant_Slam'] as const;
const executor = ['Execute_Cleave', 'Execute_Reap', 'Melee_Overhead'] as const;
export type Strike = (
  | typeof strikes
  | typeof hammer
  | typeof shield
  | typeof twin
  | typeof giant
  | typeof executor
)[number];
export function variants(d: EnemyDefinition): readonly Strike[] {
  switch (motionSet(d)) {
    case 'hammer':
      return hammer;
    case 'shield':
      return shield;
    case 'twin':
      return twin;
    case 'melee':
      if (d.id === 'colossus') return giant;
      return d.kind === 'executor' ? executor : strikes;
    default:
      return [];
  }
}
const launchers = new Set(['rocketeer', 'grenadier', 'mortarman', 'netter']);
export const heavyFire = new Set([...launchers, 'sniper', 'shotgunner']);
export function alertClip(set: SetName | undefined) {
  if (set === 'hammer') return 'Hammer_Alert';
  return set === 'rifle' || set === 'pistols' ? 'Rifle_Alert' : 'Melee_Alert';
}
export function idleClip(set: SetName | undefined) {
  if (set === 'hammer') return 'Hammer_Idle_Loop';
  return set === 'rifle' || set === 'pistols'
    ? 'Rifle_Idle_Loop'
    : 'Melee_Idle_Loop';
}
export function reloadClip(
  d: EnemyDefinition,
  available?: ReadonlyMap<string, unknown>,
  windowS = Infinity,
): MotionName {
  const name = 'Launcher_Reload';
  return launchers.has(d.id) &&
    windowS >= metadata[name].durationS &&
    (!available || available.has(name))
    ? name
    : 'Rifle_Reload';
}
export function deathClip(
  d: EnemyDefinition,
  b: EnemySnapshot,
  headshot = false,
): MotionName {
  const name = d.boss
    ? 'Death_Boss'
    : headshot
      ? 'Death_Drop'
      : deaths[localDirection(b.death?.dir, b.bodyYaw ?? b.yaw)];
  return motionSet(d) === 'rifle' ? `Rifle_${name}` : name;
}

export function strikeFor(id: number, count: number, heavy: boolean): Strike {
  return heavy ? 'Melee_Overhead' : strikes[(id + count) % strikes.length]!;
}
export function localDirection(dir: Vec3 | null | undefined, yaw: number) {
  if (!dir) return 'B';
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const x = dir.x * c - dir.z * s,
    z = dir.z * c + dir.x * s;
  if (Math.abs(x) > Math.abs(z)) return x > 0 ? 'L' : 'R';
  return z > 0 ? 'F' : 'B';
}
const stagger = {
  L: 'Stagger_L',
  R: 'Stagger_R',
  B: 'Stagger_B',
  F: 'Stagger_F',
} as const;
const rifleStagger = {
  L: 'Rifle_Stagger_L',
  R: 'Rifle_Stagger_R',
  B: 'Rifle_Stagger_B',
  F: 'Rifle_Stagger_F',
} as const;
const deaths = {
  L: 'Death_L',
  R: 'Death_R',
  B: 'Death_B',
  F: 'Death_F',
} as const;

// AI zachowuje tożsamość current. Zdarzenia uzupełniają go bez modyfikowania
// serializowanego snapshotu. Próbkowanie przez kilka stref nie zwiększa licznika.
interface Context {
  enemy?: Enemy;
  gesture?: ReturnType<typeof alertClip> | 'Melee_Taunt';
  gestureS?: number;
  strike?: Strike;
  telegraphS?: number;
  stunS?: number;
  rate?: number;
  cooldownS?: number;
  dir?: Vec3 | null;
  headshot?: boolean;
  available?: ReadonlyMap<string, unknown>;
}
const contexts = new WeakMap<EnemySnapshot, Context>();
export function bindMotion(state: EnemySnapshot, context: Context) {
  contexts.set(state, context);
}
// VFX zna magistralę i identyfikator, a nie przechowuje obiektu widoku.
const actors = new WeakMap<EventBus, Map<number, Context>>();
export function deathActor(bus: EventBus, id: number) {
  const ctx = actors.get(bus)?.get(id);
  const enemy = ctx?.enemy;
  if (!enemy || enemy.definition.boss?.deathStyle) return;
  if (enemy.definition.chimera) return { enemy, clip: 'Death' };
  const clip = deathClip(enemy.definition, enemy.current, ctx?.headshot);
  if (ctx?.available?.has(clip)) return { enemy, clip };
}
export function motionOwner(bus: EventBus, id: number) {
  return actors.get(bus)?.get(id)?.enemy?.definition;
}
/** Ciosy ostrzem w zestawach, w których nie każdy klip jest ciosem. */
const BLADE_CLIPS = new Set<MotionName>([
  'Shield_Strike',
  'Boss_Slam',
  'Boss_Fan',
  'Paragon_Slam',
  'Paragon_Fan',
]);
export function watchMotions(enemy: Enemy, bus?: EventBus) {
  const { id, definition: d } = enemy;
  const ctx: Context = { enemy, rate: attackRate(enemy.stats) };
  if (bus) {
    if (!actors.has(bus)) actors.set(bus, new Map());
    actors.get(bus)!.set(id, ctx);
  }
  let count = 0,
    sinceAlert = Infinity;
  let contact = false,
    rushing = false;
  const set = motionSet(d);
  const choices = variants(d);
  let onGuard = false;
  const attack = (heavy: boolean, durationS: number) => {
    if (!choices.length) return;
    ctx.strike =
      choices === strikes
        ? strikeFor(id, count, heavy)
        : choices[count % choices.length];
    count++;
    ctx.telegraphS = durationS;
  };
  const off = bus
    ? [
        bus.on('enemy_telegraph', (e) => {
          if (e.id !== id || enemy.current.move) return;
          if (e.kind === 'swing' || e.kind === 'heavy')
            attack(e.kind === 'heavy', e.durationS);
          if (e.kind === 'aim') {
            ctx.telegraphS = e.durationS;
            ctx.rate = attackRate(enemy.stats);
          }
        }),
        bus.on('damage_dealt', (e) => {
          if (e.target === id && e.amount > 0 && !e.tags.includes('#status'))
            ctx.dir = e.dir;
        }),
        bus.on('enemy_stunned', (e) => {
          if (e.id === id) ctx.stunS = enemy.current.stateTimeS + e.durationS;
        }),
        bus.on('enemy_killed', (e) => {
          if (e.id === id) ctx.headshot = e.headshot;
        }),
      ]
    : [];
  if (!contexts.has(enemy.current)) bindMotion(enemy.current, ctx);
  let previous: EnemySnapshot['state'] | undefined;
  return {
    ctx,
    sync(dt: number) {
      const b = enemy.current;
      const t = tuning.enemies.enemyMotions;
      const alerted = enemy.perception
        ? enemy.perception.state === 'alerted' && enemy.perception.seesTarget
        : (enemy.orders?.visible ?? b.targetDistanceM !== undefined);
      const rush = !!enemy.orders?.rushing;
      const free = canGesture(b) && !b.shaken;
      sinceAlert += dt;
      if (ctx.gesture) {
        ctx.gestureS = (ctx.gestureS ?? 0) + dt;
        if (!free || ctx.gestureS >= metadata[ctx.gesture].durationS)
          ctx.gesture = undefined;
      }
      if (free && !d.boss) {
        if (
          rush &&
          !rushing &&
          choices.length &&
          (b.targetDistanceM ?? 0) > t.tauntRangeM
        ) {
          ctx.gesture = 'Melee_Taunt';
          ctx.gestureS = 0;
        } else if (alerted && !contact && sinceAlert >= t.alertIntervalS) {
          ctx.gesture = alertClip(set);
          ctx.gestureS = onGuard
            ? 0
            : set === 'hammer'
              ? t.alertHammerStartS
              : t.alertReadyStartS;
          sinceAlert = 0;
        }
      }
      contact = alerted;
      onGuard = free && !ctx.gesture && guarding(b, set, enemy);
      rushing = rush;
      const current = contexts.get(b);
      if (!current) bindMotion(b, ctx);
      else if (current !== ctx) {
        current.available = ctx.available;
        // Bez właściciela pętla warty zgubiłaby fazę zależną od identyfikatora.
        current.enemy ??= ctx.enemy;
      }
      if (!bus && !b.move && b.state === 'telegraph' && previous !== b.state)
        attack(!!d.attackTags?.includes(PIERCE_BLOCK_TAG), d.telegraphS);
      previous = b.state;
    },
    dispose() {
      if (bus && actors.get(bus)?.get(id) === ctx) actors.get(bus)?.delete(id);
      for (const remove of off) remove();
      if (contexts.get(enemy.current) === ctx) contexts.delete(enemy.current);
    },
  };
}

function canGesture(b: EnemySnapshot) {
  return (
    !b.move &&
    !b.attack &&
    !b.controlled &&
    !b.knockdown &&
    (b.state === 'idle' ||
      b.state === 'reposition' ||
      b.state === 'chase' ||
      (b.state === 'cooldown' && !!b.support))
  );
}
function guarding(b: EnemySnapshot, set?: SetName, enemy?: Enemy) {
  const perception = enemy?.perception?.state;
  const unaware = perception
    ? perception === 'unaware' || perception === 'suspicious'
    : b.state === 'idle' &&
      !b.aim &&
      b.targetDistanceM === undefined &&
      !enemy?.orders?.visible;
  return (
    unaware && !b.cover && set !== 'support' && set !== 'boss' && set !== 'cast'
  );
}
export class MotionSample {
  clip?: MotionName;
  time = 0;
  aim = 0;
  layered = false;
  continues = false;
  swinging = false;
  private play(name: MotionName, time: number, layered = false, aim = 0) {
    this.clip = name;
    this.time = time;
    this.layered = layered;
    this.aim = aim;
  }
  select(
    d: EnemyDefinition,
    b: EnemySnapshot,
    time = b.stateTimeS,
    shot = b.shotTimeS,
  ) {
    this.clip = undefined;
    this.continues = false;
    this.swinging = false;
    const set = motionSet(d);
    if (!set) return;
    const ctx = contexts.get(b);
    this.choose(d, b, time, shot, set, ctx);
    if (this.clip && ctx?.available && !ctx.available.has(this.clip))
      this.clip = undefined;
    const clip = this.clip as MotionName | undefined;
    if (
      clip &&
      (set === 'melee' ||
        set === 'twin' ||
        set === 'hammer' ||
        BLADE_CLIPS.has(clip))
    ) {
      const duration =
        b.move?.durationS ??
        b.attack?.telegraphS ??
        ctx?.telegraphS ??
        d.telegraphS;
      this.swinging =
        b.state === 'swing' ||
        (b.state === 'telegraph' &&
          (b.move?.t ?? time) >=
            duration * (1 - tuning.enemies.enemyMotions.trailWindupFrac));
    }
    return clip;
  }
  private choose(
    d: EnemyDefinition,
    b: EnemySnapshot,
    time: number,
    shot: number | undefined,
    set: SetName,
    ctx?: Context,
  ) {
    const t = tuning.enemies.enemyMotions;
    const state = b.state;
    if (state === 'dead') {
      if (!d.boss?.deathStyle) {
        const cue = heldCue(b.death);
        if (cue) {
          const elapsed = Math.max(0, cue.timeS - cue.contactS);
          if (cue.style === 'plunge')
            return this.play(
              set === 'rifle' ? 'Rifle_Knockdown' : 'Knockdown',
              0.48,
            );
          if (cue.style === 'scissors' || cue.style === 'pierce')
            return this.play(
              set === 'rifle' ? 'Rifle_Stagger_B' : 'Stagger_B',
              elapsed,
            );
          if (cue.style === 'behead')
            return this.play(deathClip(d, b, true), elapsed);
          return this.play(deathClip(d, b), elapsed * 0.7);
        }
        const name = deathClip(d, b, ctx?.headshot);
        return this.play(
          name,
          b.death
            ? progress(time, b.death.durationS) * metadata[name].durationS
            : time,
        );
      }
      return;
    }
    if (b.knockdown && state === 'stunned') {
      const name = set === 'rifle' ? 'Rifle_Knockdown' : 'Knockdown';
      return this.play(
        name,
        progress(time, stunDuration(d, b)) * metadata[name].durationS,
      );
    }
    if (b.knockdown || b.controlled) return;
    if (state === 'stunned') {
      const side =
        b.finishedMove === 'charge'
          ? 'B'
          : localDirection(ctx?.dir, b.bodyYaw ?? b.yaw);
      return this.play(
        (set === 'rifle' ? rifleStagger : stagger)[side],
        progress(
          time,
          ctx?.stunS ??
            (b.finishedMove === 'charge' ? d.charge?.wallStunS : undefined) ??
            d.stunOnHeavyS,
        ),
      );
    }
    const attacking =
      state === 'telegraph' || state === 'swing' || state === 'recovery';
    if (b.attack && attacking) {
      const specs = d.boss?.attackAnimations;
      const spec = specs?.[b.attack.kind as keyof typeof specs];
      if (!spec || !(spec.clip in metadata)) return;
      const name = spec.clip as MotionName;
      if (name === 'Cast_Barrier') {
        if (state === 'telegraph')
          return this.play(name, progress(time, b.attack.telegraphS));
      } else
        return this.phases(
          name,
          state,
          time,
          b.attack.telegraphS,
          d.swingActiveS,
          b.attack.recoveryS,
        );
    }
    if (set === 'cast' && b.shieldUp)
      return this.play('Cast_Barrier_Loop', time, true);
    if (b.move || (b.finishedMove && state === 'recovery'))
      return this.special(d, b, time);
    if (set === 'support') {
      const s = b.support;
      if (s?.deploy) {
        // Uklęknięcie na początku, ten sam klip od końca przy wstawaniu.
        const kneelS = metadata.Support_Kneel.durationS;
        const p = s.deploy.progress;
        const leftS = p > 0 ? (time * (1 - p)) / p : Infinity;
        if (time < kneelS || leftS < kneelS)
          return this.play('Support_Kneel', Math.min(time, leftS));
        return this.play('Support_Build_Loop', time - kneelS);
      }
      if (b.healBeam || s?.shield)
        return this.play('Support_Channel_Loop', time, true, 1);
      const name = d.summonAllies ? 'Support_Call' : 'Support_Throw';
      if (s?.summon)
        return this.play(
          'Support_Call',
          metadata.Support_Call.windup * s.summon.progress,
        );
      if (b.supportActionS !== undefined)
        return this.effect(
          name,
          b.supportActionS,
          d.swingActiveS,
          d.recoveryS,
          true,
        );
      if (d.summonAllies || (d.medic && !d.heal)) {
        if (attacking)
          return this.phases(
            name,
            state,
            time,
            d.summonAllies?.telegraphS ?? d.telegraphS,
            d.swingActiveS,
            d.recoveryS,
          );
      }
    }
    const cover = b.cover;
    if (set === 'rifle' && cover) {
      if (cover.phase === 'peekIn' || cover.phase === 'peekOut') {
        const u = cover.phase === 'peekOut' ? cover.phaseT : 1 - cover.phaseT;
        return this.play('Rifle_Cover_Raise', u, true, u);
      }
      if (cover.phase === 'peekHold' && state === 'aim')
        return this.play('Rifle_Aim_Loop', time, true, 1);
      if (cover.phase === 'hide' || cover.crouch > 0)
        return this.play('Rifle_Cover_Loop', time, true);
    }
    if (canGesture(b)) {
      if (b.shaken)
        return this.play(
          set === 'rifle' ? 'Rifle_Shaken_Loop' : 'Melee_Shaken_Loop',
          time,
          true,
        );
      if (ctx?.gesture) return this.play(ctx.gesture, ctx.gestureS ?? 0, true);
      const enemy = ctx?.enemy;
      if (!d.boss && guarding(b, set, enemy)) {
        const idle = idleClip(set);
        // Złoty podział rozsuwa fazy również dla kolejnych identyfikatorów.
        const phase = ((enemy?.id ?? 0) * ((Math.sqrt(5) - 1) / 2)) % 1;
        return this.play(idle, time + phase * metadata[idle].durationS, true);
      }
    }
    const run = b.speed > d.moveSpeed * (d.animation?.jogFromSpeedFrac ?? 0.5);
    if (set === 'boss' || set === 'cast' || set === 'support')
      return this.play(
        set === 'boss'
          ? d.id === 'paragon'
            ? 'Paragon_Ready_Loop'
            : 'Boss_Ready_Loop'
          : set === 'cast'
            ? 'Cast_Ready_Loop'
            : 'Support_Ready_Loop',
        time,
        true,
      );
    if (set === 'pistols') {
      if (
        shot !== undefined &&
        shot < metadata.Pistols_Fire.durationS &&
        (state === 'burst' || state === 'swing' || state === 'cooldown')
      )
        return this.play(
          b.shotLeft ? 'Pistols_Fire_L' : 'Pistols_Fire',
          shot,
          true,
          1,
        );
      if (cover?.phase === 'peekOut' || cover?.phase === 'peekIn') {
        const u = cover.phase === 'peekOut' ? cover.phaseT : 1 - cover.phaseT;
        return this.play('Pistols_Raise', u, true, u);
      }
      if (
        (state === 'aim' || state === 'telegraph') &&
        cover?.phase !== 'peekHold'
      ) {
        const span = Math.min(
          metadata.Pistols_Raise.durationS,
          (ctx?.telegraphS ?? d.aimTelegraphS ?? d.telegraphS) *
            t.raiseFraction,
        );
        if (time < span) {
          const u = progress(time, span);
          return this.play('Pistols_Raise', u, true, u * u * (3 - 2 * u));
        }
      }
      if (
        state === 'aim' ||
        state === 'telegraph' ||
        state === 'burst' ||
        state === 'swing'
      )
        return this.play('Pistols_Aim_Loop', time, true, 1);
      return this.play('Pistols_Ready_Loop', time, true);
    }
    if (set !== 'rifle') {
      if (attacking) {
        const heavy =
          variants(d) === strikes && !!d.attackTags?.includes(PIERCE_BLOCK_TAG);
        const name = heavy
          ? 'Melee_Overhead'
          : (ctx?.strike ?? variants(d)[0]!);
        this.continues = state !== 'telegraph';
        return this.phases(
          name,
          state,
          time,
          ctx?.telegraphS ?? d.telegraphS,
          d.swingActiveS,
          d.recoveryS,
        );
      }
      if (d.kind === 'executor' && !run)
        return this.play('Boss_Ready_Loop', time, true);
      if (
        set !== 'hammer' &&
        b.speed > 0 &&
        b.speed >= d.moveSpeed * (d.animation?.jogFromSpeedFrac ?? 0.5)
      )
        return;
      return this.play(
        set === 'hammer'
          ? 'Hammer_Ready_Loop'
          : set === 'shield'
            ? 'Shield_Ready_Loop'
            : 'Melee_Ready_Loop',
        time,
        true,
      );
    }
    if (state === 'aim' || state === 'telegraph') {
      const span = Math.min(
        metadata.Rifle_Raise.durationS,
        (ctx?.telegraphS ?? d.aimTelegraphS ?? d.telegraphS) * t.raiseFraction,
      );
      if (time < span) {
        const u = progress(time, span);
        return this.play('Rifle_Raise', u, true, u * u * (3 - 2 * u));
      }
      return this.play('Rifle_Aim_Loop', time - span, true, 1);
    }
    if (state === 'burst' || state === 'swing' || state === 'cooldown') {
      // Ostatni strzał przełącza AI w cooldown w tej samej klatce.
      const fire = heavyFire.has(d.id) ? 'Launcher_Fire' : 'Rifle_Fire';
      const age =
        (d.id === 'shotgunner'
          ? (b.burstAgeS ?? (state === 'burst' ? time : shot))
          : shot) ?? (state === 'cooldown' ? Infinity : time);
      if (
        age < metadata[fire].durationS &&
        (fire === 'Launcher_Fire' || state !== 'cooldown' || time < t.aimHoldS)
      )
        return this.play(fire, age, true, 1);
      if (state === 'cooldown' && time >= t.aimHoldS) {
        const cooldown =
          ctx?.cooldownS ??
          ((d.mines?.intervalS ?? d.cooldownS) *
            (b.role === 'suppress'
              ? tuning.enemies.tactics.suppressBreak
              : 1)) /
            (ctx?.rate ?? 1);
        const hold =
          fire === 'Launcher_Fire'
            ? Math.max(t.aimHoldS, metadata[fire].durationS - (age - time))
            : t.aimHoldS;
        const reload = reloadClip(
          d,
          ctx?.available,
          cooldown - hold - t.reloadMarginS,
        );
        const duration = metadata[reload].durationS;
        // Ciężka wyrzutnia: dłuższa obsługa po odrzucie, bez urywania klipu w krótkim oknie.
        const span =
          d.rocket && reload === 'Rifle_Reload'
            ? Math.min(
                duration * t.launcherReloadScale,
                cooldown - hold - t.reloadMarginS,
              )
            : duration;
        const elapsed = time - hold;
        if (cooldown >= hold + duration + t.reloadMarginS) {
          if (elapsed < span)
            return this.play(
              reload,
              (elapsed * duration) / span,
              true,
              1 - progress(elapsed, t.reactionFadeS),
            );
          return this.play('Rifle_Ready_Loop', elapsed - span, true);
        }
      }
      return this.play('Rifle_Aim_Loop', time, true, 1);
    }
    this.play(run ? 'Rifle_Run_Loop' : 'Rifle_Ready_Loop', time, true);
  }
  private phases(
    name: MotionName,
    state: EnemySnapshot['state'],
    time: number,
    windupS: number,
    swingS: number,
    recoveryS: number,
    layered = false,
  ) {
    const data = metadata[name];
    if (!('windup' in data)) return;
    const { windup, impact } = data;
    const u =
      state === 'telegraph'
        ? windup * progress(time, windupS)
        : state === 'swing'
          ? windup + (impact - windup) * swingProgress(time, swingS)
          : impact + (1 - impact) * progress(time, recoveryS);
    this.play(name, u, layered);
  }
  private effect(
    name: MotionName,
    time: number,
    swingS: number,
    recoveryS: number,
    layered = false,
  ) {
    this.phases(
      name,
      time < swingS ? 'swing' : 'recovery',
      time < swingS ? time : time - swingS,
      0,
      swingS,
      recoveryS,
      layered,
    );
  }
  private special(d: EnemyDefinition, b: EnemySnapshot, time: number) {
    const m = b.move;
    if (!m) {
      if (b.finishedMove === 'throw')
        return this.effect(
          'Throw_Crate',
          time,
          d.swingActiveS,
          Math.max(0, d.recoveryS - d.swingActiveS),
        );
      if (b.finishedMove === 'charge')
        return this.play('Charge_End', progress(time, d.recoveryS));
      return;
    }
    const u = progress(m.t, m.durationS);
    switch (m.kind) {
      case 'charge':
        return m.phase === 'windup'
          ? this.play('Charge_Windup', u)
          : this.play('Charge_Run_Loop', m.t, true);
      case 'leap':
        return this.phases(
          'Leap',
          m.phase === 'windup'
            ? 'telegraph'
            : m.phase === 'air'
              ? 'swing'
              : 'recovery',
          m.t,
          m.durationS,
          m.durationS,
          m.durationS,
        );
      case 'fuse':
        return this.play('Fuse', u, true);
      case 'throw':
        return this.play('Throw_Crate', metadata.Throw_Crate.windup * u);
      case 'pull':
        if (m.phase === 'windup')
          return this.play('Pull_Chain', metadata.Pull_Chain.windup * u);
        if (m.phase === 'hook')
          return this.phases('Pull_Chain', 'swing', m.t, 0, d.swingActiveS, 0);
        return this.phases('Pull_Chain', 'recovery', m.t, 0, 0, m.durationS);
      case 'shockwave':
        if (m.phase === 'windup')
          // Fala rusza z końcem zapowiedzi, więc młot opada w jej ostatnich chwilach.
          return this.phases(
            'Hammer_Slam',
            m.t < m.durationS - d.swingActiveS ? 'telegraph' : 'swing',
            m.t < m.durationS - d.swingActiveS
              ? m.t
              : m.t - m.durationS + d.swingActiveS,
            m.durationS - d.swingActiveS,
            d.swingActiveS,
            0,
          );
        return this.phases('Hammer_Slam', 'recovery', m.t, 0, 0, m.durationS);
    }
  }
  seconds(duration: number) {
    const data = metadata[this.clip!];
    if (data.loop) return this.time % duration;
    if (
      'windup' in data ||
      this.clip === 'Rifle_Raise' ||
      this.clip === 'Rifle_Cover_Raise' ||
      this.clip === 'Pistols_Raise' ||
      this.clip === 'Cast_Barrier' ||
      this.clip === 'Fuse' ||
      this.clip === 'Charge_Windup' ||
      this.clip === 'Charge_End' ||
      this.clip!.includes('Stagger')
    )
      return this.time * duration;
    return Math.min(duration, this.time);
  }
}
function progress(time: number, duration: number) {
  return Math.min(1, Math.max(0, time / Math.max(Number.EPSILON, duration)));
}
function swingProgress(time: number, duration: number) {
  const u = progress(time, duration);
  return u - tuning.enemies.enemyMotions.swingEase * Math.sin(Math.PI * u);
}
