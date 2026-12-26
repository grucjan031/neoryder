import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { armPose } from './arms';
import type { ArmDefinition } from './arms';
import { blockGroups, movingShape, yawRotation } from './bulletBlockers';
import { inTheWay } from './movingClearance';
import type { ClearanceTarget } from './movingClearance';
import { carrierPose } from './conveyors';
import type { ConveyorDefinition } from './conveyors';
import type { SetPieceDefinition } from './dressingSchema';
import { shuttleArrivals, shuttlePosition, spinnerRotation } from './shuttles';
import type { ShuttleDefinition, SpinnerDefinition } from './shuttles';

/** Postać, która może wejść ruchomej bryle w drogę: środek kapsuły. */
export type MovingTarget = ClearanceTarget;

export interface LineState {
  timeS: number;
  previousS: number;
  /** 0 = stoi, 1 = pełne tempo. */
  rate: number;
  /** Kurtyna bezpieczeństwa: ktoś stoi na drodze pełnej bryły. */
  waiting: boolean;
  /** Jak długo linia już czeka i ile jeszcze będzie się cofać. */
  waitS: number;
  retreatS: number;
}

export interface MovingPiecesTuning {
  /** Czas hamowania i ruszania linii. */
  rampS: number;
  /** Luz na styk postaci z bokiem bryły. */
  slackM: number;
  /** Tyle przed postacią staje czoło bryły; ciaśniej kapsuła utknęłaby między nią a ościeżem. */
  clearM: number;
  /** Linia, która czeka tak długo, cofa się przez `retreatS`: stojący między bryłami ma którędy wyjść. */
  waitS: number;
  retreatS: number;
}

type Quat = { x: number; y: number; z: number; w: number };
interface Pose {
  position: Vec3;
  rotation: Quat;
  yaw: number;
  lap: number;
}
interface Part {
  line: string;
  body: RigidBody;
  lap: number;
  pose(timeS: number): Pose;
}
interface Solid {
  line: string;
  size: Vec3;
  pose(timeS: number): Pose;
}

/** Obrót członu: najpierw podniesienie wokół X, potem obrót wokół pionu. */
export function pitched(yaw: number, pitch: number): Quat {
  const cy = Math.cos(yaw / 2),
    sy = Math.sin(yaw / 2),
    cp = Math.cos(-pitch / 2),
    sp = Math.sin(-pitch / 2);
  return { x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp };
}

const shuttlePose =
  (def: ShuttleDefinition) =>
  (timeS: number): Pose => ({
    position: shuttlePosition(def, timeS),
    rotation: yawRotation(def.yaw),
    yaw: def.yaw ?? 0,
    lap: 0,
  });
const spinnerPose =
  (def: SpinnerDefinition) =>
  (timeS: number): Pose => ({
    position: def.position,
    rotation: spinnerRotation(def, timeS),
    yaw: def.yaw ?? 0,
    lap: 0,
  });
const carrier =
  (def: ConveyorDefinition, index: number) =>
  (timeS: number): Pose => {
    const { position, yaw, lap } = carrierPose(def, timeS, index);
    return { position, rotation: yawRotation(yaw), yaw, lap };
  };

/**
 * Ruchome elementy scenografii: szyny, przenośniki, ramiona i obrotowe bryły z `blockerTurns`. Każda linia ma własny zegar, który
 * mechanizm może zatrzymać; pełne bryły (`solid`) nigdy nie najeżdżają na postać, tylko czekają.
 * Widok czyta te same zegary (`time`), więc kula trafia w to, co widać.
 */
export class MovingPieces {
  private readonly lines = new Map<string, LineState>();
  private readonly parts: Part[] = [];
  private readonly solids: Solid[] = [];
  private readonly beats: { line: string; def: ShuttleDefinition }[] = [];

