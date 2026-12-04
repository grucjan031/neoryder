import {
  AdditiveBlending,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { Object3D } from 'three';
import type { GameContext } from '../../core/context';
import { SIM_DT } from '../../core/loop';
import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import ambienceData from '../../data/hub/hideoutAmbience.json';
import type { HubLayout } from '../../world/hubSchema';
import { getQuality } from '../quality';
import { hideoutAmbienceSchema } from './hideoutAmbienceSchema';
import { cityVertex, disposeCityGroup } from './resources';

export const hideoutAmbience = hideoutAmbienceSchema.parse(ambienceData);

type Context = Pick<GameContext, 'bus' | 'rng' | 'tuning' | 'commands'>;
type Options = Tuning['hideoutAmbience'];

const spriteVertex = /* glsl */ `
  attribute float spriteOpacity;
  varying vec2 vUv;
  varying float vOpacity;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vOpacity = spriteOpacity;
    vec4 center = modelViewMatrix * instanceMatrix[3];
    center.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
    gl_Position = projectionMatrix * center;
  }
`;

const spriteFragment = /* glsl */ `
  uniform vec3 tint;
  varying vec2 vUv;
  varying float vOpacity;
  void main() {
    float radius = dot(vUv, vUv);
    float soft = max(0.0, 1.0 - radius);
    #ifdef STEAM
      soft *= soft * (0.76 + 0.24 * sin(9.0 * vUv.x + 4.0 * sin(6.0 * vUv.y)));
    #endif
    gl_FragColor = vec4(tint, soft * vOpacity);
    #include <colorspace_fragment>
  }
`;

const trainFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float opacity;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    vec2 lamp = vec2(abs(p.x) - 0.38, p.y);
    vec2 core = lamp * vec2(14.0, 9.0);
    vec2 flare = lamp * vec2(2.1, 4.2);
    float edge = 1.0 - smoothstep(0.68, 1.0, max(abs(p.x), abs(p.y)));
    float beam = exp(-dot(core, core)) + 0.4 * exp(-dot(flare, flare));
    gl_FragColor = vec4(tint, min(1.0, beam) * opacity * edge);
    #include <colorspace_fragment>
  }
