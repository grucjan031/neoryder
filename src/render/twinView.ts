import {
  AdditiveBlending,
  AnimationMixer,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LoopOnce,
  LoopRepeat,
  Material,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { AnimationAction, Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EventBus } from '../core/events';
import { reserveSteadyLights, SteadyLight } from './steadyLights';
import { tuning } from '../core/tuning';
import type { BossPattern } from '../enemies/enemySchema';
import { loadEnemyModel } from '../enemies/enemyView';
import type { Enemy, EnemySnapshot } from '../enemies/types';
import {
  BossMarks,
  BossParticles,
  MARK_Y,
  fxMesh,
  glowSurface,
} from './bossMarks';

const MODEL = 'enemy_twin';
const FLAT = -Math.PI / 2;
const TAU = Math.PI * 2;
/** Chwile trafień i punkty w klipach modelu (s). */
const COMBO_HITS = [0.3, 0.6, 0.9, 1.333] as const;
const COMBO_END = 1.6;
const DASH_HIT = 0.433;
const SPIN_START = 0.2;
const SPIN_END = 0.85;
const THROW_RELEASE = 0.433;
const THROW_CATCH = 0.767;
const SPLIT_POINT = 0.6;
const MERGE_CLIP_S = 0.8;
const VANISH_CLIP_S = 2;
const SWORD_IMPACT = 0.55;

interface Pick {
  clip: string;
  /** Czas w klipie (s); bez niego klip gra sam w pętli. */
  time?: number;
  speed?: number;
}

interface Ghost {
  root: Object3D;
  nodes: Object3D[];
  material: MeshBasicMaterial;
  age: number;
}

type Point = { x: number; y: number; z: number };

/** Odcinkowo liniowe odwzorowanie czasu ataku na czas klipu. */
function mapTime(t: number, anchors: readonly (readonly [number, number])[]) {
  let prev = anchors[0]!;
  if (t <= prev[0]) return prev[1];
  for (const next of anchors.slice(1)) {
    if (t <= next[0])
      return (
        prev[1] +
        ((t - prev[0]) / Math.max(1e-6, next[0] - prev[0])) *
          (next[1] - prev[1])
      );
    prev = next;
  }
  return prev[1];
}

/** Jedna klinga plazmowa w gnieździe dłoni: rdzeń, poświata, światło i smuga. */
class BladeRig {
  readonly blade = new Group();
  readonly trail: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly light: SteadyLight;
  private readonly base: Vector3[] = [];
  private readonly tip: Vector3[] = [];
  private level = 0;
  private flash = 0;
  private readonly v = new Vector3();
  private readonly w = new Vector3();

  constructor(own: <T extends { dispose(): void }>(x: T) => T, name: string) {
    const k = tuning.render.twin;
    const core = new Mesh(
      own(
        new CylinderGeometry(k.bladeRadiusM, k.bladeRadiusM, 1, 8).translate(
          0,
          0.5,
          0,
        ),
      ),
      own(
        new MeshBasicMaterial({ color: k.bladeCoreColor, toneMapped: false }),
      ),
    );
    const glow = new Mesh(
      own(
        new CylinderGeometry(
          k.bladeGlowRadiusM,
          k.bladeGlowRadiusM * 0.85,
          1.04,
          10,
        ).translate(0, 0.5, 0),
      ),
      own(glowSurface(k.bladeColor, 0.75)),
    );
    const haze = new Mesh(
      own(
        new CylinderGeometry(
          k.bladeGlowRadiusM * 2.4,
          k.bladeGlowRadiusM * 1.6,
          1.1,
          10,
        ).translate(0, 0.5, 0),
      ),
      own(glowSurface(k.bladeColor, 0.18)),
    );
    for (const mesh of [core, glow, haze]) {
      mesh.userData.noOutline = true;
      mesh.frustumCulled = false;
      mesh.name = name;
      this.blade.add(mesh);
    }
    this.light = new SteadyLight(k.bladeColor, k.bladeLightRangeM);
    this.blade.visible = false;

    const geometry = own(new BufferGeometry());
    const n = k.trailSamples;
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(n * 2 * 3), 3),
    );
    geometry.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(n * 2 * 3), 3),
    );
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setIndex(index);
    this.trail = fxMesh(
      geometry,
      own(
        new MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          toneMapped: false,
          blending: AdditiveBlending,
        }),
      ),
    ) as Mesh<BufferGeometry, MeshBasicMaterial>;
  }

  pulse(): void {
    this.flash = 1;
  }

  release(): void {
    this.light.release();
  }

  update(
    dt: number,
    lit: boolean,
    shown: boolean,
    swinging: boolean,
    scene: Object3D | null,
  ): void {
    const k = tuning.render.twin;
    const rate = dt / k.bladeIgniteS;
    this.level = Math.max(0, Math.min(1, this.level + (lit ? rate : -rate)));
    this.flash = Math.max(0, this.flash - dt * 3);
    this.blade.visible = this.level > 0.01 && shown;
    const flicker = 0.93 + Math.random() * 0.07;
    this.blade.scale.set(
      1 + this.flash * 0.6,
      k.bladeLengthM * this.level,
      1 + this.flash * 0.6,
    );
    this.blade.updateWorldMatrix(true, false);
    this.light.update(
      scene,
      this.blade,
      0.4,
      this.blade.visible
        ? k.bladeLightIntensity * this.level * flicker * (1 + this.flash)
        : 0,
    );
    const base = this.v.set(0, 0.12, 0).applyMatrix4(this.blade.matrixWorld);
    const tip = this.w.set(0, 1, 0).applyMatrix4(this.blade.matrixWorld);
    const lastTip = this.tip[0];
    const speed = lastTip && dt > 0 ? lastTip.distanceTo(tip) / dt : 0;
    this.base.unshift(base.clone());
    this.tip.unshift(tip.clone());
    this.base.length = this.tip.length = Math.min(
      this.tip.length,
      k.trailSamples,
    );
    const fast = speed > k.trailMinSpeedMps || swinging;
    this.trail.visible =
      this.blade.visible && this.tip.length === k.trailSamples && fast;
    if (!this.trail.visible) return;
    const position = this.trail.geometry.attributes.position as BufferAttribute;
    const color = this.trail.geometry.attributes.color as BufferAttribute;
    for (let i = 0; i < k.trailSamples; i++) {
      const a = this.base[i]!,
        b = this.tip[i]!;
      position.setXYZ(i * 2, a.x, a.y, a.z);
      position.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      const fade = (1 - i / (k.trailSamples - 1)) ** 1.6 * this.level;
      color.setXYZ(i * 2, 0.6 * fade, 0.02 * fade, 0.02 * fade);
      color.setXYZ(i * 2 + 1, fade, 0.12 * fade, 0.08 * fade);
    }
    position.needsUpdate = color.needsUpdate = true;
  }
}

