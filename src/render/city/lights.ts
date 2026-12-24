import {
  AdditiveBlending,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import type { Camera } from 'three';
import { tuning } from '../../core/tuning';
import { Rng } from '../../core/rng';
import { loadSettings } from '../../core/save';
import { sourceFlicker } from './flicker';
import { getPowerLevel } from '../powerLevel';
import { getQuality } from '../quality';
import type { CityLightDef } from '../../world/dressingSchema';
import {
  cityColor,
  cityVertex,
  disposeCityGroup,
  radialFragment,
} from './resources';

interface Candidate {
  index: number;
  distance: number;
}

/** Ważność źródeł: jasne światła o dużym zasięgu wygrywają z bliższymi, słabymi. */
export interface LightPriority {
  /** 0 = tylko odległość od kamery; 1 = odległość² dzielona przez intensity*range. */
  importance: number;
  /** Premia ważności dla świateł już przydzielonych (histereza, mniej przełączeń). */
  keepBonus: number;
  /** Indeksy aktualnie przydzielone do puli. */
  keep?: ReadonlySet<number>;
  /** Dodatkowy margines frustum dla źródeł już przydzielonych. */
  keepFrustumM?: number;
}

// Tylko instancje poziomu objęte aktywnym zaciemnieniem mają sterowanie klatkowe.
export const blackoutLightScale = new WeakMap<CityLightDef, number>();

/** Lampy zgaszone mechanizmem pokoju (0 = ciemno); intensywność w danych się nie zmienia. */
export const mechanismLightScale = new WeakMap<CityLightDef, number>();

const REFERENCE_POWER = 40;

/** Wynik do porównań (odległość² skorygowana o ważność): mniejszy = ważniejsze. */
export function lightScore(
  distanceSq: number,
  def: Pick<CityLightDef, 'intensity' | 'range' | 'priority'>,
  priority: LightPriority | undefined,
  kept: boolean,
): number {
  const weight = def.priority ?? 1;
  if (!priority || priority.importance <= 0) return distanceSq / weight;
  const power = Math.max(1e-3, (def.intensity * def.range) / REFERENCE_POWER);
  const keep = kept ? 1 + Math.max(0, priority.keepBonus) : 1;
  return distanceSq / (Math.pow(power, priority.importance) * keep * weight);
}

const scratchMatrix = new Matrix4();
const scratchFrustum = new Frustum();
const scratchOrigin = new Vector3();
const scratchForward = new Vector3();
const scratchOffset = new Vector3();
const scratchSphere = new Sphere();
const candidatePool: Candidate[] = [];

/**
 * Kula zasięgu musi przecinać frustum: światło tuż poza kadrem nadal może oświetlać ulicę.
 * Obiekty robocze są współdzielone; wynik trafia do `out` (czyszczonej tablicy), gdy ją podano.
 */
export function selectCityLights(
  defs: readonly CityLightDef[],
  camera: Camera,
  limit: number,
  out: number[] = [],
  priority?: LightPriority,
): number[] {
  camera.updateMatrixWorld();
  scratchFrustum.setFromProjectionMatrix(
    scratchMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ),
  );
  scratchOrigin.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldDirection(scratchForward);
  let count = 0;
  for (let index = 0; index < defs.length; index++) {
    const def = defs[index]!;
    const from = def.visibleFrom;
    if (
      from &&
      (scratchOrigin.x < from.x0 ||
        scratchOrigin.x > from.x1 ||
        scratchOrigin.z < from.z0 ||
        scratchOrigin.z > from.z1 ||
        scratchOrigin.y < (from.y0 ?? -Infinity) ||
        scratchOrigin.y > (from.y1 ?? Infinity))
    )
      continue;
    if (
      def.frontOnly &&
      scratchOffset.copy(def.position).sub(scratchOrigin).dot(scratchForward) <
        -tuning.city.lightBehindM
    )
      continue;
    const kept = priority?.keep?.has(index) ?? false;
    scratchSphere.center.copy(def.position);
    scratchSphere.radius =
      def.range + (kept ? (priority?.keepFrustumM ?? 0) : 0);
    if (!scratchFrustum.intersectsSphere(scratchSphere)) continue;
    const distance = lightScore(
      scratchOrigin.distanceToSquared(def.position),
      def,
      priority,
      kept,
    );
    let entry = candidatePool[count];
    if (!entry) {
      entry = { index, distance };
      candidatePool[count] = entry;
    }
    entry.index = index;
    entry.distance = distance;
    // Wstawianie z zachowaniem kolejności (odległość, potem indeks).
    let at = count++;
    while (at > 0 && candidatePool[at - 1]!.distance > distance) {
      const previous = candidatePool[at - 1]!;
      candidatePool[at - 1] = entry;
      candidatePool[at] = previous;
      at--;
    }
  }
  out.length = 0;
  const take = Math.min(count, Math.max(0, Math.floor(limit)));
  for (let i = 0; i < take; i++) out.push(candidatePool[i]!.index);
  return out;
}

export class CityLights {
  readonly root = new Group();
  readonly pool: readonly PointLight[];
  private readonly assignments: (number | null)[];
  private readonly baseIntensities: number[];
  private readonly seeds: number[];
  private timeS = 0;
  private disposed = false;
  private readonly selected: number[] = [];
  private readonly wanted = new Set<number>();
  private readonly assigned = new Set<number>();
  private readonly priority: LightPriority = {
    importance: 0,
    keepBonus: 0,
    keep: this.assigned,
  };

