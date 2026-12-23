import {
  AdditiveBlending,
  AnimationMixer,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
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
  TubeGeometry,
  Vector3,
} from 'three';
import type { AnimationAction, Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EventBus } from '../core/events';
import { SteadyLight } from './steadyLights';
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

const MODEL = 'enemy_kane';
const FLAT = -Math.PI / 2;
const TAU = Math.PI * 2;
/** Chwile trafień w klipach modelu (s): trzy cięcia serii, doskok, rzut zaklęcia, cięcie z góry. */
const COMBO_HITS = [0.4, 0.9, 1.467] as const;
const COMBO_END = 1.8;
const DASH_HIT = 0.433;
const CAST_RELEASE = 0.567;
const SWORD_IMPACT = 0.55;
const HAND_L = ['DEF-handL', 'DEF-hand.L', 'hand_L'];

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

/**
 * Widok bossa 5 (Kane): model GLB z własnymi klipami, czerwone ostrze plazmowe ze smugą, cienie
 * doskoków, zniknięcie i pojawienie się, błyskawica Rezonansu, kolce, fala i wyparowanie po śmierci.
 * Tylko rysuje stan z symulacji; losowość wyłącznie kosmetyczna.
 */
export class KaneView {
  readonly root = new Group();
  private readonly world = new Group();
  private readonly off: (() => void)[] = [];
  private readonly owned: { dispose(): void }[] = [];
  private disposed = false;
  private template?: Object3D;
  private model?: Object3D;
  private modelNodes: Object3D[] = [];
  private mixer?: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private playing?: { name: string; action: AnimationAction };
  private handL?: Object3D;
  private readonly blade = new Group();
  private readonly bladeLight: SteadyLight;
  private bladeLevel = 0;
  private bladeFlash = 0;
  private aliveS = 0;
  private readonly trail: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly trailBase: Vector3[] = [];
  private readonly trailTip: Vector3[] = [];
  private readonly ghosts: Ghost[] = [];
  private ghostS = 0;
  private readonly sparks: BossParticles;
  private readonly embers: BossParticles;
  private readonly marks = new BossMarks();
  private readonly ringMaterial = glowSurface(tuning.render.kane.bladeColor);
  private readonly ringWall: Mesh;
  private readonly ringFloor: Mesh;
  private readonly boltGlow: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly boltCore: Mesh<BufferGeometry, MeshBasicMaterial>;
  private boltS = 0;
  private readonly rain: { ring: Mesh; disc: Mesh; spike: Mesh }[] = [];
  private readonly rainRing = glowSurface(tuning.render.kane.bladeColor);
  private readonly rainFill = glowSurface(tuning.render.kane.bladeColor);
  private readonly rainSpike = glowSurface(tuning.render.kane.bladeCoreColor);
  private readonly flash: Mesh<BufferGeometry, MeshBasicMaterial>;
  private flashS = 0;
  private guardS = 0;
  private tauntS = 0;
  private dashIndex = -1;
  private dashS = 0;
  private dissolve?: Material[];
  private readonly v = new Vector3();
  private readonly w = new Vector3();

  constructor(
    private readonly enemy: Enemy,
    bus?: EventBus,
  ) {
    const k = tuning.render.kane;
    this.root.name = 'kane';
    this.world.name = 'kane-fx';
    const own = <T extends { dispose(): void }>(x: T): T => {
      this.owned.push(x);
      return x;
    };
    // Ostrze: biały rdzeń, czerwona poświata i szeroka mgiełka; zaokrąglony koniec.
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
      mesh.name = 'kane_blade';
      this.blade.add(mesh);
    }
    this.bladeLight = new SteadyLight(k.bladeColor, k.bladeLightRangeM);
    this.blade.visible = false;