  constructor(
    world: World,
    pieces: readonly SetPieceDefinition[] = [],
    private readonly tuning: MovingPiecesTuning = {
      rampS: 0,
      slackM: 0,
      clearM: 0,
      waitS: Infinity,
      retreatS: 0,
    },
    private readonly onBeat?: (
      cue: NonNullable<ShuttleDefinition['cue']>,
      point: Vec3,
    ) => void,
  ) {
    for (const def of pieces) {
      if (
        def.kind !== 'shuttle' &&
        def.kind !== 'conveyor' &&
        def.kind !== 'arm'
      ) {
        if (def.kind === 'spinner') {
          this.line(def.drive);
          if (def.blocksBullets && def.blockerTurns)
            this.add(
              world,
              def.drive ?? '',
              def.model,
              spinnerPose(def),
              def.scale,
            );
        }
        continue;
      }
      const line = def.drive ?? '';
      this.line(line);
      const bullets = def.blocksBullets !== false;
      if (def.kind === 'arm') {
        if (bullets) this.addArm(world, def, line);
        continue;
      }
      if (def.kind === 'shuttle' && def.cue) this.beats.push({ line, def });
      const count = def.kind === 'conveyor' ? def.count : 1;
      for (let i = 0; i < count; i++) {
        const pose =
          def.kind === 'conveyor' ? carrier(def, i) : shuttlePose(def);
        if (bullets) this.add(world, line, def.model, pose, def.scale);
        if (def.solid) this.addSolid(world, line, def.solid, pose);
      }
    }
  }

  private line(id = ''): LineState {
    let state = this.lines.get(id);
    if (!state) {
      state = {
        timeS: 0,
        previousS: 0,
        rate: 1,
        waiting: false,
        waitS: 0,
        retreatS: 0,
      };
      this.lines.set(id, state);
    }
    return state;
  }

