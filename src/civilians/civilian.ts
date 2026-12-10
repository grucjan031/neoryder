import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { Health } from '../combat/damage';
import type { Stats } from '../core/stats';
import type { CivilianDefinition, CivilianTemper } from './civilianSchema';
import {
  advanceMotion,
  motionFade,
  type CivilianClip,
  type Motion,
} from './rigPose';
import type { RagdollPose } from './ragdoll';

export interface CivilianSnapshot {
  id: EntityId;
  definition: string;
  variant: number;
  position: Vec3;
  yaw: number;
  hp: number;
  state:
    | 'idle'
    | 'startled'
    | 'fleeing'
    | 'crouching'
    | 'surrendering'
    | 'prone'
    /** Run20: śpi pijany. */
    | 'asleep'
    /** Run20: obudzony, zdezorientowany, chwiejnie łazi. */
    | 'groggy'
    | 'dead';
  temper: CivilianTemper;
  /** Ostatnie znane miejsce zagrożenia (strzał, wybuch, gracz). */
  threat: Vec3 | null;
  /** Strzał padł tuż obok. */
  close: boolean;
  /** Czas od ostatniego zagrożenia w stanach, które na nie czekają. */
  calmS: number;
  stuckS: number;
  reactionS: number;
  hideSpot: Vec3 | null;
  deathS: number;
  fallDirection: Vec3;
  fallHeightM: number;
}

export interface CivilianEnvironment {
  visible(from: Vec3, to: Vec3): boolean;
  /** `undefined`: w tym kroku wybierał już ktoś inny, ponów w następnym. */
  reserve(from: Vec3, threat: Vec3): Vec3 | null | undefined;
  /** Yaw najbliższy `yaw`, przy którym leżące ciało mieści się na podłodze; `null`, gdy brak miejsca. */
  proneYaw?(position: Vec3, yaw: number): number | null;
  next(from: Vec3, to: Vec3): Vec3;
  move(from: Vec3, delta: Vec3): Vec3;
  panicked(id: EntityId): void;
}

const CLIPS: Partial<Record<CivilianSnapshot['state'], CivilianClip>> = {
  crouching: 'Cower_Loop',
  fleeing: 'Jog_Fwd_Loop',
  surrendering: 'Hands_Up_Loop',
  prone: 'Prone_Loop',
  startled: 'Idle_Loop',
};
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Wyłącznie symulacja. Snapshot zawiera cały stan zachowania, bez obiektów renderu. */
export class Civilian {
  readonly current: CivilianSnapshot;
  previous: CivilianSnapshot;
  readonly motion: Motion;
  velocity: Vec3 = { x: 0, y: 0, z: 0 };
  lastDt = 0;
  ragdoll?: RagdollPose;
  /** Stała cecha osoby 0–1: rozrzuca zwłoki, by tłum nie reagował jednocześnie. */
  private readonly nerve: number;
  /** Run20: los przebudzenia tej osoby (0–1); raz na drzemkę. */
  private readonly wakeRoll: number;
  private wakeTried = false;
  private groggyS = 0;
  private initialCower = false;

  constructor(
    id: EntityId,
    readonly definition: CivilianDefinition,
    position: Vec3,
    yaw: number,
    variant: number,
    private readonly health: Health,
    private readonly stats: Stats,
    private readonly params: Tuning['civilians'],
    private readonly env: CivilianEnvironment,
    temper: CivilianTemper = 'flee',
    initialState?: 'dead' | 'cowering',
  ) {
    this.nerve = (Math.imul(id, 1597334677) >>> 0) / 2 ** 32;
    this.wakeRoll = (Math.imul(id ^ 0x5bd1e995, 2246822519) >>> 0) / 2 ** 32;
    // Deterministyczne przesunięcie fazy, by goście nie poruszali się synchronicznie.
    this.motion = {
      clip: definition.sleeper?.clip ?? definition.idleClip,
      time: ((Math.imul(id, 2654435761) >>> 0) / 2 ** 32) * 7,
    };
    this.current = {
      id,
      definition: definition.id,
      variant,
      position: { ...position },
      yaw,
      hp: health.current,
      state: definition.sleeper ? 'asleep' : 'idle',
      temper,
      threat: null,
      close: false,
      calmS: 0,
      stuckS: 0,
      reactionS: 0,
      hideSpot: null,
      deathS: 0,
      fallDirection: { x: 0, y: 0, z: -1 },
      fallHeightM: params.bodyHeightM,
    };
    if (initialState === 'dead') {
      health.set(0);
      this.kill(null);
      this.current.deathS = params.fallDurationS;
      this.motion.clip = 'Idle_Loop';
    } else if (initialState === 'cowering') {
      this.initialCower = true;
      this.current.state = 'crouching';
      this.current.threat = { ...position };
      this.motion.clip = 'Cower_Loop';
    }
    this.previous = this.snapshot();
  }

