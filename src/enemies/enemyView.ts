import { CoverPose } from './cover/coverPose';
import { EnemyTrails, markLeftBlade } from './animation/enemyTrails';
import { BodyLayers } from './animation/bodyLayers';
import { Motion } from './animation/motion';
import {
  isStance,
  motionSets,
  motionSet,
  watchMotions,
} from './animation/motionSet';
import {
  loadMotions,
  prepareMotions,
  type MotionPlayer,
} from './animation/motionPlayer';
import { gaitClipTime, usesGait } from './enemyAnimation';
import type { GaitSnapshot } from './enemyAnimation';
import {
  AdditiveBlending,
  AnimationMixer,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry as PointsGeometry,
  CylinderGeometry,
  Color,
  Euler,
  Group,
  LoopOnce,
  LoopRepeat,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  SkinnedMesh,
  Sphere,
  TorusGeometry,
  Vector3,
} from 'three';
import type {
  AnimationAction,
  BufferGeometry,
  Object3D,
  Material,
} from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tuning } from '../core/tuning';
import { loadSettings } from '../core/save';
import { PIERCE_BLOCK_TAG } from '../combat/damage';
import { gaitWeights, rifleman, selectEnemyAnimation } from './enemyAnimation';
import { angleDelta } from './locomotion';
import {
  knockdownFrame,
  knockdownClipFrame,
  stunDuration,
  knockdownOffset,
  type KnockdownPose,
} from './enemyKnockdown';
import { EnemyFlinch } from './enemyFlinch';
import { ReloadProp } from './reloadProp';
import { HealBeamView } from './healBeamView';
import { heldCue, deathPose, deathSlide } from './enemyDeath';
import type { EventBus } from '../core/events';
import {
  HeldShield,
  ShieldBodyClearance,
  ShieldHeadClearance,
} from './heldShield';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyStyle, getMaterial } from '../render/materials';
import { mergeRigidParts, mergeStaticSiblings } from './rigidMerge';
import type { Enemy } from './types';
import { refreshSkeleton } from '../render/frameScene';
import { LindView } from '../render/lindView';
import { ParagonView } from '../render/paragonView';
import { Boss } from './boss';

type JointAngle =
  'hipFlexDeg' | 'kneeFlexDeg' | 'spineArchDeg' | 'shoulderDeg' | 'elbowDeg';

class KipJoint {
  private readonly animated = new Quaternion();

  constructor(
    private node: Object3D,
    private neutral: Quaternion,
    private hinge: Vector3,
    private angle: JointAngle,
    private share: number,
    private spread?: Vector3,
  ) {}

  restore(): void {
    this.node.quaternion.copy(this.animated);
  }

  apply(pose: KnockdownPose): void {
    this.animated.copy(this.node.quaternion);
    this.node.quaternion.slerp(this.neutral, pose.neutralWeight);
    if (this.spread)
      this.node.rotateOnAxis(this.spread, (pose.armSpreadDeg * Math.PI) / 180);
    this.node.rotateOnAxis(
      this.hinge,
      (pose[this.angle] * this.share * Math.PI) / 180,
    );
  }
}

/** Rama anatomiczna w pozie wiązania. GLTFLoader usuwa kropki z nazw Rigify. */
export function kipJoints(model: Object3D): KipJoint[] {
  const find = (name: string) => model.getObjectByName(name);
  const left = find('DEF-thighL');
  const right = find('DEF-thighR');
  const point = (node: Object3D) => node.getWorldPosition(new Vector3());
  const lateral =
    left && right
      ? point(left).sub(point(right)).normalize()
      : new Vector3(1, 0, 0);
  const hips = find('DEF-hips');
  const neck = find('DEF-neck');
  const vertical =
    hips && neck
      ? point(neck).sub(point(hips)).normalize()
      : new Vector3(0, 1, 0);
  const forward = new Vector3().crossVectors(lateral, vertical).normalize();
  const joints: KipJoint[] = [];
  function add(
    node: Object3D | undefined,
    angle: JointAngle,
    share: number,
    spreadSign?: number,
  ) {
    if (!node) return;
    const inverse = node.getWorldQuaternion(new Quaternion()).invert();
    joints.push(
      new KipJoint(
        node,
        node.quaternion.clone(),
        lateral.clone().applyQuaternion(inverse),
        angle,
        share,
        spreadSign === undefined
          ? undefined
          : forward.clone().multiplyScalar(spreadSign).applyQuaternion(inverse),
      ),
    );
  }
  for (const side of ['L', 'R']) {
    const arm = find('DEF-upper_arm' + side) ?? find('arm_upper_' + side);
    const elbow = find('DEF-forearm' + side) ?? find('arm_lower_' + side);
    const bind = arm?.quaternion.clone();
    if (arm && elbow && bind) {
      // W GLB pozycja wiązania ma ręce poziomo. Opuść je do neutralnej podstawy zawiasów.
      const inv = arm.getWorldQuaternion(new Quaternion()).invert();
      const along = point(elbow)
        .sub(point(arm))
        .normalize()
        .applyQuaternion(inv);
      const down = vertical.clone().negate().applyQuaternion(inv);
      arm.quaternion.multiply(new Quaternion().setFromUnitVectors(along, down));
    }
    add(arm, 'shoulderDeg', -1, side === 'L' ? 1 : -1);
    add(elbow, 'elbowDeg', -1);
    if (arm && bind) arm.quaternion.copy(bind);
    add(
      find('DEF-thigh' + side) ?? find('leg_upper_' + side),
      'hipFlexDeg',
      -1,
    );
    add(find('DEF-shin' + side) ?? find('leg_lower_' + side), 'kneeFlexDeg', 1);
  }
  const spine = ['001', '002', '003']
    .map((suffix) => find('DEF-spine' + suffix))
    .filter((bone): bone is Object3D => !!bone);
  if (spine.length)
    for (const bone of spine) add(bone, 'spineArchDeg', -1 / spine.length);
  else add(find('torso'), 'spineArchDeg', -1);
  return joints;
}

const laserLocal = new Vector3();
/** Boss: przezroczystość tarczy energetycznej i grubość jej ramy [m]. */
const BOSS_SHIELD_OPACITY = 0.18;
/** Sztywne części ciała, przed którymi musi zostać tarcza (prawa ręka z pałką celowo poza listą). */
const SHIELD_BODY_PARTS = [
  'chest_plate',
  'chest_light_-1',
  'chest_light_1',
  'abdomen_plate',
  'forearm_plate_L',
  'forearm_light_L',
  'thigh_plate_L',
  'thigh_plate_R',
  'shin_plate_L',
  'shin_plate_R',
  'knee_light_L',
  'knee_light_R',
] as const;
/** Kości bez własnej bryły (dłoń trzymająca tarczę) — kula o promieniu shieldHandRadiusM. */
const SHIELD_BODY_POINTS = ['DEF-handL'] as const;
/**
 * Części, do których kod sięga po nazwie (puls zapowiedzi, materiał ciężkiego ciosu, płytki
 * bossa, szkło Helixa, implant Linda). Zostają osobnymi siatkami; reszta sztywnych części
 * scala się ze skórą (`mergeRigidParts`).
 */
const NAMED_PARTS = [
  'visor',
  'baton_tip',
  'chest_core',
  'monocle',
  'collar',
  'shoulder_pad_L',
  'case_glass',
  'temple_implant',
  'eye',
] as const;
/** Węzły bez szkieletu ruszane przez widoki drona i wieżyczki (wirniki, głowica, lufy, antena). */
const STATIC_KEEP = new Set<string>([
  ...NAMED_PARTS,
  'antenna',
  'turret_head',
  'barrels',
  'undercarriage',
  'hull',
]);
const staticKeep = (name: string): boolean =>
  STATIC_KEEP.has(name) || name.startsWith('rotor');
/** Odstęp tarczy od ciała i hełmu liczy się z obwiedni tych płytek: zostają jako niewidoczne węzły. */
function rigidProxies(scene: Object3D): Set<string> {
  return scene.getObjectByName('shield')
    ? new Set<string>([...SHIELD_BODY_PARTS, 'helmet'])
    : new Set<string>();
}
const BOSS_SHIELD_BAR_M = 0.07;
/** Pierścień korony bossa w metrach modelu Egzekutora: promień, wysokość środka, odsunięcie w tył. */
const BOSS_HALO: [number, number, number] = [0.36, 2.02, -0.3];
const laserFrom = new Vector3();
const knockAxis = new Vector3();
const knockQuat = new Quaternion();
const spineWorld = new Quaternion();
const aimAxis = new Vector3();

