import push from '../data/powers/push.json';
import type { Action, InputSnapshot } from '../core/input';
import { SIM_DT } from '../core/loop';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';

export interface BotView {
  position: Vec3;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  enemies: (Vec3 & { shieldUp?: boolean })[];
  objectives: Record<string, string>;
  state: string;
  failure?: string;
  terrain?: (dx: number, dz: number) => number;
  obstructed?: (target: Vec3) => boolean;
  encounterTargets?: Record<string, Vec3[]>;
  openGates?: string[];
  cleared?: string[];
  encounters?: string[];
  failureObjective?: string;
  captive?: { subdued: boolean; captured: boolean; position: Vec3 };
  wind?: Vec3;
  grounded?: boolean;
  repair?: Vec3;
  kills?: number;
  progress?: Record<string, number>;
  cooling?: boolean;
  escort?: { state: string; position: Vec3 };
  payload?: {
    status: string;
    position: Vec3;
    lengthM: number;
    distanceM: number;
  };
  pickup?: { id: string; position: Vec3 };
}
export interface BotStop {
  id: string;
  point: Vec3;
  kind?: string;
  radius?: number;
  ride?: boolean;
  shoot?: Vec3;
  guardRadius?: number;
  waitForClock?: boolean;
}
const horizontal = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (n: number) => Math.atan2(Math.sin(n), Math.cos(n));
type Tactics = keyof typeof tuning.bot.tactics;
const campaignTactics: Readonly<Record<string, Tactics>> = {
  'm01-maszty': 'advance',
  'm02-punkt-kontrolny': 'advance',
  'm04-ladunek-klasy-k': 'convoy',
  'm05-adiutant': 'advance',
  'm07-nocny-dyzur': 'advance',
  'm09-brat': 'advance',
  'm10-archiwum': 'advance',
  'm13-kamerton': 'distant',
  'm14-palacz': 'flank',
  'm17-przerwa-w-dostawie': 'flank',
  'm18-strojenie': 'suppress',
};
const assistTactics: Readonly<Record<string, Tactics>> = {
  'm13-kamerton': 'flank',
  'm18-strojenie': 'advance',
};
export class MissionBot {
  private readonly rules: typeof tuning.bot;
  private readonly pursueHidden: boolean;
  private readonly closeOnShield: boolean;
  private pushAt = 0;
  private cursor = 0;
  private path: Vec3[] = [];
  private previous = new Set<Action>();
  private best = Infinity;
  private idle = 0;
  private time = 0;
  private progress = 0;
  private kills = 0;
  private wait = 0;
  get target() {
    return this.stops[this.cursor]?.id ?? 'wyjście';
  }
  get stuck() {
    return this.idle >= this.rules.stuckS || this.wait >= this.rules.waitS;
  }
  constructor(
    private readonly stops: BotStop[],
    private readonly graph?: { path(a: Vec3, b: Vec3): Vec3[] },
    private readonly narrowWalkways = false,
    private readonly preferGraph = true,
    private readonly blocked?: (view: BotView, goal: Vec3) => Vec3 | undefined,
    private readonly missionId = '',
    assisted = false,
  ) {
    const tactic = assisted
      ? (assistTactics[missionId] ?? campaignTactics[missionId])
      : campaignTactics[missionId];
    this.pursueHidden = tactic === 'suppress';
    this.closeOnShield = tactic !== 'distant';
    this.rules = tactic
      ? { ...tuning.bot, ...tuning.bot.tactics[tactic] }
      : tuning.bot;
  }
  next(view: BotView): InputSnapshot {
    const rules = this.rules;
    if (view.obstructed) {
      const blocked = view.obstructed;
      view = { ...view, enemies: view.enemies.filter((e) => !blocked(e)) };
    }
    const held = new Set<Action>();
    const p = view.position;
    let stop = this.stops[this.cursor];
    while (
      stop &&
      (view.objectives[stop.id] === 'done' ||
        (!(stop.id in view.objectives) &&
          horizontal(p, stop.point) < rules.waypointM))
    ) {
      stop = this.stops[++this.cursor];
      this.path = [];
      this.best = Infinity;
      this.idle = 0;
      this.wait = 0;
    }
    const recover =
      this.idle >= rules.sidestepAfterS &&
      this.idle - SIM_DT < rules.sidestepAfterS;
    if (
      stop &&
      !stop.ride &&
      !this.narrowWalkways &&
      !this.path.length &&
      ((this.preferGraph && this.best === Infinity) || recover)
    )
      this.path = this.graph?.path(p, stop.point) ?? [];
    while (this.path[0] && horizontal(p, this.path[0]) < rules.waypointM)
      this.path.shift();
    let dest = this.path[0] ?? stop?.point ?? p;
    const escort = view.escort;
    if (escort?.state === 'holding') dest = escort.position;
    else if (
      escort?.state === 'following' &&
      horizontal(p, escort.position) > tuning.prototypes.escort.leashResumeM
    )
      dest = p;
    if (view.pickup?.id === stop?.id && view.pickup)
      dest = view.pickup.position;
    if (
      (stop?.kind === 'escortPayload' ||
        view.payload?.status === 'waitingPlayer') &&
      view.payload &&
      view.payload.status !== 'arrived'
    )
      dest = {
        ...view.payload.position,
        z:
          view.payload.position.z +
          tuning.prototypes.payload.bodyHalfWidthM +
          rules.floorProbeM,
      };
    if (stop?.radius && view.progress?.[stop.id] === 1) {
      const previous = this.stops[this.cursor - 1]?.point;
      const dx = (previous?.x ?? p.x) - stop.point.x,
        dz = (previous?.z ?? p.z) - stop.point.z;
      const length = Math.hypot(dx, dz) || 1;
      const retreat = stop.radius + rules.floorProbeM;
      dest = {
        x: stop.point.x + (retreat * dx) / length,
        y: p.y,
        z: stop.point.z + (retreat * dz) / length,
      };
    }
    if (view.repair && stop?.kind === 'uplink') dest = view.repair;
    if (stop?.waitForClock) dest = p;
    const captive =
      view.captive?.subdued && !view.captive.captured
        ? view.captive.position
        : undefined;
    if (captive) dest = captive;
    if (
      stop &&
      !captive &&
      !view.enemies.length &&
      this.idle > rules.jumpAfterS
    ) {
      if (stop.kind === 'reach' && (this.blocked || this.pursueHidden)) {
        const enemies = Object.values(view.encounterTargets ?? {}).flat();
        const nearest = enemies.reduce<Vec3 | undefined>(
          (best, e) =>
            !best || horizontal(p, e) < horizontal(p, best) ? e : best,
          undefined,
        );
        if (nearest && horizontal(p, nearest) < rules.combatRangeM)
          dest = nearest;
      } else dest = this.blocked?.(view, stop.point) ?? dest;
    }
    if (view.cooling) held.add('coolWeapon');
    const progress = view.progress?.[stop?.id ?? ''] ?? 0;
    if (progress > this.progress || this.kills !== (view.kills ?? 0)) {
      this.idle = 0;
      this.wait = 0;
    }
    this.progress = progress;
    this.kills = view.kills ?? 0;
    if (
      (stop?.guardRadius || (stop?.ride && stop.kind === 'reach')) &&
      stop &&
      view.enemies.length
    ) {
      const phase = this.time / rules.evadeS;
      const radius = stop.guardRadius ?? rules.floorProbeM;
      dest = {
        ...stop.point,
        x: stop.point.x + radius * Math.cos(phase),
        z: stop.point.z + radius * Math.sin(phase),
      };
      if (stop.guardRadius) held.add('power2');
    }
    const distance = horizontal(p, dest);
    const remaining =
      view.payload && stop?.kind === 'escortPayload'
        ? view.payload.lengthM -
          view.payload.distanceM +
          Math.max(0, distance - tuning.prototypes.payload.pushRadiusM)
        : stop
          ? horizontal(p, stop.point)
          : 0;
    const moving =
      distance >
      (this.path.length || !(stop?.id && stop.id in view.objectives)
        ? rules.waypointM
        : rules.goalM);
    if (remaining + rules.progressM < this.best) {
      this.best = remaining;
      this.idle = 0;
    }
    if (moving) {
      this.idle += SIM_DT;
      this.wait = 0;
    } else {
      this.wait += SIM_DT;
      this.idle = 0;
      held.add('power2');
    }
    let enemy =
      view.enemies.reduce<Vec3 | undefined>(
        (best, e) =>
          !best ||
          Math.hypot(e.x - p.x, e.z - p.z, e.y - p.y) <
            Math.hypot(best.x - p.x, best.z - p.z, best.y - p.y)
            ? e
            : best,
        undefined,
      ) ?? stop?.shoot;
    if (stop?.shoot) enemy = stop.shoot;
    const shielding =
      this.closeOnShield && enemy && 'shieldUp' in enemy && enemy.shieldUp;
    const heading = (g: Vec3) => Math.atan2(p.x - g.x, p.z - g.z);
    const traverse = this.narrowWalkways && moving;
    if (captive) enemy = undefined;
    if (traverse && moving && !view.enemies.length) enemy = undefined;
    const yaw = enemy ? heading(enemy) : moving ? heading(dest) : view.yaw;
    const pitch = enemy
      ? Math.atan2(
          enemy.y -
            p.y -
            (tuning.player.eyeHeight - tuning.player.capsuleHeight / 2),
          horizontal(p, enemy),
        )
      : 0;
    const max = rules.turnRadS * SIM_DT;
    const rotate = (r: number) =>
      -Math.max(-max, Math.min(max, r)) / tuning.player.lookSensitivity;
    const yawError = angle(yaw - view.yaw);
    // Slot 1 to ostrze; broń palna bota (blaster) siedzi w slocie podręcznym.
    if (!this.time) held.add('weapon3');
    if (enemy) held.add('aim');
    if (
      enemy &&
      Math.abs(yawError) < rules.aimTolerance &&
      Math.abs(pitch - view.pitch) < rules.aimTolerance
    )
      held.add('attack');
    if (
      (shielding || stop?.ride || this.missionId === 'm20-cisza') &&
      enemy &&
      horizontal(p, enemy) < push.range &&
      Math.abs(yawError) < rules.aimTolerance &&
      this.time >= this.pushAt
    ) {
      held.add('power');
      this.pushAt = this.time + push.cooldownS;
    }
    const fighting =
      enemy &&
      !stop?.shoot &&
      !shielding &&
      !traverse &&
      !this.narrowWalkways &&
      !stop?.ride &&
      stop?.kind !== 'escortPayload' &&
      !(this.missionId === 'm20-cisza' && stop?.kind === 'defend') &&
      !(this.missionId === 'm09-brat' && stop?.id === 'cp-rampa') &&
      horizontal(p, enemy) < rules.combatRangeM;
    if (enemy && fighting && moving && this.idle < rules.stuckS / 2) {
      if (horizontal(p, enemy) < rules.retreatRangeM) held.add('moveBack');
      held.add(
        Math.floor(this.time / rules.evadeS) % 2 ? 'moveRight' : 'moveLeft',
      );
    }
    if (
      !(
        traverse &&
        enemy &&
        !stop?.ride &&
        !view.wind &&
        this.idle < rules.sidestepAfterS
      ) &&
      (!fighting || this.idle >= rules.stuckS / 2) &&
      moving &&
      (enemy || Math.abs(yawError) < rules.turnBeforeMoving)
    ) {
      const bearing = angle(heading(dest) - view.yaw);
      if (Math.cos(bearing) > rules.turnBeforeMoving) held.add('moveForward');
      if (Math.cos(bearing) < -rules.turnBeforeMoving) held.add('moveBack');
      if (Math.sin(bearing) > rules.turnBeforeMoving) held.add('moveLeft');
      if (Math.sin(bearing) < -rules.turnBeforeMoving) held.add('moveRight');
      if (!this.narrowWalkways || distance > rules.floorProbeM * 2)
        held.add('sprint');
    }
    const phase = this.idle % (rules.sidestepAfterS + rules.sidestepS);
    if (phase >= rules.jumpAfterS && !(this.narrowWalkways && enemy))
      held.add('jump');
    if (
      (phase >= rules.sidestepAfterS && !(this.narrowWalkways && enemy)) ||
      (enemy &&
        !this.narrowWalkways &&
        !traverse &&
        !captive &&
        view.hp < view.maxHp * rules.lowHpFraction)
    )
      held.add(
        Math.floor(this.time / rules.evadeS) % 2 ? 'moveRight' : 'moveLeft',
      );
    if (stop?.kind === 'defend' && enemy && !moving)
      held.add(
        Math.floor(this.time / rules.evadeS) % 2 ? 'moveRight' : 'moveLeft',
      );
    if (stop?.ride && !moving && enemy) {
      held.add(
        Math.floor(this.time / rules.evadeS) % 2 ? 'moveLeft' : 'moveRight',
      );
    }
    if (view.wind && (!view.grounded || held.has('jump'))) {
      const cross =
        view.wind.x * Math.cos(view.yaw) - view.wind.z * Math.sin(view.yaw);
      if (Math.abs(cross) > rules.turnBeforeMoving)
        held.add(cross > 0 ? 'moveLeft' : 'moveRight');
    }
    if (view.terrain && !this.narrowWalkways && !stop?.ride) {
      const forward =
        Number(held.has('moveForward')) - Number(held.has('moveBack'));
      const right =
        Number(held.has('moveRight')) - Number(held.has('moveLeft'));
      if (forward || right) {
        const desired = Math.atan2(right, forward);
        const yawAfter = view.yaw + Math.max(-max, Math.min(max, yawError));
        const clearance = (turn: number) =>
          view.terrain!(-Math.sin(yawAfter - turn), -Math.cos(yawAfter - turn));
        if (clearance(desired) < rules.floorProbeM) {
          const directions = Array.from(
            { length: 8 },
            (_, i) => (i * Math.PI) / 4,
          );
          directions.sort(
            (a, b) =>
              Math.abs(angle(a - desired)) - Math.abs(angle(b - desired)),
          );
          const safe = directions.find(
            (dir) => clearance(dir) >= rules.floorProbeM,
          );
          if (safe !== undefined || clearance(desired) < 0) {
            held.delete('moveLeft');
            held.delete('moveRight');
            held.delete('moveForward');
            held.delete('moveBack');
            if (safe !== undefined) {
              if (Math.cos(safe) > rules.turnBeforeMoving)
                held.add('moveForward');
              if (Math.cos(safe) < -rules.turnBeforeMoving)
                held.add('moveBack');
              if (Math.sin(safe) > rules.turnBeforeMoving)
                held.add('moveRight');
              if (Math.sin(safe) < -rules.turnBeforeMoving)
                held.add('moveLeft');
            }
          }
        }
      }
    }
    // Po transferze okrążaj odsłonięty rdzeń zamiast biec pod niego.
    const orbit = stop?.shoot && this.missionId === 'm20-cisza';
    if ((stop?.guardRadius || orbit) && view.grounded) held.add('jump');
    if (orbit) {
      held.delete('moveRight');
      held.delete('moveForward');
      held.delete('moveBack');
      held.delete('aim');
      held.delete('power2');
      held.delete('sprint');
      held.add('moveLeft');
    }
    const pressed = new Set([...held].filter((a) => !this.previous.has(a)));
    const released = new Set([...this.previous].filter((a) => !held.has(a)));
    this.previous = held;
    this.time += SIM_DT;
    return {
      held,
      pressed,
      released,
      lookDelta: { x: rotate(yawError), y: rotate(pitch - view.pitch) },
    };
  }
}