    const trailGeometry = own(new BufferGeometry());
    const n = k.trailSamples;
    trailGeometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(n * 2 * 3), 3),
    );
    trailGeometry.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(n * 2 * 3), 3),
    );
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    trailGeometry.setIndex(index);
    const trailMaterial = own(
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        blending: AdditiveBlending,
      }),
    );
    this.trail = fxMesh(trailGeometry, trailMaterial) as Mesh<
      BufferGeometry,
      MeshBasicMaterial
    >;

    this.sparks = own(
      new BossParticles(k.sparkCount, k.bladeCoreColor, 0.05, -9, true),
    );
    this.embers = own(
      new BossParticles(k.sparkCount, k.emberColor, 0.07, 1.2, true),
    );
    this.ringWall = fxMesh(
      own(new CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0)),
      this.ringMaterial,
    );
    this.ringFloor = fxMesh(
      own(new RingGeometry(0.86, 1, 72).rotateX(FLAT)),
      this.ringMaterial,
    );
    this.boltGlow = fxMesh(
      own(new BufferGeometry()),
      own(glowSurface(k.bladeColor, 0.8)),
    ) as Mesh<BufferGeometry, MeshBasicMaterial>;
    this.boltCore = fxMesh(
      own(new BufferGeometry()),
      own(
        new MeshBasicMaterial({ color: k.bladeCoreColor, toneMapped: false }),
      ),
    ) as Mesh<BufferGeometry, MeshBasicMaterial>;
    this.boltCore.userData.noOutline = true;
    const ringGeometry = own(new RingGeometry(0.9, 1, 48).rotateX(FLAT));
    const discGeometry = own(new CircleGeometry(1, 40).rotateX(FLAT));
    const spikeGeometry = own(
      new CylinderGeometry(0.06, 0.4, 9, 8, 1, true).translate(0, 4.5, 0),
    );
    for (const m of [this.rainRing, this.rainFill, this.rainSpike])
      this.owned.push(m);
    this.owned.push(this.ringMaterial);
    for (let i = 0; i < 12; i++) {
      const mark = {
        ring: fxMesh(ringGeometry, this.rainRing),
        disc: fxMesh(discGeometry, this.rainFill),
        spike: fxMesh(spikeGeometry, this.rainSpike),
      };
      this.rain.push(mark);
      this.world.add(mark.ring, mark.disc, mark.spike);
    }
    this.flash = fxMesh(
      own(new SphereGeometry(1, 20, 12)),
      own(glowSurface(k.bladeColor, 0)),
    ) as Mesh<BufferGeometry, MeshBasicMaterial>;
    this.world.add(
      this.trail,
      this.sparks.points,
      this.embers.points,
      this.marks.root,
      this.ringWall,
      this.ringFloor,
      this.boltGlow,
      this.boltCore,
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
        this.bladeFlash = 1;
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
        if (e.id !== id) return;
        this.burst(e.point, 40, 7);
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
    this.template = template;
    const instance = clone(template);
    instance.traverse((node) => {
      if (node instanceof SkinnedMesh) node.frustumCulled = false;
      this.modelNodes.push(node);
    });
    this.mixer = new AnimationMixer(instance);
    for (const clip of template.animations)
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    const socket =
      instance.getObjectByName('blade_socket') ??
      instance.getObjectByName('kane_hilt');
    socket?.add(this.blade);
    this.handL = HAND_L.map((n) => instance.getObjectByName(n)).find(Boolean);
    this.model = instance;
    this.root.add(instance);
    for (let i = 0; i < 5; i++) this.ghosts.push(this.makeGhost(template));
  }

  private makeGhost(template: Object3D): Ghost {
    const root = clone(template);
    const material = new MeshBasicMaterial({
      color: tuning.render.kane.bladeColor,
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

  private burst(
    at: { x: number; y: number; z: number },
    count: number,
    speed: number,
  ) {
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

  private flashAt(at: { x: number; y: number; z: number }, size: number) {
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
    if (s.state === 'dead')
      return { clip: 'Kane_Vanish', time: Math.min(t, 2) };
    if (s.duel?.kind === 'evade') return { clip: 'Kane_Guard', speed: 1.6 };
    if (s.state === 'stunned')
      return { clip: 'Hit_Head', time: Math.min(t * 0.45, 0.43) };
    const p = this.pattern();
    const tel = s.attack?.telegraphS ?? 0;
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
            anchors.push([tel + h.atS, COMBO_HITS[Math.min(i, 2)]!]),
          );
          anchors.push([tel + p.durationS, COMBO_END]);
          return { clip: 'Kane_Combo', time: mapTime(phase, anchors) };
        }
        case 'dash': {
          if (s.state === 'telegraph')
            return { clip: 'Kane_Dash', time: (t / Math.max(tel, 1e-3)) * 0.3 };
          const index = s.duel?.index ?? 0;
          if (index !== this.dashIndex) {
            this.dashIndex = index;
            this.dashS = 0;
          }
          this.dashS += dt;
          if (s.state === 'swing')
            return {
              clip: 'Kane_Dash',
              time: s.duel?.moving
                ? 0.3 + Math.min(1, this.dashS / 0.2) * (DASH_HIT - 0.3)
                : Math.min(0.7, DASH_HIT + this.dashS),
            };
          return { clip: 'Kane_Dash', time: Math.min(0.7, 0.6 + t) };
        }
        case 'blink': {
          if (s.state === 'telegraph')
            return {
              clip: 'Kane_Cast',
              time: (t / Math.max(tel, 1e-3)) * 0.45,
            };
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
        case 'fan':
        case 'push':
          return {
            clip: p.kind === 'fan' ? 'Kane_Cast' : 'Spell_Simple_Shoot',
            time:
              p.kind === 'fan'
                ? mapTime(phase, [
                    [0, 0],
                    [tel, CAST_RELEASE],
                    [tel + 0.6, 1],
                  ])
                : mapTime(phase, [
                    [0, 0],
                    [tel, 0.22],
                    [tel + 0.5, 0.5],
                  ]),
          };
        case 'sweep':
          if (s.state === 'telegraph')
            return {
              clip: 'Spell_Simple_Enter',
              time: (t / Math.max(tel, 1e-3)) * 0.53,
            };
          if (s.state === 'swing') return { clip: 'Spell_Simple_Idle_Loop' };
          return { clip: 'Spell_Simple_Exit', time: Math.min(t, 0.43) };
        case 'rain':
          if (s.state === 'recovery')
            return { clip: 'Spell_Simple_Exit', time: Math.min(t, 0.43) };
          return { clip: 'Kane_Channel' };
        case 'wave':
          return {
            clip: 'Kane_Combo',
            time: mapTime(phase, [
              [0, 1.0],
              [tel, COMBO_HITS[2]],
              [tel + 0.5, COMBO_END],
            ]),
          };
        default:
          break;
      }
    }
    if (s.speed > 4.2)
      return { clip: 'Sprint_Loop', speed: Math.min(1.6, s.speed / 6.5) };
    if (s.speed > 0.8)
      return { clip: 'Jog_Fwd_Loop', speed: Math.min(1.4, s.speed / 3.5) };
    if (this.guardS > 0) return { clip: 'Kane_Guard' };
    if (this.tauntS > 0) return { clip: 'Kane_Taunt', time: 1.6 - this.tauntS };
    return { clip: s.state === 'cooldown' ? 'Kane_Guard' : 'Sword_Idle' };
  }

  /** Długość stanu `swing` danego wzorca (dla czasu w regeneracji). */
  private swingS(p: BossPattern | null): number {
    if (!p) return 0;
    if (p.kind === 'combo') return p.durationS;
    if (p.kind === 'blink') return p.vanishS + p.strikeS;
    return this.enemy.definition.swingActiveS;
  }

  private animate(s: EnemySnapshot, dt: number): void {
    const mixer = this.mixer;
    if (!mixer) return;
    const want = this.pick(s, dt);
    const action =
      this.actions.get(want.clip) ?? this.actions.get('Sword_Idle');
    if (!action) return;
    if (this.playing?.action !== action) {
      const fade = tuning.render.kane.animFadeS;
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

  private renderBlade(s: EnemySnapshot, dt: number): void {
    const k = tuning.render.kane;
    const dead = s.state === 'dead';
    const lit = dead ? s.stateTimeS < 1.0 : this.aliveS > 0.5;
    const rate = dt / k.bladeIgniteS;
    this.bladeLevel = Math.max(
      0,
      Math.min(1, this.bladeLevel + (lit ? rate : -rate)),
    );
    this.bladeFlash = Math.max(0, this.bladeFlash - dt * 3);
    const hidden = !!s.duel?.hidden;
    this.blade.visible = this.bladeLevel > 0.01 && !hidden;
    const flicker = 0.93 + Math.random() * 0.07;
    this.blade.scale.set(
      1 + this.bladeFlash * 0.6,
      k.bladeLengthM * this.bladeLevel,
      1 + this.bladeFlash * 0.6,
    );
    this.blade.updateWorldMatrix(true, false);
    this.bladeLight.update(
      this.root.parent,
      this.blade,
      0.55,
      this.blade.visible
        ? k.bladeLightIntensity *
            this.bladeLevel *
            flicker *
            (1 + this.bladeFlash)
        : 0,
    );
    // Smuga: ostatnie położenia nasady i czubka klingi.
    const base = this.v.set(0, 0.12, 0).applyMatrix4(this.blade.matrixWorld);
    const tip = this.w.set(0, 1, 0).applyMatrix4(this.blade.matrixWorld);
    const lastTip = this.trailTip[0];
    const speed = lastTip && dt > 0 ? lastTip.distanceTo(tip) / dt : 0;
    this.trailBase.unshift(base.clone());
    this.trailTip.unshift(tip.clone());
    this.trailBase.length = this.trailTip.length = Math.min(
      this.trailTip.length,
      k.trailSamples,
    );
    const fast = speed > k.trailMinSpeedMps || s.state === 'swing';
    const position = this.trail.geometry.attributes.position as BufferAttribute;
    const color = this.trail.geometry.attributes.color as BufferAttribute;
    const full = this.trailTip.length === k.trailSamples;
    this.trail.visible = this.blade.visible && full && fast;
    if (!this.trail.visible) return;
    for (let i = 0; i < k.trailSamples; i++) {
      const a = this.trailBase[i]!,
        b = this.trailTip[i]!;
      position.setXYZ(i * 2, a.x, a.y, a.z);
      position.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      const fade = (1 - i / (k.trailSamples - 1)) ** 1.6 * this.bladeLevel;
      color.setXYZ(i * 2, 0.6 * fade, 0.02 * fade, 0.02 * fade);
      color.setXYZ(i * 2 + 1, 1 * fade, 0.12 * fade, 0.08 * fade);
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  private renderGhosts(s: EnemySnapshot, dt: number): void {
    const k = tuning.render.kane;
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
    if (!ghost) return;
    ghost.age = 0;
    // Zamrożona poza: kopiujemy lokalne transformacje węzłów (ta sama budowa drzewa).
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

  private renderBolt(s: EnemySnapshot, dt: number, floor: number): void {
    const k = tuning.render.kane;
    const jet = s.jetStyle === 'lightning' ? s.jet : undefined;
    this.boltGlow.visible = this.boltCore.visible = !!jet;
    if (!jet) return;
    const hand = this.handL
      ? this.handL.getWorldPosition(this.v)
      : this.v.set(
          this.root.position.x,
          floor + tuning.enemies.bossJetHeightM + 0.3,
          this.root.position.z,
        );
    const from = hand.clone();
    const height = floor + tuning.enemies.bossJetHeightM;
    const end = new Vector3(
      this.root.position.x + Math.sin(jet.yaw) * jet.lengthM,
      height,
      this.root.position.z + Math.cos(jet.yaw) * jet.lengthM,
    );
    this.boltS -= dt;
    const active = jet.active;
    this.boltGlow.material.opacity = active ? 0.85 : 0.18;
    this.boltCore.visible = active;
    if (this.boltS > 0) return;
    this.boltS = k.lightningRefreshS;
    const points: Vector3[] = [];
    const segments = k.lightningSegments;
    const jitter = active ? k.lightningJitterM : k.lightningJitterM * 0.25;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const p = from.clone().lerp(end, u);
      if (i > 0 && i < segments) {
        const amp = jitter * Math.sin(u * Math.PI) ** 0.5;
        p.x += (Math.random() - 0.5) * 2 * amp;
        p.y += (Math.random() - 0.5) * 2 * amp;
        p.z += (Math.random() - 0.5) * 2 * amp;
      }
      points.push(p);
    }
    const curve = new CatmullRomCurve3(points, false, 'catmullrom', 0.1);
    this.boltGlow.geometry.dispose();
    this.boltCore.geometry.dispose();
    this.boltGlow.geometry = new TubeGeometry(
      curve,
      segments * 2,
      active ? 0.11 : 0.03,
      5,
    );
    this.boltCore.geometry = new TubeGeometry(curve, segments * 2, 0.028, 4);
    if (active)
      for (let i = 0; i < 4; i++)
        this.sparks.spray(
          end,
          [
            (Math.random() - 0.5) * 7,
            Math.random() * 4,
            (Math.random() - 0.5) * 7,
          ],
          0.3,
        );
  }

  private renderRain(s: EnemySnapshot, floor: number): void {
    const fade = tuning.enemies.kane.rainFadeS;
    const marks = s.rain ?? [];
    let strike = 0;
    this.rain.forEach((m, i) => {
      const mark = marks[i];
      m.ring.visible = m.disc.visible = m.spike.visible = false;
      if (!mark) return;
      const y = Math.max(mark.center.y, floor - 3) + MARK_Y;
      const lead = Math.min(1, mark.ageS / mark.warnS);
      if (mark.ageS < mark.warnS) {
        m.ring.visible = m.disc.visible = true;
        m.ring.position.set(mark.center.x, y, mark.center.z);
        m.disc.position.copy(m.ring.position);
        m.ring.scale.setScalar(mark.radiusM);
        m.disc.scale.setScalar(mark.radiusM * Math.max(0.05, lead));
      } else {
        const k = 1 - (mark.ageS - mark.warnS) / fade;
        strike = Math.max(strike, k);
        m.spike.visible = true;
        m.spike.position.set(mark.center.x, y, mark.center.z);
        m.spike.scale.set(
          mark.radiusM * 0.6 * (0.6 + k),
          1,
          mark.radiusM * 0.6 * (0.6 + k),
        );
      }
    });
    this.rainRing.opacity = 0.85;
    this.rainFill.opacity = 0.22;
    this.rainSpike.opacity = strike;
  }

  private renderRing(s: EnemySnapshot, floor: number): void {
    const ring = s.ring;
    this.ringWall.visible = this.ringFloor.visible = !!ring;
    if (!ring) return;
    const k = 1 - ring.radiusM / ring.maxM;
    this.ringMaterial.opacity = 0.25 + 0.6 * k;
    for (const mesh of [this.ringWall, this.ringFloor])
      mesh.position.set(ring.center.x, floor + MARK_Y, ring.center.z);
    this.ringWall.scale.set(ring.radiusM, 0.55, ring.radiusM);
    this.ringFloor.scale.setScalar(ring.radiusM);
  }

  /** Wyparowanie: przezroczyste kopie materiałów i żar unoszący się z sylwetki. */
  private renderVanish(s: EnemySnapshot, dt: number): void {
    const model = this.model;
    if (s.state !== 'dead' || !model) return;
    const k = tuning.render.kane;
    const total = tuning.enemies.kane.vanishS;
    const u =
      (s.stateTimeS - k.vanishDissolveFromS) / (total - k.vanishDissolveFromS);
    if (u <= 0) return;
    if (!this.dissolve) {
      this.dissolve = [];
      model.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const list = (
          Array.isArray(node.material) ? node.material : [node.material]
        ).map((m: Material) => {
          const c = m.clone();
          c.transparent = true;
          this.dissolve!.push(c);
          return c;
        });
        node.material = Array.isArray(node.material) ? list : list[0]!;
        node.userData.noOutline = true;
      });
      this.flashAt(this.root.position, 0.5);
    }
    for (const m of this.dissolve) m.opacity = Math.max(0, 1 - u * 1.25);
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
    if (this.model) this.model.visible = !b.duel?.hidden;
    this.animate(b, dt);
    this.renderBlade(b, dt);
    this.renderGhosts(b, dt);
    this.renderBolt(b, dt, floor);
    this.renderRain(b, floor);
    this.renderRing(b, floor);
    this.renderVanish(b, dt);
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
    void this.template;
  }

  dispose(): void {
    this.disposed = true;
    for (const off of this.off.splice(0)) off();
    this.mixer?.stopAllAction();
    this.bladeLight.release();
    this.marks.dispose();
    for (const g of this.ghosts) g.root.removeFromParent();
    for (const m of this.dissolve ?? []) m.dispose();
    for (const x of this.owned.splice(0)) x.dispose();
    this.boltGlow.geometry.dispose();
    this.boltCore.geometry.dispose();
    this.world.removeFromParent();
    this.root.removeFromParent();
  }
}
