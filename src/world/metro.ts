import {
  ColliderDesc,
  RigidBodyDesc,
  type Collider,
  type RigidBody,
  type World,
} from '@dimforge/rapier3d-compat';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { DamageSystem } from '../combat/damage';
import { CollisionGroup, interactionGroups } from '../physics';
import type { HazardTarget } from './hazards';
import {
  metroCarCenters,
  metroTrain,
  metroTrainLengthM,
  type MetroDefinition,
  type MetroTrack,
} from './metroSchema';

export type MetroPhase = 'away' | 'arriving' | 'stopped' | 'departing';

export interface MetroState {
  id: string;
  phase: MetroPhase;
  /** Środek składu na osi X. */
  x: number;
  speedMps: number;
  /** Rozsunięcie drzwi 0..1. */
  door: number;
  /** Sekundy do odjazdu (postój) albo do najbliższego zatrzymania. */
  countdownS: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Rozkład jest czystą funkcją czasu: ten sam czas daje ten sam stan składu. */
export function metroState(
  def: MetroDefinition,
  track: MetroTrack,
  timeS: number,
  t: Tuning['metro'],
): MetroState {
  const cycle = t.cycleS;
  const u = (((timeS - track.firstStopS) % cycle) + cycle) % cycle;
  const accel = (2 * def.approachM) / t.travelS ** 2;
  const state: MetroState = {
    id: track.id,
    phase: 'away',
    x: def.stopX - track.direction * def.approachM,
    speedMps: 0,
    door: 0,
    countdownS: cycle - u,
  };
  if (u < t.dwellS) {
    state.phase = 'stopped';
    state.x = def.stopX;
    state.countdownS = t.dwellS - u;
    state.door = Math.min(
      clamp01((u - t.doorDelayS) / t.doorMoveS),
      clamp01((t.dwellS - t.doorDelayS - u) / t.doorMoveS),
    );
  } else if (u < t.dwellS + t.travelS) {
    const s = u - t.dwellS;
    state.phase = 'departing';
    state.x = def.stopX + (track.direction * accel * s * s) / 2;
    state.speedMps = accel * s;
  } else if (u >= cycle - t.travelS) {
    const s = cycle - u;
    state.phase = 'arriving';
    state.x = def.stopX - (track.direction * accel * s * s) / 2;
    state.speedMps = accel * s;
  }
  return state;
}

export interface MetroBox {
  position: Vec3;
  size: Vec3;
  door?: boolean;
}

/** Bryły składu względem środka na poziomie podłogi; peron po stronie +Z. */
export function metroTrainBoxes(): MetroBox[] {
  const m = metroTrain;
  const boxes: MetroBox[] = [];
  const half = m.widthM / 2;
  const wallZ = half - m.wallM / 2;
  const add = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    door?: boolean,
  ) =>
    boxes.push({
      position: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 },
      size: { x: x1 - x0, y: y1 - y0, z: z1 - z0 },
      ...(door ? { door } : {}),
    });
  const l = metroTrainLengthM / 2;
  add(-l, l, -m.chassisDepthM, 0, -half, half);
  add(-l, l, m.innerHeightM, m.roofTopM, -half, half);
  add(-l, l, 0, m.innerHeightM, -half, -half + m.wallM);
  // Kabiny maszynisty na obu końcach są zamknięte.
  for (const s of [-1, 1])
    add(
      Math.min(s * l, s * (l - 2)),
      Math.max(s * l, s * (l - 2)),
      0,
      m.innerHeightM,
      -half,
      half,
    );
  let from = -l;
  for (const center of metroCarCenters)
    for (const dx of m.doorX) {
      const a = center + dx - m.doorWidthM / 2,
        b = a + m.doorWidthM;
      add(from, a, 0, m.innerHeightM, wallZ - m.wallM / 2, half);
      add(a, b, m.doorHeightM, m.innerHeightM, wallZ - m.wallM / 2, half);
      add(a, b, 0, m.doorHeightM, wallZ - m.wallM / 2, half, true);
      from = b;
    }
  add(from, l, 0, m.innerHeightM, wallZ - m.wallM / 2, half);
  return boxes;
}

