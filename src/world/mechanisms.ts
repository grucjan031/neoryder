import {
  Ball,
  ColliderDesc,
  Ray,
  RigidBodyDesc,
  type Collider,
  type RigidBody,
  type World,
} from '@dimforge/rapier3d-compat';
import type { EntityRegistry } from '../core/entities';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { DamageSystem, Health, Hurtboxes } from '../combat/damage';
import { CollisionGroup, interactionGroups } from '../physics';
import type { MovingPlatform } from '../physics/platformMotion';
import type { HazardTarget } from './hazards';
import { rayAabbDistance, type HubFocusBox } from './hubStations';
import { inTheWay } from './movingClearance';
import {
  isCarrier,
  moverHalf,
  type LightsEffect,
  type MechanismCue,
  type MechanismDefinition,
  type MechanismEffect,
  type MechanismTrigger,
  type MoverEffect,
  type ZoneEffect,
} from './mechanismSchema';

/** ready = można użyć; warn = zapowiedź; active = działa; cooldown = odnawia się; spent = zużyty. */
export type MechanismPhase = 'ready' | 'warn' | 'active' | 'cooldown' | 'spent';

/** Stan ruchomej bryły do rysowania (żywe referencje, tylko do odczytu). */
export interface MoverState {
  readonly effect: MoverEffect;
  readonly position: Vec3;
  readonly previous: Vec3;
  /** 0 = spoczynek, 1 = pozycja końcowa. */
  readonly level: number;
}

export interface MechanismState {
  id: string;
  phase: MechanismPhase;
  /** Mechanizm `toggle` jest włączony albo `once`/`repeat` już zadziałał i jeszcze trwa. */
  on: boolean;
  /** Postęp fazy 0–1 (zapowiedź, odnowienie). */
  phaseT: number;
  movers: number[];
  zones: boolean[];
}

export interface MechanismOptions {
  world: World;
  bus: EventBus;
  damage: DamageSystem;
  entities: EntityRegistry;
  hurtboxes: Hurtboxes;
  playerId: EntityId;
  mechanisms: readonly MechanismDefinition[];
  tuning: Tuning['mechanisms'];
  gravity: number;
  targets(): readonly HazardTarget[];
  /** Przestawia postać przygniecioną ładunkiem na wolne miejsce (stopy). */
  push(id: EntityId, feet: Vec3): void;
  /** Detonuje beczkę pokoju. */
  detonate(hazardId: string): void;
  /** Zapas dla gracza. */
  supply(kind: { heal: boolean; energy: boolean }): void;
}

interface Mover extends MoverState {
  entry: Entry;
  body: RigidBody;
  half: Vec3;
  position: Vec3;
  previous: Vec3;
  level: number;
  /** Cel ruchu: 1 do pozycji końcowej, 0 z powrotem. */
  goal: 0 | 1;
  moveS: number;
  timeS: number;
  platform?: MovingPlatform;
}

interface Zone {
  effect: ZoneEffect;
  leftS: number;
  tickS: number;
}

interface Target {
  trigger: Extract<MechanismTrigger, { kind: 'target' }>;
  entry: Entry;
  id: EntityId;
  collider?: Collider;
}

interface Entry {
  def: MechanismDefinition;
  phase: MechanismPhase;
  on: boolean;
  timeS: number;
  source: EntityId | null;
  cueS: number;
  movers: Mover[];
  zones: Zone[];
}

const FRIENDLY = ['#hazard', '#friendly_fire'];

/** Punkt, z którego słychać mechanizm. */
export const triggerPoint = (def: MechanismDefinition): Vec3 =>
  def.triggers[0]!.position;

/** Bryła celowania przełącznika. */
export function switchFocus(
  trigger: Extract<MechanismTrigger, { kind: 'switch' }>,
  focusSizeM: number,
): HubFocusBox {
  return {
    position: trigger.position,
    size: trigger.size ?? { x: focusSizeM, y: focusSizeM, z: focusSizeM },
  };
}

/**
 * Elementy interaktywne pokoju. Symulacja bez three, DOM i losowości: stan zależy tylko od
 * danych, użyć i kroków czasu. Widok: `src/render/mechanismView.ts`.
 */
