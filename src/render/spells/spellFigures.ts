import {
  AnimationMixer,
  BoxGeometry,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  Quaternion,
  Vector3,
} from 'three';
import type { AnimationAction, Object3D, ShaderMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Summon } from '../../combat/powers/summon';
import { tuning } from '../../core/tuning';
import { spectralMaterial } from './spellMaterials';
import {
  WOLF_LEGS,
  WOLF_STRIDE_M,
  blendWolfPose,
  targetWolfPose,
  wolfPose,
} from './wolfPose';

const templates = new Map<string, Promise<Object3D | null>>();

/** Modele widm dzielą geometrię między pokojami; brak pliku nie zatrzymuje gry. */
export function loadSpellModel(name: string): Promise<Object3D | null> {
  let template = templates.get(name);
  if (!template) {
    template = new GLTFLoader()
      .loadAsync(`/assets/models/${name}.glb`)
      .then(({ scene, animations }) => {
        scene.animations = animations;
        return scene;
      })
      .catch(() => null);
    templates.set(name, template);
  }
  return template;
}

const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);

/** Wspólne: klon szkieletu z własnym materiałem widma i pojawianiem się przez szczelinę. */
class SpectralFigure {
  readonly root = new Group();
  readonly material: ShaderMaterial = spectralMaterial();
  protected readonly model: Object3D;

  constructor(template: Object3D, visible?: string) {
    this.model = clone(template);
    this.model.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.material = this.material;
      node.frustumCulled = false;
      node.castShadow = node.receiveShadow = false;
      node.userData.noOutline = true;
      node.userData.vfxPool = true;
      if (visible) node.visible = node.name === visible;
    });
    this.root.add(this.model);
    this.root.visible = false;
  }

  protected bone(name: string): Object3D | undefined {
    // GLTFLoader usuwa kropki z nazw węzłów.
    return this.model.getObjectByName(name.replaceAll('.', ''));
  }

  set(name: 'uTime' | 'uAlpha' | 'uForm' | 'uEcho' | 'uFlash', value: number) {
    this.material.uniforms[name]!.value = value;
  }

  protected place(summon: Summon, alpha: number): void {
    const { previous: a, position: b } = summon;
    this.root.position.set(
      a.x + (b.x - a.x) * alpha,
      a.y + (b.y - a.y) * alpha,
      a.z + (b.z - a.z) * alpha,
    );
    const turn = summon.yaw - summon.previousYaw;
    this.root.rotation.y =
      summon.previousYaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha;
  }

  /** 0 → 1 przy wyjściu ze szczeliny, 1 → 0 przy powrocie. */
  protected form(summon: Summon): number {
    const t = tuning.powers;
    if (summon.state === 'enter')
      return Math.min(1, Math.max(0, summon.stateS / t.summonEnterS));
    if (summon.state === 'exit')
      return Math.max(0, 1 - summon.stateS / t.summonExitS);
    return 1;
  }

  dispose(): void {
    this.material.dispose();
    this.root.removeFromParent();
  }
}

export class WolfFigure extends SpectralFigure {
  private readonly pose = wolfPose();
  private readonly target = wolfPose();
  private readonly joints = new Map<
    string,
    { node: Object3D; rest: Quaternion; restY: number; restZ: number }
  >();
  private phase = 0;
  private timeS = 0;
  private readonly turn = new Quaternion();

  constructor(template: Object3D) {
    super(template);
    const names = ['root', 'spine', 'chest', 'neck', 'head', 'jaw'];
    names.push('tail1', 'tail2', 'tail3');
    for (const leg of WOLF_LEGS)
      names.push('upper' + leg, 'lower' + leg, 'foot' + leg, 'paw' + leg);
    for (const name of names) {
      const node = this.bone(name);
      if (node)
        this.joints.set(name, {
          node,
          rest: node.quaternion.clone(),
          restY: node.position.y,
          restZ: node.position.z,
        });
    }
  }

  private bend(name: string, angle: number, sway = 0): void {
    const joint = this.joints.get(name);
    if (!joint) return;
    joint.node.quaternion
      .copy(joint.rest)
      .multiply(this.turn.setFromAxisAngle(X, angle));
    if (sway)
      joint.node.quaternion.multiply(this.turn.setFromAxisAngle(Z, sway));
  }

  update(summon: Summon, alpha: number, dt: number, leapS: number): void {
    this.place(summon, alpha);
    this.timeS += dt;
    const pace = Math.min(1, summon.speed / 7);
    this.phase = (this.phase + (summon.speed * dt) / WOLF_STRIDE_M) % 1;
    targetWolfPose(
      this.target,
      summon.state,
      this.phase,
      this.timeS,
      Math.min(1, summon.stateS / Math.max(leapS, 0.01)),
      summon.state === 'run' ? pace : 0,
    );
    blendWolfPose(this.pose, this.target, dt, summon.state === 'run' ? 26 : 20);
    const p = this.pose;
    const root = this.joints.get('root');
    if (root) root.node.position.y = root.restY + p.bodyY;
    this.bend('root', p.bodyPitch);
    this.bend('spine', p.spine);
    this.bend('chest', p.chest);
    this.bend('neck', p.neck - p.bodyPitch * 0.6);
    this.bend('head', p.head);
    this.bend('jaw', p.jaw);
    this.bend('tail1', -p.tail, p.tailSway);
    this.bend('tail2', -p.tail * 0.5, p.tailSway);
    this.bend('tail3', -p.tail * 0.4, p.tailSway * 1.2);
    for (const id of WOLF_LEGS) {
      const leg = p.legs[id];
      this.bend('upper' + id, leg.upper);
      this.bend('lower' + id, leg.lower);
      this.bend('foot' + id, leg.foot);
      this.bend('paw' + id, leg.paw);
    }
    this.set('uTime', this.timeS);
    this.set('uForm', this.form(summon));
    this.root.visible = true;
  }
}

