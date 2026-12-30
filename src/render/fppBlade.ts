import {
  Box3,
  BoxGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Object3D, PerspectiveCamera } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { plasmaBladeDefinition } from '../combat/melee/bladeSchema';
import type { BladeDefinition } from '../combat/melee/bladeSchema';
import type { BladeView } from '../combat/melee/plasmaBlade';
import { tuning } from '../core/tuning';
import type { Tuning } from '../core/tuning';
import { clearBladeGlowState, setBladeGlowState } from './bladeGlowState';
import { applyStyle } from './materials';
import { bladeGrip } from './handPoses';
import { HandRig } from './handRig';
import {
  BROKEN_POSE,
  DASH_POSE,
  OFF_IDLE,
  POSE_BLOCK,
  POSE_IDLE,
  SPIN_POSE,
  SWINGS,
  THROW_POSE,
  TWO_HAND_IDLE,
  TWO_HAND_SWINGS,
  TWO_HAND_BLOCK,
  TWO_HAND_DASH,
  TWO_HAND_BROKEN,
  followThrough,
  mirrorPose,
  mirrorSwing,
  mixPose,
  swingAt,
} from './bladePoses';
import type { BladePose, Swing } from './bladePoses';
import { executionPose, plungeGripOffsetM } from './executionPoses';
import { bindIgnition, type FppEquip } from './fppEquip';
import { FppBladeFx } from './fppBladeFx';
import type { BladeFxItem } from './fppBladeFx';
import { bladeSkins } from '../progression/cosmetics';
import { applyFppSurfaces } from './fppMaterials';

type Hand = 'main' | 'off';

/** Ostatnia poza na ekranie i wygasająca różnica po zmianie ruchu. */
interface Track {
  key: string;
  shown: BladePose | null;
  offset: BladePose;
  ageS: number;
  blendS: number;
  /** Czas pokazanego wykończenia; cofnięcie oznacza, że zaczęło się następne. */
  executionS: number;
}
const newTrack = (): Track => ({
  key: '',
  shown: null,
  offset: { pos: new Vector3(), rot: new Quaternion() },
  ageS: Infinity,
  blendS: 0,
  executionS: 0,
});

const OFF_BLOCK_DROP_M = 0.08;
/**
 * Ostrze dwustronne trzymane w środku: model wysuwany do przodu tylko na obrót, gdy dłoń jest
 * ukryta (w spoczynku i ładowaniu dłoń zostaje blisko, by koniec rękawa nie wchodził w kadr).
 */
const DOUBLE_ENDED_FORWARD_M = -0.2;
const FULL_TURN = Math.PI * 2;

/** Bliźniacze: etapy combo prowadzą naprzemiennie prawym i lewym ostrzem. */
const TWIN_STAGES: Record<number, { hand: Hand; swing: string }> = {
  1: { hand: 'main', swing: '1' },
  2: { hand: 'off', swing: '1' },
  3: { hand: 'main', swing: '2' },
  4: { hand: 'off', swing: '3' },
};

const FORWARD = new Vector3(0, 0, 1);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeInOut = (t: number) => t * t * (3 - 2 * t);

const MODEL_DIR = '/assets/models/';
const FALLBACK_MODEL = 'plasma_blade';

/** Wczytane i ostylowane sceny modeli (jedno wczytanie na plik; null = brak pliku). */
const modelCache = new Map<string, Promise<Object3D | null>>();

function loadModel(name: string): Promise<Object3D | null> {
  let cached = modelCache.get(name);
  if (!cached) {
    cached = new GLTFLoader()
      .loadAsync(`${MODEL_DIR}${name}.glb`)
      .then((gltf) => {
        applyStyle(gltf.scene);
        applyFppSurfaces(gltf.scene);
        return gltf.scene;
      })
      .catch(() => null);
    modelCache.set(name, cached);
  }
  return cached;
}