const up = new Vector3(0, 1, 0);
const rangedPulse = ['muzzle', 'visor'];
const bladePulse = ['executor_blade', 'visor', 'chest_core'];
const meleePulse = ['baton_tip', 'visor'];
const templates = new Map<string, Promise<Object3D | null>>();
/** Domyślny model archetypu, gdy dane nie podają pola model. */
export const defaultModel = (kind: string): string =>
  rifleman({ kind }) ? 'enemy_gunner' : 'enemy_trooper';
/** Wczytuje i stylizuje model GLB wroga (cache po nazwie); null przy błędzie. */
/** Pył i iskry spod powalonego wroga. */
export function landingSparks(
  count: number,
): Points<PointsGeometry, PointsMaterial> {
  const k = tuning.vfx.enemyKnockdown;
  const geometry = new PointsGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(count * 3), 3),
  );
  const material = new PointsMaterial({
    color: k.sparkColor,
    size: k.sparkSize,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const sparks = new Points(geometry, material);
  sparks.frustumCulled = false;
  sparks.userData.noOutline = true;
  return sparks;
}

export function loadEnemyModel(name: string): Promise<Object3D | null> {
  const cached = templates.get(name);
  if (cached) return cached;
  const template = new GLTFLoader()
    .loadAsync(`/assets/models/${name}.glb`)
    .then(async ({ scene, animations }) => {
      if (motionSets[name] && scene.getObjectByName('DEF-hips'))
        await loadMotions();
      scene.animations = animations ?? [];
      const materials = new Set<import('three').Material>();
      scene.traverse((node) => {
        if (node instanceof Mesh)
          for (const material of Array.isArray(node.material)
            ? node.material
            : [node.material])
            materials.add(material);
      });
      applyStyle(scene);
      if (motionSets[name] === 'twin') markLeftBlade(scene);
      mergeRigidParts(scene, new Set(NAMED_PARTS), rigidProxies(scene));
      mergeStaticSiblings(scene, staticKeep);
      markGlowNoOutline(scene);
      for (const material of materials) material.dispose();
      return scene;
    })
    .catch(() => null);
  templates.set(name, template);
  return template;
}

/**
 * Świecące akcenty (wizjery, linie światła, ostrze, laser) nie dostają konturu: ciemna obwódka
 * gasiła je z odległości, a bez niej czytają się jak źródło światła z bloomem.
 */
export function markGlowNoOutline(root: Object3D): void {
  const glow = getMaterial('enemyGlow');
  root.traverse((node) => {
    if (node instanceof Mesh && node.material === glow)
      node.userData.noOutline = true;
  });
}

/** Geometria GLB i materiały stylu należą do cache, pozy węzłów do pojedynczego widoku. */
export class EnemyView {
  readonly root = new Group();
  private model = new Group();
  private readonly lind?: LindView;
  private readonly paragon?: ParagonView;
  private disposed = false;
  private joints: KipJoint[];
  private articulated = false;
  private knockPose: KnockdownPose | null = null;
  private readonly reactionBase = Array.from(
    { length: 4 },
    () => new Quaternion(),
  );
  private mixer?: AnimationMixer;
  private layers?: BodyLayers;
  private motions?: MotionPlayer;
  private reloadProp?: ReloadProp;
  private trails?: EnemyTrails;
  private readonly events?: ReturnType<typeof watchMotions>;
  private forceAim = false;
  private animationAlpha = 1;
  private pitch = 0;
  private weights: [number, number, number] = [0, 0, 0];
  private selection?: ReturnType<typeof selectEnemyAnimation>;
  private action?: AnimationAction;
  private gait?: AnimationAction[];
  private gaitFade = 0;
  private spine?: Object3D;
  private flinchBones?: {
    left?: Object3D;
    right?: Object3D;
    torso: Object3D | undefined;
    head: Object3D | undefined;
  };
  private readonly flinch: EnemyFlinch;
  private flinchRad = 0;
  private foldHead = false;
  private torsoYaw = 0;
  /** Wygładzony obrót korpusu i prędkość chodu (render): miękkie skręty i przejścia chodu. */
  private visualYaw?: number;
  private gaitSpeed = 0;
  private gaitAccel = 0;
  private gaitPhase = 0;
  private readonly spinePose = new Quaternion();
  private appliedAim = false;
  private coverPose: CoverPose | null = null;
  private crouch = 0;
  private readonly actions = new Map<string, AnimationAction>();
  private readonly skins: SkinnedMesh[] = [];
  private animationState?: Enemy['current']['state'];
  private animationTimeS = 0;
  private shotTimeS?: number;
  private pendingAnimationS = 0;
  private animationPending = false;
  private readonly laser?: Mesh;
  private healEmitter?: Object3D;
  private shield?: Object3D;
  private fallbackShield?: Mesh;
  private readonly shieldRest = new Vector3();
  private heldShield?: HeldShield;
  private shieldHeadClearance?: ShieldHeadClearance;
  private shieldBodyClearance?: ShieldBodyClearance;
  private readonly fallbackGeometries: BufferGeometry[] = [];
  private readonly heavyMaterials = new Map<
    Mesh,
    {
      original: Material | Material[];
      clones: Material[];
    }
  >();
  private readonly heavyColor = new Color();
  private readonly heavyEndColor = new Color();
  private shieldMaterial?: MeshBasicMaterial;
  /** Iskry przy kontakcie z podłogą. */
  private sparks?: Points<PointsGeometry, PointsMaterial>;
  private sparkVelocity: number[] = [];
  private sparkSeeded = false;
  private readonly rest = new Map<
    Object3D,
    {
      x: number;
      y: number;
      z: number;
      position: { x: number; y: number; z: number };
      scale: { x: number; y: number; z: number };
    }
  >();

  constructor(
    readonly enemy: Enemy,
    loadModels = true,
    bus?: EventBus,
  ) {
    this.flinch = new EnemyFlinch(enemy.id, bus, enemy);
    if (loadModels && (motionSet(enemy.definition) || enemy.definition.chimera))
      this.events = watchMotions(enemy, bus);
    if (enemy.definition.id === 'lind' && enemy instanceof Boss) {
      this.lind = new LindView(enemy);
      this.root.add(this.lind.root);
    }
    if (enemy.definition.id === 'paragon' && enemy.definition.body) {
      this.paragon = new ParagonView(
        enemy.definition.body.height,
        enemy.id,
        bus,
      );
      this.root.add(this.paragon.root);
    }
    const body = enemy.definition.body;
    if (!body) throw new Error('Brak geometrii wroga.');
    const part = (
      parent: Object3D,
      name: string,
      position: { x: number; y: number; z: number },
      size: { x: number; y: number; z: number },
      offsetY = 0,
    ): Group => {
      const pivot = new Group();
      pivot.name = name;
      pivot.position.copy(position);
      const geometry = new BoxGeometry(size.x, size.y, size.z);
      this.fallbackGeometries.push(geometry);
      const mesh = new Mesh(
        geometry,
        getMaterial(
          enemy.definition.chimera
            ? 'snow'
            : name === 'baton_tip' || name === 'muzzle' || name === 'visor'
              ? 'enemyGlow'
              : 'enemy',
        ),
      );
      mesh.position.y = offsetY;
      pivot.add(mesh);
      parent.add(pivot);
      return pivot;
    };
    const pelvis = part(
      this.model,
      'pelvis',
      { x: 0, y: body.centerY / 2, z: 0 },
      { x: body.radius * 2, y: body.radius, z: body.radius },
    );
    const torso = part(
      pelvis,
      'torso',
      { x: 0, y: body.centerY / 2, z: 0 },
      { x: body.radius * 2, y: body.halfHeight * 2, z: body.radius * 2 },
    );
    const head = part(
      torso,
      'head',
      { x: 0, y: body.headY - body.centerY, z: 0 },
      {
        x: body.headRadius * 2,
        y: body.headRadius * 2,
        z: body.headRadius * 2,
      },
    );
    if (rifleman(enemy.definition))
      part(
        head,
        'visor',
        { x: 0, y: 0, z: body.headRadius },
        {
          x: body.headRadius * 2,
          y: body.headRadius / 2,
          z: body.headRadius / 2,
        },
      );
    for (const [side, sign] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const arm = part(
        torso,
        `arm_upper_${side}`,
        { x: sign * body.radius, y: body.halfHeight, z: 0 },
        { x: body.radius / 2, y: body.halfHeight, z: body.radius / 2 },
        -body.halfHeight / 2,
      );
      const lower = part(
        arm,
        `arm_lower_${side}`,
        { x: 0, y: -body.halfHeight, z: 0 },
        { x: body.radius / 2, y: body.halfHeight, z: body.radius / 2 },
        -body.halfHeight / 2,
      );
      const hand = part(
        lower,
        `hand_${side}`,
        { x: 0, y: -body.halfHeight, z: 0 },
        { x: body.radius / 2, y: body.radius / 2, z: body.radius / 2 },
      );
      if (side === 'R' && !enemy.definition.chimera) {
        const baton = part(
          hand,
          rifleman(this.enemy.definition) ? 'rifle' : 'baton',
          { x: 0, y: 0, z: body.halfHeight },
          { x: body.radius / 2, y: body.radius / 2, z: body.halfHeight * 2 },
        );
        part(
          baton,
          rifleman(this.enemy.definition) ? 'muzzle' : 'baton_tip',
          { x: 0, y: 0, z: body.halfHeight },
          { x: body.radius / 2, y: body.radius / 2, z: body.radius / 2 },
        );
      }
      const leg = part(
        pelvis,
        `leg_upper_${side}`,
        { x: (sign * body.radius) / 2, y: 0, z: 0 },
        { x: body.radius / 2, y: body.centerY / 4, z: body.radius / 2 },
        -body.centerY / 8,
      );
      part(
        leg,
        `leg_lower_${side}`,
        { x: 0, y: -body.centerY / 4, z: 0 },
        { x: body.radius / 2, y: body.centerY / 4, z: body.radius / 2 },
        -body.centerY / 8,
      );
    }
    this.joints = kipJoints(this.model);
    this.equipBlade();
    this.captureRest();
    this.root.add(this.model);
    const shieldSize = enemy.definition.animation?.shieldSizeM;
    if ((enemy.definition.shield || enemy.definition.boss) && shieldSize) {
      const geometry = new BoxGeometry(
        shieldSize.x,
        shieldSize.y,
        shieldSize.z,
      );
      this.fallbackGeometries.push(geometry);
      this.fallbackShield = new Mesh(
        geometry,
        enemy.definition.boss
          ? this.energyShieldMaterial()
          : getMaterial('enemy'),
      );
      this.shield = this.fallbackShield;
      this.shield.name = 'shield';
      if (enemy.definition.boss)
        this.frameEnergyShield(this.fallbackShield, shieldSize);
      this.shield.position.set(
        body.radius,
        body.centerY,
        body.radius + shieldSize.z / 2,
      );
      this.shieldRest.copy(this.shield.position);
      this.shield.visible = enemy.current.shieldUp === true;
      this.root.add(this.shield);
    }
    const laserRadius = enemy.definition.animation?.laserRadiusM;
    if (enemy.definition.laserSight && laserRadius) {
      // Jednostkowy cylinder wzdłuż +Y, skalowany do długości lasera w renderze.
      this.laser = new Mesh(
        new CylinderGeometry(laserRadius, laserRadius, 1, 6, 1, true),
        getMaterial('enemyGlow'),
      );
      this.laser.name = 'laser';
      this.laser.userData.noOutline = true;
      this.laser.visible = false;
      this.root.add(this.laser);
    }
    if (loadModels)
      void loadEnemyModel(
        enemy.definition.model ?? defaultModel(enemy.definition.kind),
      ).then((source) => {
        if (!source || this.disposed) return;
        this.restoreHeavyMaterials();
        this.root.remove(this.model);
        this.model = new Group();
        this.model.scale.setScalar(
          enemy.definition.boss?.modelScale ?? enemy.definition.modelScale ?? 1,
        );
        const instance = clone(source);
        this.articulated = false;
        this.joints = kipJoints(instance);
        this.spine = instance.getObjectByName('DEF-spine003');
        this.coverPose = CoverPose.of(instance);
        this.flinch.restore();
        this.flinchBones = {
          left: instance.getObjectByName('DEF-upper_armL'),
          right: instance.getObjectByName('DEF-upper_armR'),
          torso: instance.getObjectByName('DEF-spine002') ?? this.spine,
          head:
            instance.getObjectByName('DEF-head') ??
            instance.getObjectByName('head'),
        };
        this.model.add(instance);
        instance.traverse((node) => {
          if (node instanceof SkinnedMesh) this.skins.push(node);
        });
        if (this.skins.length && source.animations.length) {
          this.mixer = new AnimationMixer(instance);
          this.layers = BodyLayers.of(instance, enemy, source.animations);
          if (this.events) {
            this.motions = prepareMotions(
              instance,
              enemy,
              this.mixer,
              this.actions,
            );
            this.events.ctx.available = this.actions;
          }
          for (const clip of source.animations)
            this.actions.set(
              clip.name,
              this.mixer.clipAction(this.layers?.clip(clip) ?? clip),
            );
          // Konserwatywna sfera obejmuje kończyny także po zmianie pozy.
          for (const skin of this.skins) {
            skin.boundingSphere = new Sphere(
              new Vector3(0, body.height / 2, 0),
              body.height,
            );
          }
          instance.traverse((node) => {
            if (node instanceof Mesh)
              node.onBeforeRender = () => this.advanceAnimation();
          });
        }
        this.root.add(this.model);
        if (enemy.definition.heal)
          this.healEmitter = instance.getObjectByName('DEF-handR');
        if (enemy.definition.boss) {
          if (rifleman(enemy.definition)) {
            for (const name of ['monocle', 'collar', 'shoulder_pad_L']) {
              const plate = instance.getObjectByName(name);
              if (plate instanceof Mesh)
                plate.material = getMaterial('enemyGlow');
            }
            markGlowNoOutline(instance);
          } else if (this.paragon) this.paragon.apply(instance);
          else if (!this.lind) this.decorateBoss(instance);
        }
        this.useModelShield();
        this.equipBlade();
        if (this.motions)
          this.trails = EnemyTrails.of(enemy, this.root, this.model);
        this.captureRest();
      });
  }

  /** Tarcza energetyczna bossa: półprzezroczysta czerwień bez zapisu głębi (gracz widzi bossa za nią). */
  private energyShieldMaterial(): MeshBasicMaterial {
    this.shieldMaterial = new MeshBasicMaterial({
      color: getMaterial('enemyGlow').color,
      transparent: true,
      opacity: BOSS_SHIELD_OPACITY,
      depthWrite: false,
      toneMapped: false,
    });
    return this.shieldMaterial;
  }

  /** Świecąca rama i pasy skanu na krawędziach tarczy (te same wymiary co bryła z danych). */
  private frameEnergyShield(
    shield: Mesh,
    size: { x: number; y: number; z: number },
  ): void {
    shield.userData.noOutline = true;
    const bar = BOSS_SHIELD_BAR_M;
    const depth = size.z * 1.2;
    const bars: [number, number, number, number, number][] = [
      [size.x + bar, bar, 0, size.y / 2, 0],
      [size.x + bar, bar, 0, -size.y / 2, 0],
      [bar, size.y, size.x / 2, 0, 0],
      [bar, size.y, -size.x / 2, 0, 0],
      [size.x, bar * 0.4, 0, size.y / 6, 0],
      [size.x, bar * 0.4, 0, -size.y / 6, 0],
    ];
    for (const [w, h, x, y, z] of bars) {
      const geometry = new BoxGeometry(w, h, depth);
      this.fallbackGeometries.push(geometry);
      const mesh = new Mesh(geometry, getMaterial('enemyGlow'));
      mesh.name = 'shield_frame';
      mesh.userData.noOutline = true;
      mesh.position.set(x, y, z);
      shield.add(mesh);
    }
  }

  /**
   * Szefa wyróżnia korona ostrzy z czerwonym pierścieniem za głową (pelerynę ma w modelu).
   * Części siedzą na kości tułowia (ruszają się z klipami), układ w metrach modelu.
   */
  private decorateBoss(instance: Object3D): void {
    instance.updateWorldMatrix(true, true);
    const spine = instance.getObjectByName('DEF-spine003');
    if (!spine) return;
    const toInstance = new Matrix4().copy(instance.matrixWorld).invert();
    const boneInverse = toInstance.multiply(spine.matrixWorld).invert();
    const place = (
      geometry: BufferGeometry,
      kind: 'enemy' | 'enemyDark' | 'enemyGlow',
      position: [number, number, number],
      rotation: [number, number, number] = [0, 0, 0],
    ): void => {
      this.fallbackGeometries.push(geometry);
      const mesh = new Mesh(geometry, getMaterial(kind));
      mesh.name = 'boss_decor';
      if (kind === 'enemyGlow') mesh.userData.noOutline = true;
      new Matrix4()
        .copy(boneInverse)
        .multiply(
          new Matrix4()
            .makeRotationFromEuler(new Euler(...rotation))
            .setPosition(...position),
        )
        .decompose(mesh.position, mesh.quaternion, mesh.scale);
      spine.add(mesh);
    };
    const [hx, hy, hz] = BOSS_HALO;
    place(new TorusGeometry(hx, 0.04, 4, 32), 'enemyGlow', [0, hy, hz]);
    place(new TorusGeometry(hx * 0.8, 0.028, 4, 24), 'enemyDark', [0, hy, hz]);
    for (let i = 0; i < 7; i++) {
      const angle = Math.PI * (0.12 + (0.76 * i) / 6);
      const length = i === 3 ? 0.3 : 0.2;
      const r = hx + 0.03 + length / 2;
      place(
        new CylinderGeometry(0.006, 0.045, length, 4),
        'enemy',
        [Math.cos(angle) * r, hy + Math.sin(angle) * r, hz - 0.01],
        [0, 0, angle - Math.PI / 2],
      );
    }
  }

  /** Model z własnym węzłem shield zastępuje bryłę zastępczą (bez wpływu na dane tarczy). */
  private useModelShield(): void {
    const node = this.model.getObjectByName('shield');
    if (!node || !this.fallbackShield) return;
    this.fallbackShield.removeFromParent();
    this.shield = node;
    node.visible = this.enemy.current.shieldUp === true;
    const hold = this.enemy.definition.animation?.shieldHold;
    const idle = this.actions.get('Idle_Loop');
    if (!hold || !idle || !this.mixer) return;
    // Poza odniesienia: tarcza ma stać w ręce w Idle_Loop i dalej podążać za kością.
    idle.reset().play();
    this.mixer.setTime(0);
    this.heldShield = HeldShield.mount(node, this.root, hold) ?? undefined;
    const helmet = this.model.getObjectByName('helmet');
    if (this.heldShield && helmet)
      this.shieldHeadClearance = new ShieldHeadClearance(
        node,
        helmet,
        this.root,
        () => tuning.enemies.shieldHeadClearanceM,
      );
    if (this.heldShield) {
      const find = (names: readonly string[]): Object3D[] =>
        names.flatMap((name) => this.model.getObjectByName(name) ?? []);
      this.shieldBodyClearance = new ShieldBodyClearance(
        node,
        this.root,
        find(SHIELD_BODY_PARTS),
        find(SHIELD_BODY_POINTS),
        () => tuning.enemies.shieldBodyClearanceM,
        () => tuning.enemies.shieldHandRadiusM,
      );
    }
    idle.stop();
  }

  private equipBlade(): void {
    const size = this.enemy.definition.animation?.bladeSizeM;
    const hand = this.model.getObjectByName('hand_R');
    if (!size || !hand) return;
    const baton = this.model.getObjectByName('baton');
    if (baton) baton.visible = false;
    const geometry = new BoxGeometry(size.x, size.y, size.z);
    this.fallbackGeometries.push(geometry);
    const blade = new Mesh(geometry, getMaterial('enemyGlow'));
    blade.name = 'executor_blade';
    blade.userData.noOutline = true;
    blade.position.z = size.z / 2;
    hand.add(blade);
  }

  private captureRest(): void {
    this.rest.clear();
    this.model.traverse((node) =>
      this.rest.set(node, {
        x: node.rotation.x,
        y: node.rotation.y,
        z: node.rotation.z,
        position: {
          x: node.position.x,
          y: node.position.y,
          z: node.position.z,
        },
        scale: { x: node.scale.x, y: node.scale.y, z: node.scale.z },
      }),
    );
  }

  /** Linia lasera Snajpera w przestrzeni widoku: od lufy z danych do punktu celowania. */
  private renderLaser(): void {
    const laser = this.laser;
    if (!laser) return;
    const { current: b, definition } = this.enemy;
    const m = definition.muzzle;
    laser.visible = b.state === 'aim' && b.aim !== undefined && m !== undefined;
    if (!laser.visible || !b.aim || !m) return;
    const yaw = this.root.rotation.y;
    const wx = b.aim.x - this.root.position.x,
      wz = b.aim.z - this.root.position.z;
    const local = laserLocal.set(
      Math.cos(yaw) * wx - Math.sin(yaw) * wz,
      b.aim.y - this.root.position.y,
      Math.sin(yaw) * wx + Math.cos(yaw) * wz,
    );
    // Lufa leży w układzie celowania (aimYaw), a korzeń widoku obraca bodyYaw.
    const sin = Math.sin(this.torsoYaw),
      cos = Math.cos(this.torsoYaw);
    const from = laserFrom.set(
      m.x * cos + m.z * sin,
      m.y,
      m.z * cos - m.x * sin,
    );
    const dir = local.sub(from);
    const length = dir.length();
    if (length <= 1e-6) {
      laser.visible = false;
      return;
    }
    const lock = definition.aimLockS ?? 0;
    const locked =
      definition.aimTelegraphS !== undefined &&
      b.stateTimeS + 1e-6 >= definition.aimTelegraphS - lock;
    const width = locked ? (definition.animation?.laserLockScale ?? 1) : 1;
    laser.position.copy(from).addScaledVector(dir, 0.5);
    laser.quaternion.setFromUnitVectors(up, dir.normalize());
    laser.scale.set(width, length, width);
  }

  render(alpha: number, frameDt = 1 / 60, aimPitch?: number): void {
    const { previous: a, current: b, definition } = this.enemy;
    const t = Math.max(0, Math.min(1, alpha));
    this.root.position.set(
      a.position.x + (b.position.x - a.position.x) * t,
      a.position.y + (b.position.y - a.position.y) * t,
      a.position.z + (b.position.z - a.position.z) * t,
    );
    const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    const aimYaw = a.yaw + delta * t;
    const oldBody = a.bodyYaw ?? a.yaw;
    const bodyYaw = oldBody + angleDelta(oldBody, b.bodyYaw ?? b.yaw) * t;
    this.root.rotation.y = this.spine || !this.mixer ? bodyYaw : aimYaw;
    this.smoothGait(frameDt, t);
    const crouchFrom = a.cover?.crouch ?? 0;
    this.crouch = crouchFrom + ((b.cover?.crouch ?? 0) - crouchFrom) * t;
    this.torsoYaw = angleDelta(this.root.rotation.y, aimYaw);
    const sameFrame =
      this.animationAlpha === t && this.animationState === b.state;
    const previousTime = this.animationTimeS;
    this.animationAlpha = t;
    // Pole opcjonalne także w snapshotach przekazywanych przez dekoratory widoku.
    this.forceAim = aimPitch !== undefined;
    aimPitch ??= b.aimPitch;
    this.pitch = aimPitch ?? 0;
    const channel = b.healBeam ?? b.support?.shield;
    if (channel) {
      const dx = channel.to.x - b.position.x,
        dz = channel.to.z - b.position.z;
      this.torsoYaw = angleDelta(this.root.rotation.y, Math.atan2(dx, dz));
      this.pitch = Math.atan2(
        channel.to.y - b.position.y - (definition.muzzle?.y ?? 0),
        Math.hypot(dx, dz),
      );
    }
    const muzzle = definition.muzzle ?? definition.boss?.muzzle;
    if (this.layers && aimPitch === undefined && b.aim && muzzle) {
      const sin = Math.sin(aimYaw),
        cos = Math.cos(aimYaw);
      this.pitch = Math.atan2(
        b.aim.y - this.root.position.y - muzzle.y,
        Math.hypot(
          b.aim.x - this.root.position.x - cos * muzzle.x - sin * muzzle.z,
          b.aim.z - this.root.position.z + sin * muzzle.x - cos * muzzle.z,
        ),
      );
    }
    if (this.fallbackShield && this.shield === this.fallbackShield) {
      // Tarcza zastępcza blokuje zgodnie z kierunkiem celowania, nie korpusu.
      const sin = Math.sin(this.torsoYaw),
        cos = Math.cos(this.torsoYaw);
      const rest = this.shieldRest;
      this.fallbackShield.position.set(
        rest.x * cos + rest.z * sin,
        rest.y,
        rest.z * cos - rest.x * sin,
      );
      this.fallbackShield.rotation.y = this.torsoYaw;
    }
    const cue = heldCue(b.death);
    const death =
      b.state === 'dead' &&
      b.death &&
      (cue ? cue.timeS < cue.endS : b.stateTimeS < b.death.durationS)
        ? b.death
        : null;
    const collapsed =
      b.state === 'dead' && definition.boss?.deathStyle === 'collapse';
    this.root.visible =
      (b.state !== 'dead' || death !== null || collapsed) &&
      !this.enemy.removed;
    this.lind?.update(this.model);
    this.paragon?.update(frameDt, b.state);
    this.reloadProp?.hide();
    if (collapsed) {
      this.trails?.update(0, this.root.position, false, true, false);
      const k = Math.min(1, b.stateTimeS / (b.death?.durationS || 1));
      this.animationPending = false;
      this.model.position.y = -0.48 * k;
      this.model.rotation.x = 0.24 * k;
      for (const side of ['L', 'R']) {
        const thigh =
          this.model.getObjectByName('DEF-thigh' + side) ??
          this.model.getObjectByName('leg_upper_' + side);
        const shin =
          this.model.getObjectByName('DEF-shin' + side) ??
          this.model.getObjectByName('leg_lower_' + side);
        if (thigh) thigh.rotation.x = -0.85 * k;
        if (shin) shin.rotation.x = 1.75 * k;
      }
      const arm =
        this.model.getObjectByName('DEF-upper_armL') ??
        this.model.getObjectByName('arm_upper_L');
      const elbow =
        this.model.getObjectByName('DEF-forearmL') ??
        this.model.getObjectByName('arm_lower_L');
      if (arm) arm.rotation.z = -0.95 * k;
      if (elbow) elbow.rotation.x = -1.95 * k;
      return;
    }
    const { flashes, reduceMotion } = loadSettings();
    this.flinchRad =
      (this.flinch.sample(frameDt, this.root.rotation.y, reduceMotion) *
        tuning.vfx.enemyFlinchAngleDeg *
        Math.PI) /
      180;
    this.foldHead = this.flinch.headshot;
    if (!this.mixer) {
      this.restoreArticulation();
      this.flinch.restore();
    }
    if (this.mixer) this.prepareAnimation(t, frameDt);
    this.applyKnockdown(t);
    if (b.healBeam && this.healEmitter) {
      this.advanceAnimation();
      HealBeamView.setHand(
        this.root,
        this.root.worldToLocal(this.healEmitter.getWorldPosition(laserFrom)),
      );
    }
    // ReachView i ZoneView czytają kości dłoni przed onBeforeRender.
    if (b.move?.kind === 'pull' || b.move?.kind === 'throw')
      this.advanceAnimation();
    const motion = this.motions?.sample.clip;
    // Rekwizyt musi być widoczny już przy zbieraniu listy siatek.
    if (motion === 'Rifle_Reload' || motion === 'Launcher_Reload')
      this.advanceAnimation();
    if (!motion && !b.knockdown && !b.controlled && !this.layers?.active()) {
      this.model.rotation.z +=
        (a.lean ?? 0) + ((b.lean ?? 0) - (a.lean ?? 0)) * t;
      if (!death) this.applyGaitMotion();
    }
    if (death) {
      const progress = cue
        ? cue.timeS / cue.endS
        : b.stateTimeS / death.durationS;
      if (cue) {
        const delta =
          Math.atan2(-death.dir.x, -death.dir.z) - this.root.rotation.y;
        const limit = (tuning.melee.executeTurnDeg * Math.PI) / 180;
        this.root.rotation.y +=
          Math.min(
            limit,
            Math.max(-limit, Math.atan2(Math.sin(delta), Math.cos(delta))),
          ) * progress;
      }
      const slide = cue ? 0 : deathSlide(progress, tuning.enemies, definition);
      this.root.position.set(
        b.position.x + death.dir.x * slide,
        b.position.y,
        b.position.z + death.dir.z * slide,
      );
      if (!motion && !definition.chimera) {
        const pose = deathPose(progress, false, tuning.enemies);
        this.flinch.setDirection(death.dir, this.root.rotation.y);
        knockAxis.set(this.flinch.pitch, 0, this.flinch.roll);
        this.model.quaternion.setFromAxisAngle(knockAxis, pose.tilt);
        this.flinchRad = pose.tilt * tuning.enemies.deathCollapseFoldRatio;
        this.foldHead = true;
      }
    }
    if (motion && (b.state === 'dead' || b.state === 'stunned'))
      this.flinchRad = 0;
    if (this.shield) this.shield.visible = b.shieldUp === true;
    if (this.paragon && b.state !== 'dead') {
      this.advanceAnimation();
      this.paragon.follow(frameDt);
    }
    this.renderLaser();
    const heavy =
      b.state === 'telegraph' &&
      definition.attackTags?.includes(PIERCE_BLOCK_TAG) === true;
    if (this.trails) {
      const clear =
        !this.root.visible ||
        !this.model.visible ||
        b.state === 'dead' ||
        b.state === 'stunned' ||
        !!b.cloak?.hidden ||
        b.cloak?.alpha === 0 ||
        b.move?.phase === 'gone';
      // W tych ruchach broń nie tnie: hak i skrzynia lecą osobno, a taran prowadzi barkiem.
      const tool = ['pull', 'throw', 'charge'].includes(b.move?.kind ?? '');
      const swinging = !!this.motions?.sample.swinging && !tool;
      // W pauzie pętla nadal przekazuje czas rzeczywisty, lecz stoi zarówno
      // interpolacja, jak i zegar snapshotu. Długość śladu liczymy z frameDt.
      const frozen = sameFrame && previousTime === this.animationTimeS;
      // Renderer zbiera widoczne siatki przed onBeforeRender. Próbka musi już
      // znać ostateczną pozę, również w pierwszej klatce widocznej wstęgi.
      if (!clear && swinging && !frozen && frameDt > 0) this.advanceAnimation();
      this.trails.update(
        frozen ? 0 : frameDt,
        this.root.position,
        swinging,
        clear,
        reduceMotion || !flashes,
      );
    }
    this.updateHeavyMaterials(
      heavy,
      b.stateTimeS / Math.max(definition.telegraphS, Number.EPSILON),
    );
    const anim = definition.animation;
    if (!anim) {
      if (!this.mixer) {
        this.applyFlinch();
        this.articulate();
      }
      return;
    }
    if (!this.mixer) {
      for (const [node, rest] of this.rest) {
        // Korzeń modelu ustawia przewrócenie (applyKnockdown), nie poza spoczynkowa.
        if (node === this.model) continue;
        node.rotation.set(rest.x, rest.y, rest.z);
        node.position.copy(rest.position);
        node.scale.copy(rest.scale);
      }
      const torso = this.model.getObjectByName('torso');
      if (torso) torso.rotation.y += this.torsoYaw;
      this.applyFlinch();
      const rotate = (name: string, axis: 'x' | 'z', angle: number): void => {
        const node = this.model.getObjectByName(name);
        if (node) node.rotation[axis] += angle;
      };
      const phase =
        ((a.distance + (b.distance - a.distance) * t) / anim.strideM) *
        Math.PI *
        2;
      const walk =
        Math.sin(phase) *
        anim.walkAngle *
        Math.min(1, (a.speed + (b.speed - a.speed) * t) / definition.moveSpeed);
      for (const [side, sign] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        rotate(`leg_upper_${side}`, 'x', walk * sign);
        rotate(`leg_lower_${side}`, 'x', Math.max(0, -walk * sign));
        rotate(`arm_upper_${side}`, 'x', -walk * sign);
      }
      this.proceduralArms(t, rotate);
      this.articulate();
    }
    const time =
      a.state === b.state
        ? a.stateTimeS + (b.stateTimeS - a.stateTimeS) * t
        : b.stateTimeS;
    const rifle = this.model.getObjectByName('rifle');
    if (rifle && anim.recoilS) {
      const rest = this.rest.get(rifle);
      if (rest) rifle.position.copy(rest.position);
      if (
        b.shotTimeS !== undefined &&
        motion !== 'Rifle_Fire' &&
        !motion?.startsWith('Pistols_Fire') &&
        motion !== 'Launcher_Fire'
      ) {
        const recoil =
          (anim.recoilM ?? 0) * Math.max(0, 1 - b.shotTimeS / anim.recoilS);
        rifle.position.y += recoil * Math.sin(rifle.rotation.x);
        rifle.position.z -= recoil * Math.cos(rifle.rotation.x);
      }
    }
    const tips = rifleman(definition)
      ? rangedPulse
      : anim.bladeSizeM
        ? bladePulse
        : meleePulse;
    for (const name of tips) {
      const tip = this.model.getObjectByName(name);
      const scale = tip ? this.rest.get(tip)?.scale : undefined;
      if (!tip || !scale) continue;
      const pulse =
        b.state === 'telegraph' || b.state === 'aim'
          ? 1 +
            anim.pulseScale *
              (1 +
                (flashes
                  ? Math.sin(
                      time *
                        anim.pulseHz *
                        (heavy ? tuning.vfx.heavyTelegraphPulseMultiplier : 1) *
                        Math.PI *
                        2,
                    )
                  : 0))
          : 1;
      tip.scale.set(scale.x * pulse, scale.y * pulse, scale.z * pulse);
    }
  }

  private proceduralArms(
    t: number,
    rotate: (name: string, axis: 'x' | 'z', angle: number) => void,
  ) {
    const { previous: a, current: b, definition } = this.enemy;
    const anim = definition.animation!;
    const time =
      a.state === b.state
        ? a.stateTimeS + (b.stateTimeS - a.stateTimeS) * t
        : b.stateTimeS;
    if (
      rifleman(definition) &&
      ['aim', 'burst', 'cooldown'].includes(b.state)
    ) {
      const angle = anim.aimAngle ?? 0;
      for (const side of ['L', 'R']) rotate(`arm_upper_${side}`, 'x', angle);
      rotate('rifle', 'x', -angle);
    }
    if (b.state === 'telegraph') {
      rotate(
        'arm_upper_R',
        'x',
        anim.telegraphAngle * Math.min(1, time / definition.telegraphS),
      );
      rotate('arm_lower_R', 'x', anim.elbowAngle);
    } else if (b.state === 'swing') {
      rotate(
        'arm_upper_R',
        'x',
        anim.telegraphAngle +
          (anim.swingAngle - anim.telegraphAngle) *
            Math.min(1, time / definition.swingActiveS),
      );
    } else if (b.state === 'recovery') {
      rotate(
        'arm_upper_R',
        'x',
        anim.swingAngle *
          Math.max(0, 1 - time / Math.max(definition.recoveryS, 1e-6)),
      );
    } else if (b.state === 'stunned' && !this.knockPose)
      rotate('pelvis', 'z', anim.stunAngle);
  }

  private restoreHeavyMaterials(): void {
    if (!this.heavyMaterials.size) return;
    for (const [mesh, { original, clones }] of this.heavyMaterials) {
      mesh.material = original;
      for (const material of clones) material.dispose();
    }
    this.heavyMaterials.clear();
  }

  private updateHeavyMaterials(active: boolean, progress: number): void {
    if (!active) {
      this.restoreHeavyMaterials();
      return;
    }
    const k = tuning.vfx;
    const white = Math.max(
      0,
      Math.min(
        1,
        (progress - (1 - k.heavyTelegraphEndFraction)) /
          Math.max(k.heavyTelegraphEndFraction, Number.EPSILON),
      ),
    );
    this.heavyColor
      .set(k.heavyTelegraphColor)
      .lerp(this.heavyEndColor.set(k.heavyTelegraphEndColor), white);
    for (const name of ['visor', 'baton_tip', 'executor_blade', 'chest_core']) {
      this.model.getObjectByName(name)?.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        let entry = this.heavyMaterials.get(node);
        if (!entry) {
          const original = node.material as Material | Material[];
          const clones = (Array.isArray(original) ? original : [original]).map(
            (material) => {
              const cloned = material.clone();
              cloned.onBeforeCompile = material.onBeforeCompile;
              cloned.customProgramCacheKey = material.customProgramCacheKey;
              return cloned;
            },
          );
          entry = { original, clones };
          this.heavyMaterials.set(node, entry);
          node.material = Array.isArray(original) ? clones : clones[0]!;
        }
        for (const material of entry.clones) {
          if ('color' in material && material.color instanceof Color)
            material.color.copy(this.heavyColor);
          if ('emissive' in material && material.emissive instanceof Color)
            material.emissive.copy(this.heavyColor);
        }
      });
    }
  }

  /** Pełny klip dostaje tylko azymut. Model bez klipu zachowuje kip-up. */
  private applyKnockdown(alpha: number): void {
    const { current: b, definition } = this.enemy;
    const k = tuning.vfx.enemyKnockdown;
    if (b.knockdown && this.motions?.sample.clip?.endsWith('Knockdown')) {
      const frame = knockdownClipFrame(
        b.yaw,
        b.knockdown,
        this.animationTimeS,
        stunDuration(definition, b),
        k,
      );
      this.knockPose = null;
      this.crouch = 0;
      this.root.rotation.y = frame.yaw;
      this.model.quaternion.identity();
      this.model.scale.setScalar(
        definition.boss?.modelScale ?? definition.modelScale ?? 1,
      );
      this.model.position.set(0, 0, 0);
      this.renderLandingSparks(frame.landedAgoS);
      return;
    }
    const a = this.enemy.previous;
    const sample =
      b.knockdown &&
      a.knockdown &&
      a.state === b.state &&
      b.stateTimeS >= a.stateTimeS
        ? {
            ...b,
            stateTimeS: a.stateTimeS + (b.stateTimeS - a.stateTimeS) * alpha,
          }
        : b;
    const pose = knockdownFrame(definition, sample, k);
    this.knockPose = pose;
    const baseScale = definition.boss?.modelScale ?? definition.modelScale ?? 1;
    if (!pose || !b.knockdown) {
      this.model.position.set(0, 0, 0);
      this.model.quaternion.identity();
      this.model.scale.setScalar(baseScale);
      this.sparkSeeded = false;
      if (this.sparks) this.sparks.visible = false;
      return;
    }
    // Kierunek odrzutu w układzie korzenia (korzeń obrócony o yaw).
    this.root.rotation.y +=
      angleDelta(
        this.root.rotation.y,
        Math.atan2(-b.knockdown.x, -b.knockdown.z),
      ) * pose.neutralWeight;
    const yaw = this.root.rotation.y;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const lx = b.knockdown.x * c - b.knockdown.z * s;
    const lz = b.knockdown.x * s + b.knockdown.z * c;
    // Oś obrotu prostopadła do kierunku: głowa leci w stronę odrzutu.
    knockAxis.set(lz, 0, -lx).normalize();
    const hip = definition.body?.centerY ?? 0.9;
    const { tilt, forward, up } = knockdownOffset(pose, hip, k.lieRestM);
    const shift = forward - (b.knockdown.retreatM ?? 0);
    knockQuat.setFromAxisAngle(knockAxis, tilt);
    this.model.quaternion.copy(knockQuat);
    this.model.position.set(lx * shift, up, lz * shift);
    const widen = 1 + (1 - pose.squash) * 0.5;
    this.model.scale.set(
      baseScale * widen,
      baseScale * pose.squash,
      baseScale * widen,
    );
    this.renderLandingSparks(pose.landedAgoS);
  }

  private renderLandingSparks(agoS: number | null): void {
    const k = tuning.vfx.enemyKnockdown;
    if (agoS === null || agoS > k.sparkS || k.sparks <= 0) {
      if (this.sparks) this.sparks.visible = false;
      if (agoS === null) this.sparkSeeded = false;
      return;
    }
    const count = Math.floor(k.sparks);
    if (!this.sparks || this.sparkVelocity.length !== count * 3) {
      if (this.sparks) {
        this.root.remove(this.sparks);
        this.sparks.geometry.dispose();
        this.sparks.material.dispose();
      }
      this.sparks = landingSparks(count);
      this.root.add(this.sparks);
      this.sparkVelocity = new Array<number>(count * 3).fill(0);
      this.sparkSeeded = false;
    }
    if (!this.sparkSeeded) {
      // Rozrzut pyłu i iskier zależy od identyfikatora wroga.
      const rand = (n: number): number => {
        const x = Math.sin(n * 12.9898 + this.enemy.id * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + rand(i * 3 + 0) * 0.4;
        const speed = k.sparkSpeed * (0.55 + 0.45 * rand(i * 3 + 1));
        this.sparkVelocity[i * 3] = Math.cos(angle) * speed;
        this.sparkVelocity[i * 3 + 1] = 0.8 + rand(i * 3 + 2) * 1.2;
        this.sparkVelocity[i * 3 + 2] = Math.sin(angle) * speed;
      }
      this.sparkSeeded = true;
    }
    const position = this.sparks.geometry.getAttribute(
      'position',
    ) as BufferAttribute;
    for (let i = 0; i < count; i++)
      position.setXYZ(
        i,
        this.sparkVelocity[i * 3]! * agoS,
        Math.max(
          0.02,
          0.05 + this.sparkVelocity[i * 3 + 1]! * agoS - 4.9 * agoS * agoS,
        ),
        this.sparkVelocity[i * 3 + 2]! * agoS,
      );
    position.needsUpdate = true;
    this.sparks.material.opacity = 1 - agoS / k.sparkS;
    this.sparks.visible = true;
  }

  /**
   * Model GLB: obrót korpusu dochodzi do celu wykładniczo (bez skrętów ze stałą prędkością),
   * a prędkość i przyspieszenie chodu są wygładzone dla przechyłu i bujania.
   */
  private smoothGait(frameDt: number, alpha: number): void {
    const { previous: a, current: b, definition } = this.enemy;
    const g = tuning.enemies.gaitMotion;
    const target = this.root.rotation.y;
    const dt = Math.max(0, frameDt);
    const speed = a.speed + (b.speed - a.speed) * alpha;
    if (
      !this.mixer ||
      this.visualYaw === undefined ||
      b.state === 'dead' ||
      b.knockdown ||
      b.controlled
    ) {
      this.visualYaw = target;
      this.gaitSpeed = speed;
      this.gaitAccel = 0;
      return;
    }
    const yawK = 1 - Math.exp(-dt / Math.max(1e-3, g.yawSmoothS));
    this.visualYaw += angleDelta(this.visualYaw, target) * yawK;
    this.root.rotation.y = this.visualYaw;
    const speedK = 1 - Math.exp(-dt / Math.max(1e-3, g.speedSmoothS));
    const old = this.gaitSpeed;
    this.gaitSpeed += (speed - old) * speedK;
    const accel = dt > 0 ? (this.gaitSpeed - old) / dt : 0;
    this.gaitAccel += (accel - this.gaitAccel) * speedK;
    const stride = definition.animation?.strideM ?? definition.moveSpeed;
    this.gaitPhase =
      (this.gaitPhase + (this.gaitSpeed * dt * Math.PI * 2) / stride) %
      (Math.PI * 2);
  }

  /** Przechył w przód zależny od prędkości i przyspieszenia, bujanie bioder w rytmie kroku. */
  private applyGaitMotion(): void {
    if (!this.mixer || this.visualYaw === undefined) return;
    const g = tuning.enemies.gaitMotion;
    const { definition, current: b } = this.enemy;
    if (b.attack) return;
    const run = Math.min(
      1,
      this.gaitSpeed /
        Math.max(1e-3, definition.chimera?.sprintSpeed ?? definition.moveSpeed),
    );
    const accel = Math.max(-1, Math.min(1, this.gaitAccel / g.accelRefMps2));
    this.model.rotation.x += g.forwardLeanRad * run + g.accelLeanRad * accel;
    this.model.rotation.z += Math.sin(this.gaitPhase) * g.swayRad * run;
    this.model.position.y -=
      g.bobM * run * (1 - Math.abs(Math.cos(this.gaitPhase)));
  }

  private strideFor(name: string): number {
    const anim = this.enemy.definition.animation;
    const perClip = anim?.clipStrideM?.[name as 'Walk_Loop' | 'Jog_Fwd_Loop'];
    return perClip ?? anim?.strideM ?? this.enemy.definition.moveSpeed;
  }

  /** Zegar snapshotu pochodzi z dt świata, już po Skupieniu i hitstopie. */
  private prepareAnimation(alpha: number, frameDt: number): void {
    const { previous: a, current: b, definition } = this.enemy;
    const time =
      a.state === b.state
        ? a.stateTimeS + (b.stateTimeS - a.stateTimeS) * alpha
        : b.stateTimeS;
    const sameState = this.animationState === b.state;
    const dt = sameState
      ? Math.max(0, time - this.animationTimeS)
      : Math.max(0, time);
    this.animationState = b.state;
    this.animationTimeS = time;
    this.pendingAnimationS = dt;
    this.animationPending = this.root.visible;
    if (this.motions) {
      this.events!.sync(frameDt);
      const sample = this.motions.sample;
      const was = sample.clip;
      const shot =
        a.shotTimeS !== undefined &&
        b.shotTimeS !== undefined &&
        a.shotTimeS <= b.shotTimeS
          ? a.shotTimeS + (b.shotTimeS - a.shotTimeS) * alpha
          : b.shotTimeS;
      const name = sample.select(definition, b, time, shot);
      const cue = heldCue(b.death);
      const head = this.actions.get('Hit_Head');
      if (cue?.style === 'behead' && head) {
        if (this.action !== head) {
          this.mixer!.stopAllAction();
          this.action = head.reset().play();
        }
        head.time = Math.max(0, cue.timeS - cue.contactS);
        return;
      }
      if (definition.boss) this.flinch.restore();
      const speedChange = Math.abs(b.speed - a.speed);
      this.motions.before(
        this.forceAim,
        a.speed > 0 &&
          b.speed > 0 &&
          speedChange <=
            Math.max(
              tuning.enemies.accelerationMps2,
              tuning.enemies.brakingMps2,
            ) *
              frameDt,
      );
      if (was !== name) {
        this.flinch.restore();
        this.restoreArticulation();
        this.coverPose?.restore();
        this.layers?.restore();
        if (this.appliedAim && this.spine)
          this.spine.quaternion.copy(this.spinePose);
        this.appliedAim = false;
        this.mixer!.stopAllAction();
        this.gait = undefined;
        this.action = undefined;
        this.selection = undefined;
      }
      if (name) {
        const action = this.actions.get(name)!;
        if (action !== this.action) {
          this.action = action.reset().play();
        }
        action.time = sample.seconds(action.getClip().duration);
        return;
      }
    }
    const locomotion = usesGait(b);
    if (!sameState) this.selection = undefined;
    if (locomotion && !this.gait) {
      const clips = [
        rifleman(definition) ? 'Pistol_Idle_Loop' : 'Idle_Loop',
        'Walk_Loop',
        'Jog_Fwd_Loop',
      ];
      const actions = clips.map((name) => this.actions.get(name));
      if (actions.every((a): a is AnimationAction => !!a)) {
        this.gait = actions;
        // Aktywny klip spoczynkowy jest częścią chodu: bez zanikania, inaczej suma wag spada do 0.
        const inGait = !!this.action && actions.includes(this.action);
        this.gaitFade = this.action && !inGait ? 0 : 1;
        if (!inGait) this.action?.fadeOut(tuning.enemies.animationFadeS);
        const active = this.action;
        this.action = undefined;
        for (const action of actions)
          (action === active && inGait ? action.stopFading() : action.reset())
            .setLoop(LoopRepeat, Infinity)
            .play();
      }
    }
    if (this.gait && locomotion) {
      // Tempo klipów z bieżącej prędkości (stopy bez poślizgu), wagi z wygładzonej (bez przeskoków).
      const speed = a.speed + (b.speed - a.speed) * alpha;
      const weights = gaitWeights(
        speed,
        definition.chimera?.sprintSpeed ?? definition.moveSpeed,
        definition.animation?.jogFromSpeedFrac ?? 0.5,
        this.weights,
      );
      this.gaitFade = Math.min(
        1,
        this.gaitFade + dt / Math.max(1e-6, tuning.enemies.animationFadeS),
      );
      const from = (a as GaitSnapshot).gaitPhase,
        to = (b as GaitSnapshot).gaitPhase;
      const phase =
        from === undefined || to === undefined
          ? to
          : from + (to - from) * alpha;
      for (let i = 0; i < this.gait.length; i++) {
        const action = this.gait[i]!;
        const clip = action.getClip();
        action.setEffectiveWeight(
          (this.layers?.ranged ? Number(i === 0) : weights[i]!) * this.gaitFade,
        );
        action.time = gaitClipTime(
          definition,
          clip.name,
          clip.duration,
          a.distance + (b.distance - a.distance) * alpha,
          time,
          phase,
        );
        action.setEffectiveTimeScale(0);
      }
      return;
    }
    const selection = this.layers?.active()
      ? (this.selection ??= selectEnemyAnimation(definition, b))
      : selectEnemyAnimation(definition, b);
    if (this.gait) {
      this.action = this.gait[0];
      for (const action of this.gait.slice(1))
        action.fadeOut(
          selection.once
            ? tuning.enemies.animationActionFadeS
            : tuning.enemies.animationFadeS,
        );
      this.gait = undefined;
    }
    const next = this.actions.get(selection.clip);
    if (!next) return;
    const clip = next.getClip();
    const shot =
      b.state === 'burst' &&
      b.shotTimeS !== undefined &&
      (this.shotTimeS === undefined || b.shotTimeS < this.shotTimeS);
    this.shotTimeS = b.shotTimeS;
    const continued = selection.continues === true && next === this.action;
    if (!continued && (next !== this.action || !sameState || shot)) {
      const old = this.action;
      next.reset();
      if (selection.segment) next.time = selection.segment.from * clip.duration;
      next.setLoop(selection.once ? LoopOnce : LoopRepeat, Infinity);
      next.clampWhenFinished = selection.once;
      next.setEffectiveWeight(1).play();
      if (old && old !== next)
        next.crossFadeFrom(
          old,
          selection.once
            ? tuning.enemies.animationActionFadeS
            : tuning.enemies.animationFadeS,
          false,
        );
      this.action = next;
    }
    const segment = selection.segment;
    next.setEffectiveTimeScale(
      segment
        ? ((segment.to - segment.from) * clip.duration) /
            Math.max(segment.spanS, 1e-6)
        : selection.moving
          ? (clip.duration * b.speed) / this.strideFor(selection.clip)
          : selection.durationS && selection.once
            ? clip.duration / selection.durationS
            : 1,
    );
    // Nie nadrabiamy czasu poza kadrem. Callback wykonuje się tylko dla widocznej siatki,
    // raz na render, także gdy outline i bloom rysują tę samą siatkę ponownie.
    this.pendingAnimationS = dt;
    this.animationPending = this.root.visible;
  }

  private applyFlinch(): void {
    const bones = this.flinchBones;
    const b = this.enemy.current;
    if (bones && this.motions?.sample.clip?.endsWith('Knockdown')) {
      if (!this.flinch.active) return;
      const joints = [bones.torso, bones.head, bones.left, bones.right];
      joints.forEach((node, i) => {
        if (node) this.reactionBase[i]!.copy(node.quaternion);
      });
      this.flinch.applyRig(bones.torso, bones.head, bones.left, bones.right);
      joints.forEach((node, i) =>
        node?.quaternion.slerp(
          this.reactionBase[i]!,
          1 - tuning.vfx.enemyKnockdown.clipFlinch,
        ),
      );
      return;
    }
    if (bones && b.state !== 'dead' && b.state !== 'stunned') {
      if (this.flinch.active)
        this.flinch.applyRig(bones.torso, bones.head, bones.left, bones.right);
      return;
    }
    if (!this.flinchRad) return;
    this.flinch.apply(
      bones?.torso ?? this.model.getObjectByName('torso'),
      this.flinchRad,
    );
    if (this.foldHead)
      this.flinch.apply(
        bones?.head ?? this.model.getObjectByName('head'),
        this.flinchRad * tuning.vfx.enemyFlinchHeadMult,
      );
  }

  private articulate(): void {
    if (!this.knockPose) return;
    for (const joint of this.joints) joint.apply(this.knockPose);
    this.articulated = true;
  }

  private restoreArticulation(): void {
    if (!this.articulated) return;
    for (const joint of this.joints) joint.restore();
    this.articulated = false;
  }

  private advanceAnimation(): void {
    if (!this.animationPending || !this.mixer) return;
    this.animationPending = false;
    // Cofamy nakładki od końca. Mikser → warstwy → osłona → stawy → flinch
    // → macierze → prześwity tarczy → szkielet. Tylko przy pierwszym rysowaniu.
    this.flinch.restore();
    this.restoreArticulation();
    this.coverPose?.restore();
    this.layers?.restore();
    if (this.spine && this.appliedAim)
      this.spine.quaternion.copy(this.spinePose);
    this.appliedAim = false;
    const aim = this.root.rotation.y + this.torsoYaw;
    const sample = this.motions?.sample;
    const layered =
      this.layers &&
      Motion.prepare(
        this.layers,
        this.enemy.previous,
        this.enemy.current,
        this.pendingAnimationS,
        this.animationAlpha,
        aim,
        !!sample?.clip && !sample.layered,
        !!sample?.clip && sample.layered,
      );
    // Wymach rąk Szturmowca pozostaje w fazie z przeciwległą nogą także wstecz.
    if (layered && this.gait && this.layers && !this.layers.ranged) {
      for (let i = 1; i < this.gait.length; i++) {
        const action = this.gait[i]!;
        action.time = this.layers.phase * action.getClip().duration;
      }
    }
    if (
      layered &&
      this.action &&
      (sample?.clip === 'Rifle_Run_Loop' || sample?.clip === 'Charge_Run_Loop')
    )
      this.action.time = this.layers!.phase * this.action.getClip().duration;
    this.mixer.update(this.pendingAnimationS);
    this.layers?.lunge(!!sample?.clip && sample.continues, this.animationTimeS);
    if (layered)
      this.layers!.apply(
        aim,
        this.pitch,
        sample?.clip ? (this.forceAim ? 1 : sample.aim) : undefined,
        this.flinch.drop +
          (sample?.clip?.includes('Shaken')
            ? tuning.enemies.enemyMotions.shakenDropM
            : 0),
        this.flinch.tilt,
        sample?.clip
          ? sample.clip === 'Rifle_Fire' ||
              sample.clip.startsWith('Pistols_Fire') ||
              sample.clip === 'Launcher_Fire'
          : undefined,
        isStance(sample?.clip),
        this.flinch.displacement,
        this.flinch.step,
      );
    if (this.spine && !layered && !sample?.clip) {
      this.spinePose.copy(this.spine.quaternion);
      if (this.torsoYaw && !this.knockPose) {
        this.spine.getWorldQuaternion(spineWorld).invert();
        aimAxis.copy(up).applyQuaternion(spineWorld);
        this.spine.rotateOnAxis(aimAxis, this.torsoYaw);
      }
      this.appliedAim = true;
    }
    if (!this.knockPose)
      this.coverPose?.apply(this.crouch, tuning.enemies.cover, true);
    this.articulate();
    if (!this.enemy.definition.boss) this.applyFlinch();
    this.motions?.after(this.pendingAnimationS);
    if (this.enemy.definition.boss) this.applyFlinch();
    if (sample?.clip === 'Knockdown')
      this.motions!.groundKnockdown(this.model, this.root.position.y);
    if (layered)
      this.layers!.launch(this.root.position, this.pendingAnimationS);
    if (!this.knockPose && this.crouch > 0)
      this.coverPose?.plant(this.crouch, tuning.enemies.cover);
    if (this.enemy.definition.charge) this.layers?.chargeStart();
    if (sample?.clip === 'Rifle_Reload' || sample?.clip === 'Launcher_Reload') {
      this.reloadProp ??= new ReloadProp(
        this.model,
        this.enemy.definition.id,
        sample.clip === 'Launcher_Reload',
      );
      this.reloadProp.update(sample);
    }
    this.model.updateWorldMatrix(true, true);
    this.heldShield?.update();
    this.shieldHeadClearance?.update();
    this.shieldBodyClearance?.update();
    // Renderer zbiera listę obiektów przed onBeforeRender; odśwież też jego macierze skina.
    for (const skin of this.skins) refreshSkeleton(skin.skeleton);
  }

  dispose(): void {
    this.lind?.dispose();
    this.paragon?.dispose();
    this.disposed = true;
    this.flinch.dispose();
    this.reloadProp?.dispose();
    this.events?.dispose();
    this.trails?.dispose();
    this.restoreHeavyMaterials();
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.mixer.getRoot());
    }
    for (const skin of this.skins) skin.skeleton.dispose();
    this.actions.clear();
    this.skins.length = 0;
    this.root.removeFromParent();
    this.root.clear();
    for (const geometry of this.fallbackGeometries) geometry.dispose();
    this.shieldMaterial?.dispose();
    this.sparks?.geometry.dispose();
    this.sparks?.material.dispose();
    this.laser?.geometry.dispose();
    this.rest.clear();
  }
}
