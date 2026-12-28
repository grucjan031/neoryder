import {
  AnimationMixer,
  BoxGeometry,
  type BufferGeometry,
  SphereGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshToonMaterial,
  SkinnedMesh,
  type AnimationAction,
  type Material,
  type Object3D,
  Quaternion,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { InmateDefinition } from '../world/inmateSchema';
import { gradientMap } from './materials';
import { inOutfit, loadBody, loadClips } from './npcAssets';
import { NpcFigure, loadFaces } from './npcFigure';
import type { Vec3 } from '../core/math';
import { inmatePose, inmateReaction } from './inmateMotion';

const REACTION_FADE_S = 0.35;
const REACTION_SPREAD_S = 0.7;
/** Głowy z `npc_mapy.glb` po numerze celi. */
const INMATE_FACES = ['m13', 'm10', 'm05', 'm14', 'm12', 'm11', 'm03', 'm09'];

const outfits = {
  slate: ['#a3afbf', '#8190a3', '#f1e2bd'],
  olive: ['#c3955f', '#a97d52', '#eee2c9'],
  sand: ['#d59355', '#b57a46', '#ffedca'],
} as const;

// Detale w metrach pozy wiązania npc_civilian. attach() przenosi je do lokalnej przestrzeni kości.
function faceDetails(closedEyes: boolean) {
  const parts: BufferGeometry[] = [];
  const oval = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    yaw = 0,
  ) => {
    parts.push(
      new SphereGeometry(1, 10, 6)
        .scale(rx, ry, rz)
        .rotateY(yaw)
        .translate(x, y, z),
    );
  };
  for (const side of [-1, 1]) {
    oval(
      side * 0.037,
      1.713,
      0.109,
      0.014,
      closedEyes ? 0.0016 : 0.0045,
      0.0025,
      side * 0.44,
    );
    oval(side * 0.038, 1.731, 0.1105, 0.019, 0.0031, 0.003, side * 0.44);
  }
  oval(0, 1.664, 0.118, 0.018, 0.0018, 0.002);
  const hair = new SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, 1.25)
    .scale(0.094, 0.106, 0.119)
    .rotateX(-0.2)
    .translate(0, 1.744, -0.002);
  parts.push(hair);
  return mergeGeometries(parts);
}

function uniformNumber(cell: number) {
  const digits = [
    'abcdef',
    'bc',
    'abdeg',
    'abcdg',
    'bcfg',
    'acdfg',
    'acdefg',
    'abc',
    'abcdefg',
    'abcdfg',
  ];
  const strokes = [
    ['a', 0, 1, true],
    ['b', 1, 0.5, false],
    ['c', 1, -0.5, false],
    ['d', 0, -1, true],
    ['e', -1, -0.5, false],
    ['f', -1, 0.5, false],
    ['g', 0, 0, true],
  ] as const;
  const parts: BufferGeometry[] = [];
  for (const [i, char] of String(cell).padStart(2, '0').split('').entries()) {
    for (const [segment, x, y, horizontal] of strokes) {
      if (!digits[Number(char)]!.includes(segment)) continue;
      parts.push(
        new BoxGeometry(
          horizontal ? 0.022 : 0.005,
          horizontal ? 0.005 : 0.02,
          0.001,
        ).translate(0.036 * i + 0.012 * x, 0.023 * y, 0),
      );
    }
  }
  return mergeGeometries(parts);
}

interface View {
  def: InmateDefinition;
  root: Group;
  body: Object3D;
  mixer: AnimationMixer;
  action: AnimationAction;
  reaction?: AnimationAction;
  phase: number;
  /** Okno reakcji na hałas w czasie widoku; `pausedS` zatrzymuje na ten czas zwykły ruch. */
  alarmFrom: number;
  alarmUntil: number;
  weight: number;
  pausedS: number;
  skins: readonly SkinnedMesh[];
  adjustedBones: { bone: Object3D; sampled: Quaternion }[];
  figure?: NpcFigure;
}