interface Train {
  track: MetroTrack;
  body: RigidBody;
  doors: Collider[];
  previous: MetroState;
  current: MetroState;
  warned: boolean;
}

interface MetroOptions {
  world: World;
  bus: EventBus;
  damage: DamageSystem;
  tuning: Tuning['metro'];
  playerId: EntityId;
  targets(): readonly HazardTarget[];
  /** Przenosi gracza (stopy) na peron. */
  movePlayer(feet: Vec3): void;
}

/** Składy metra: kinematyczne bryły, drzwi, potrącenia na torach i wypraszanie z wagonu. */
export class MetroSystem {
  timeS = 0;
  private readonly trains: Train[];

  constructor(
    readonly def: MetroDefinition,
    private readonly o: MetroOptions,
  ) {
    const boxes = metroTrainBoxes();
    this.trains = def.tracks.map((track) => {
      const current = metroState(def, track, 0, o.tuning);
      const body = o.world.createRigidBody(
        RigidBodyDesc.kinematicPositionBased().setTranslation(
          current.x,
          def.floorY,
          track.z,
        ),
      );
      const doors: Collider[] = [];
      for (const box of boxes) {
        const collider = o.world.createCollider(
          ColliderDesc.cuboid(box.size.x / 2, box.size.y / 2, box.size.z / 2)
            .setTranslation(
              box.position.x * track.direction,
              box.position.y,
              box.position.z * track.direction,
            )
            .setCollisionGroups(
              interactionGroups(
                CollisionGroup.World,
                0xffff & ~CollisionGroup.Corpse,
              ),
            ),
          body,
        );
        if (box.door) doors.push(collider);
      }
      body.setEnabled(current.phase !== 'away');
      return {
        track,
        body,
        doors,
        previous: current,
        current,
        warned: false,
      };
    });
  }

  /** Przewija rozkład (debug, zrzuty); składy stają od razu we właściwym miejscu. */
  setTime(timeS: number): void {
    this.timeS = timeS;
    for (const train of this.trains) {
      train.current = metroState(this.def, train.track, timeS, this.o.tuning);
      train.previous = train.current;
      train.body.setEnabled(train.current.phase !== 'away');
      train.body.setTranslation(
        { x: train.current.x, y: this.def.floorY, z: train.track.z },
        true,
      );
      this.syncDoors(train);
    }
  }

  snapshot(): MetroState[] {
    return this.trains.map((train) => ({ ...train.current }));
  }

  forEach(
    cb: (track: MetroTrack, previous: MetroState, current: MetroState) => void,
  ): void {
    for (const t of this.trains) cb(t.track, t.previous, t.current);
  }

  private syncDoors(train: Train): void {
    const closed = train.current.door < this.o.tuning.doorPassFraction;
    for (const door of train.doors)
      if (door.isEnabled() !== closed) door.setEnabled(closed);
  }

  private point(train: Train): Vec3 {
    const reach = metroTrainLengthM / 2;
    const { x } = train.current;
    return {
      x: Math.max(this.def.stopX - reach, Math.min(this.def.stopX + reach, x)),
      y: this.def.floorY + 1,
      z: train.track.z,
    };
  }

  step(dt: number): void {
    if (!(dt > 0)) {
      for (const train of this.trains) train.previous = train.current;
      return;
    }
    const t = this.o.tuning;
    this.timeS += dt;
    for (const train of this.trains) {
      const before = (train.previous = train.current);
      const now = (train.current = metroState(
        this.def,
        train.track,
        this.timeS,
        t,
      ));
      const target = { x: now.x, y: this.def.floorY, z: train.track.z };
      if (now.phase === 'away') {
        if (train.body.isEnabled()) train.body.setEnabled(false);
        // Powrót na początek trasy odbywa się poza widokiem.
        train.previous = now;
        continue;
      }
      if (before.phase === 'away') {
        train.previous = now;
        train.body.setEnabled(true);
        train.body.setTranslation(target, true);
      }
      train.body.setNextKinematicTranslation(target);
      this.syncDoors(train);
      this.announce(train, before);
      if (now.door > 0 && now.door < before.door && now.door <= 0.5)
        this.clearCars(train);
      if (now.speedMps > t.hitSpeedMps) this.hit(train, dt);
    }
  }