/**
 * Widok bossa 6 (Twin) i jego połowy: model GLB z klipami, dwie czerwone klingi plazmowe ze smugami,
 * wir, rzut ostrzy, rozszczepienie i powrót połowy, zniknięcia i wyparowanie. Tylko rysuje stan
 * z symulacji; losowość wyłącznie kosmetyczna.
 */
export class TwinView {
  readonly root = new Group();
  private readonly world = new Group();
  private readonly off: (() => void)[] = [];
  private readonly owned: { dispose(): void }[] = [];
  private disposed = false;
  private model?: Object3D;
  private modelNodes: Object3D[] = [];
  private mixer?: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private playing?: { name: string; action: AnimationAction };
  private readonly left: BladeRig;
  private readonly right: BladeRig;
  private aliveS = 0;
  private readonly ghosts: Ghost[] = [];
  private ghostS = 0;
  private readonly sparks: BossParticles;
  private readonly embers: BossParticles;
  private readonly marks = new BossMarks();
  private readonly spinMaterial = glowSurface(tuning.render.twin.bladeColor);
  private readonly spinFloor: Mesh;
  private readonly spinArcs: Mesh[] = [];
  private readonly flash: Mesh<BufferGeometry, MeshBasicMaterial>;
  private flashS = 0;
  private guardS = 0;
  private tauntS = 0;
  private mergeS = 0;
  private dashIndex = -1;
  private dashS = 0;
  private spinAngle = 0;
  private fade?: { mesh: Mesh; original: Material | Material[] }[];
  private fadeMaterials: Material[] = [];
  private readonly echo: boolean;

