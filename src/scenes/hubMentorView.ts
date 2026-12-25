import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  OctahedronGeometry,
  Quaternion,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { gradientMap } from '../render/materials';
import type { HubLayout } from '../world/hubSchema';
import { radialTexture } from './hubNightTrainView';

/** Modele układu, od których liczone są miejsca lewitujących rzeczy (`tools/hub/kamienna/_mentor.mjs`). */
const ANCHORS = {
  well: 'kz_mentor_fork',
  tea: 'kz_mentor_tea',
  bench: 'kz_mentor_bench',
} as const;
/** Gniazda kamertonów na warsztacie (`kz_mentor.py`): łuk, wysokość i skracanie od basu do dyszkantu. */
const RACK = {
  halfWidth: 0.86,
  y: 0.96,
  z: -0.17,
  arc: 0.1,
  tallest: 0.44,
  taper: 0.95,
} as const;
const STEEL = '#5d6486';
const TUNED = '#f2a8ff';
const RESONANCE = '#ff3ddb';
const RAIN = '#a9b9f2';

interface Floater {
  home: Vector3;
  phase: number;
  rate: number;
  size: number;
}

/** Kamerton o wysokości 1, stopka w y = 0. */
function forkGeometry(): BufferGeometry {
  const u = [
    [-0.1, 1],
    [-0.1, 0.42],
    [-0.075, 0.335],
    [0, 0.3],
    [0.075, 0.335],
    [0.1, 0.42],
    [0.1, 1],
  ].map(([x, y]) => new Vector3(x, y, 0));
  const parts = [
    new TubeGeometry(new CatmullRomCurve3(u), 20, 0.026, 6),
    new TubeGeometry(
      new CatmullRomCurve3([new Vector3(), new Vector3(0, 0.3, 0)]),
      1,
      0.028,
      6,
    ),
  ];
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** 0..1: przebieg fali po nauce; szybki wzlot i długie opadanie. */
export function mentorPulse(ageS: number, durationS: number): number {
  if (ageS < 0 || ageS >= durationS) return 0;
  const t = ageS / durationS;
  return t < 0.15 ? t / 0.15 : (1 - (t - 0.15) / 0.85) ** 2;
}

/**
 * Czerpnia Seweryna: nieruchomy deszcz pod szybem, krążące kamyki, czajnik i filiżanka w powietrzu.
 * Zakup spella przepuszcza przez krople falę. Bez świateł sceny, pięć wywołań rysowania i dwa modele.
 */
export class HubMentorView {
  readonly root = new Group();
  private readonly drops: Floater[] = [];
  private readonly stones: Floater[] = [];
  private readonly rain: InstancedMesh;
  private readonly pebbles: InstancedMesh;
  private readonly rainMaterial = new MeshBasicMaterial({
    color: RAIN,
    transparent: true,
    opacity: 0.85,
  });
  private readonly stoneMaterial = new MeshToonMaterial({
    color: '#55505f',
    gradientMap,
  });
  private readonly forks: InstancedMesh;
  private readonly forkMaterial = new MeshBasicMaterial();
  private readonly wave: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly halo: Sprite;
  private readonly crockery: { body: Group; home: Vector3; phase: number }[] =
    [];
  private readonly well: Vector3;
  private time = 0;
  private pulseAge = Infinity;
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly scale = new Vector3();
  private readonly axis = new Vector3(0.3, 1, 0.2).normalize();
  private readonly tint = new Color();

  /** `null`, gdy układ nie ma czerpni. */
  static create(
    layout: HubLayout,
    spells: number,
    rng: Rng,
    t: Tuning['hub'],
  ): HubMentorView | null {
    const find = (model: string) =>
      layout.decor?.find((d) => d.model === model);
    const well = find(ANCHORS.well)?.position;
    const tea = find(ANCHORS.tea)?.position;
    const bench = find(ANCHORS.bench);
    return well && tea && bench
      ? new HubMentorView(
          well,
          tea,
          { ...bench.position, yaw: bench.yaw ?? 0 },
          spells,
          rng,
          t,
        )
      : null;
  }

  private constructor(
    well: Vec3,
    tea: Vec3,
    bench: Vec3 & { yaw: number },
    spells: number,
    rng: Rng,
    private readonly t: Tuning['hub'],
  ) {
    this.root.name = 'hub-mentor';
    this.well = new Vector3(well.x, 0, well.z);
    const { mentorDrops: count, mentorDropSizeM: size } = t;
    for (let i = 0; i < count; i++) {
      // Nad głową krople wiszą wszędzie, niżej tylko przy brzegu, żeby nie zasłaniały warsztatu.
      const low = i < count * t.mentorLowDropShare;
      const angle = rng.float(0, Math.PI * 2);
      const radius = low ? rng.float(0.85, 1.25) : 1.25 * Math.sqrt(rng.next());
      this.drops.push({
        home: new Vector3(
          this.well.x + Math.cos(angle) * radius,
          low ? rng.float(0.5, 2.3) : 2.3 + 5.8 * rng.next() ** 1.5,
          this.well.z + Math.sin(angle) * radius,
        ),
        phase: rng.float(0, Math.PI * 2),
        rate: rng.float(0.5, 1.2),
        size: rng.float(size.min, size.max),
      });
    }
    this.rain = new InstancedMesh(
      new OctahedronGeometry(1, 1),
      this.rainMaterial,
      count,
    );
    for (let i = 0; i < t.mentorStones; i++)
      this.stones.push({
        home: new Vector3(
          rng.float(0.7, 1.05),
          2.35 + 0.16 * (i % 3) + rng.float(0, 0.1),
          (i / t.mentorStones) * Math.PI * 2 + rng.float(-0.25, 0.25),
        ),
        phase: rng.float(0, Math.PI * 2),
        rate: rng.float(0.4, 0.9),
        size: rng.float(0.03, 0.065),
      });
    this.pebbles = new InstancedMesh(
      new IcosahedronGeometry(1, 0),
      this.stoneMaterial,
      t.mentorStones,
    );
    this.forks = new InstancedMesh(forkGeometry(), this.forkMaterial, spells);
    this.forks.userData.noOutline = true;
    this.forkMaterial.userData.bloom = true;
    this.turn.setFromAxisAngle(new Vector3(0, 1, 0), bench.yaw);
    for (let i = 0; i < spells; i++) {
      const k = spells > 1 ? i / (spells - 1) - 0.5 : 0;
      this.at
        .set(
          k * 2 * RACK.halfWidth,
          RACK.y,
          RACK.z - RACK.arc * Math.cos(k * Math.PI),
        )
        .applyQuaternion(this.turn)
        .add(bench);
      this.forks.setMatrixAt(
        i,
        this.matrix.compose(
          this.at,
          this.turn,
          this.scale.setScalar(RACK.tallest * RACK.taper ** i),
        ),
      );
    }
    this.setLevels([]);
    for (const mesh of [this.rain, this.pebbles]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
    }
    this.rain.userData.noOutline = true;
    this.rainMaterial.userData.bloom = true;
    this.wave = new Mesh(
      new RingGeometry(0.94, 1, 48),
      new MeshBasicMaterial({
        color: RESONANCE,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    );
    this.wave.rotation.x = -Math.PI / 2;
    this.wave.position.set(this.well.x, 0.03, this.well.z);
    this.wave.visible = false;
    this.halo = new Sprite(
      new SpriteMaterial({
        map: radialTexture(),
        color: RESONANCE,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: t.mentorHaloOpacity,
      }),
    );
    this.halo.position.set(this.well.x, well.y + 0.05, this.well.z);
    this.halo.scale.setScalar(0.9);
    for (const mesh of [this.wave, this.halo]) mesh.userData.noOutline = true;
    this.root.add(this.rain, this.pebbles, this.forks, this.wave, this.halo);
    this.crockery.push(
      {
        body: new Group(),
        home: new Vector3(tea.x, 0.86, tea.z + 0.06),
        phase: 0,
      },
      {
        body: new Group(),
        home: new Vector3(tea.x - 0.42, 0.93, tea.z - 0.24),
        phase: 1.9,
      },
    );
    this.root.add(...this.crockery.map(({ body }) => body));
    this.update(0, null, true);
  }

  async load(): Promise<void> {
    const models = await Promise.all([
      cloneCityModel('kz_mentor_kettle'),
      cloneCityModel('kz_mentor_cup'),
    ]);
    models.forEach((model: Object3D | null, i) => {
      if (model) this.crockery[i]!.body.add(model);
    });
  }

  /** Poziomy spelli w kolejności sklepu (0 = nieznany): znane kamertony świecą, mocniej z każdym poziomem. */
  setLevels(levels: readonly number[]): void {
    for (let i = 0; i < this.forks.count; i++) {
      const level = levels[i] ?? 0;
      this.forks.setColorAt(
        i,
        level
          ? this.tint
              .set(TUNED)
              .multiplyScalar(this.t.mentorForkLevel[level - 1] ?? 1)
          : this.tint.set(STEEL),
      );
    }
    this.forks.instanceColor!.needsUpdate = true;
  }

  /** Fala po zakupie albo ulepszeniu spella. */
  pulse(): void {
    this.pulseAge = 0;
  }

  update(dt: number, player: Vec3 | null, calm: boolean): void {
    this.time += dt;
    this.pulseAge += dt;
    const { t, time } = this;
    const pulse = mentorPulse(this.pulseAge, t.mentorPulseS);
    const move = calm ? 0 : 1;
    const front = calm
      ? 0
      : (this.pulseAge / t.mentorPulseS) * t.mentorPulseReachM;
    this.drops.forEach(({ home, phase, rate, size }, i) => {
      const at = this.at.copy(home);
      at.y += move * t.mentorBobM * Math.sin(time * rate + phase);
      // Fala idzie od posadzki w górę szybu i na chwilę unosi krople.
      const hit = pulse && Math.max(0, 1 - Math.abs(home.y - front) / 1.4);
      at.y += move * hit * t.mentorPulseLiftM;
      if (player) {
        const dx = at.x - player.x;
        const dz = at.z - player.z;
        const d = Math.hypot(dx, dz);
        const reach = t.mentorPartRadiusM;
        // Krople rozstępują się przed głową gracza.
        if (d < reach && d > 1e-3 && at.y > player.y && at.y < player.y + 2.3) {
          const push = (reach - d) / d;
          at.x += dx * push;
          at.z += dz * push;
        }
      }
      const stretch = 1 + hit * 1.6;
      this.scale.set(size, size * 2.1 * stretch, size);
      this.rain.setMatrixAt(
        i,
        this.matrix.compose(at, this.turn.identity(), this.scale),
      );
    });
    this.rain.instanceMatrix.needsUpdate = true;
    this.rainMaterial.color.copy(
      this.tint.set(RAIN).multiplyScalar(1 + pulse * 0.9),
    );
    this.stones.forEach(({ home, phase, rate, size }, i) => {
      const angle = home.z + move * time * t.mentorOrbitRadS;
      this.at.set(
        this.well.x + Math.cos(angle) * home.x,
        home.y +
          move * t.mentorBobM * 3 * Math.sin(time * rate + phase) +
          move * pulse * t.mentorPulseLiftM,
        this.well.z + Math.sin(angle) * home.x,
      );
      this.turn.setFromAxisAngle(
        this.axis,
        phase + move * time * rate * (0.4 + pulse * 3),
      );
      this.scale.set(size * 1.3, size * 0.75, size);
      this.pebbles.setMatrixAt(
        i,
        this.matrix.compose(this.at, this.turn, this.scale),
      );
    });
    this.pebbles.instanceMatrix.needsUpdate = true;
    this.crockery.forEach(({ body, home, phase }) => {
      body.position.copy(home);
      body.position.y +=
        move * (t.mentorBobM * 2 * Math.sin(time * 0.8 + phase) + pulse * 0.1);
      body.rotation.set(
        move * 0.05 * Math.sin(time * 0.6 + phase),
        2.5 + phase + move * 0.12 * Math.sin(time * 0.31 + phase),
        move * 0.04 * Math.sin(time * 0.7 + phase * 2),
      );
    });
    this.wave.visible = pulse > 0;
    this.wave.material.opacity = pulse * 0.8;
    this.wave.scale.setScalar(calm ? 1.3 : 0.2 + (front / 8) * 2.4);
    this.halo.material.opacity =
      t.mentorHaloOpacity *
      (1 + pulse * 2.5 + move * 0.2 * Math.sin(time * 0.9));
  }

  dispose(): void {
    for (const mesh of [this.rain, this.pebbles, this.forks]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.rainMaterial.dispose();
    this.stoneMaterial.dispose();
    this.forkMaterial.dispose();
    this.wave.geometry.dispose();
    this.wave.material.dispose();
    this.halo.material.map?.dispose();
    this.halo.material.dispose();
  }
}