/**
 * Ostrze w widoku FPP: model z `def.model` (albo `plasma_blade.glb`, albo bryła zastępcza)
 * ustawiany co klatkę w układzie kamery według stanu ostrza. Bliźniacze rysują drugą,
 * lustrzaną instancję po lewej; dwustronne mają ostrze z obu stron rękojeści i obrót 360°
 * w ciężkim ataku. Kod renderu — logika ostrza jest w src/combat/melee.
 */
export class FppBlade {
  readonly root = new Group();
  readonly mainHand = new HandRig('R');
  readonly offHand = new HandRig('L');
  private readonly hands: Record<Hand, Group> = {
    main: new Group(),
    off: new Group(),
  };
  private readonly ignition = new Map<Hand, ReturnType<typeof bindIgnition>>();
  private readonly fx = new FppBladeFx();
  private readonly fxItems: BladeFxItem[] = [
    { key: 'main', model: null, visible: false, slashing: false },
    { key: 'off', model: null, visible: false, slashing: false },
  ];
  private def: BladeDefinition;
  private animationTimeS: number | undefined;
  private generation = 0;
  private readonly tmp = {
    m: new Matrix4(),
    spin: new Matrix4(),
    camInv: new Matrix4(),
    turn: new Quaternion(),
    v: new Vector3(),
    glowWorld: new Vector3(),
    glowView: new Vector3(),
    s: new Vector3(1, 1, 1),
    mirror: new Vector3(-1, 1, 1),
    up: new Vector3(0, 1, 0),
    box: new Box3(),
  };

  private readonly tracks: Record<Hand, Track> = {
    main: newTrack(),
    off: newTrack(),
  };
  private skinId?: string;
  private readonly elementalGlow = new MeshBasicMaterial({ toneMapped: false });
  private finish?: {
    hilt: MeshStandardMaterial;
    trim: MeshStandardMaterial;
    glow: MeshBasicMaterial;
  };

  private updateColors(): void {
    const { element, mist } = this.def;
    const skin = bladeSkins.get(this.skinId ?? '');
    const glow = mist?.glow ?? element?.glow ?? skin?.glow;
    this.fx.setColors(glow, skin?.core, element, mist);
    const color = glow ?? tuning.render.player;
    this.elementalGlow.color.set(color);
    this.mainHand.setAccent(color);
    this.offHand.setAccent(color);
    for (const hand of this.extraHands) hand.setAccent(color);
  }

  setFinish(skinId?: string): boolean {
    if ((skinId || undefined) === this.skinId) return false;
    this.skinId = skinId || undefined;
    for (const material of Object.values(this.finish ?? {})) material.dispose();
    this.finish = undefined;
    const skin = bladeSkins.get(skinId ?? '');
    this.updateColors();
    if (skin) {
      const surface = (color: string) =>
        new MeshStandardMaterial({
          color,
          roughness: skin.roughness,
          metalness: skin.metalness,
        });
      this.finish = {
        hilt: surface(skin.hilt),
        trim: surface(skin.trim),
        glow: new MeshBasicMaterial({ color: skin.glow, toneMapped: false }),
      };
      this.finish.glow.userData.bloom = true;
    }
    return true;
  }

  constructor(
    def: BladeDefinition = plasmaBladeDefinition,
    private readonly extraHands: readonly HandRig[] = [],
  ) {
    this.def = def;
    this.root.matrixAutoUpdate = false;
    for (const hand of [this.hands.main, this.hands.off]) {
      hand.matrixAutoUpdate = false;
      this.root.add(hand);
    }
    this.root.add(this.mainHand.root, this.offHand.root, this.fx.root);
    this.setModel(def, null, false);
  }

