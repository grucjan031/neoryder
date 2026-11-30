import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import {
  EscortNpc,
  type EscortNavigation,
  type EscortSnapshot,
} from './escortNpc';
import type { LevelDefinition } from './levelSchema';
import type { MissionCheckpoint } from './missionCheckpoint';

type SavedEscort = NonNullable<MissionCheckpoint['escort']>;
type Definition = NonNullable<LevelDefinition['escort']>;
const distance = (a: Vec3, b: Vec3) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Bajt wykorzystuje ruch cywila. Cel marszu zmienia się przy alarmie i obsłudze terminala. */
export class MissionEscort {
  private npc!: EscortNpc;
  private hideSpot?: number;
  private alarmHandled = false;
  private unreachableS = 0;
  // EscortNpc automatycznie ewakuuje przy punkcie. W misji dopiero interakcja z klapą go ustawia.
  private readonly exit = { x: Infinity, y: 0, z: Infinity };
  private readonly movement: Tuning['prototypes']['escort'];
  constructor(
    readonly definition: Definition,
    private readonly nav: EscortNavigation,
    private readonly tuning: Tuning,
  ) {
    this.movement = { ...tuning.prototypes.escort };
    this.restore();
  }
  restore(saved?: SavedEscort) {
    this.unreachableS = 0;
    const position = saved?.position ?? this.definition.start;
    this.exit.x = this.exit.z = Infinity;
    this.npc = new EscortNpc(position, this.exit, this.nav, this.movement);
    this.hideSpot =
      saved?.hideSpot !== undefined && this.definition.hideSpots[saved.hideSpot]
        ? saved.hideSpot
        : undefined;
    this.alarmHandled = saved?.alarmHandled ?? false;
    if (saved ? saved.state !== 'waiting' : !this.definition.startAfter)
      this.npc.free();
    if (!saved) return;
    this.npc.setHp(saved.hp);
    if (saved.state === 'evacuated') this.evacuate();
    if (saved.state === 'holding' && this.hideSpot === undefined) {
      this.movement.leashM = this.tuning.prototypes.escort.leashM;
      this.npc.step(1, {
        ...position,
        x: position.x + this.movement.leashM + 1,
      });
    }
  }
  snapshot(): EscortSnapshot {
    const s = this.npc.snapshot();
    if (
      this.hideSpot !== undefined &&
      !this.npc.finished &&
      this.at(
        this.definition.hideSpots[this.hideSpot]!,
        this.movement.colliderRadiusM,
      )
    ) {
      s.state = 'holding';
      s.motion = 'idle';
    }
    return s;
  }
  checkpoint(): SavedEscort {
    const { position, hp, state } = this.snapshot();
    return {
      position,
      hp,
      state,
      hideSpot: this.hideSpot,
      alarmHandled: this.alarmHandled,
    };
  }
  at(point: Vec3, radius: number) {
    return !this.npc.finished && distance(this.npc.position, point) <= radius;
  }
  atStation() {
    return this.at(
      this.definition.station,
      this.tuning.missions.salaMonitorow.escortStationM,
    );
  }
  nearPlayer(player: Vec3) {
    return this.at(player, this.tuning.missions.salaMonitorow.escortExitM);
  }
  setHp(hp: number) {
    this.npc.setHp(hp);
  }
  teleport(p: Vec3) {
    this.npc.teleport(p.x, p.z, p.y);
    this.unreachableS = 0;
    this.hideSpot = undefined;
    this.alarmHandled = false;
  }
  evacuate() {
    Object.assign(this.exit, this.npc.position);
    this.npc.step(1, this.npc.position);
  }
  step(
    dt: number,
    player: Vec3,
    alarm: boolean,
    download: boolean,
    started = true,
    yaw = 0,
  ) {
    if (this.npc.finished || !started || dt <= 0) return;
    this.npc.free();
    const from = this.npc.position;
    // next korzysta z buforowanego pola odległości; pełną trasę sprawdzamy tylko przy braku kroku.
    const reachable = (to: Vec3) =>
      distance(from, to) < this.movement.colliderRadiusM ||
      distance(from, this.nav.next(from, to)) > 0 ||
      this.nav.path(from, to).length > 0;
    if (reachable(player) || this.definition.hideSpots.some(reachable))
      this.unreachableS = 0;
    else if (
      (this.unreachableS += dt) + 1e-9 >=
      this.tuning.missions.salaMonitorow.escortRecoveryS
    ) {
      const behind = {
        ...player,
        x:
          player.x +
          Math.sin(yaw) * this.tuning.prototypes.escort.followDistanceM,
        z:
          player.z +
          Math.cos(yaw) * this.tuning.prototypes.escort.followDistanceM,
      };
      const path = this.nav.path(player, behind);
      this.teleport(
        path.at(-2) ?? this.nav.path(player, player).at(-2) ?? player,
      );
    }
    if (!alarm) {
      this.hideSpot = undefined;
      this.alarmHandled = false;
    } else if (!this.alarmHandled) {
      this.alarmHandled = true;
      // Wykluczamy wnęki na innym piętrze bez przejścia oraz te odcięte grodziami.
      let shortest = Infinity;
      this.definition.hideSpots.forEach((spot, index) => {
        const path = this.nav.path(this.npc.position, spot);
        if (!path.length) return;
        const length = path.reduce(
          (sum, p, i) =>
            sum + distance(i ? path[i - 1]! : this.npc.position, p),
          0,
        );
        if (length < shortest) {
          shortest = length;
          this.hideSpot = index;
        }
      });
    }
    let goal =
      this.hideSpot === undefined
        ? undefined
        : this.definition.hideSpots[this.hideSpot];
    const radii = this.tuning.missions.salaMonitorow;
    if (goal && this.at(goal, this.movement.colliderRadiusM)) {
      if (!this.at(player, radii.escortRecallM)) return;
      this.hideSpot = undefined;
      goal = undefined;
    }
    if (!goal && download) goal = this.definition.station;
    const defaults = this.tuning.prototypes.escort;
    this.movement.leashM = goal ? Infinity : defaults.leashM;
    this.movement.leashResumeM = goal ? Infinity : defaults.leashResumeM;
    this.movement.followDistanceM = goal ? 0 : defaults.followDistanceM;
    this.movement.speedMps =
      this.hideSpot === undefined
        ? defaults.speedMps
        : defaults.catchUpSpeedMps;
    this.npc.step(dt, goal ?? player);
  }
}