const CLIP = {
  idle: 'Idle_Loop',
  run: 'Sprint_Loop',
  dash: 'Kane_Dash',
  strike: 'Kane_Combo',
  cast: 'Kane_Cast',
  vanish: 'Kane_Vanish',
} as const;
export const RESONANT_VARIANTS = ['resonant_kane', 'resonant_twin'] as const;

export class ResonantFigure extends SpectralFigure {
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private current: AnimationAction | null = null;
  private shown = '';
  private timeS = 0;
  /** Osobny materiał: ten sam na ciele ze szkieletem i bez niego gubi wariant shadera. */
  private readonly blade = spectralMaterial();
  private readonly weapon: Mesh<BoxGeometry, ShaderMaterial>;

  constructor(template: Object3D, variant: number) {
    super(template, RESONANT_VARIANTS[variant % RESONANT_VARIANTS.length]);
    this.mixer = new AnimationMixer(this.model);
    for (const clip of template.animations)
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    // Widmowa klinga w dłoni; rzut kolorem wierzchołka świeci jak runy.
    const geometry = new BoxGeometry(0.035, 0.95, 0.07);
    geometry.translate(0, 0.62, 0);
    this.weapon = new Mesh(geometry, this.blade);
    this.weapon.userData.noOutline = true;
    this.weapon.userData.vfxPool = true;
    this.weapon.frustumCulled = false;
    const count = geometry.getAttribute('position').count;
    const color = geometry.getAttribute('position').clone();
    for (let i = 0; i < count; i++) color.setXYZ(i, 0.8, 0.8, 0.8);
    geometry.setAttribute('color', color);
    this.bone('DEF-hand.R')?.add(this.weapon);
  }

  private play(name: string, options: { loop?: boolean; rate?: number } = {}) {
    const key = name;
    if (this.shown === key) return;
    this.shown = key;
    const next = this.actions.get(name);
    if (!next) return;
    next.reset();
    next.setLoop(options.loop ? LoopRepeat : LoopOnce, Infinity);
    next.clampWhenFinished = true;
    next.timeScale = options.rate ?? 1;
    next.play();
    if (this.current && this.current !== next)
      next.crossFadeFrom(this.current, 0.07, false);
    this.current = next;
  }

  update(summon: Summon, alpha: number, dt: number, recoverS: number): void {
    this.place(summon, alpha);
    this.timeS += dt;
    switch (summon.state) {
      case 'leap':
        this.play(CLIP.dash, { rate: 1.7 });
        break;
      case 'strike':
        this.play(CLIP.strike, { rate: 1.9 });
        break;
      case 'recover':
        // Cios wybrzmiewa do końca odpoczynku; krótki nie wraca do bezczynności.
        if (summon.stateS > recoverS * 0.6)
          this.play(CLIP.idle, { loop: true });
        break;
      case 'exit':
        this.play(CLIP.cast, { rate: 1.6 });
        break;
      case 'run':
        this.play(summon.speed > 0.5 ? CLIP.run : CLIP.idle, {
          loop: true,
          rate: summon.speed > 0.5 ? 1.3 : 1,
        });
        break;
      default:
        this.play(CLIP.run, { loop: true, rate: 0.8 });
    }
    this.mixer.update(dt);
    this.set('uTime', this.timeS + summon.index * 3.7);
    this.set('uForm', this.form(summon));
    this.set('uFlash', summon.state === 'strike' ? 1 - summon.stateS * 5 : 0);
    this.blade.uniforms.uTime!.value = this.timeS;
    this.blade.uniforms.uForm!.value = this.material.uniforms.uForm!.value;
    this.weapon.visible = true;
    this.root.visible = true;
  }

  /** Nieruchome odbicie gracza: punkt powrotu, miejsce startu skoku. */
  freeze(
    position: { x: number; y: number; z: number },
    yaw: number,
    pose: 'idle' | 'dash',
    dt: number,
  ): void {
    this.timeS += dt;
    this.play(pose === 'idle' ? CLIP.idle : CLIP.dash, {
      loop: pose === 'idle',
      rate: pose === 'idle' ? 0.35 : 0,
    });
    if (pose === 'dash' && this.current) this.current.time = 0.3;
    this.mixer.update(dt);
    this.root.position.set(position.x, position.y, position.z);
    // Gracz patrzy w −Z przy yaw 0, model w +Z.
    this.root.rotation.y = yaw + Math.PI;
    this.set('uTime', this.timeS);
    this.weapon.visible = false;
    this.root.visible = true;
  }

  /** Nowa istota zaczyna animację od początku. */
  restart(): void {
    this.shown = '';
    this.current = null;
    this.mixer.stopAllAction();
  }

  override dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.weapon.geometry.dispose();
    this.blade.dispose();
    super.dispose();
  }
}