  /** Ładuje model wariantu; przy braku pliku `plasma_blade.glb`, a potem bryła zastępcza. */
  async load(
    loadModels = true,
    def: BladeDefinition = this.def,
  ): Promise<void> {
    const generation = ++this.generation;
    this.setModel(def, null, false);
    await Promise.all([
      this.mainHand.load(loadModels),
      this.offHand.load(loadModels),
    ]);
    if (!loadModels) return;
    const wanted = def.model ?? FALLBACK_MODEL;
    let scene = await loadModel(wanted);
    let fallback = false;
    if (!scene && wanted !== FALLBACK_MODEL) {
      scene = await loadModel(FALLBACK_MODEL);
      fallback = true;
    }
    if (scene && generation === this.generation)
      this.setModel(def, scene, fallback);
  }

  /** Zmiana wariantu w trakcie sceny (nowy run, komenda debug). */
  setDefinition(def: BladeDefinition, loadModels = true): Promise<void> {
    return this.load(loadModels, def);
  }

  private setModel(
    def: BladeDefinition,
    scene: Object3D | null,
    fallback: boolean,
  ): void {
    this.def = def;
    this.updateColors();
    for (const hand of Object.values(this.hands)) {
      for (const child of hand.children.slice()) {
        this.disposeBuilt(child);
        hand.remove(child);
      }
    }
    this.hands.main.add(this.build(scene, fallback));
    if (def.offhand) this.hands.off.add(this.build(scene, fallback));
    this.hands.off.visible = def.offhand;
    this.ignition.clear();
    for (const key of ['main', 'off'] as const) {
      const model = this.hands[key].children[0];
      if (model) this.ignition.set(key, bindIgnition(model));
    }
  }

  /** Zwalnia tylko geometrię brył zastępczych (modele z cache są współdzielone). */
  private disposeBuilt(node: Object3D): void {
    if (node.userData.fallbackShape === true)
      node.traverse((child) => {
        if (child instanceof Mesh) child.geometry.dispose();
      });
  }