`;

function samePoint(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

/** Jedna pula billboardów na efekt. Bufory powstają przy montażu sceny. */
class SpriteBatch {
  readonly mesh: InstancedMesh;
  readonly capacity: number;
  private readonly opacity: InstancedBufferAttribute;
  private count = 0;

  constructor(name: string, capacity: number, steam = false) {
    this.capacity = Math.max(0, Math.floor(capacity));
    const geometry = new PlaneGeometry(1, 1);
    this.opacity = new InstancedBufferAttribute(
      new Float32Array(this.capacity),
      1,
    ).setUsage(DynamicDrawUsage);
    geometry.setAttribute('spriteOpacity', this.opacity);
    this.mesh = new InstancedMesh(
      geometry,
      new ShaderMaterial({
        defines: steam ? { STEAM: true } : {},
        uniforms: { tint: { value: new Color(hideoutAmbience.train.color) } },
        vertexShader: spriteVertex,
        fragmentShader: spriteFragment,
        transparent: true,
        blending: steam ? NormalBlending : AdditiveBlending,
        depthWrite: false,
      }),
      this.capacity,
    );
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.userData.noOutline = true;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
  }

  budget(max: number, density: number): number {
    return Math.floor(Math.max(0, Math.min(this.capacity, max) * density));
  }

  push(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    opacity: number,
  ): void {
    const slot = this.count++;
    const matrix = this.mesh.instanceMatrix.array;
    // InstancedMesh wypełnia macierz jednostkową. Billboard czyta skalę i translację.
    const start = slot * 16;
    matrix[start] = w;
    matrix[start + 5] = h;
    matrix[start + 12] = x;
    matrix[start + 13] = y;
    matrix[start + 14] = z;
    this.opacity.setX(slot, MathUtils.clamp(opacity, 0, 1));
  }

  commit(): void {
    this.mesh.count = this.count;
    this.count = 0;
    if (!this.mesh.count) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.opacity.needsUpdate = true;
  }
}

/** Każde źródło ma stałe, równomiernie przesunięte sloty w puli. */
function emissionAge(
  time: number,
  life: number,
  rate: number,
  phase: number,
  slot: number,
  slots: number,
): number {
  const period = Math.max(life, slots / rate);
  return (time + ((phase + slot / slots) % 1) * period) % period;
}

export class HideoutAmbience {
  readonly root = new Group();
  private readonly t: Options;
  private readonly trainRng: Context['rng'];
  private readonly train: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly dust: SpriteBatch;
  private readonly steam: SpriteBatch;
  private readonly drops: SpriteBatch;
  private readonly dustSeeds: {
    x: number;
    y: number;
    z: number;
    phase: number;
    size: number;
  }[];
  private readonly steamPhases: number[];
  private readonly dripPhases: number[];
  private readonly off?: () => void;
  private previousTime = 0;
  private time = 0;
  private nextTrain: number;
  private trainStart = Infinity;
  private trainDuration = 1;
  private trainGain = 0;
  private disposed = false;

  constructor(
    parent: Object3D,
    private readonly ctx: Context,
  ) {
    this.t = ctx.tuning.hideoutAmbience;
    this.trainRng = ctx.rng.fork('hideout-train-light');
    this.nextTrain = this.trainInterval();
    const rng = ctx.rng.fork('hideout-ambience-particles');
    this.root.name = 'hideout-ambience';
    this.train = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        uniforms: {
          tint: { value: new Color(hideoutAmbience.train.color) },
          opacity: { value: 0 },
        },
        vertexShader: cityVertex,
        fragmentShader: trainFragment,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.train.name = 'hideout-train-light';
    this.train.rotation.y = -Math.PI / 2;
    this.train.userData.noOutline = true;
    this.train.visible = false;
    this.dust = new SpriteBatch('hideout-dust', this.t.dustMax);
    this.steam = new SpriteBatch('hideout-steam', this.t.steamMax, true);
    this.drops = new SpriteBatch('hideout-drips', this.t.dripMax);
    this.dustSeeds = Array.from({ length: this.dust.capacity }, () => ({
      x: rng.next(),
      y: rng.next(),
      z: rng.next(),
      phase: rng.next(),
      size: rng.next(),
    }));
    this.steamPhases = hideoutAmbience.steam.map(() => rng.next());
    this.dripPhases = hideoutAmbience.drips.map(() => rng.next());
    this.root.add(this.train, this.dust.mesh, this.steam.mesh, this.drops.mesh);
    parent.add(this.root);
    this.off = ctx.commands?.register(
      'hub trainlight',
      'hub trainlight — uruchom reflektory w portalu E',
      (args) => {
        if (args.length) return 'Użycie: hub trainlight';
        this.nextTrain = this.time;
        return 'Reflektory zbliżają się w portalu E.';
      },
    );
  }

  dressingLayout(layout: HubLayout): HubLayout {
    const { train, lamps, steam, drips } = hideoutAmbience;
    const t = this.t;
    const lights = (layout.lights ?? []).map((light) => {
      if (samePoint(light.position, train.light)) {
        const intensity = () =>
          light.intensity + this.trainGain * t.trainLightBoost;
        return {
          ...light,
          get intensity() {
            return intensity();
          },
        };
      }
      const lamp = lamps.find(({ position }) =>
        samePoint(position, light.position),
      );
      if (!lamp) return light;
      const { pattern } = lamp;
      if (pattern === 'fire') return { ...light, flicker: { pattern } };
      const controls = {
        buzz: ['lampBuzzStrength', 'lampBuzzPeriodS'],
        fail: ['lampFailStrength', 'lampFailPeriodS'],
        pulse: ['lampPulseStrength', 'lampPulsePeriodS'],
      } as const;
      const [strength, period] = controls[pattern];
      return {
        ...light,
        flicker: {
          pattern,
          get strength() {
            return t[strength];
          },
          get periodS() {
            return Math.max(SIM_DT, t[period]);
          },
        },
      };
    });
    const ambientFx = layout.ambientFx?.filter(
      ({ kind, position }) =>
        !(
          kind === 'steam' &&
          steam.some(
            (p) => p.kind === 'pipe' && samePoint(p.position, position),
          )
        ) &&
        !(kind === 'drip' && drips.some((p) => samePoint(p.from, position))),
    );
    return { ...layout, lights, ambientFx };
  }

  private trainInterval(): number {
    const { min, max } = this.t.trainIntervalS;
    return Math.max(SIM_DT, this.trainRng.float(min, max));
  }

  step(dt: number): void {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) return;
    this.previousTime = this.time;
    this.time += dt;
    while (this.time >= this.nextTrain) {
      this.trainStart = this.nextTrain;
      const interval = this.trainInterval();
      this.trainDuration = Math.max(
        SIM_DT,
        Math.min(this.t.trainDurationS, interval),
      );
      this.nextTrain = this.trainStart + interval;
      this.ctx.bus.emit('hideout_train_light_started', {
        point: { ...hideoutAmbience.train.to },
        durationS: this.trainDuration,
      });
    }
  }

  render(alpha: number): void {
    if (this.disposed) return;
    const time = MathUtils.lerp(this.previousTime, this.time, alpha);
    const t = this.t;
    const density = MathUtils.clamp(getQuality().particleDensity, 0, 1);
    const { from, to } = hideoutAmbience.train;
    const progress = MathUtils.clamp(
      (time - this.trainStart) / this.trainDuration,
      0,
      1,
    );
    const fade = MathUtils.clamp(t.trainFadeOutFraction, Number.EPSILON, 1);
    this.trainGain =
      progress * progress * (1 - MathUtils.smoothstep(progress, 1 - fade, 1));
    this.train.visible = this.trainGain > 0;
    if (this.train.visible) {
      this.train.position.set(
        MathUtils.lerp(from.x, to.x, progress),
        from.y,
        from.z,
      );
      this.train.scale.set(t.trainWidthM, t.trainHeightM, 1);
      this.train.material.uniforms.opacity!.value =
        this.trainGain * t.trainOpacity;
    }
    this.renderDust(time, this.dust.budget(t.dustMax, density));
    this.renderSteam(time, this.steam.budget(t.steamMax, density));
    this.renderDrops(time, this.drops.budget(t.dripMax, density));
  }

  private renderDust(time: number, count: number): void {
    const t = this.t;
    const volumes = hideoutAmbience.dust;
    for (let i = 0; i < count; i++) {
      const { top, size } = volumes[i % volumes.length]!;
      const seed = this.dustSeeds[i]!;
      const angle = (seed.phase + time * t.dustDriftHz) * Math.PI * 2;
      const x =
        top.x + (seed.x - 0.5) * size.x + Math.sin(angle) * t.dustDriftM;
      const y = top.y - seed.y * size.y + Math.cos(angle) * t.dustDriftM;
      const z =
        top.z + (seed.z - 0.5) * size.z + Math.cos(angle) * t.dustDriftM;
      const width = MathUtils.lerp(t.dustSizeM.min, t.dustSizeM.max, seed.size);
      this.dust.push(
        x,
        y,
        z,
        width,
        width,
        t.dustOpacity * Math.sin(seed.y * Math.PI),
      );
    }
    this.dust.commit();
  }

  private renderSteam(time: number, count: number): void {
    const t = this.t;
    const sources = hideoutAmbience.steam;
    if (t.steamRate > 0 && t.steamLifeS > 0) {
      for (let i = 0; i < count; i++) {
        const index = i % sources.length;
        const { position } = sources[index]!;
        const phase = this.steamPhases[index]!;
        const slot = Math.floor(i / sources.length);
        const slots = Math.ceil((count - index) / sources.length);
        const age = emissionAge(
          time,
          t.steamLifeS,
          t.steamRate,
          phase,
          slot,
          slots,
        );
        if (age >= t.steamLifeS) continue;
        const progress = age / t.steamLifeS;
        const angle = (phase + slot / slots) * Math.PI * 2;
        const spread = progress * t.steamSpreadM;
        const size = MathUtils.lerp(
          t.steamStartSizeM,
          t.steamEndSizeM,
          progress,
        );
        this.steam.push(
          position.x + spread * Math.cos(angle),
          position.y + age * t.steamSpeedMS,
          position.z + spread * Math.sin(angle),
          size,
          size,
          t.steamOpacity * Math.sin(progress * Math.PI),
        );
      }
    }
    this.steam.commit();
  }

  private renderDrops(time: number, count: number): void {
    const t = this.t;
    const sources = hideoutAmbience.drips;
    if (t.dripRate > 0 && t.dripSpeedMS > 0) {
      for (let i = 0; i < count; i++) {
        const index = i % sources.length;
        const { from, waterY } = sources[index]!;
        const slot = Math.floor(i / sources.length);
        const slots = Math.ceil((count - index) / sources.length);
        const life = (from.y - waterY) / t.dripSpeedMS;
        const age = emissionAge(
          time,
          life,
          t.dripRate,
          this.dripPhases[index]!,
          slot,
          slots,
        );
        if (age >= life) continue;
        this.drops.push(
          from.x,
          from.y - age * t.dripSpeedMS,
          from.z,
          t.dripWidthM,
          t.dripLengthM,
          t.dripOpacity,
        );
      }
    }
    this.drops.commit();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.trainGain = 0;
    this.off?.();
    disposeCityGroup(this.root);
  }
}
