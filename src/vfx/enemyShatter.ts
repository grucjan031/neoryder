import { tuning as defaults } from '../core/tuning';
import {
  executionCue,
  type ExecutionCue,
} from '../combat/melee/executionStyle';
import { deathOrigins } from '../enemies/hitboxRig';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { loadSettings } from '../core/save';
import type { Settings } from '../core/save';
import type { DebrisSystem } from './debris';
import type { EnemyBody } from './enemyBody';

import { motionOwner } from '../enemies/animation/motionSet';
import {
  deathDirection,
  deathDuration,
  deathPose,
} from '../enemies/enemyDeath';

export interface EnemyShatterOptions {
  /** Pozycja stóp wroga (dla drona: środek bryły); null dla gracza i nieznanych encji. */
  positionOf(id: EntityId): Vec3 | null;
  /** Bryła wroga (`enemyBody()`); bez niej błysk przyjmuje domyślną bryłę humanoida / drona. */
  bodyOf?(id: EntityId): EnemyBody | null;
  /** Pozycja kamery: gwiazda trafienia bliżej niż `hitFlashCameraMinM` jest pomijana. */
  cameraPosition?(): Vec3 | null;
  tuning: Pick<Tuning, 'vfx'>;
  collapse?: {
    tuning: Tuning['enemies'];
    ageOf?(id: EntityId): number | undefined;
  };
  /** Wróg zostawia ciało bez rozpadu (boss z `deathStyle: 'collapse'`): bez błysku i odłamków śmierci. */
  keepsBody?(id: EntityId): boolean;
  /** Ustawienia (domyślnie `loadSettings()` przy zdarzeniu): `flashes` jak dla wybuchu. */
  settings?: Pick<Settings, 'flashes'> &
    Partial<Pick<Settings, 'reduceMotion'>>;
}

/** Zapas obrysu błysku względem promienia bryły (kosmetyka). */
const KILL_FLASH_RADIUS_MULT = 1.5;
const HIT_FLASH_RADIUS_MULT = 1.4;
const DEFAULT_BODY = { height: 1.8, radius: 0.3 };
const DEFAULT_DRONE_RADIUS = 0.25;

/** Kapsuła błysku opisana na bryle wroga: środek bryły, promień z zapasem. */
function flashCapsule(
  body: EnemyBody,
  radiusMult: number,
): { origin: Vec3; radius: number; height: number } {
  const radius = body.radius * radiusMult;
  return {
    origin: { x: body.x, y: body.y + body.height / 2, z: body.z },
    radius,
    height: Math.max(body.height, radius * 2),
  };
}

export class EnemyShatter {
  private readonly shattered = new Set<EntityId>();
  private readonly kinds = new Map<EntityId, string>();
  private pending: {
    id: EntityId;
    cue?: ExecutionCue;
    elapsed: number;
    duration: number;
    finish: () => void;
  }[] = [];
  private readonly off: (() => void)[];