  constructor(
    private readonly enemy: Enemy,
    bus?: EventBus,
  ) {
    const k = tuning.render.twin;
    this.echo = enemy.definition.id === 'twin_echo';
    this.root.name = this.echo ? 'twin-echo' : 'twin';
    this.world.name = 'twin-fx';
    const own = <T extends { dispose(): void }>(x: T): T => {
      this.owned.push(x);
      return x;
    };
    this.left = new BladeRig(own, 'twin_blade_l');
    this.right = new BladeRig(own, 'twin_blade_r');
    this.sparks = own(
      new BossParticles(k.sparkCount, k.bladeCoreColor, 0.05, -9, true),
    );
    this.embers = own(
      new BossParticles(k.sparkCount, k.emberColor, 0.07, 1.2, true),
    );
    this.owned.push(this.spinMaterial);
    this.spinFloor = fxMesh(
      own(new RingGeometry(0.9, 1, 64).rotateX(FLAT)),
      this.spinMaterial,
    );
    const arc = own(new TorusGeometry(1, 0.035, 6, 28, Math.PI * 0.7));
    for (let i = 0; i < 2; i++) {
      const mesh = fxMesh(arc.clone().rotateX(FLAT), this.spinMaterial);
      mesh.rotation.y = i * Math.PI;
      this.spinArcs.push(mesh);
      this.owned.push(mesh.geometry);
    }
    this.flash = fxMesh(
      own(new SphereGeometry(1, 20, 12)),
      own(glowSurface(k.bladeColor, 0)),
    ) as Mesh<BufferGeometry, MeshBasicMaterial>;
    this.world.add(
      this.left.trail,
      this.right.trail,
      this.sparks.points,
      this.embers.points,
      this.marks.root,
      this.spinFloor,
      ...this.spinArcs,
      this.flash,
    );

    if (typeof window !== 'undefined') void this.load();
    if (!bus) return;
    const id = enemy.id;
    this.off.push(
      bus.on('boss_blink', (e) => {
        if (e.id !== id) return;
        this.burst(e.point, 70, 5.5);
        this.flashAt(e.point, 0.35);
      }),
      bus.on('boss_deflect', (e) => {
        if (e.id !== id) return;
        this.left.pulse();
        this.right.pulse();
        this.guardS = 0.6;
        for (let i = 0; i < 18; i++)
          this.sparks.spray(
            e.point,
            [
              (Math.random() - 0.5) * 9,
              Math.random() * 5,
              (Math.random() - 0.5) * 9,
            ],
            0.35 + Math.random() * 0.3,
          );
      }),
      bus.on('boss_line', (e) => {
        if (e.id === id) this.tauntS = 1.6;
      }),
      bus.on('boss_landed', (e) => {
        if (e.id === id) this.burst(e.point, 40, 7);
      }),
      bus.on('boss_split', (e) => {
        if (e.id !== id) return;
        this.stream(e.from, e.to);
        this.flashAt(e.from, k.splitFlashSize);
        this.flashAt(e.to, k.splitFlashSize);
      }),
      bus.on('boss_merge', (e) => {
        if (e.id !== id) return;
        this.stream(e.from, e.to);
        this.mergeS = MERGE_CLIP_S;
        this.flashAt(e.to, k.splitFlashSize);
      }),
      bus.on('damage_dealt', (e) => {
        if (e.target !== id || !e.point) return;
        for (let i = 0; i < 6; i++)
          this.sparks.spray(
            e.point,
            [
              (Math.random() - 0.5) * 5,
              Math.random() * 3,
              (Math.random() - 0.5) * 5,
            ],
            0.3,
          );
      }),
    );
  }

  private async load(): Promise<void> {
    const template = await loadEnemyModel(MODEL);
    if (!template || this.disposed) return;
    const instance = clone(template);
    instance.traverse((node) => {
      if (node instanceof SkinnedMesh) node.frustumCulled = false;
      this.modelNodes.push(node);
    });
    this.mixer = new AnimationMixer(instance);
    for (const clip of template.animations)
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    instance.getObjectByName('blade_socket_l')?.add(this.left.blade);
    instance.getObjectByName('blade_socket_r')?.add(this.right.blade);
    this.model = instance;
    this.root.add(instance);
    for (let i = 0; i < 4; i++) this.ghosts.push(this.makeGhost(template));
  }