  kill(dir: Vec3 | null): boolean {
    const s = this.current;
    if (s.state === 'dead') return false;
    const posture = this.posture();
    s.fallHeightM =
      posture === 'crouching'
        ? this.params.crouchHeightM
        : posture === 'prone'
          ? this.params.proneRadiusM * 2
          : this.params.bodyHeightM;
    s.state = 'dead';
    s.hp = 0;
    const x = dir?.x ?? Math.sin(s.yaw),
      z = dir?.z ?? Math.cos(s.yaw);
    const length = Math.hypot(x, z);
    s.fallDirection =
      length > 0
        ? { x: x / length, y: 0, z: z / length }
        : { x: Math.sin(s.yaw), y: 0, z: Math.cos(s.yaw) };
    return true;
  }

  step(dt: number, player: Vec3 | null): void {
    this.previous = this.snapshot();
    if (!(dt > 0)) return;
    const s = this.current;
    this.lastDt = dt;
    s.hp = this.health.current;
    if (s.state === 'dead') {
      s.deathS = Math.min(this.params.fallDurationS, s.deathS + dt);
      return;
    }
    this.moveAlive(dt, player);
    this.velocity = {
      x: (s.position.x - this.previous.position.x) / dt,
      y: (s.position.y - this.previous.position.y) / dt,
      z: (s.position.z - this.previous.position.z) / dt,
    };
    const walking = this.moved();
    const standing =
      s.state === 'asleep'
        ? this.definition.sleeper!.clip
        : s.state === 'groggy'
          ? walking
            ? 'Jog_Fwd_Loop'
            : 'Idle_Loop'
          : s.state === 'fleeing' && !walking
            ? 'Idle_Loop'
            : CLIPS[s.state];
    advanceMotion(
      this.motion,
      standing ?? this.definition.idleClip,
      // Pijany powłóczy nogami: klip biegu w zwolnionym tempie.
      s.state === 'groggy' && walking ? dt * this.params.drunkStrideRate : dt,
      motionFade(this.motion, this.params),
    );
  }

  /** Hałas, trafienie obok albo świadectwo śmierci. `close` znaczy: kule latają tuż obok. */
  alarm(point: Vec3, close: boolean): void {
    const s = this.current;
    if (s.state === 'dead') return;
    if (s.state === 'crouching') {
      if (this.initialCower) {
        s.calmS = 0;
        s.threat = { ...point };
      }
      return;
    }
    if (s.state === 'asleep') return this.rouse(point, close);
    if (s.state === 'groggy') {
      s.threat = { ...point };
      s.calmS = 0;
      // Dopiero kule tuż obok trzeźwią: pada na ziemię jak inni.
      if (close) {
        s.close = true;
        this.drop();
        this.env.panicked(s.id);
      }
      return;
    }
    s.threat = { ...point };
    s.close ||= close;
    s.calmS = 0;
    if (s.state === 'idle') {
      s.state = 'startled';
      s.reactionS = 0;
      this.env.panicked(s.id);
    } else if (close && s.state === 'surrendering') this.drop();
    else if (close && s.state === 'fleeing' && s.temper === 'prone')
      this.drop();
  }

  /** Postawa ciała dla kapsuły, celów i miejsca na leżenie. */
  posture(): 'standing' | 'crouching' | 'prone' {
    const s = this.current.state;
    if (s === 'asleep')
      return this.definition.sleeper!.clip === 'Prone_Loop'
        ? 'prone'
        : 'crouching';
    return s === 'crouching' || s === 'prone' ? s : 'standing';
  }

  /** Śpiący: budzi się albo śpi dalej; los raz na drzemkę, kule tuż obok podwajają szansę. */
  private rouse(point: Vec3, close: boolean): void {
    const s = this.current;
    const chance = this.definition.sleeper!.wakeChance * (close ? 2 : 1);
    if (this.wakeTried && !close) return;
    this.wakeTried = true;
    if (this.wakeRoll >= chance) return;
    s.state = 'groggy';
    s.threat = { ...point };
    s.calmS = 0;
    s.reactionS = 0;
    this.groggyS = 0;
  }