/** Wspólne modele kryjówki, osobne szkielety, wyłącznie zegar renderowania. */
export class InmateView {
  readonly root = new Group();
  private readonly views: View[] = [];
  private readonly materials = new Set<Material>();
  private readonly details = new Set<BufferGeometry>();
  private readonly figures = new Set<NpcFigure>();
  private disposed = false;
  private lastS = 0;

  constructor(
    parent: Group,
    private readonly defs: readonly InmateDefinition[],
    private readonly seed: string,
  ) {
    this.root.name = 'inmates';
    parent.add(this.root);
  }

  async load(): Promise<void> {
    const [template, clips, library] = await Promise.all([
      loadBody(),
      loadClips(),
      loadFaces(),
    ]);
    if (this.disposed || !template) return;
    const faces = [faceDetails(false), faceDetails(true)];
    faces.forEach((g) => this.details.add(g));
    const hair = ['#493929', '#705642', '#514e4c'].map(
      (color) => new MeshToonMaterial({ color, gradientMap }),
    );
    const stencil = new MeshToonMaterial({
      color: '#fff0cc',
      emissive: '#c8b699',
      emissiveIntensity: 0.22,
      gradientMap,
    });
    for (const mat of [...hair, stencil]) this.materials.add(mat);
    for (const def of this.defs) {
      const body = clone(template);
      const root = new Group();
      root.name = `inmate:${def.id}`;
      root.add(body);
      this.root.add(root);
      const palette = outfits[def.outfit];
      const phase = inmatePose(def, 0, this.seed).phase;
      const top =
        phase > 0.66 ? 'top_hoodie' : phase > 0.33 ? 'top_jacket' : 'top_shirt';
      const parts = ['civ_skin', 'civ_pants', 'civ_boots', top];
      const skins: SkinnedMesh[] = [];
      const unused: Object3D[] = [];
      const materials = new Map<string, Material>();
      body.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        if (!inOutfit(node.name, parts)) {
          unused.push(node);
          return;
        }
        const name = (node.material as Material).name;
        let material = materials.get(name);
        if (!material) {
          const color =
            name === 'mat_npc_skin'
              ? phase > 0.5
                ? '#b7987d'
                : '#dbbda0'
              : name === 'mat_npc_pants'
                ? palette[1]
                : name === 'mat_npc_boots'
                  ? '#303644'
                  : name === 'mat_npc_accent'
                    ? palette[2]
                    : palette[0];
          material = new MeshToonMaterial({
            color: new Color(color),
            emissive: new Color(color),
            emissiveIntensity: 0.27,
            gradientMap,
            side: DoubleSide,
          });
          materials.set(name, material);
          this.materials.add(material);
        }
        node.material = material;
        if (node instanceof SkinnedMesh) {
          node.frustumCulled = false;
          skins.push(node);
        }
      });
      for (const node of unused) node.removeFromParent();
      body.updateMatrixWorld(true);
      const head = body.getObjectByName('DEF-head');
      const chest = body.getObjectByName('DEF-spine003');
      const face = INMATE_FACES[def.cell % INMATE_FACES.length]!;
      if (head && !library?.getObjectByName(`${face}__head`)) {
        const closedEyes = def.pose === 'rest' || def.pose === 'dead';
        head.attach(
          new Mesh(faces[closedEyes ? 1 : 0], hair[def.cell % hair.length]),
        );
      }
      if (chest) {
        const geometry = uniformNumber(def.cell);
        this.details.add(geometry);
        const number = new Mesh(geometry, stencil);
        number.rotation.set(-0.19, 0.32, 0);
        number.position.set(0.047, 1.372, top === 'top_shirt' ? 0.143 : 0.166);
        number.updateMatrixWorld();
        chest.attach(number);
      }
      const figure = NpcFigure.build(body, library, face);
      if (figure) this.figures.add(figure);
      const mixer = new AnimationMixer(body);
      const clip = clips.find(
        (clip) => clip.name === inmatePose(def, 0, this.seed).clip,
      );
      if (!clip) continue;
      const action = mixer.clipAction(clip).play();
      const adjustedBones = [
        'DEF-upper_armL',
        'DEF-thighR',
        'DEF-head',
      ].flatMap((name) => {
        const bone = body.getObjectByName(name);
        return bone ? [{ bone, sampled: bone.quaternion.clone() }] : [];
      });
      const name = inmateReaction(def, phase);
      const scared = clips.find((c) => c.name === name);
      this.views.push({
        def,
        root,
        body,
        mixer,
        action,
        ...(scared ? { reaction: mixer.clipAction(scared) } : {}),
        phase,
        alarmFrom: 0,
        alarmUntil: 0,
        weight: 0,
        pausedS: 0,
        skins: figure?.skins ?? skins,
        ...(figure && { figure }),
        adjustedBones,
      });
    }
    this.render(0);
  }

  /** Hałas w `point`: więźniowie w zasięgu kulą się lub unoszą ręce na `calmS` sekund. */
  alarm(point: Vec3, rangeM: number, calmS: number): void {
    for (const view of this.views) {
      const p = view.def.position;
      if (Math.hypot(p.x - point.x, p.y - point.y, p.z - point.z) > rangeM)
        continue;
      if (this.lastS >= view.alarmUntil)
        view.alarmFrom = this.lastS + view.phase * REACTION_SPREAD_S;
      view.alarmUntil = this.lastS + calmS * (0.7 + 0.6 * view.phase);
    }
  }

  render(timeS: number): void {
    const dt = Math.max(0, timeS - this.lastS);
    this.lastS = timeS;
    for (const view of this.views) {
      const { def, root, body, mixer, action, reaction } = view;
      if (reaction) {
        const scared = timeS >= view.alarmFrom && timeS < view.alarmUntil;
        view.weight = Math.min(
          1,
          Math.max(0, view.weight + ((scared ? 1 : -1) * dt) / REACTION_FADE_S),
        );
        if (view.weight > 0) {
          view.pausedS += dt;
          reaction.play().setEffectiveWeight(view.weight);
          reaction.time = (timeS + view.phase) % reaction.getClip().duration;
        } else reaction.stop();
        action.setEffectiveWeight(1 - view.weight);
      }
      const pose = inmatePose(def, timeS - view.pausedS, this.seed);
      root.position.copy(pose.position);
      root.rotation.set(0, pose.yaw, 0);
      view.figure?.animate(
        timeS,
        false,
        def.pose === 'rest' || def.pose === 'dead',
      );
      if (view.figure?.sleep.awake() === false) continue;
      body.rotation.set(0, 0, 0);
      for (const { bone, sampled } of view.adjustedBones)
        bone.quaternion.copy(sampled);
      action.time = pose.time % action.getClip().duration;
      mixer.update(0);
      for (const { bone, sampled } of view.adjustedBones)
        sampled.copy(bone.quaternion);
      if (def.pose === 'sit') body.position.y = -0.26;
      if (def.pose === 'rest' || def.pose === 'dead') {
        body.rotation.x = -Math.PI / 2;
        if (def.pose === 'dead') {
          body.rotation.z = 0.22;
          const arm = body.getObjectByName('DEF-upper_armL');
          const leg = body.getObjectByName('DEF-thighR');
          const head = body.getObjectByName('DEF-head');
          if (arm) arm.rotation.y += 1.15;
          if (leg) leg.rotation.z -= 0.48;
          if (head) head.rotation.z += 0.6;
        }
      }
      if (def.pose === 'lean') {
        body.rotation.z = 0.16 * (1 - view.weight);
        const head = body.getObjectByName('DEF-head');
        if (head) head.rotation.x += 0.28 * (1 - view.weight);
      }
      root.updateMatrixWorld(true);
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const view of this.views) {
      view.mixer.stopAllAction();
      view.mixer.uncacheRoot(view.body);
      for (const skeleton of new Set(view.skins.map((skin) => skin.skeleton)))
        skeleton.dispose();
    }
    for (const material of this.materials) material.dispose();
    this.materials.clear();
    for (const figure of this.figures) figure.dispose();
    this.figures.clear();
    for (const geometry of this.details) geometry.dispose();
    this.details.clear();
    this.views.length = 0;
    this.root.removeFromParent();
    this.root.clear();
  }
}
