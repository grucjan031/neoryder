import { Euler, MathUtils, Matrix4, Vector3, type Object3D } from 'three';
import { z } from 'zod';
import type { AudioSystem } from '../audio/audioSystem';
import type { HeldItemView, HeldKind } from '../combat/heldItem';
import type { BladeDefinition } from '../combat/melee/bladeSchema';
import { weaponCategoryOf } from '../combat/weapons/weaponSchema';
import type { Tuning } from '../core/tuning';
import data from '../data/hands/equip.json';

const unit = z.number().min(0).max(1);
const dimension = z.number().positive();
const size = z.tuple([dimension, dimension, dimension]);
export const equipData = z
  .strictObject({
    weight: z.record(z.string(), unit),
    blade: z.record(
      z.enum(['plasma', 'fire', 'electric', 'mist', 'twin', 'staff']),
      z.strictObject({ weight: unit, end: unit }),
    ),
    electric: z.strictObject({
      firstLength: unit,
      firstEnd: unit,
      secondStart: unit,
    }),
    bolt: z.strictObject({
      railM: size,
      slideM: size,
      offsetM: z.number(),
      stripeScale: size,
      stripeX: z.number(),
    }),
    boltMountMm: z.record(
      z.string(),
      z.tuple([z.number(), z.number(), z.number()]),
    ),
  })
  .parse(data);

export function equipPreviewTime(): number | undefined {
  if (typeof location === 'undefined') return;
  const raw = new URLSearchParams(location.search).get('equipT');
  if (!raw?.trim()) return;
  const value = Number(raw);
  if (value >= 0 && value <= 1) return value;
}

function bladeStyle(def: BladeDefinition) {
  if (def.offhand) return 'twin';
  if (def.doubleEnded) return 'staff';
  if (def.model === 'cisza' || ('mist' in def && def.mist)) return 'mist';
  return def.element?.kind ?? 'plasma';
}

const { smoothstep, smootherstep, lerp } = MathUtils;

/** Rozciąga tylko węzeł klingi. Gniazdo, rękojeść i skala wariantu pozostają nienaruszone. */
export function bindIgnition(model: Object3D) {
  const edges = ['blade', 'blade_back']
    .map((name) => model.getObjectByName(name))
    .filter((node): node is Object3D => !!node)
    .map((node) => ({ node, length: node.scale.z }));
  return (length: number) => {
    for (const edge of edges) {
      edge.node.visible = length > 0;
      edge.node.scale.z = edge.length * length;
    }
  };
}

/** Ujemny czas oznacza chowanie. Przy R zegarem obu połówek jest swapT,
 * po przejęciu przedmiotu kończymy tylko ruch dłoni i mechanizmu. */
export class FppEquip {
  private id?: string;
  private elapsed = Infinity;
  private intro = false;
  private sounded = false;
  private readonly startRotation = new Euler();
  private readonly startPosition = new Vector3();
  private previousGun = false;
  private startLength = 1;
  private readonly rotation = new Euler(0, 0, 0, 'YXZ');
  readonly matrix = new Matrix4();
  stroke = 0;
  fold = 0;
  bowPull = 0;
  open = 0;
  length = 1;
  secondLength = 1;

  constructor(
    private readonly h: Tuning['hands'],
    private readonly audio?: Pick<AudioSystem, 'play'>,
    private readonly preview?: number,
  ) {}

  get holstering(): boolean {
    return this.elapsed < 0;
  }