  constructor(
    private readonly defs: readonly CityLightDef[],
    floorY: number | readonly number[] = 0,
    seed: string | number = 'city-lights',
  ) {
    const rng = new Rng(seed);
    this.seeds = defs.map((_, i) => rng.fork(String(i)).getState());
    this.pool = Array.from(
      { length: Math.max(0, Math.floor(tuning.city.maxLights)) },
      () => new PointLight('#fff1d6', 0, 0, tuning.city.lightDecay),
    );
    this.assignments = this.pool.map(() => null);
    this.baseIntensities = this.pool.map(() => 0);
    this.root.add(...this.pool);
    const geometry = new PlaneGeometry(1, 1);
    for (const [index, def] of defs.entries()) {
      const material = new ShaderMaterial({
        vertexShader: cityVertex,
        fragmentShader: radialFragment,
        uniforms: {
          tint: { value: cityColor(def.color) },
          opacity: { value: tuning.city.lightSpotOpacity },
          power: { value: tuning.city.lightSpotPower },
        },
        transparent: true,
        blending: AdditiveBlending,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      });
      material.userData.bloom = false;
      const spot = new Mesh(geometry, material);
      spot.visible = def.groundGlow !== false;
      spot.rotation.x = -Math.PI / 2;
      spot.position.set(
        def.position.x,
        (def.floorY ??
          (typeof floorY === 'number' ? floorY : (floorY[index] ?? 0))) +
          tuning.city.surfaceOffsetM,
        def.position.z,
      );
      spot.userData.noOutline = true;
      spot.renderOrder = tuning.city.glowRenderOrder;
      spot.scale.set(
        def.range * 2 * tuning.city.lightSpotScale,
        def.range * 2 * tuning.city.lightSpotScale,
        1,
      );
      this.root.add(spot);
    }
    if (!defs.length) geometry.dispose();
  }

  update(_dtWorldS: number, dtRealS: number, camera: Camera): void {
    if (this.disposed) return;
    this.timeS += Math.max(0, dtRealS);
    const flashes = loadSettings().flashes;
    const power = getPowerLevel();
    const limit = Math.max(
      0,
      Math.floor(
        Math.min(
          this.pool.length,
          tuning.city.maxLights,
          getQuality().maxLights,
        ),
      ),
    );
    this.pool.forEach((light, slot) => {
      light.visible = slot < limit;
      if (slot >= limit) {
        light.intensity = 0;
        this.baseIntensities[slot] = 0;
        this.assignments[slot] = null;
      }
    });
    const assigned = this.assigned;
    assigned.clear();
    for (const index of this.assignments)
      if (index !== null) assigned.add(index);
    this.priority.importance = tuning.city.lightImportance;
    this.priority.keepBonus = tuning.city.lightKeepBonus;
    this.priority.keepFrustumM = tuning.city.lightKeepFrustumM;
    const selected = selectCityLights(
      this.defs,
      camera,
      limit,
      this.selected,
      this.priority,
    );
    const wanted = this.wanted;
    wanted.clear();
    for (const index of selected) wanted.add(index);
    const fade =
      1 - Math.exp(-tuning.city.lightFadeRate * Math.max(0, dtRealS));
    this.pool.forEach((light, slot) => {
      if (slot >= limit) return;
      let index = this.assignments[slot] ?? null;
      if (index !== null && !wanted.has(index)) {
        this.baseIntensities[slot]! *= blackoutLightScale.has(this.defs[index]!)
          ? 0
          : 1 - fade;
        light.intensity =
          this.baseIntensities[slot]! *
          (mechanismLightScale.get(this.defs[index]!) ?? 1) *
          power *
          sourceFlicker(
            this.defs[index]!.flicker,
            this.timeS,
            this.seeds[index]!,
            flashes,
          );
        if (this.baseIntensities[slot]! > tuning.city.lightSwitchThreshold)
          return;
        assigned.delete(index);
        index = null;
        this.assignments[slot] = null;
        light.intensity = 0;
        this.baseIntensities[slot] = 0;
      }
      if (index === null) {
        index = selected.find((candidate) => !assigned.has(candidate)) ?? null;
        if (index === null) return;
        this.assignments[slot] = index;
        assigned.add(index);
        const def = this.defs[index]!;
        light.position.copy(def.position);
        light.color.set(def.color);
        light.distance = def.range;
      }
      light.decay = tuning.city.lightDecay;
      this.baseIntensities[slot]! +=
        (this.defs[index]!.intensity * tuning.city.lightIntensityScale -
          this.baseIntensities[slot]!) *
        (blackoutLightScale.has(this.defs[index]!) ? 1 : fade);
      light.intensity =
        this.baseIntensities[slot]! *
        (mechanismLightScale.get(this.defs[index]!) ?? 1) *
        power *
        sourceFlicker(
          this.defs[index]!.flicker,
          this.timeS,
          this.seeds[index]!,
          flashes,
        );
    });
    this.root.children.forEach((object, i) => {
      if (!(object instanceof Mesh) || !object.visible) return;
      object.material.uniforms.power.value = tuning.city.lightSpotPower;
      const def = this.defs[i - this.pool.length];
      if (def) {
        object.material.uniforms.opacity.value =
          tuning.city.lightSpotOpacity *
          (blackoutLightScale.get(def) ?? 1) *
          (mechanismLightScale.get(def) ?? 1) *
          power *
          sourceFlicker(
            def.flicker,
            this.timeS,
            this.seeds[i - this.pool.length]!,
            flashes,
          );
        const size = def.range * 2 * tuning.city.lightSpotScale;
        object.scale.set(size, size, 1);
      }
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const light of this.pool) light.dispose();
    disposeCityGroup(this.root);
  }
}