export class MechanismSystem {
  private readonly entries: Entry[];
  private readonly targets: Target[] = [];
  private readonly offBus: () => void;
  private disposed = false;
  private timeS = 0;
  /** Migotanie światłem nie zatrzymuje walki: ogłuszenie wraca dopiero po przerwie. */
  private nextStunS = 0;

  constructor(private readonly o: MechanismOptions) {
    this.entries = o.mechanisms.map((def) => {
      const entry: Entry = {
        def,
        phase: 'ready',
        on: false,
        timeS: 0,
        source: null,
        cueS: 0,
        movers: [],
        zones: [],
      };
      for (const effect of def.effects) {
        if (effect.kind === 'mover')
          entry.movers.push(this.createMover(entry, effect));
        if (effect.kind === 'zone')
          entry.zones.push({ effect, leftS: 0, tickS: 0 });
      }
      for (const trigger of def.triggers)
        if (trigger.kind === 'target') this.createTarget(entry, trigger);
      return entry;
    });
    this.offBus = o.bus.on('damage_dealt', (event) => {
      if (!event.killed) return;
      const hit = this.targets.find((t) => t.id === event.target);
      if (!hit?.collider) return;
      this.removeTarget(hit);
      this.trigger(hit.entry, event.source ?? o.playerId);
    });
  }