  update(
    dt: number,
    shown: HeldKind,
    held: HeldItemView | undefined,
    weapon: string | undefined,
    blade: BladeDefinition,
    interrupt: boolean,
    reduced: boolean,
    loading = false,
  ): void {
    const t = this.h.equip;
    const gun = shown === 'gun';
    const id = gun ? (weapon ?? 'blaster') : blade.id;
    const first = this.id === undefined;
    const changed = this.id !== id;
    if (
      !changed &&
      !held?.swapping &&
      this.elapsed === Infinity &&
      this.preview === undefined
    )
      return;
    const style = bladeStyle(blade);
    const weight = gun
      ? (equipData.weight[weaponCategoryOf(id) ?? ''] ?? 0.5)
      : equipData.blade[style].weight;
    const step = MathUtils.clamp(dt, 0, 0.1);
    const holster = Math.max(Number.EPSILON, t.holsterS);
    const wasLowering = this.holstering;
    if (held?.swapping) {
      this.elapsed =
        (held.swapT - 0.5) * (held.swapT < 0.5 ? holster * 2 : this.h.swapS);
      this.intro = false;
    } else if (changed) {
      this.intro = first && !reduced;
      if (!gun || !this.previousGun) this.elapsed = 0;
      else if (!wasLowering) this.elapsed = -holster;
    } else {
      this.elapsed += step;
    }
    if (interrupt) this.elapsed = Infinity;
    if (this.preview !== undefined && !held?.swapping && !interrupt) {
      this.intro = true;
      this.sounded = true;
      this.elapsed = this.preview * t.introS;
    }
    if (this.holstering && !wasLowering) {
      this.startRotation.copy(this.rotation);
      this.startPosition.setFromMatrixPosition(this.matrix);
      this.startLength = this.length;
    }
    // Zimny cache: stary model czeka pod kadrem aż będzie gotowy właściwy chwyt.
    if (loading && gun && !this.holstering && Number.isFinite(this.elapsed))
      this.elapsed = 0;
    this.id = id;
    this.previousGun = gun;
    if (this.preview === undefined && (changed || this.holstering))
      this.sounded = false;
    const duration = this.intro ? t.introS : lerp(t.lightS, t.heavyS, weight);
    const p = this.elapsed / Math.max(Number.EPSILON, duration);
    const out = 1 + this.elapsed / holster;
    this.sample(p, out, gun, style, reduced);
    this.move(p, out, gun ? 1 : blade.offhand ? 0 : -1, weight, reduced);
  }

  private sample(
    p: number,
    out: number,
    gun: boolean,
    style: ReturnType<typeof bladeStyle>,
    reduced: boolean,
  ): void {
    const t = this.h.equip;
    const down = this.holstering;
    this.stroke =
      smoothstep(p, t.lockStart, t.lockPeak) -
      smoothstep(p, t.lockPeak, t.lockEnd);
    this.fold =
      t.bowFoldRad *
      (down ? smoothstep(out, 0, 1) : 1 - smoothstep(p, 0, t.lockPeak));
    this.bowPull = t.bowCheck * this.stroke;
    this.open = gun
      ? 0
      : t.gripOpen *
        (down
          ? smoothstep(out, t.extinguishAt, 1)
          : 1 - smoothstep(p, t.gripStart, t.gripEnd));
    const ignite = (delay: number) => {
      if (gun) return 1;
      if (down)
        return this.startLength * (1 - smoothstep(out, 0, t.extinguishAt));
      const x = smoothstep(p - delay, t.igniteAt, equipData.blade[style].end);
      if (style === 'electric' && !reduced) {
        const { firstLength, firstEnd, secondStart } = equipData.electric;
        return (
          firstLength * smoothstep(x, 0, firstEnd) +
          (1 - firstLength) * smoothstep(x, secondStart, 1)
        );
      }
      if (style === 'fire') return x * x * (2 - x);
      if (style === 'mist') return smootherstep(x, 0, 1);
      return x;
    };
    this.length = ignite(0);
    this.secondLength = style === 'twin' ? ignite(t.twinDelay) : this.length;
    if (!this.sounded && p >= (gun ? t.lockPeak : t.igniteAt) && p < 1) {
      if (!gun) this.audio?.play('bladeReturn', { level: t.bladeLevel });
      else if (this.intro)
        this.audio?.play('weaponSwitch', { level: t.gunLevel });
      this.sounded = true;
    }
  }

  private move(
    p: number,
    out: number,
    side: number,
    weight: number,
    reduced: boolean,
  ): void {
    if (p >= 1) {
      this.elapsed = Infinity;
      this.rotation.set(0, 0, 0);
      this.matrix.identity();
      return;
    }
    const t = this.h.equip;
    const down = this.holstering;
    const drop = down ? out * out : (1 - smoothstep(p, 0, t.liftEnd)) ** 2;
    const scale = reduced ? t.reduced : 1;
    const settle = down ? 0 : Math.sin(Math.PI * smoothstep(p, 0, 1));
    const arc = scale * (down ? Math.sin(Math.PI * out) : settle);
    const cant = side * t.angleRad * arc;
    const carry = down ? 1 - smoothstep(out, 0, 1) : 0;
    const catchUp = settle * scale * (1 - weight * 0.5);
    this.rotation.set(
      this.startRotation.x * carry +
        drop * this.h.swapAngle +
        t.catchRad * (catchUp - weight * this.stroke * scale),
      this.startRotation.y * carry + cant * 0.5,
      this.startRotation.z * carry + cant,
    );
    this.matrix
      .makeRotationFromEuler(this.rotation)
      .setPosition(
        this.startPosition.x * carry - side * t.sweepM * arc,
        this.startPosition.y * carry -
          drop * this.h.swapDropM +
          t.catchM * catchUp,
        this.startPosition.z * carry +
          t.catchM * scale * (this.stroke - settle),
      );
  }
}