  /** Obudzony pijak: wstaje, gapi się na źródło hałasu lub gracza i chwiejnie łazi; potem znowu zasypia. */
  private stagger(dt: number, player: Vec3 | null): void {
    const s = this.current;
    const t = this.params;
    this.groggyS += dt;
    s.calmS += dt;
    if (this.groggyS < t.drunkStandS) return;
    const near = player && this.faced(player, t.drunkStareM);
    if (near) {
      s.calmS = 0;
      this.face(player, dt * 0.6);
      return;
    }
    if (s.calmS >= t.drunkCalmS * (0.7 + 0.6 * this.nerve)) return this.doze();
    // Cykl: gapi się w stronę hałasu, potem robi kilka chwiejnych kroków.
    const cycle = (this.groggyS + this.nerve * 7) % t.drunkCycleS;
    if (cycle < t.drunkCycleS * 0.45) {
      if (s.threat) this.face(s.threat, dt * 0.5);
      return;
    }
    s.yaw +=
      Math.sin(this.groggyS * 1.7 + this.nerve * 11) * t.drunkWeaveRad * dt;
    const step = t.drunkWalkMps * dt;
    const before = s.position;
    s.position = this.env.move(s.position, {
      x: Math.sin(s.yaw) * step,
      y: 0,
      z: Math.cos(s.yaw) * step,
    });
    // Ściana albo mebel: odwraca się w bok.
    if (flat(before, s.position) < step / 3) s.yaw += Math.PI * 0.6;
  }

  /** Znowu zasypia tam, gdzie stoi; leżący potrzebuje miejsca, inaczej skula się. */
  private doze(): void {
    const s = this.current;
    if (this.definition.sleeper!.clip === 'Prone_Loop' && this.env.proneYaw) {
      const yaw = this.env.proneYaw(s.position, s.yaw);
      if (yaw === null) {
        s.state = 'crouching';
        return;
      }
      s.yaw = yaw;
    }
    s.state = 'asleep';
    s.threat = null;
    this.wakeTried = false;
  }

  private moved(): boolean {
    return flat(this.current.position, this.previous.position) > 1e-4;
  }

  private moveAlive(dt: number, player: Vec3 | null) {
    const s = this.current;
    switch (s.state) {
      case 'crouching':
        if (!this.initialCower) return;
        if (player && this.faced(player, this.params.residentThreatM)) {
          s.calmS = 0;
          s.threat = { ...player };
          return;
        }
        s.calmS += dt;
        if (s.calmS < this.params.residentCalmS) return;
        this.initialCower = false;
        s.temper = 'flee';
        s.state = 'fleeing';
        break;
      case 'asleep':
        if (player && this.faced(player, this.params.drunkWakeNearM))
          this.rouse(player, false);
        return;
      case 'groggy':
        this.stagger(dt, player);
        return;
      case 'idle':
        if (!player || !this.sees(player)) {
          s.reactionS = 0;
          return;
        }
        s.reactionS += dt;
        if (s.reactionS < this.definition.reactionS) return;
        s.threat = { ...player };
        this.env.panicked(s.id);
        this.react(player);
        break;
      case 'startled':
        if (s.threat) this.face(s.threat, dt);
        s.reactionS += dt;
        if (s.reactionS < this.params.startleS * (0.5 + this.nerve)) return;
        this.react(player);
        break;
      case 'surrendering':
        this.surrender(dt, player);
        return;
      case 'prone':
        this.lie(dt, player);
        return;
    }
    if (this.current.state === 'fleeing') this.flee(dt, player);
  }

  /** Wybór zachowania: usposobienie, ale tylko wtedy, gdy ma sens w tej sytuacji. */
  private react(player: Vec3 | null): void {
    const s = this.current;
    if (
      s.temper === 'surrender' &&
      !s.close &&
      player &&
      this.faced(player, this.params.surrenderRangeM)
    ) {
      s.state = 'surrendering';
      s.calmS = 0;
    } else if (s.temper === 'prone' || (s.temper === 'surrender' && s.close))
      this.drop();
    else s.state = 'fleeing';
  }

  private surrender(dt: number, player: Vec3 | null): void {
    const s = this.current;
    if (player && this.faced(player, this.params.surrenderRangeM * 1.4)) {
      s.calmS = 0;
      s.threat = { ...player };
      this.face(player, dt);
      return;
    }
    s.calmS += dt;
    if (s.calmS >= this.params.surrenderCalmS * (0.7 + 0.6 * this.nerve))
      s.state = 'fleeing';
  }