  private announce(train: Train, before: MetroState): void {
    const { current: now, track } = train;
    const event = { id: track.id, point: this.point(train) };
    if (now.phase !== before.phase) {
      if (now.phase === 'arriving') this.o.bus.emit('metroApproaching', event);
      if (now.phase === 'stopped') {
        train.warned = false;
        this.o.bus.emit('metroArrived', event);
      }
      if (now.phase === 'departing') this.o.bus.emit('metroDeparted', event);
    }
    if (
      now.phase === 'stopped' &&
      !train.warned &&
      now.countdownS <= this.o.tuning.closeWarnS
    ) {
      train.warned = true;
      this.o.bus.emit('metroDoorsClosing', event);
    }
  }

  private inside(train: Train, p: Vec3): boolean {
    const m = metroTrain;
    return (
      Math.abs(p.x - train.current.x) < metroTrainLengthM / 2 &&
      Math.abs(p.z - train.track.z) < m.widthM / 2 &&
      p.y > this.def.floorY - m.chassisDepthM &&
      p.y < this.def.floorY + m.innerHeightM
    );
  }

  /** Miejsce na peronie naprzeciw najbliższych drzwi. */
  private platformPoint(train: Train, x: number): Vec3 {
    const { track } = train;
    let best = this.def.stopX;
    let distance = Infinity;
    for (const center of metroCarCenters)
      for (const dx of metroTrain.doorX) {
        const door = this.def.stopX + (center + dx) * track.direction;
        if (Math.abs(door - x) < distance) {
          distance = Math.abs(door - x);
          best = door;
        }
      }
    return {
      x: best,
      y: this.def.floorY,
      z:
        track.z +
        track.direction *
          (metroTrain.widthM / 2 + this.o.tuning.platformReturnM),
    };
  }

  private clearCars(train: Train): void {
    const player = this.o
      .targets()
      .find((target) => target.id === this.o.playerId);
    if (!player || !this.inside(train, player.position)) return;
    this.o.movePlayer(this.platformPoint(train, player.position.x));
    this.o.bus.emit('metroEjected', { id: train.track.id });
  }

  private hit(train: Train, dt: number): void {
    const t = this.o.tuning;
    const { current: now, track } = train;
    const reachX = metroTrainLengthM / 2 + now.speedMps * dt;
    for (const target of [...this.o.targets()]) {
      const p = target.position;
      const player = target.id === this.o.playerId;
      if (Math.abs(p.x - now.x) > reachX + target.radius) continue;
      const feet = p.y - target.halfHeight - target.radius;
      // Pas między torami ratuje gracza; wróg strącony na torowisko ginie na całej szerokości.
      const margin = player
        ? target.radius * t.playerGrazeFraction
        : t.enemyMarginM;
      const onTrack =
        feet < this.def.floorY - t.trackLevelM &&
        Math.abs(p.z - track.z) < metroTrain.widthM / 2 + margin;
      if (!onTrack && !this.inside(train, p)) continue;
      this.o.damage.deal(target.id, {
        source: null,
        amount: player ? t.playerDamage : t.enemyDamage,
        point: { ...p },
        dir: { x: track.direction, y: 0, z: 0 },
        tags: ['#hazard'],
      });
      if (player) this.o.movePlayer(this.platformPoint(train, p.x));
    }
  }

  dispose(): void {
    for (const { body } of this.trains.splice(0))
      this.o.world.removeRigidBody(body);
  }
}