  private build(scene: Object3D | null, fallback: boolean): Object3D {
    const def = this.def;
    const length = def.lengthScale;
    if (!scene) {
      const group = new Group();
      group.userData.fallbackShape = true;
      const bar = (z: number) => {
        const blade = new Mesh(
          new BoxGeometry(0.03, 0.03, 1.1 * length),
          this.elementalGlow,
        );
        blade.geometry.translate(0, 0, z);
        blade.name = z < 0 ? 'blade' : 'blade_back';
        return blade;
      };
      group.add(bar(-0.55 * length));
      if (def.doubleEnded) group.add(bar(0.55 * length));
      return group;
    }
    const model = scene.clone(true);
    const finish = this.finish;
    if (finish)
      model.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        if (node.name === 'grip' || node.name === 'hilt')
          node.material = finish.hilt;
        if (node.name === 'trim') node.material = finish.trim;
        if (node.name === 'emitter_ring') node.material = finish.glow;
      });
    this.fx.styleModel(model);
    const front = model.getObjectByName('blade');
    if (fallback && front) front.scale.z = length;
    if (def.doubleEnded && front && !model.getObjectByName('blade_back')) {
      // Brak tylnego ostrza w modelu: kopia przedniego, obrócona o 180°, od tyłu rękojeści.
      const back = front.clone(true);
      back.name = 'blade_back';
      const renames = [
        ['blade_core', 'blade_back_core'],
        ['blade_tip', 'blade_back_tip'],
      ] as const;
      for (const [from, to] of renames) {
        const node = back.getObjectByName(from);
        if (node) node.name = to;
      }
      this.tmp.box.setFromObject(model);
      back.position.z = this.tmp.box.max.z;
      back.rotation.y = Math.PI;
      front.parent?.add(back);
    }
    return model;
  }

  private readonly support = new Matrix4();
  private readonly lowerGrip = new Matrix4()
    .makeRotationZ(bladeGrip.supportRollRad)
    .setPosition(0, 0, bladeGrip.supportOffsetM);

  private get twoHanded(): boolean {
    return !this.def.offhand && !this.def.doubleEnded;
  }

  supportMatrix(): Matrix4 | null {
    return this.twoHanded && this.hands.main.visible ? this.support : null;
  }

  private poseFor(view: BladeView, hand: Hand): BladePose {
    const main = hand === 'main';
    const idle = !main ? OFF_IDLE : this.twoHanded ? TWO_HAND_IDLE : POSE_IDLE;
    const t = tuning.hands.swing;
    if (view.flight !== null) {
      // Dłoń idzie za rzuconym ostrzem i wraca otwarta, gotowa je złapać.
      const reach = Math.max(0, 1 - view.flight.ageS / t.throwS);
      return main ? mixPose(idle, THROW_POSE, easeInOut(reach)) : idle;
    }
    const swings = this.twoHanded ? TWO_HAND_SWINGS : SWINGS;
    const adapt = (p: BladePose): BladePose => (main ? p : mirrorPose(p));
    const e = view.execution;
    if (e?.style)
      return executionPose(
        e.style,
        e.timeS!,
        e.contactS!,
        e.endS!,
        e.durationS!,
        !main,
      );
    if (view.state === 'idle' && e)
      return main ? this.swingPose(e, idle, swings.execution!) : idle;
    const spin = this.def.heavyShape === 'spin';
    if (view.state === 'blocking') {
      const block = this.twoHanded ? TWO_HAND_BLOCK : adapt(POSE_BLOCK);
      if (main) return block;
      return {
        pos: block.pos.clone().setY(block.pos.y - OFF_BLOCK_DROP_M),
        rot: block.rot,
      };
    }
    if (view.state === 'dashCut' && this.twoHanded) return TWO_HAND_DASH;
    if (view.state === 'dashCut')
      return main || this.def.offhand ? adapt(DASH_POSE) : idle;
    const heavy = main ? swings.heavy! : mirrorSwing(swings.heavy!);
    if (view.state === 'charging') {
      const pose = mixPose(
        idle,
        spin ? adapt(SPIN_POSE) : heavy.start,
        easeOut(view.charge),
      );
      // Pełne naładowanie: napięte ręce lekko drżą.
      if (view.charge >= 1)
        pose.pos.y +=
          Math.sin((view.animationTimeS ?? 0) * t.chargeShakeRadS) *
          t.chargeShakeM;
      return pose;
    }
    if (view.state === 'heavy') {
      // Puszczenie naładowanego ataku nie powtarza zamachu od spoczynku.
      if (view.phase === 'windup') return spin ? adapt(SPIN_POSE) : heavy.start;
      if (!spin) return this.swingPose(view, idle, heavy, true);
      const held = adapt(SPIN_POSE);
      return this.swingPose(view, idle, {
        start: held,
        middle: held,
        end: held,
      });
    }
    if (view.state === 'light') {
      let key = String(view.stage);
      if (this.def.offhand) {
        const step = TWIN_STAGES[view.stage] ?? TWIN_STAGES[1];
        if (step && step.hand !== hand) return idle;
        key = step?.swing ?? '1';
      } else if (!main) return idle;
      const cut = swings[view.riposte ? 'riposte' : key] ?? swings[1]!;
      // Lewe ostrze w bliźniaczych tnie lustrzanie do prawego.
      return this.swingPose(view, idle, main ? cut : mirrorSwing(cut));
    }
    const broken = view.guardBrokenS / tuning.melee.guardBreakLockS;
    if (broken > 0)
      return mixPose(
        idle,
        this.twoHanded ? TWO_HAND_BROKEN : adapt(BROKEN_POSE),
        easeInOut(Math.min(1, broken * 2)),
      );
    return idle;
  }

  private swingPose(
    view: Pick<BladeView, 'phase' | 'phaseT'>,
    idle: BladePose,
    cut: Swing,
    charged = false,
  ): BladePose {
    if (view.phase === 'windup')
      return mixPose(idle, cut.start, easeOut(view.phaseT));
    if (view.phase === 'active') {
      // Ciężkie cięcie rozpędza się od zatrzymania, lekkie wchodzi z prędkością zamachu.
      const u = view.phaseT;
      return swingAt(cut, charged ? easeInOut(u) : u + u * u * (1 - u));
    }
    // Najpierw rozpęd za cięciem, potem powrót do postawy.
    const { followT, followThroughFrac } = tuning.hands.swing;
    const past = followThrough(cut, followThroughFrac);
    const t = view.phaseT;
    if (t < followT) return mixPose(cut.end, past, easeOut(t / followT));
    return mixPose(past, idle, easeInOut((t - followT) / (1 - followT)));
  }

  /**
   * Zmiana ruchu bez przeskoku: różnica między pozą z ekranu a nową wygasa w ułamku sekundy.
   * Potem odrzut klingi po parowaniu i po ciosie przyjętym na gardę.
   */
  private settle(view: BladeView, hand: Hand, dt: number): BladePose {
    const target = this.poseFor(view, hand);
    const track = this.tracks[hand];
    const t = tuning.hands.swing;
    const style = view.execution?.style;
    // Wykończenie to jeden ruch: wygładzanie w chwili kontaktu odciągałoby klingę od celu.
    const key =
      style ??
      [
        view.state,
        view.stage,
        // Fazy jednego cięcia mają wspólne krańcowe pozy. Ponowny blend zatrzymywał ruch.
        !!view.execution,
        view.flight !== null,
      ].join();
    const executionS = view.execution?.timeS ?? 0;
    const restarted = !!style && executionS < track.executionS;
    track.executionS = executionS;
    if (track.shown && (key !== track.key || restarted)) {
      track.offset.pos.copy(track.shown.pos).sub(target.pos);
      track.offset.rot.copy(target.rot).invert().premultiply(track.shown.rot);
      track.ageS = 0;
      track.blendS =
        style || view.phase === 'windup'
          ? t.windupBlendS
          : view.phase === 'active'
            ? t.activeBlendS
            : view.state === 'blocking'
              ? t.guardBlendS
              : t.idleBlendS;
    } else track.ageS += dt;
    track.key = key;
    const left = Math.max(0, 1 - track.ageS / Math.max(track.blendS, 1e-3));
    const pose = {
      pos: target.pos.clone(),
      rot: target.rot.clone(),
    };
    if (left > 0) {
      const k = left * left * (3 - 2 * left);
      pose.pos.addScaledVector(track.offset.pos, k);
      pose.rot.premultiply(this.tmp.turn.identity().slerp(track.offset.rot, k));
    }
    track.shown ??= { pos: new Vector3(), rot: new Quaternion() };
    track.shown.pos.copy(pose.pos);
    track.shown.rot.copy(pose.rot);
    if (view.state === 'blocking' || view.state === 'idle')
      this.recoil(view, pose, hand === 'main' ? 1 : -1);
    return pose;
  }

  private recoil(view: BladeView, pose: BladePose, side: number): void {
    const t = tuning.hands.swing;
    const kick = (ageS: number | undefined, durationS: number) => {
      if (ageS === undefined || ageS >= durationS) return 0;
      const u = ageS / durationS;
      return (1 - u) ** 3 * Math.min(1, u * 12 + 0.35);
    };
    const parry = kick(view.parry?.ageS, t.parryKickS);
    if (parry > 0) {
      // Kolejne parowania odbijają na przemian w lewo i w prawo.
      const way = (view.parry!.index % 2 ? 1 : -1) * side;
      const power = parry * (view.parry!.perfect ? 1.35 : 1);
      pose.pos.x += way * t.parryKickM * power;
      pose.pos.y += t.parryKickM * 0.7 * power;
      pose.pos.z -= t.parryKickM * power;
      pose.rot.premultiply(
        this.tmp.turn.setFromAxisAngle(FORWARD, -way * t.parryKickRad * power),
      );
    }
    const guard = kick(view.guardHitAgeS, t.guardKickS);
    if (guard > 0) {
      pose.pos.z += t.guardKickM * guard;
      pose.pos.y -= t.guardKickM * 0.5 * guard;
      pose.rot.premultiply(
        this.tmp.turn.setFromAxisAngle(FORWARD, side * t.guardKickRad * guard),
      );
    }
  }

  /** Wysunięcie kija do przodu, płynnie wraz z ładowaniem i powrotem po obrocie. */
  private doubleEndedForward(view: BladeView): number {
    if (!this.def.doubleEnded || view.flight !== null) return 0;
    if (view.state !== 'heavy') return 0;
    if (view.phase === 'windup')
      return DOUBLE_ENDED_FORWARD_M * easeOut(view.phaseT);
    if (view.phase === 'recovery')
      return DOUBLE_ENDED_FORWARD_M * (1 - view.phaseT * view.phaseT);
    return DOUBLE_ENDED_FORWARD_M;
  }

  /** Czy dłoń prowadzi teraz cięcie (aktywna faza) — dla smugi. */
  private slashing(view: BladeView, hand: Hand): boolean {
    if (view.flight !== null) return false;
    if (view.execution && (view.state === 'idle' || view.execution.style))
      return (
        (hand === 'main' || view.execution.style === 'scissors') &&
        view.execution.phase === 'active'
      );
    if (view.phase !== 'active') return false;
    if (view.state === 'heavy') return hand === 'main' || this.def.offhand;
    if (view.state !== 'light') return false;
    if (!this.def.offhand) return hand === 'main';
    return (TWIN_STAGES[view.stage] ?? TWIN_STAGES[1])?.hand === hand;
  }

  /** `fxActive`: false, gdy ostrze nie jest pokazywane — efekty są wtedy tylko chowane. */
  place(
    cameraMatrix: Matrix4,
    view: BladeView,
    frameDt = 1 / 60,
    fxActive = true,
    equip?: FppEquip,
  ): void {
    const fxDt =
      view.animationTimeS === undefined
        ? frameDt
        : this.animationTimeS === undefined
          ? 0
          : Math.max(0, view.animationTimeS - this.animationTimeS);
    this.animationTimeS = view.animationTimeS;
    this.root.visible = true;
    const spinning =
      view.state === 'heavy' &&
      this.def.heavyShape === 'spin' &&
      view.phase === 'active';
    const turn = spinning ? easeInOut(view.phaseT) * FULL_TURN : 0;
    for (const name of ['main', 'off'] as const) {
      const hand = this.hands[name];
      hand.visible =
        view.flight === null && (name === 'main' || this.def.offhand);
      const rig = name === 'main' ? this.mainHand : this.offHand;
      rig.root.visible = !spinning && (name === 'main' || this.def.offhand);
      const pose = this.settle(view, name, fxDt);
      const { m, spin, v, s, mirror, up } = this.tmp;
      const q = pose.rot;
      v.copy(pose.pos);
      v.z += this.doubleEndedForward(view);
      // Dłoń L ma własną geometrię i gniazdo; lustro dotyczy wyłącznie ostrza.
      m.compose(v, q, s).premultiply(cameraMatrix);
      const length = name === 'main' ? equip?.length : equip?.secondLength;
      this.ignition.get(name)?.(length ?? 1);
      if (view.flight !== null) rig.setPose('open', 'open', 0);
      else rig.setPose('gripBlade', 'looseBlade', equip?.open ?? 0);
      if (
        name === 'off' &&
        view.execution?.style === 'plunge' &&
        !this.def.offhand
      ) {
        rig.root.visible = true;
        m.copy(this.hands.main.matrix).multiply(
          spin.makeTranslation(0, 0, plungeGripOffsetM),
        );
      }
      rig.placeAt(m, 'socket_blade', cameraMatrix);
      m.compose(v, q, name === 'off' ? mirror : s);
      if (turn !== 0) {
        // Obrót 360° wokół pionowej osi kamery: ostrze zatacza koło dookoła gracza.
        spin.makeRotationAxis(up, turn);
        m.premultiply(spin);
      }
      hand.matrix.multiplyMatrices(cameraMatrix, m);
      hand.matrixWorldNeedsUpdate = true;
      if (name === 'main' && this.twoHanded && hand.visible) {
        this.support.multiplyMatrices(hand.matrix, this.lowerGrip);
      }
      const item = this.fxItems[name === 'main' ? 0 : 1]!;
      item.model = hand.children[0] ?? null;
      item.visible = hand.visible && this.root.visible;
      item.slashing = this.slashing(view, name);
      item.concealed = view.concealed;
    }
    this.root.matrixWorldNeedsUpdate = true;
    if (!fxActive || equip?.length === 0) {
      this.fx.hide();
      clearBladeGlowState();
    } else {
      this.fx.update(
        cameraMatrix,
        Math.max(0, Math.min(fxDt, 0.1)),
        this.fxItems,
      );
      this.updateGlowState(cameraMatrix, view, equip?.length ?? 1);
    }
  }

  private updateGlowState(
    cameraMatrix: Matrix4,
    view: BladeView,
    length: number,
  ): void {
    if (view.flight !== null || !this.hands.main.visible) {
      clearBladeGlowState();
      return;
    }
    const t = this.tmp;
    // Punkt świecenia ok. 38 cm wzdłuż klingi od rękojeści: miękko obejmuje dłoń i pobliskie ściany.
    t.glowWorld
      .set(0, 0, -0.38 * this.def.lengthScale * length)
      .applyMatrix4(this.hands.main.matrix);
    t.camInv.copy(cameraMatrix).invert();
    t.glowView.copy(t.glowWorld).applyMatrix4(t.camInv);
    const boost =
      view.state === 'heavy' || view.state === 'light' || view.execution
        ? 1.25
        : view.riposteReadyS
          ? // Gotowa kontra: klinga tętni jaśniej.
            1.45 + 0.25 * Math.sin((view.animationTimeS ?? 0) * 24)
          : view.state === 'charging' || view.state === 'blocking'
            ? 1.15
            : 1;
    setBladeGlowState(t.glowWorld, t.glowView, this.elementalGlow.color, boost);
  }

  dispose(): void {
    this.generation++;
    clearBladeGlowState();
    this.mainHand.dispose();
    this.offHand.dispose();
    for (const material of Object.values(this.finish ?? {})) material.dispose();
    this.elementalGlow.dispose();
    this.fx.dispose();
    for (const hand of Object.values(this.hands))
      for (const child of hand.children) this.disposeBuilt(child);
    this.root.removeFromParent();
  }
}

export function executionCamera(
  camera: PerspectiveCamera,
  e: BladeView['execution'],
  t: Tuning['melee'],
) {
  if (!e?.style) return;
  const time = e.timeS!,
    k =
      time < e.contactS!
        ? time / e.contactS!
        : 1 - (time - e.contactS!) / (e.durationS! - e.contactS!);
  const impulse = easeInOut(Math.max(0, Math.min(1, k)));
  if (e.style === 'pierce')
    camera.translateZ(-impulse * Math.max(0, Math.min(0.12, t.executePushM)));
  if (e.style === 'plunge')
    camera.rotation.x -=
      (impulse * Math.max(0, Math.min(3, t.executePitchDeg)) * Math.PI) / 180;
  if (['whirl', 'cleave', 'behead'].includes(e.style))
    camera.rotation.z +=
      (impulse * Math.max(0, Math.min(2, t.executeRollDeg)) * Math.PI) / 180;
}