  private lie(dt: number, player: Vec3 | null): void {
    const s = this.current;
    if (player && this.faced(player, this.params.proneThreatM)) {
      s.calmS = 0;
      s.threat = { ...player };
      return;
    }
    s.calmS += dt;
    if (s.calmS < this.params.proneCalmS * (0.7 + 0.6 * this.nerve)) return;
    s.close = false;
    // Wstaje i próbuje dobiec do kryjówki; bez wolnej kryjówki kuca na miejscu.
    s.temper = 'flee';
    s.state = 'fleeing';
  }

  /** Pada głową od zagrożenia; gdzie ciało się nie mieści, kuca. */
  private drop(): void {
    const s = this.current;
    const away = s.threat
      ? Math.atan2(s.position.x - s.threat.x, s.position.z - s.threat.z)
      : s.yaw;
    const yaw = this.env.proneYaw ? this.env.proneYaw(s.position, away) : away;
    s.calmS = 0;
    if (yaw === null) {
      s.state = 'crouching';
      return;
    }
    s.yaw = yaw;
    s.state = 'prone';
  }

  private flee(dt: number, player: Vec3 | null): void {
    const s = this.current;
    const threat = player ?? s.threat;
    if (!s.hideSpot && threat) {
      const spot = this.env.reserve(s.position, s.threat ?? threat);
      if (spot === undefined) return;
      if (!spot) {
        if (s.temper === 'flee') s.state = 'crouching';
        else this.drop();
        return;
      }
      s.hideSpot = spot;
    }
    if (!s.hideSpot) return;
    if (
      Math.hypot(
        s.hideSpot.x - s.position.x,
        s.hideSpot.y - s.position.y,
        s.hideSpot.z - s.position.z,
      ) <= this.params.arrivalM
    ) {
      s.state = 'crouching';
      return;
    }
    const goal = this.env.next(s.position, s.hideSpot);
    const dx = goal.x - s.position.x,
      dz = goal.z - s.position.z;
    const distance = Math.hypot(dx, dz);
    const step = Math.min(distance, this.stats.get('moveSpeed') * dt);
    if (distance > 0) {
      const before = s.position;
      s.yaw = Math.atan2(dx, dz);
      s.position = this.env.move(s.position, {
        x: (dx / distance) * step,
        y: goal.y - s.position.y,
        z: (dz / distance) * step,
      });
      if (flat(before, s.position) > step / 4) {
        s.stuckS = 0;
        return;
      }
    }
    s.stuckS += dt;
    if (s.stuckS >= this.params.fleeStuckS) s.state = 'crouching';
  }

  private face(point: Vec3, dt: number): void {
    const s = this.current;
    let delta =
      Math.atan2(point.x - s.position.x, point.z - s.position.z) - s.yaw;
    delta -= Math.PI * 2 * Math.round(delta / (Math.PI * 2));
    const limit = this.params.turnRadS * dt;
    s.yaw += Math.max(-limit, Math.min(limit, delta));
  }

  snapshot(): CivilianSnapshot {
    const s = this.current;
    return {
      ...s,
      position: { ...s.position },
      hideSpot: s.hideSpot ? { ...s.hideSpot } : null,
      threat: s.threat ? { ...s.threat } : null,
      fallDirection: { ...s.fallDirection },
    };
  }

  private sees(player: Vec3): boolean {
    const s = this.current;
    const dx = player.x - s.position.x,
      dz = player.z - s.position.z;
    const dy = player.y - s.position.y;
    const distance = Math.hypot(dx, dy, dz);
    if (distance > this.definition.visionRangeM) return false;
    const horizontal = Math.hypot(dx, dz);
    if (
      horizontal > 0 &&
      (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / horizontal <
        Math.cos((this.definition.visionAngleDeg * Math.PI) / 360)
    )
      return false;
    return this.clear(player);
  }

  /** Gracz w zasięgu i bez ściany po drodze, bez względu na kierunek patrzenia. */
  private faced(player: Vec3, range: number): boolean {
    const s = this.current;
    return (
      Math.hypot(
        player.x - s.position.x,
        player.y - s.position.y,
        player.z - s.position.z,
      ) <= range && this.clear(player)
    );
  }

  private clear(player: Vec3): boolean {
    const { position, state } = this.current;
    const t = this.params;
    return this.env.visible(
      {
        ...position,
        y: position.y + (state === 'prone' ? t.proneRadiusM * 2 : t.eyeHeightM),
      },
      { ...player, y: player.y + t.eyeHeightM },
    );
  }
}