  constructor(
    bus: EventBus,
    debris: DebrisSystem,
    private readonly opts: EnemyShatterOptions,
  ) {
    /** Bryła z `bodyOf`, a bez niej domyślna wokół `pos` (dron: `pos` to środek). */
    const bodyOf = (id: EntityId, pos: Vec3, drone: boolean): EnemyBody =>
      opts.bodyOf?.(id) ??
      (drone
        ? {
            x: pos.x,
            y: pos.y - DEFAULT_DRONE_RADIUS,
            z: pos.z,
            height: DEFAULT_DRONE_RADIUS * 2,
            radius: DEFAULT_DRONE_RADIUS,
          }
        : { x: pos.x, y: pos.y, z: pos.z, ...DEFAULT_BODY });
    const burst = (
      id: EntityId,
      amount: number,
      knockback: number,
      dir: Vec3 | null,
      tags: readonly string[] = [],
      point: Vec3 | null = null,
    ): void => {
      if (this.shattered.has(id) || opts.keepsBody?.(id)) return;
      const pos = opts.positionOf(id);
      if (!pos) return;
      this.shattered.add(id);
      const t = opts.tuning.vfx;
      const tint = tags.includes('#power') ? 1 : 0;
      const kind = this.kinds.get(id);
      const drone = kind === 'drone' || kind === 'hacker';
      const tracked = executionCue(bus, id);
      const immediate =
        kind === 'turret' ||
        kind === 'beamTurret' ||
        kind === 'swarmNest' ||
        tracked?.immediate;
      const cue =
        tracked ??
        (!immediate && tags.includes('#execute')
          ? {
              style: 'pierce' as const,
              timeS: 0,
              contactS: 0,
              endS: deathDuration(
                tags,
                opts.collapse?.tuning ?? defaults.enemies,
              ),
              point: point ?? pos,
              dir: dir ?? { x: 0, y: 0, z: -1 },
              color: undefined,
            }
          : undefined);
      if (!cue)
        debris.flash({
          kind: 'kill',
          ...flashCapsule(bodyOf(id, pos, drone), KILL_FLASH_RADIUS_MULT),
          dir,
          tint,
          muted: !(opts.settings ?? loadSettings()).flashes,
          life: t.killFlashS,
        });
      const baseCount = Math.min(
        t.debrisMax,
        t.debrisMin + Math.max(0, amount) * t.debrisPerDamage,
      );
      const count = Math.max(
        1,
        Math.round(baseCount * (drone ? t.droneDebrisCountMult : 1)),
      );
      const strength =
        t.debrisStrength +
        Math.max(0, knockback) +
        (drone ? 0 : Math.max(0, amount) * t.debrisPerDamage * t.debrisSize);
      const collapse = immediate ? undefined : opts.collapse?.tuning;
      const owner = motionOwner(bus, id);
      const duration = collapse ? deathDuration(tags, collapse, owner) : 0;
      const away = deathDirection(dir);
      const pose =
        !cue && collapse && duration > 0
          ? deathPose(1, drone, collapse, owner)
          : null;
      const originAt = (height: number): Vec3 => {
        if (!pose) return { x: pos.x, y: pos.y + height, z: pos.z };
        const distance = pose.slide + height * Math.sin(pose.tilt);
        return {
          x: pos.x + away.x * distance,
          y: pos.y + height * Math.cos(pose.tilt) - pose.drop,
          z: pos.z + away.z * distance,
        };
      };
      const chips = pose
        ? Math.min(
            count - 1,
            Math.max(0, Math.round(count * t.deathCollapseChipFraction)),
          )
        : 0;
      if (chips > 0)
        debris.burst({
          origin: point ?? { ...pos, y: pos.y + (drone ? 0 : 1) },
          dir,
          strength,
          count: chips,
          size: t.debrisSize,
          bounds: { halfX: 0.18, halfY: 0.18, halfZ: 0.18 },
          tint,
        });
      const finish = (): void => {
        const remaining = count - chips;
        const cut = cue ? cutPlane(cue, pos, drone) : undefined;
        const settings = cue ? loadSettings() : undefined;
        const reduced = opts.settings?.reduceMotion ?? settings?.reduceMotion;
        if (cut && cue && (opts.settings ?? settings)?.flashes && !reduced) {
          debris.flash({
            kind: 'hit',
            origin: cut.point,
            radius: 0.022,
            height: 0.8,
            life: t.executeTraceS,
            trace: { axis: cut.axis, color: cue.color ?? '#59edff' },
          });
        }
        const split =
          cut && reduced
            ? { strength: t.executeForward, spread: 0 }
            : cut && cue
              ? {
                  split: {
                    ...cut,
                    min: t.executeSplitMin,
                    max: t.executeSplitMax,
                  },
                  dir: cue.style === 'plunge' ? { x: 0, y: -1, z: 0 } : cue.dir,
                  strength: t.executeForward,
                  spread: t.executeForward * 0.4,
                }
              : {};
        if (drone) {
          debris.burst({
            origin: originAt(0),
            dir,
            strength,
            spread: strength * 0.65 * t.droneDebrisSpreadMult,
            count: remaining,
            size: t.debrisSize * t.droneDebrisSizeMult,
            bounds: { halfX: 0.3, halfY: 0.3, halfZ: 0.3 },
            ...split,
            tint,
          });
          return;
        }
        const prone = cue?.style === 'plunge';
        const origins = pose ? deathOrigins(bus, id, pose.slide) : undefined;
        const headCount = Math.max(1, Math.floor(remaining / 5));
        debris.burst({
          origin: origins?.body ?? originAt(prone ? 0.25 : 1),
          dir,
          strength,
          count: remaining - headCount,
          size: t.debrisSize,
          bounds: prone
            ? {
                halfX: 0.3 + Math.abs(away.x) * 0.35,
                halfY: 0.2,
                halfZ: 0.3 + Math.abs(away.z) * 0.35,
              }
            : { halfX: 0.3, halfY: 0.65, halfZ: 0.2 },
          ...split,
          tint,
        });
        debris.burst({
          origin:
            origins?.head ??
            (prone
              ? {
                  x: pos.x + away.x * 0.65,
                  y: pos.y + 0.2,
                  z: pos.z + away.z * 0.65,
                }
              : originAt(1.65)),
          dir,
          strength,
          count: headCount,
          size: t.debrisSize,
          bounds: { halfX: 0.18, halfY: 0.18, halfZ: 0.18 },
          ...split,
          tint,
        });
      };
      if (!immediate && (pose || cue))
        this.pending.push({
          id,
          cue: tracked,
          elapsed: 0,
          duration: cue?.endS ?? duration,
          finish,
        });
      else finish();
    };
    const nearCamera = (point: Vec3): boolean => {
      const camera = opts.cameraPosition?.();
      return (
        !!camera &&
        Math.hypot(point.x - camera.x, point.y - camera.y, point.z - camera.z) <
          opts.tuning.vfx.hitFlashCameraMinM
      );
    };
    /** Błysk sylwetki trafionego (żywego) wroga i iskra w punkcie trafienia. */
    const hit = (
      id: EntityId,
      point: Vec3 | null,
      dir: Vec3 | null,
      tags: readonly string[],
    ): void => {
      if (this.shattered.has(id)) return;
      const pos = opts.positionOf(id);
      if (!pos) return;
      const kind = this.kinds.get(id);
      const drone = kind === 'drone' || kind === 'hacker';
      debris.flash({
        kind: 'hit',
        ...flashCapsule(bodyOf(id, pos, drone), HIT_FLASH_RADIUS_MULT),
        point: point && !nearCamera(point) ? point : null,
        dir,
        tint: tags.includes('#power') ? 1 : 0,
        muted: !(opts.settings ?? loadSettings()).flashes,
        life: opts.tuning.vfx.hitFlashS,
      });
    };
    this.off = [
      bus.on('damage_dealt', (event) => {
        if (event.killed)
          burst(
            event.target,
            event.amount,
            event.knockback,
            event.dir,
            event.tags,
            event.point,
          );
        else if (event.amount > 0 && !event.tags.includes('#status'))
          hit(event.target, event.point, event.dir, event.tags);
      }),
      bus.on('enemy_killed', ({ id, dir, tags }) =>
        burst(id, 0, 0, dir ?? null, tags),
      ),
      bus.on('entity_spawned', ({ id, kind }) => this.respawn(id, kind)),
      bus.on('entity_despawned', ({ id }) => {
        this.pending = this.pending.filter((item) => item.id !== id);
        this.shattered.delete(id);
        this.kinds.delete(id);
      }),
    ];
  }