  private makeGhost(template: Object3D): Ghost {
    const root = clone(template);
    const material = new MeshBasicMaterial({
      color: tuning.render.twin.bladeColor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    this.owned.push(material);
    const nodes: Object3D[] = [];
    root.traverse((node) => {
      nodes.push(node);
      if (node instanceof Mesh) {
        node.material = material;
        node.frustumCulled = false;
        node.userData.noOutline = true;
      }
    });
    root.visible = false;
    this.world.add(root);
    return { root, nodes, material, age: Infinity };
  }

  private burst(at: Point, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const r = speed * (0.4 + Math.random() * 0.6);
      this.embers.spray(
        { x: at.x, y: at.y + 0.2 + Math.random() * 1.8, z: at.z },
        [Math.sin(a) * r, Math.random() * 3, Math.cos(a) * r],
        0.5 + Math.random() * 0.5,
      );
    }
  }

  /** Strumień iskier z `from` do `to` (rozszczepienie i powrót połowy). */
  private stream(from: Point, to: Point) {
    const n = tuning.render.twin.splitStreamSparks;
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const life = 0.32;
    for (let i = 0; i < n; i++) {
      const u = Math.random();
      this.embers.spray(
        {
          x: from.x + dx * u * 0.5,
          y: from.y + 0.15 + Math.random() * 1.9,
          z: from.z + dz * u * 0.5,
        },
        [dx / life, 0.4 + Math.random(), dz / life],
        life * (0.5 + Math.random() * 0.5),
      );
    }
  }

  private flashAt(at: Point, size: number) {
    this.flash.position.set(at.x, at.y + 1.1, at.z);
    this.flash.scale.setScalar(size);
    this.flashS = 0.3;
  }

  private pattern(): BossPattern | null {
    const e = this.enemy as Enemy & { currentPattern?: BossPattern | null };
    return e.currentPattern ?? null;
  }

  /** Klip i czas w klipie dla bieżącego stanu symulacji. */
  private pick(s: EnemySnapshot, dt: number): Pick {
    const t = s.stateTimeS;
    if (s.state === 'dead') {
      const total = Math.max(0.1, s.death?.durationS ?? VANISH_CLIP_S);
      return {
        clip: 'Twin_Vanish',
        time: Math.min(VANISH_CLIP_S, (t / total) * VANISH_CLIP_S),
      };
    }
    if (s.duel?.kind === 'evade') return { clip: 'Twin_Guard', speed: 1.6 };
    if (s.state === 'stunned')
      return { clip: 'Hit_Head', time: Math.min(t * 0.45, 0.43) };
    const p = this.pattern();
    const tel = Math.max(1e-3, s.attack?.telegraphS ?? 0);
    const phase =
      s.state === 'telegraph'
        ? t
        : s.state === 'swing'
          ? tel + t
          : s.state === 'recovery'
            ? tel + this.swingS(p) + t
            : Infinity;
    if (p && phase !== Infinity) {
      switch (p.kind) {
        case 'combo': {
          const anchors: [number, number][] = [[0, 0]];
          p.hits.forEach((h, i) =>
            anchors.push([
              tel + h.atS,
              COMBO_HITS[Math.min(i, COMBO_HITS.length - 1)]!,
            ]),
          );
          anchors.push([tel + p.durationS, COMBO_END]);
          return { clip: 'Twin_Combo', time: mapTime(phase, anchors) };
        }
        case 'dash': {
          if (s.state === 'telegraph')
            return { clip: 'Twin_Dash', time: (t / tel) * 0.3 };
          const index = s.duel?.index ?? 0;
          if (index !== this.dashIndex) {
            this.dashIndex = index;
            this.dashS = 0;
          }
          this.dashS += dt;
          if (s.state === 'swing')
            return {
              clip: 'Twin_Dash',
              time: s.duel?.moving
                ? 0.3 + Math.min(1, this.dashS / 0.2) * (DASH_HIT - 0.3)
                : Math.min(0.7, DASH_HIT + this.dashS),
            };
          return { clip: 'Twin_Dash', time: Math.min(0.7, 0.6 + t) };
        }
        case 'spin': {
          if (s.state === 'telegraph')
            return { clip: 'Twin_Spin', time: (t / tel) * SPIN_START };
          if (s.state === 'swing')
            return {
              clip: 'Twin_Spin',
              time:
                SPIN_START +
                Math.min(1, t / Math.max(1e-3, p.durationS)) *
                  (SPIN_END - SPIN_START),
            };
          return {
            clip: 'Twin_Spin',
            time: Math.min(1, SPIN_END + t * 0.4),
          };
        }
        case 'throw': {
          if (s.state === 'telegraph')
            return { clip: 'Twin_Throw', time: (t / tel) * THROW_RELEASE };
          // Ostrze leci: ręka po rzucie, złapanie dopiero z początkiem regeneracji.
          if (s.state === 'swing')
            return {
              clip: 'Twin_Throw',
              time: THROW_RELEASE + Math.min(t, 0.4) * 0.3,
            };
          return {
            clip: 'Twin_Throw',
            time: mapTime(t, [
              [0, 0.7],
              [0.15, THROW_CATCH],
              [0.45, 0.9],
            ]),
          };
        }
        case 'split':
          return {
            clip: 'Twin_Split',
            time:
              s.state === 'telegraph'
                ? (t / tel) * SPLIT_POINT
                : mapTime(phase - tel, [
                    [0, SPLIT_POINT],
                    [0.5, 1],
                  ]),
          };
        case 'blink':
        case 'swap': {
          if (s.state === 'telegraph')
            return { clip: 'Sword_Attack', time: (t / tel) * 0.2 };
          const since = s.state === 'swing' ? t - p.vanishS : p.strikeS + t;
          return {
            clip: 'Sword_Attack',
            time: mapTime(since, [
              [0, 0.2],
              [p.strikeS, SWORD_IMPACT],
              [p.strikeS + 1, 1.53],
            ]),
          };
        }
        default:
          break;
      }
    }
    if (this.mergeS > 0)
      return { clip: 'Twin_Merge', time: MERGE_CLIP_S - this.mergeS };
    if (s.speed > 4.2)
      return { clip: 'Sprint_Loop', speed: Math.min(1.6, s.speed / 6.5) };
    if (s.speed > 0.8)
      return { clip: 'Jog_Fwd_Loop', speed: Math.min(1.4, s.speed / 3.5) };
    if (this.guardS > 0) return { clip: 'Twin_Guard' };
    if (this.tauntS > 0) return { clip: 'Twin_Taunt', time: 1.6 - this.tauntS };
    return { clip: s.state === 'cooldown' ? 'Twin_Guard' : 'Twin_Idle' };
  }

  /** Długość stanu `swing` danego wzorca (dla czasu w regeneracji). */
  private swingS(p: BossPattern | null): number {
    if (!p) return 0;
    if (p.kind === 'combo' || p.kind === 'spin') return p.durationS;
    if (p.kind === 'blink' || p.kind === 'swap') return p.vanishS + p.strikeS;
    return this.enemy.definition.swingActiveS;
  }

  private animate(s: EnemySnapshot, dt: number): void {
    const mixer = this.mixer;
    if (!mixer) return;
    const want = this.pick(s, dt);
    const action = this.actions.get(want.clip) ?? this.actions.get('Twin_Idle');
    if (!action) return;
    if (this.playing?.action !== action) {
      const fade = tuning.render.twin.animFadeS;
      action.reset();
      action.setLoop(want.time === undefined ? LoopRepeat : LoopOnce, Infinity);
      action.clampWhenFinished = true;
      action.play();
      if (this.playing) action.crossFadeFrom(this.playing.action, fade, false);
      this.playing = { name: want.clip, action };
    }
    if (want.time !== undefined) {
      action.paused = true;
      action.time = Math.min(want.time, action.getClip().duration);
    } else {
      action.paused = false;
      action.timeScale = want.speed ?? 1;
    }
    mixer.update(dt);
  }

  private renderBlades(s: EnemySnapshot, dt: number): void {
    const dead = s.state === 'dead';
    const total = s.death?.durationS ?? 1;
    const lit = dead
      ? s.stateTimeS < total * 0.3
      : this.aliveS > (this.echo ? tuning.render.twin.materializeS : 0.5);
    const hidden = !!s.duel?.hidden;
    const p = this.pattern();
    // Rzut: w locie znika prawa klinga (przy dwóch ostrzach także lewa), złapanie z regeneracją.
    const thrown =
      s.state !== 'dead' && s.duel?.kind === 'throw' && s.state === 'swing';
    const both = p?.kind === 'throw' && p.count >= 2;
    const swinging = s.state === 'swing';
    const scene = this.root.parent;
    // Dwa ostrza bossa i dwa jego połowy: komplet świateł od pierwszej klatki.
    if (scene && !this.echo) reserveSteadyLights(scene, 4);
    this.left.update(dt, lit, !hidden && !(thrown && both), swinging, scene);
    this.right.update(dt, lit, !hidden && !thrown, swinging, scene);
  }

  private renderGhosts(s: EnemySnapshot, dt: number): void {
    const k = tuning.render.twin;
    for (const g of this.ghosts) {
      g.age += dt;
      g.root.visible = g.age < k.ghostLifeS;
      g.material.opacity =
        Math.max(0, 1 - g.age / k.ghostLifeS) * k.ghostOpacity;
    }
    if (!s.duel?.moving || !this.model) return;
    this.ghostS -= dt;
    if (this.ghostS > 0) return;
    this.ghostS = k.ghostIntervalS;
    const ghost = this.ghosts.reduce((a, b) => (b.age > a.age ? b : a));
    ghost.age = 0;
    const n = Math.min(ghost.nodes.length, this.modelNodes.length);
    for (let i = 0; i < n; i++) {
      const from = this.modelNodes[i]!,
        to = ghost.nodes[i]!;
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
      to.scale.copy(from.scale);
    }
    ghost.root.position.copy(this.root.position);
    ghost.root.quaternion.copy(this.root.quaternion);
    ghost.root.visible = true;
  }

  /** Wir: dodatkowy obrót modelu o całkowitą liczbę obrotów, pierścień i łuki cięć wokół bossa. */
  private renderSpin(s: EnemySnapshot, dt: number, floor: number): void {
    const k = tuning.render.twin;
    const p = this.pattern();
    const active = s.state === 'swing' && p?.kind === 'spin';
    this.spinFloor.visible = active;
    for (const arc of this.spinArcs) arc.visible = active;
    if (!active || p?.kind !== 'spin') {
      this.spinAngle = 0;
      if (this.model) this.model.rotation.y = 0;
      return;
    }
    const turns = Math.max(1, Math.round(k.spinTurnsPerS * p.durationS));
    const u = Math.min(1, s.stateTimeS / p.durationS);
    this.spinAngle = u * turns * TAU;
    if (this.model) this.model.rotation.y = this.spinAngle;
    const fadeIn = Math.min(1, s.stateTimeS / 0.15);
    const fadeOut = Math.min(1, (p.durationS - s.stateTimeS) / 0.2 + 0.2);
    this.spinMaterial.opacity =
      k.spinRingOpacity * fadeIn * Math.max(0, fadeOut);
    const r = p.radiusM * 0.92;
    this.spinFloor.position.set(
      this.root.position.x,
      floor + MARK_Y,
      this.root.position.z,
    );
    this.spinFloor.scale.setScalar(p.radiusM);
    this.spinArcs.forEach((arc, i) => {
      arc.position.set(
        this.root.position.x,
        floor + k.spinRingHeightM + i * 0.25,
        this.root.position.z,
      );
      arc.scale.setScalar(r);
      arc.rotation.y = this.spinAngle * 1.4 + i * Math.PI;
    });
    void dt;
  }

  /** Przezroczyste kopie materiałów modelu (materializacja połowy, wyparowanie). */
  private setFade(opacity: number): void {
    const model = this.model;
    if (!model) return;
    if (!this.fade) {
      const fade: { mesh: Mesh; original: Material | Material[] }[] = [];
      model.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        fade.push({ mesh: node, original: node.material });
        const list = (
          Array.isArray(node.material) ? node.material : [node.material]
        ).map((m: Material) => {
          const c = m.clone();
          c.transparent = true;
          this.fadeMaterials.push(c);
          return c;
        });
        node.material = Array.isArray(node.material) ? list : list[0]!;
        node.userData.noOutline = true;
      });
      this.fade = fade;
    }
    for (const m of this.fadeMaterials) m.opacity = opacity;
  }

  private clearFade(): void {
    if (!this.fade) return;
    for (const f of this.fade) {
      f.mesh.material = f.original;
      f.mesh.userData.noOutline = false;
    }
    for (const m of this.fadeMaterials) m.dispose();
    this.fadeMaterials = [];
    this.fade = undefined;
  }

  /** Materializacja połowy po rozszczepieniu i wyparowanie po śmierci. */
  private renderFade(s: EnemySnapshot, dt: number): void {
    const model = this.model;
    if (!model) return;
    const k = tuning.render.twin;
    if (s.state === 'dead') {
      const total = Math.max(0.2, s.death?.durationS ?? 1);
      const from = total * k.vanishDissolveFrac;
      const u = (s.stateTimeS - from) / (total - from);
      if (u <= 0) return;
      if (!this.fade) this.flashAt(this.root.position, 0.5);
      this.setFade(Math.max(0, 1 - u * 1.25));
      model.visible = u < 0.85;
      const count = Math.round((u < 1 ? 70 : 0) * dt);
      const p = this.root.position;
      for (let i = 0; i < count; i++)
        this.embers.spray(
          {
            x: p.x + (Math.random() - 0.5) * 0.9,
            y: p.y + Math.random() * 2.1,
            z: p.z + (Math.random() - 0.5) * 0.9,
          },
          [
            (Math.random() - 0.5) * 1.2,
            1.5 + Math.random() * 2.5,
            (Math.random() - 0.5) * 1.2,
          ],
          0.8 + Math.random() * 0.8,
        );
      return;
    }
    if (this.echo && this.aliveS < k.materializeS) {
      this.setFade(Math.max(0.05, this.aliveS / k.materializeS));
    } else if (this.fade) this.clearFade();
  }

  render(alpha: number, frameDt = 1 / 60): void {
    if (!this.world.parent && this.root.parent)
      this.root.parent.add(this.world);
    const dt = Math.max(0, Math.min(0.1, frameDt));
    const { previous: a, current: b, definition } = this.enemy;
    const t = Math.max(0, Math.min(1, alpha));
    this.root.position.set(
      a.position.x + (b.position.x - a.position.x) * t,
      a.position.y + (b.position.y - a.position.y) * t,
      a.position.z + (b.position.z - a.position.z) * t,
    );
    const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    this.root.rotation.y = a.yaw + delta * t;
    const floor = b.position.y - (definition.body?.controllerOffset ?? 0);
    this.aliveS += dt;
    this.guardS = Math.max(0, this.guardS - dt);
    this.tauntS = Math.max(0, this.tauntS - dt);
    this.mergeS = Math.max(0, this.mergeS - dt);
    if (this.model) this.model.visible = !b.duel?.hidden;
    this.animate(b, dt);
    this.renderSpin(b, dt, floor);
    this.renderBlades(b, dt);
    this.renderGhosts(b, dt);
    this.renderFade(b, dt);
    const tel = b.attack?.telegraphS ?? 1;
    this.marks.render(
      b,
      b.state === 'telegraph' ? Math.min(1, b.stateTimeS / tel) : 1,
      floor,
    );
    this.flashS = Math.max(0, this.flashS - dt);
    this.flash.visible = this.flashS > 0;
    this.flash.material.opacity = this.flashS * 1.2;
    this.sparks.step(dt);
    this.embers.step(dt);
  }

  dispose(): void {
    this.disposed = true;
    for (const off of this.off.splice(0)) off();
    this.mixer?.stopAllAction();
    this.left.release();
    this.right.release();
    this.marks.dispose();
    for (const g of this.ghosts) g.root.removeFromParent();
    for (const m of this.fadeMaterials) m.dispose();
    for (const x of this.owned.splice(0)) x.dispose();
    this.world.removeFromParent();
    this.root.removeFromParent();
  }
}
