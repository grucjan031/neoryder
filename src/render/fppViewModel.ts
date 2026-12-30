import { Group, Matrix4, Vector3 } from 'three';
import type { Camera } from 'three';
import type { AudioSystem } from '../audio/audioSystem';
import { loadSettings } from '../core/save';
import type { HeldItemView, HeldKind } from '../combat/heldItem';
import { plasmaBladeDefinition } from '../combat/melee/bladeSchema';
import type { BladeDefinition } from '../combat/melee/bladeSchema';
import type { BladeView } from '../combat/melee/plasmaBlade';
import type { EntityId, EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import type { Tuning } from '../core/tuning';
import { readCosmeticSelection } from '../progression/cosmeticSave';
import { clearBladeGlowState } from './bladeGlowState';
import { FppBlade } from './fppBlade';
import { FppBlaster } from './fppBlaster';
import type { FppBlasterOptions } from './fppBlaster';
import { FppMotion, shownHeld } from './fppMotion';
import { FppEquip, equipPreviewTime } from './fppEquip';
import { FppInspect } from './fppInspect';
import { FppOffhand } from './fppOffhand';
import {
  applyViewmodelLayer,
  registerViewmodel,
  viewmodelAnchor,
} from './viewmodelLayer';

export interface FppViewModelOptions {
  audio?: Pick<AudioSystem, 'play'>;
  equipPreview?: boolean;
  bladeDefinition?: BladeDefinition;
  modelOf?: FppBlasterOptions['modelOf'];
  skinOf?: FppBlasterOptions['skinOf'];
  modulesOf?: (weaponId: string) => readonly string[];
  tuning?: Pick<Tuning, 'hands' | 'weapons' | 'player'>;
}

export type FppViewModelFrame = {
  horizontalSpeed: number;
  visible?: boolean;
  /** Celowanie 0–1: broń wyrównuje przyrządy do osi kamery. */
  aim?: number;
  /** Moc trzyma cel (Chwyt): lewa ręka zostaje wyciągnięta. */
  holding?: boolean;
} & (
  | { held: 'gun'; blade?: BladeView }
  | { held: 'blade' | HeldItemView; blade: BladeView }
);

/** Wspólny skład renderu rąk i przedmiotu, krokowany raz na klatkę. */
export class FppViewModel {
  readonly root = new Group();
  private readonly blade: FppBlade;
  private readonly blaster: FppBlaster;
  private readonly offhand: FppOffhand;
  private readonly motion: FppMotion;
  private readonly equip: FppEquip;
  private attack = false;
  private previousAim = 0;
  private readonly inspector: FppInspect;
  private readonly inspectMatrix = new Matrix4();
  private opacity = 1;
  private shown: HeldKind = 'blade';
  private readonly offFired: () => void;
  private readonly offSwing: () => void;
  private readonly origin = new Vector3();
  private definition: BladeDefinition;
  private loadModels = true;
  private choiceVersion = 0;
  private disposed = false;
  private readonly offChoice: () => void;
  private readonly unregister: () => void;

  constructor(
    bus: EventBus,
    owner: EntityId,
    options: FppViewModelOptions = {},
  ) {
    this.definition = options.bladeDefinition ?? plasmaBladeDefinition;
    const t = options.tuning ?? tuning;
    this.blaster = new FppBlaster(bus, owner, {
      modelOf: options.modelOf,
      skinOf: options.skinOf,
      modulesOf: options.modulesOf,
      tuning: t,
    });
    this.offhand = new FppOffhand(bus, owner, t);
    this.blade = new FppBlade(this.definition, [
      this.blaster.hand,
      this.offhand.rig,
    ]);
    this.offChoice = bus.on('loadout_changed', ({ loadout }) => {
      this.choiceVersion++;
      this.blaster.setNeon(loadout.weaponNeon);
      if (this.blade.setFinish(loadout.bladeSkin))
        void this.blade.load(this.loadModels, this.definition);
    });
    this.motion = new FppMotion(t);
    this.equip = new FppEquip(
      t.hands,
      options.audio,
      options.equipPreview ? equipPreviewTime() : undefined,
    );
    this.inspector = new FppInspect(t.hands.inspect);
    this.offFired = bus.on('weapon_fired', ({ owner: who }) => {
      if (who !== owner) return;
      this.attack = true;
      this.inspector.cancel();
    });
    this.offSwing = bus.on('melee_swing', ({ attacker }) => {
      if (attacker !== owner) return;
      this.attack = true;
      this.inspector.cancel();
    });
    this.root.add(this.blade.root, this.blaster.root, this.offhand.root);
    this.unregister = registerViewmodel(this.root, () => this.opacity);
  }

  async load(loadModels = true): Promise<void> {
    this.loadModels = loadModels;
    const version = this.choiceVersion;
    if (loadModels) {
      const selection = await readCosmeticSelection();
      if (this.disposed) return;
      if (selection && version === this.choiceVersion) {
        this.blade.setFinish(selection.loadout.bladeSkin);
        this.blaster.setNeon(selection.loadout.weaponNeon);
      }
    }
    await this.blade.load(loadModels, this.definition);
    await this.blaster.load(loadModels);
    await this.offhand.load(loadModels);
  }

  setBladeDefinition(def: BladeDefinition): Promise<void> {
    this.definition = def;
    return this.blade.setDefinition(def, this.loadModels);
  }

  inspect(): void {
    this.inspector.start(this.shown);
  }

  place(
    cameraMatrix: Matrix4,
    frameDt: number,
    frame: FppViewModelFrame,
  ): void {
    const held = typeof frame.held === 'string' ? undefined : frame.held;
    const shown: HeldKind =
      typeof frame.held === 'string' ? frame.held : shownHeld(frame.held);
    const aim = shown === 'gun' ? (frame.aim ?? 0) : 0;
    const visible = frame.visible ?? true;
    const aiming = aim > 0 && aim >= this.previousAim;
    this.previousAim = aim;
    const busy =
      shown === 'blade' &&
      frame.blade &&
      (frame.blade.state !== 'idle' || !!frame.blade.execution);
    if (visible)
      this.equip.update(
        frameDt,
        shown,
        held,
        this.blaster.selected,
        this.definition,
        !held?.swapping &&
          (this.attack ||
            !!busy ||
            this.blaster.drawing ||
            aiming ||
            this.inspector.active),
        loadSettings().reduceMotion,
        this.blaster.loading,
      );
    this.attack = false;
    this.blaster.present(visible && shown === 'gun', this.equip.holstering);
    this.shown = shown;
    this.opacity =
      shown === 'blade' && frame.blade?.concealed
        ? (this.definition.concealment?.opacity ?? 1)
        : 1;
    const handMatrix = this.motion.place(
      cameraMatrix,
      frameDt,
      frame.horizontalSpeed,
      visible ? this.equip : undefined,
      aim,
    );
    this.inspector.update(frameDt, shown);
    if (aim > 0 || held?.swapping) this.inspector.cancel();
    handMatrix.multiply(this.inspector.matrix(this.inspectMatrix));
    if (frame.blade)
      this.blade.place(
        handMatrix,
        frame.blade,
        frameDt,
        visible && shown === 'blade',
        shown === 'blade' ? this.equip : undefined,
      );
    else clearBladeGlowState();
    this.blade.root.visible &&= visible && shown === 'blade';
    const waiting =
      shown === 'gun' && this.blaster.loading && !this.equip.holstering;
    this.blaster.root.visible = visible && shown === 'gun' && !waiting;
    this.blaster.place(
      handMatrix,
      frameDt,
      aim,
      shown === 'gun' ? this.equip : undefined,
    );
    this.offhand.sustain(frame.holding ?? false);
    this.offhand.place(
      handMatrix,
      frameDt,
      shown,
      this.definition.offhand,
      shown === 'blade'
        ? this.blade.supportMatrix()
        : this.blaster.supportMatrix(),
      this.blaster.supportPose,
      this.equip.open,
    );
    this.offhand.root.visible &&= visible && !waiting;
    applyViewmodelLayer(this.root);
  }

  get beamOrigin(): Vector3 {
    return this.blaster.root.getWorldPosition(this.origin);
  }

  adsEye(): [number, number, number] | undefined {
    return this.blaster.adsEye();
  }

  setAdsEye(eye: readonly [number, number, number] | null): boolean {
    return this.blaster.setAdsEye(eye);
  }

  /** Początek wiązki w świecie, zgodny z rzutem przebiegu rąk także przy `viewmodelFov`. */
  beamOriginFor(camera: Camera): Vector3 {
    return viewmodelAnchor(camera, this.beamOrigin);
  }

  dispose(): void {
    this.disposed = true;
    clearBladeGlowState();
    this.offChoice();
    this.offFired();
    this.offSwing();
    this.blade.dispose();
    this.blaster.dispose();
    this.offhand.dispose();
    this.unregister();
    this.root.removeFromParent();
  }
}