  respawn(id: EntityId, kind: string) {
    if (this.shattered.delete(id))
      this.pending = this.pending.filter((item) => item.id !== id);
    this.kinds.set(id, kind);
  }
  step(dt: number): void {
    if (!(dt > 0)) return;
    for (let i = 0; i < this.pending.length;) {
      const item = this.pending[i]!;
      item.elapsed =
        item.cue?.timeS ??
        this.opts.collapse?.ageOf?.(item.id) ??
        item.elapsed + dt;
      if (item.elapsed + 1e-9 < (item.cue?.endS ?? item.duration)) {
        i++;
        continue;
      }
      this.pending.splice(i, 1);
      item.finish();
    }
  }

  dispose(): void {
    this.pending.length = 0;
    for (const off of this.off) off();
    this.shattered.clear();
    this.kinds.clear();
  }
}

function cutPlane(c: ExecutionCue, pos: Vec3, drone: boolean) {
  const d = c.dir,
    l = Math.hypot(d.x, d.z) || 1;
  const right = { x: d.x || d.z ? -d.z / l : 1, y: 0, z: d.x / l },
    up = { x: 0, y: 1, z: 0 };
  const vertical = c.style === 'rip' || c.style === 'plunge';
  const angle = vertical ? Math.PI / 2 : c.style === 'cleave' ? Math.PI / 4 : 0;
  const vector = (a: number) => ({
    x: right.x * Math.cos(a),
    y: Math.sin(a),
    z: right.z * Math.cos(a),
  });
  const neck = c.style === 'behead' || c.style === 'scissors';
  const point = { ...pos, y: pos.y + (drone ? 0 : neck ? 1.5 : 1) };
  if (c.style === 'pierce')
    return { point: c.point, axis: d, normal: right, radialAxis: d };
  if (c.style === 'plunge')
    return {
      point: { ...pos, y: pos.y + 0.25 },
      axis: up,
      normal: right,
      radialAxis: up,
    };
  return { point, axis: vector(angle), normal: vector(angle + Math.PI / 2) };
}