  private createMover(entry: Entry, effect: MoverEffect): Mover {
    const { world, tuning } = this.o;
    const half = moverHalf(effect);
    const body = world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased().setTranslation(
        effect.from.x,
        effect.from.y,
        effect.from.z,
      ),
    );
    const collider = world.createCollider(
      ColliderDesc.cuboid(half.x, half.y, half.z).setCollisionGroups(
        interactionGroups(
          CollisionGroup.World,
          0xffff & ~CollisionGroup.Corpse,
        ),
      ),
      body,
    );
    const distance = Math.hypot(
      effect.to.x - effect.from.x,
      effect.to.y - effect.from.y,
      effect.to.z - effect.from.z,
    );
    const fall = Math.sqrt(
      (2 * Math.max(0, effect.from.y - effect.to.y)) /
        Math.max(1e-3, Math.abs(this.o.gravity)),
    );
    const mover: Mover = {
      entry,
      effect,
      body,
      half,
      position: { ...effect.from },
      previous: { ...effect.from },
      level: 0,
      goal: 0,
      timeS: 0,
      moveS: Math.max(
        1e-3,
        effect.moveS ??
          (effect.motion === 'drop' ? fall : distance / tuning.moveSpeedMps),
      ),
    };
    if (isCarrier(effect)) {
      const top = effect.from.y + half.y;
      mover.platform = {
        floorHandle: collider.handle,
        def: {
          x: effect.from.x,
          z: effect.from.z,
          width: 2 * half.x,
          depth: 2 * half.z,
        },
        previousY: top,
        state: { y: top },
      };
    }
    return mover;
  }

  private createTarget(
    entry: Entry,
    trigger: Extract<MechanismTrigger, { kind: 'target' }>,
  ): void {
    const { entities, hurtboxes, damage, world, tuning } = this.o;
    const id = entities.create('mechanism_target', 'neutral');
    const { position: p, size } = trigger;
    const yaw = trigger.yaw ?? 0;
    const collider = world.createCollider(
      ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
        .setTranslation(p.x, p.y, p.z)
        .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
        .setCollisionGroups(
          interactionGroups(
            CollisionGroup.World | CollisionGroup.Enemy,
            0xffff,
          ),
        ),
    );
    entities.bindCollider(id, collider.handle);
    hurtboxes.add(id, collider);
    const health = trigger.health ?? tuning.targetHealth;
    damage.register(id, new Health(() => health));
    this.targets.push({ trigger, entry, id, collider });
  }

  private removeTarget(target: Target): void {
    if (!target.collider) return;
    this.o.entities.unbindCollider(target.collider.handle);
    this.o.hurtboxes.removeEntity(target.id);
    this.o.world.removeCollider(target.collider, true);
    delete target.collider;
  }

  /** Platformy wożące postacie (interfejs wspólny z windą). */
  platforms(): MovingPlatform[] {
    return this.entries.flatMap((e) =>
      e.movers.flatMap((m) => (m.platform ? [m.platform] : [])),
    );
  }

  /**
   * Najbliższy przełącznik pod celownikiem. Ścianę na linii wzroku sprawdza scena długością `maxM`;
   * bryła celowania wystaje jednak za cienką ścianę, więc sam przełącznik musi być odsłonięty (`exposed`).
   */
  focus(
    eye: Vec3,
    dir: Vec3,
    maxM: number,
  ): { id: string; prompt: string } | null {
    let best: { id: string; prompt: string } | null = null;
    let distance = maxM;
    for (const { def, phase, on } of this.entries) {
      if (phase !== 'ready') continue;
      for (const trigger of def.triggers) {
        if (trigger.kind !== 'switch') continue;
        const hit = rayAabbDistance(
          eye,
          dir,
          switchFocus(trigger, this.o.tuning.focusSizeM),
          this.o.tuning.focusPaddingM,
        );
        if (hit === null || hit > distance) continue;
        if (!this.exposed(trigger, eye, dir, hit)) continue;
        distance = hit;
        best = { id: def.id, prompt: (on && def.promptOn) || def.prompt };
      }
    }
    return best;
  }

  /**
   * Czy między wskazanym miejscem bryły celowania a przełącznikiem nie ma ściany. Bryła, w której
   * przełącznik jest osadzony (ściana, szafa), go nie zasłania, ale płytki używa się tylko od przodu.
   */
  private exposed(
    trigger: Extract<MechanismTrigger, { kind: 'switch' }>,
    eye: Vec3,
    dir: Vec3,
    hitM: number,
  ): boolean {
    const { world, tuning } = this.o;
    const { position: p, yaw } = trigger;
    const plate = trigger.look !== 'none';
    const nx = Math.sin(yaw),
      nz = Math.cos(yaw);
    if (plate && (eye.x - p.x) * nx + (eye.z - p.z) * nz <= 0) return false;
    const gap = tuning.switchClearM;
    const from = {
      x: eye.x + dir.x * hitM,
      y: eye.y + dir.y * hitM,
      z: eye.z + dir.z * hitM,
    };
    const to = {
      x: p.x + (plate ? nx * gap : 0) - from.x,
      y: p.y - from.y,
      z: p.z + (plate ? nz * gap : 0) - from.z,
    };
    const length = Math.hypot(to.x, to.y, to.z);
    if (length <= gap) return true;
    const groups = interactionGroups(
      CollisionGroup.Enemy,
      CollisionGroup.World,
    );
    const hit = world.castRay(
      new Ray(from, { x: to.x / length, y: to.y / length, z: to.z / length }),
      length - gap,
      true,
      undefined,
      groups,
      undefined,
      undefined,
      (collider) => !collider.containsPoint(p),
    );
    return hit === null;
  }

  /** Użycie przełącznika (klawisz interakcji, debug). false = mechanizm nie jest gotowy. */
  use(id: string, source: EntityId | null = this.o.playerId): boolean {
    const entry = this.entries.find((e) => e.def.id === id);
    if (!entry || this.disposed) return false;
    return this.trigger(entry, source);
  }

  private trigger(entry: Entry, source: EntityId | null): boolean {
    if (entry.phase !== 'ready') return false;
    entry.source = source;
    entry.timeS = 0;
    const first = entry.def.triggers[0]!;
    if (first.kind === 'switch' && first.look !== 'none')
      this.cue(entry, first.look, first.position);
    this.o.bus.emit('mechanism_used', { id: entry.def.id, by: source });
    // Wyłączenie działa od razu; zapowiedź jest potrzebna tylko przed groźnym skutkiem.
    if (!entry.on && this.delay(entry) > 0) {
      entry.phase = 'warn';
      this.cue(entry, 'warn', this.effectPoint(entry));
    } else this.fire(entry);
    return true;
  }

  private delay(entry: Entry): number {
    if (entry.def.delayS !== undefined) return entry.def.delayS;
    return entry.def.effects.some(
      (e) =>
        e.kind === 'zone' ||
        e.kind === 'blast' ||
        (e.kind === 'mover' && e.motion === 'drop'),
    )
      ? this.o.tuning.warnS
      : 0;
  }

  private effectPoint(entry: Entry): Vec3 {
    for (const effect of entry.def.effects) {
      if (effect.kind === 'mover') return effect.to;
      if ('position' in effect) return effect.position;
    }
    return triggerPoint(entry.def);
  }

  private cue(entry: Entry, cue: MechanismCue, point: Vec3): void {
    this.o.bus.emit('mechanism_cue', {
      id: entry.def.id,
      cue,
      point: { ...point },
    });
  }

  private fire(entry: Entry): void {
    const { def } = entry;
    const turnOn = !(def.mode === 'toggle' && entry.on);
    entry.on = turnOn;
    entry.phase = 'active';
    entry.timeS = 0;
    entry.cueS = 0;
    for (const effect of def.effects) this.apply(entry, effect, turnOn);
  }

  private apply(entry: Entry, effect: MechanismEffect, on: boolean): void {
    const t = this.o.tuning;
    if (effect.kind === 'mover') {
      const mover = entry.movers.find((m) => m.effect === effect)!;
      this.send(mover, on ? 1 : 0);
      return;
    }
    if (effect.kind === 'zone') {
      const zone = entry.zones.find((z) => z.effect === effect)!;
      zone.tickS = 0;
      zone.leftS = !on
        ? 0
        : entry.def.mode === 'toggle'
          ? Infinity
          : (effect.durationS ?? t.zoneS);
      if (on) this.cue(entry, effect.element, effect.position);
      return;
    }
    if (effect.kind === 'lights') {
      this.cue(entry, 'lights', triggerPoint(entry.def));
      if (on && effect.stun !== false) this.blind(effect);
      return;
    }
    if (!on) return;
    if (effect.kind === 'blast') this.blast(entry, effect);
    else if (effect.kind === 'hazards') {
      if (effect.action === 'detonate')
        for (const id of effect.ids) this.o.detonate(id);
    } else if (effect.kind === 'supply') {
      this.o.supply({ heal: !!effect.heal, energy: !!effect.energy });
      this.cue(entry, 'supply', triggerPoint(entry.def));
      this.o.bus.emit('mechanism_message', { text: 'supply' });
    } else if (effect.kind === 'message')
      this.o.bus.emit('mechanism_message', { text: effect.text });
    else if (effect.kind === 'cue')
      this.cue(entry, effect.cue, effect.position);
  }

  private send(mover: Mover, goal: 0 | 1): void {
    if (mover.goal === goal) return;
    mover.goal = goal;
    mover.timeS = 0;
    if (mover.effect.motion !== 'drop')
      this.cue(mover.entry, 'move', mover.position);
  }

  private hit(
    id: EntityId,
    source: EntityId | null,
    amount: number,
    point: Vec3,
    extra: {
      tags?: readonly string[];
      dir?: Vec3;
      knockback?: number;
      statuses?: readonly { id: string; durationS: number }[];
    } = {},
  ): void {
    const scale =
      id === this.o.playerId ? this.o.tuning.playerDamageFraction : 1;
    this.o.damage.deal(id, {
      source,
      amount: amount * scale,
      point: { ...point },
      ...extra,
      tags: [...FRIENDLY, ...(extra.tags ?? [])],
    });
  }

  private blast(
    entry: Entry,
    effect: Extract<MechanismEffect, { kind: 'blast' }>,
  ): void {
    const t = this.o.tuning;
    const radiusM = effect.radiusM ?? t.blastRadiusM;
    const { position: point } = effect;
    this.o.bus.emit('explosion', {
      point: { ...point },
      radiusM,
      owner: entry.source ?? this.o.playerId,
      tags: [...FRIENDLY, '#explosion'],
    });
    for (const target of [...this.o.targets()]) {
      const p = target.position;
      const dx = p.x - point.x;
      const dy = p.y - point.y;
      const dz = p.z - point.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > radiusM) continue;
      const frac = 1 - ((1 - t.blastMinFraction) * d) / radiusM;
      this.hit(
        target.id,
        entry.source,
        (effect.damage ?? t.blastDamage) * frac,
        p,
        {
          tags: ['#explosion'],
          knockback: t.blastKnockback,
          dir:
            d > 0 ? { x: dx / d, y: dy / d, z: dz / d } : { x: 0, y: 1, z: 0 },
        },
      );
    }
  }

  private blind(effect: LightsEffect): void {
    if (this.timeS < this.nextStunS) return;
    this.nextStunS = this.timeS + this.o.tuning.darkStunCooldownS;
    const { area: a, y0 = -Infinity, y1 = Infinity } = effect;
    for (const target of [...this.o.targets()]) {
      const p = target.position;
      if (
        target.id === this.o.playerId ||
        p.x < a.x0 ||
        p.x > a.x1 ||
        p.z < a.z0 ||
        p.z > a.z1 ||
        p.y < y0 ||
        p.y > y1
      )
        continue;
      this.hit(target.id, null, Number.EPSILON, p, {
        statuses: [{ id: 'stunned', durationS: this.o.tuning.darkStunS }],
      });
    }
  }

  private stepZone(entry: Entry, zone: Zone, dt: number): void {
    if (!(zone.leftS > 0)) return;
    zone.leftS -= dt;
    zone.tickS += dt;
    const t = this.o.tuning;
    if (!(t.zoneTickS > 0)) return;
    const { element, position: c, size } = zone.effect;
    const { damage, status, statusS } = t.zones[element];
    while (zone.tickS + 1e-9 >= t.zoneTickS) {
      zone.tickS -= t.zoneTickS;
      for (const target of [...this.o.targets()]) {
        const p = target.position;
        if (
          Math.abs(p.x - c.x) > size.x / 2 ||
          Math.abs(p.y - c.y) > size.y / 2 ||
          Math.abs(p.z - c.z) > size.z / 2
        )
          continue;
        this.hit(target.id, entry.source, damage, p, {
          tags: element === 'electric' ? ['#elektrycznosc'] : [],
          statuses: [{ id: status, durationS: statusS }],
        });
      }
    }
  }

  /** Czy przesunięcie bryły z `from` na `at` zbliża ją do kogoś na mniej niż `leadM`. */
  private obstructed(mover: Mover, from: Vec3, at: Vec3, leadM: number) {
    const { half, platform } = mover;
    const move = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z };
    const top = from.y + half.y;
    return this.o.targets().some((target) => {
      const feet = target.position.y - target.halfHeight - target.radius;
      // Pasażer stoi na platformie i jedzie z nią.
      if (platform && move.y > 0 && feet > top - this.o.tuning.moverSlackM)
        return false;
      return inTheWay({ at, half }, move, target, 0, leadM);
    });
  }

  private stepMover(mover: Mover, dt: number): void {
    const { effect } = mover;
    Object.assign(mover.previous, mover.position);
    if (mover.platform) mover.platform.previousY = mover.platform.state.y;
    if (mover.level === mover.goal) return;
    const drop = effect.motion === 'drop';
    const before = mover.level;
    let level: number;
    if (drop) {
      mover.timeS += dt;
      level = Math.min(1, (mover.timeS / mover.moveS) ** 2);
    } else {
      const step = dt / mover.moveS;
      level =
        mover.goal === 1
          ? Math.min(1, before + step)
          : Math.max(0, before - step);
    }
    const place = (share: number): Vec3 => {
      const k = drop ? share : share * share * (3 - 2 * share);
      return {
        x: effect.from.x + (effect.to.x - effect.from.x) * k,
        y: effect.from.y + (effect.to.y - effect.from.y) * k,
        z: effect.from.z + (effect.to.z - effect.from.z) * k,
      };
    };
    let at = place(level);
    // Drzwi i platformy czekają, aż ktoś zejdzie z drogi; spadający ładunek nie czeka.
    if (
      !drop &&
      this.obstructed(mover, mover.position, at, this.o.tuning.moverClearM)
    ) {
      // Ktoś wpadł na czoło w tym samym kroku: bryła cofa się, aż go puści.
      level = Math.min(1, Math.max(0, 2 * before - level));
      at = place(level);
      if (
        level === before ||
        !this.obstructed(mover, at, mover.position, 0) ||
        this.obstructed(mover, mover.position, at, this.o.tuning.moverClearM)
      )
        return;
    }
    mover.level = level;
    Object.assign(mover.position, at);
    if (mover.platform) mover.platform.state.y = at.y + mover.half.y;
    mover.body.setNextKinematicTranslation(at);
    if (level !== mover.goal) return;
    this.cue(mover.entry, drop ? 'impact' : 'stop', at);
    if (drop) this.crush(mover);
  }

  /** Uderzenie ładunku: pełne obrażenia pod bryłą, słabsze na skraju; ocalałych wypycha obok. */
  private crush(mover: Mover): void {
    const t = this.o.tuning;
    const { half, effect, entry } = mover;
    const { to } = effect;
    const floor = to.y - half.y;
    this.o.bus.emit('camera_shake', {
      intensity: t.dropShake,
      durationS: t.dropShakeS,
      dir: null,
    });
    for (const target of [...this.o.targets()]) {
      const p = target.position;
      const feet = p.y - target.halfHeight - target.radius;
      const dx = Math.max(0, Math.abs(p.x - to.x) - half.x);
      const dz = Math.max(0, Math.abs(p.z - to.z) - half.z);
      const gap = Math.hypot(dx, dz) - target.radius;
      if (
        gap > (effect.shockM ?? t.dropMarginM) ||
        feet < floor - 0.6 ||
        feet > (gap <= 0 ? effect.from.y : floor + t.dropShockHeightM)
      )
        continue;
      const length = Math.hypot(p.x - to.x, p.z - to.z);
      this.hit(
        target.id,
        entry.source,
        t.dropDamage * (gap <= 0 ? 1 : t.dropEdgeFraction),
        p,
        {
          tags: ['#explosion'],
          knockback: t.dropKnockback,
          dir:
            length > 0
              ? { x: (p.x - to.x) / length, y: 0, z: (p.z - to.z) / length }
              : { x: 1, y: 0, z: 0 },
        },
      );
    }
    for (const target of this.overlapping(mover, to)) this.eject(mover, target);
  }

  /** Postacie, w które weszła bryła stojąca w `at`. */
  private overlapping({ half }: Mover, at: Vec3): HazardTarget[] {
    return this.o
      .targets()
      .filter(
        ({ position: p, radius, halfHeight }) =>
          Math.abs(p.x - at.x) < half.x + radius &&
          Math.abs(p.z - at.z) < half.z + radius &&
          Math.abs(p.y - at.y) < half.y + halfHeight + radius,
      );
  }

  private eject(mover: Mover, target: HazardTarget): void {
    const { half } = mover;
    const { to } = mover.effect;
    const p = target.position;
    const r = target.radius + this.o.tuning.ejectGapM;
    const y = to.y - half.y;
    const sides = [
      { x: to.x + half.x + r, z: p.z },
      { x: to.x - half.x - r, z: p.z },
      { x: p.x, z: to.z + half.z + r },
      { x: p.x, z: to.z - half.z - r },
    ].sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
    );
    const free = sides.find(
      (s) =>
        !this.o.world.intersectionWithShape(
          { x: s.x, y: y + target.radius + target.halfHeight, z: s.z },
          { x: 0, y: 0, z: 0, w: 1 },
          new Ball(target.radius),
          undefined,
          interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
          undefined,
          undefined,
          (c) => c.parent()?.handle !== mover.body.handle,
        ),
    );
    this.o.push(target.id, { ...(free ?? sides[0]!), y });
  }

  /** Czas od zadziałania do powrotu mechanizmu `repeat`. */
  private holdS(entry: Entry): number {
    const { holdS, effects } = entry.def;
    const zones = effects.flatMap((e) =>
      e.kind === 'zone' ? [e.durationS ?? this.o.tuning.zoneS] : [],
    );
    return Math.max(0, holdS ?? 0, ...zones);
  }

  step(dt: number): void {
    if (this.disposed) return;
    if (!(dt > 0)) {
      for (const e of this.entries)
        for (const m of e.movers) {
          Object.assign(m.previous, m.position);
          if (m.platform) m.platform.previousY = m.platform.state.y;
        }
      return;
    }
    this.timeS += dt;
    for (const entry of this.entries) {
      entry.timeS += dt;
      if (entry.phase === 'warn' && entry.timeS + 1e-9 >= this.delay(entry))
        this.fire(entry);
      for (const mover of entry.movers) this.stepMover(mover, dt);
      for (const zone of entry.zones) this.stepZone(entry, zone, dt);
      if (entry.on) this.stepCues(entry, dt);
      this.advance(entry);
    }
  }

  private stepCues(entry: Entry, dt: number): void {
    entry.cueS += dt;
    if (entry.cueS < this.o.tuning.cueLoopS) return;
    entry.cueS = 0;
    for (const effect of entry.def.effects)
      if (effect.kind === 'cue' && effect.loop)
        this.cue(entry, effect.cue, effect.position);
  }

  private advance(entry: Entry): void {
    const { def } = entry;
    if (entry.phase === 'cooldown') {
      if (entry.timeS + 1e-9 >= this.cooldown(def)) entry.phase = 'ready';
      return;
    }
    if (entry.phase !== 'active') return;
    const still = entry.movers.every((m) => m.level === m.goal);
    if (def.mode === 'toggle') {
      if (still) entry.phase = 'ready';
      return;
    }
    if (def.mode === 'once') {
      if (still) entry.phase = 'spent';
      return;
    }
    if (entry.on && still && entry.timeS + 1e-9 >= this.holdS(entry)) {
      entry.on = false;
      for (const mover of entry.movers) this.send(mover, 0);
      if (def.effects.some((e) => e.kind === 'lights'))
        this.cue(entry, 'lights', triggerPoint(def));
      return;
    }
    if (!entry.on && still) {
      entry.phase = 'cooldown';
      entry.timeS = 0;
    }
  }

  private cooldown(def: MechanismDefinition): number {
    return def.cooldownS ?? this.o.tuning.cooldownS;
  }

  /** Zagrożenie wyłączone przez mechanizm albo czekające na włączenie. */
  hazardDisabled(id: string): boolean {
    let disabled = false;
    for (const { def, on } of this.entries)
      for (const effect of def.effects) {
        if (effect.kind !== 'hazards' || !effect.ids.includes(id)) continue;
        if (effect.action === 'off') disabled ||= on;
        if (effect.action === 'on') disabled ||= !on;
      }
    return disabled;
  }

  /** Linia ruchomych elementów zatrzymana przez mechanizm. */
  lineStopped(id: string): boolean {
    return this.entries.some(
      ({ def, on }) =>
        on && def.effects.some((e) => e.kind === 'line' && e.ids.includes(id)),
    );
  }

  /** Zgaszone obszary (widok lamp). */
  darkAreas(): LightsEffect[] {
    return this.entries.flatMap(({ def, on }) =>
      on
        ? def.effects.filter((e): e is LightsEffect => e.kind === 'lights')
        : [],
    );
  }

  forEachMover(cb: (state: MoverState, phase: MechanismPhase) => void): void {
    for (const e of this.entries) for (const m of e.movers) cb(m, e.phase);
  }

  /** Czy cel `target` mechanizmu wciąż stoi. */
  targetAlive(trigger: MechanismTrigger): boolean {
    return this.targets.some((t) => t.trigger === trigger && !!t.collider);
  }

  state(): MechanismState[] {
    return this.entries.map((e) => {
      const total =
        e.phase === 'warn'
          ? this.delay(e)
          : e.phase === 'cooldown'
            ? this.cooldown(e.def)
            : 0;
      return {
        id: e.def.id,
        phase: e.phase,
        on: e.on,
        phaseT: total > 0 ? Math.min(1, e.timeS / total) : 0,
        movers: e.movers.map((m) => m.level),
        zones: e.zones.map((z) => z.leftS > 0),
      };
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.offBus();
    for (const target of this.targets) {
      this.removeTarget(target);
      this.o.damage.unregister(target.id);
      this.o.entities.destroy(target.id);
    }
    this.targets.length = 0;
    for (const entry of this.entries)
      for (const mover of entry.movers.splice(0))
        this.o.world.removeRigidBody(mover.body);
  }
}