  private body(world: World, pose: Pose): RigidBody {
    const { position: p, rotation } = pose;
    return world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased()
        .setTranslation(p.x, p.y, p.z)
        .setRotation(rotation),
    );
  }

  private add(
    world: World,
    line: string,
    model: string,
    pose: (timeS: number) => Pose,
    scale?: number,
  ): void {
    const shape = movingShape(model, scale);
    if (!shape) return;
    const start = pose(0);
    const body = this.body(world, start);
    world.createCollider(shape, body);
    this.parts.push({ line, body, lap: start.lap, pose });
  }

  private addSolid(
    world: World,
    line: string,
    size: Vec3,
    pose: (timeS: number) => Pose,
  ): void {
    const start = pose(0);
    const body = this.body(world, start);
    world.createCollider(
      ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
        .setTranslation(0, size.y / 2, 0)
        .setCollisionGroups(blockGroups(true)),
      body,
    );
    this.parts.push({ line, body, lap: start.lap, pose });
    this.solids.push({ line, size, pose });
  }

  private addArm(world: World, def: ArmDefinition, line: string): void {
    const { models } = def;
    this.add(world, line, models.upper, (timeS) => {
      const p = armPose(def, timeS);
      return {
        position: p.shoulder,
        rotation: pitched(p.yaw, p.upperPitch),
        yaw: p.yaw,
        lap: 0,
      };
    });
    this.add(world, line, models.fore, (timeS) => {
      const p = armPose(def, timeS);
      return {
        position: p.elbow,
        rotation: pitched(p.yaw, p.forePitch),
        yaw: p.yaw,
        lap: 0,
      };
    });
    this.add(world, line, models.hand, (timeS) => {
      const p = armPose(def, timeS);
      return {
        position: p.wrist,
        rotation: yawRotation(p.handYaw),
        yaw: p.handYaw,
        lap: 0,
      };
    });
  }

  /** Czy przejście linii z chwili `fromS` do `toS` zbliża bryłę do postaci na mniej niż `leadM`. */
  private blocked(
    line: string,
    fromS: number,
    toS: number,
    targets: readonly MovingTarget[],
    leadM: number,
  ): boolean {
    for (const solid of this.solids) {
      if (solid.line !== line) continue;
      const a = solid.pose(fromS),
        b = solid.pose(toS);
      // Powrót na początek toru to przeskok, nie ruch.
      if (a.lap !== b.lap) continue;
      const { x, y, z } = b.position;
      const box = {
        at: { x, y: y + solid.size.y / 2, z },
        half: {
          x: solid.size.x / 2,
          y: solid.size.y / 2,
          z: solid.size.z / 2,
        },
        yaw: b.yaw,
      };
      const move = {
        x: x - a.position.x,
        y: y - a.position.y,
        z: z - a.position.z,
      };
      for (const target of targets)
        if (inTheWay(box, move, target, this.tuning.slackM, leadM)) return true;
    }
    return false;
  }

  /** Krok zegarów i brył; `stopped` mówi, które linie zatrzymał mechanizm. */
  step(
    dt: number,
    stopped: (line: string) => boolean = () => false,
    targets: () => readonly MovingTarget[] = () => [],
  ): void {
    if (dt <= 0) return;
    const { rampS } = this.tuning;
    for (const [id, state] of this.lines) {
      state.previousS = state.timeS;
      const goal = id !== '' && stopped(id) ? 0 : 1;
      const ramp = rampS > 0 ? dt / rampS : 1;
      state.rate =
        goal > state.rate
          ? Math.min(goal, state.rate + ramp)
          : Math.max(goal, state.rate - ramp);
      const next = state.timeS + dt * state.rate;
      // Linia zatrzymana mechanizmem stoi, także w trakcie cofania.
      if (goal === 0) state.retreatS = 0;
      const bodies =
        (state.rate > 0 || state.retreatS > 0) &&
        this.solids.some((s) => s.line === id)
          ? targets()
          : [];
      const { slackM, clearM } = this.tuning;
      state.waiting = this.blocked(id, state.timeS, next, bodies, clearM);
      state.waitS = Math.max(0, state.waitS + (state.waiting ? dt : -dt));
      if (state.waiting && state.waitS >= this.tuning.waitS) {
        state.waitS = 0;
        state.retreatS = this.tuning.retreatS;
      }
      if (!state.waiting && state.retreatS <= 0) {
        state.timeS = next;
        continue;
      }
      state.rate = Math.min(state.rate, ramp);
      const back = state.timeS - dt;
      // Ktoś wpadł na czoło w tym samym kroku: bryła cofa się, aż go puści.
      const pressed =
        back >= 0 && this.blocked(id, back, state.timeS, bodies, -slackM);
      if (
        back >= 0 &&
        (pressed || state.retreatS > 0) &&
        !this.blocked(id, state.timeS, back, bodies, clearM)
      )
        state.timeS = back;
      state.retreatS = Math.max(0, state.retreatS - dt);
    }
    for (const part of this.parts) {
      const state = this.lines.get(part.line)!;
      if (state.timeS === state.previousS) continue;
      const { position, rotation, lap } = part.pose(state.timeS);
      if (lap !== part.lap) {
        // Powrót na początek toru to przeskok, a nie ruch z ogromną prędkością.
        part.lap = lap;
        part.body.setTranslation(position, true);
        part.body.setRotation(rotation, true);
      } else {
        part.body.setNextKinematicTranslation(position);
        part.body.setNextKinematicRotation(rotation);
      }
    }
    if (this.onBeat)
      for (const { line, def } of this.beats) {
        const { previousS, timeS } = this.lines.get(line)!;
        if (shuttleArrivals(def, timeS) > shuttleArrivals(def, previousS))
          this.onBeat(def.cue!, def.to);
      }
  }

  /** Czas linii do rysowania, z interpolacją między krokami. */
  time(line: string | undefined, alpha = 1): number {
    const state = this.lines.get(line ?? '');
    if (!state) return 0;
    return state.previousS + (state.timeS - state.previousS) * alpha;
  }

  states(): Record<string, LineState> {
    return Object.fromEntries(
      [...this.lines].map(([id, state]) => [id, { ...state }]),
    );
  }
}

/** Skrajne położenia pełnych brył szyn: nawigacja wrogów omija oba, więc drzwi śluzy nie blokują im trasy. */
export function movingObstacles(pieces: readonly SetPieceDefinition[] = []) {
  return pieces.flatMap((def) => {
    if (def.kind !== 'shuttle' || !def.solid) return [];
    const { solid } = def;
    const turned = Math.abs(Math.sin(def.yaw ?? 0)) > 0.5;
    const size = turned ? { x: solid.z, y: solid.y, z: solid.x } : { ...solid };
    return [def.position, def.to].map((p) => ({
      position: { x: p.x, y: p.y + solid.y / 2, z: p.z },
      size: { ...size },
      visible: false,
    }));
  });
}
