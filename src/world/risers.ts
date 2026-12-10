import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { CollisionGroup, interactionGroups } from '../physics';

export interface RiserCell {
  x: number;
  z: number;
  heightM: number;
}

export interface RiserConfig {
  cells: readonly RiserCell[];
  /** Ile filarów naraz krąży w cyklu. */
  count: number;
  /** Zapowiedź na podłodze, wysuwanie/chowanie, czas stania u góry. */
  warnS: number;
  moveS: number;
  holdMinS: number;
  holdMaxS: number;
}

/** Stan filara dla renderu: `level` 0 schowany, 1 wysunięty; `warn` 0..1 zapowiedzi. */
export interface RiserState {
  x: number;
  z: number;
  heightM: number;
  level: number;
  warn: number;
}

type Phase = 'idle' | 'warn' | 'rise' | 'hold' | 'sink';

interface Slot {
  body: RigidBody;
  cell: number;
  phase: Phase;
  timeS: number;
  lengthS: number;
  state: RiserState;
}

/**
 * Boss4: heksy podłogi, które co jakiś czas wysuwają się z ziemi w losowych miejscach i chowają.
 * Każdy filar to ciało kinematyczne z kolizją heksa (trzy prostopadłościany co 60°). Pole zajęte
 * przez gracza lub wroga nie rusza (sprawdzane przed zapowiedzią i przed wysunięciem).
 * Symulacja: bez three i DOM, losowość z `Rng`.
 */
export class RiserField {
  private readonly slots: Slot[] = [];
  private readonly apothem: number;

  constructor(
    private readonly world: World,
    private readonly config: RiserConfig,
    private readonly rng: Rng,
    private readonly floorY: number,
    hexRadiusM: number,
  ) {
    const side = hexRadiusM - 0.05;
    this.apothem = side * Math.cos(Math.PI / 6);
    const count = Math.min(config.count, config.cells.length);
    for (let i = 0; i < count; i++) {
      const body = world.createRigidBody(
        RigidBodyDesc.kinematicPositionBased().setTranslation(0, -100, 0),
      );
      this.slots.push({
        body,
        cell: -1,
        phase: 'idle',
        timeS: 0,
        // Rozłożony start, żeby filary nie wyrastały wszystkie naraz.
        lengthS: 0.6 + i * 0.7,
        state: { x: 0, z: 0, heightM: 0, level: 0, warn: 0 },
      });
    }
  }

  get states(): readonly RiserState[] {
    return this.slots.filter((s) => s.cell >= 0).map((s) => s.state);
  }

  step(dt: number, occupants: readonly Vec3[]): void {
    for (const slot of this.slots) {
      slot.timeS += dt;
      const k = Math.min(1, slot.timeS / Math.max(1e-3, slot.lengthS));
      if (slot.phase === 'rise') slot.state.level = k;
      else if (slot.phase === 'sink') slot.state.level = 1 - k;
      slot.state.warn = slot.phase === 'warn' ? k : 0;
      if (k >= 1) this.advance(slot, occupants);
      if (slot.cell >= 0) this.place(slot);
    }
  }

  private advance(slot: Slot, occupants: readonly Vec3[]): void {
    const { config } = this;
    const go = (phase: Phase, lengthS: number) => {
      slot.phase = phase;
      slot.timeS = 0;
      slot.lengthS = lengthS;
    };
    if (slot.phase === 'idle') {
      const cell = this.pickCell(occupants);
      if (cell < 0) return go('idle', 0.5);
      this.useCell(slot, cell);
      return go('warn', config.warnS);
    }
    if (slot.phase === 'warn') {
      if (this.occupied(slot.cell, occupants)) {
        this.free(slot);
        return go('idle', 0.3);
      }
      return go('rise', config.moveS);
    }
    if (slot.phase === 'rise')
      return go(
        'hold',
        config.holdMinS + this.rng.next() * (config.holdMaxS - config.holdMinS),
      );
    if (slot.phase === 'hold') return go('sink', config.moveS);
    this.free(slot);
    go('idle', 0.4 + this.rng.next() * 1.6);
  }

  private pickCell(occupants: readonly Vec3[]): number {
    const used = new Set(this.slots.map((s) => s.cell));
    const free = this.config.cells
      .map((_, i) => i)
      .filter((i) => !used.has(i) && !this.occupied(i, occupants));
    return free.length ? this.rng.pick(free) : -1;
  }

  private occupied(index: number, occupants: readonly Vec3[]): boolean {
    const cell = this.config.cells[index]!;
    const clear = this.apothem / Math.cos(Math.PI / 6) + 0.9;
    return occupants.some(
      (p) => Math.hypot(p.x - cell.x, p.z - cell.z) < clear,
    );
  }

  private useCell(slot: Slot, index: number): void {
    const cell = this.config.cells[index]!;
    slot.cell = index;
    slot.state = { ...cell, level: 0, warn: 0 };
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      this.world.createCollider(
        ColliderDesc.cuboid(
          this.apothem,
          cell.heightM / 2,
          this.apothem * 0.577,
        )
          .setTranslation(0, -cell.heightM / 2, 0)
          .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
          .setCollisionGroups(
            interactionGroups(
              CollisionGroup.World,
              0xffff & ~CollisionGroup.Corpse,
            ),
          ),
        slot.body,
      );
    }
  }

  private free(slot: Slot): void {
    while (slot.body.numColliders() > 0)
      this.world.removeCollider(slot.body.collider(0), false);
    slot.body.setNextKinematicTranslation({ x: 0, y: -100, z: 0 });
    slot.cell = -1;
    slot.state.level = slot.state.warn = 0;
  }

  /** Wierzch filara na wysokości `floorY + level·heightM`. */
  private place(slot: Slot): void {
    const { x, z, heightM, level } = slot.state;
    slot.body.setNextKinematicTranslation({
      x,
      y: this.floorY + level * heightM,
      z,
    });
  }

  dispose(): void {
    for (const slot of this.slots) this.world.removeRigidBody(slot.body);
    this.slots.length = 0;
  }
}
