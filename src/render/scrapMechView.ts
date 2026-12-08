import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Points,
  PointsMaterial,
} from 'three';
import type { Material, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { EntityId, EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import type { Enemy } from '../enemies/types';
import { EnemyFlinch } from '../enemies/enemyFlinch';
import { gradientMap } from './materials';
import { assetTexture } from './surfaceTextures';

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Part = 'armor' | 'frame' | 'accent' | 'glow' | 'hot';
const PARTS: readonly Part[] = ['armor', 'frame', 'accent', 'glow', 'hot'];

/**
 * Model z Blendera (`tools/blender/sets/scrapmech.py`): węzły części z początkiem w przegubie, dzieci
 * `<część>__<materiał>` w układzie przegubu. Szablon jest wspólny; widoki biorą z niego tylko geometrię.
 */
const MODEL_URL = '/assets/models/enemy_scrap_mech.glb';
let modelTemplate: Promise<Object3D | null> | undefined;
function loadScrapMechModel(): Promise<Object3D | null> {
  modelTemplate ??= new GLTFLoader()
    .loadAsync(MODEL_URL)
    .then(({ scene }) => {
      scene.traverse((node) => {
        if (node instanceof Mesh) (node.material as Material).dispose();
      });
      return scene;
    })
    .catch(() => {
      console.warn(
        `Brak modelu ${MODEL_URL}; Złomiarz zostaje bryłą zastępczą.`,
      );
      return null;
    });
  return modelTemplate;
}

/**
 * Złomiarz — stary mech bojowy Kurogane Arms (boss2). Bryła z prymitywów z teksturą
 * `mech_armor`, barwy korporacji (grafit, ochra, bursztynowe oko), nie czerwień wrogów.
 * Animacja proceduralna: ciężki chód serw z zacięciami, celowanie karabinami, odrzut,
 * tupnięcie, luk roju na plecach, awaria (drgawki, iskry), zapadnięcie po śmierci.
 * Tylko render; `Math.random` wyłącznie w kosmetyce iskier i zacięć.
 */
export class ScrapMechView {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly hips = new Group();
  private readonly torso = new Group();
  private readonly head = new Group();
  private readonly hatch = new Group();
  private readonly lamp = new Group();
  private beamMaterial?: MeshBasicMaterial;
  private readonly bellyHatch = new Group();
  private readonly legs: { hip: Group; knee: Group; foot: Group }[] = [];
  private readonly arms: {
    shoulder: Group;
    elbow: Group;
    /** Uchwyt błysku i bryły zastępczej karabinu: lokalne +Z = kierunek lufy (-Y łokcia). */
    gun: Group;
    flash: Mesh;
  }[] = [];
  private readonly materials: Material[] = [];
  private readonly geometries: BufferGeometry[] = [];
  /** Bryła zastępcza z prymitywów: widoczna do wczytania modelu GLB (i bez przeglądarki). */
  private readonly fallback: Mesh[] = [];
  private readonly mats: Record<Part, Material>;
  private readonly eyeMaterial: MeshBasicMaterial;
  private readonly glowColor = new Color();
  private readonly hotColor = new Color();
  private readonly sparks: Points<BufferGeometry, PointsMaterial>;
  private readonly sparkPos: Float32Array;
  private readonly sparkVel: Float32Array;
  private readonly sparkLife: Float32Array;
  private sparkCursor = 0;
  private readonly flinch: EnemyFlinch;
  private readonly off?: () => void;
  private timeS = 0;
  private gait = 0;
  private yaw = 0;
  private yawReady = false;
  private freezeS = 0;
  private nextGlitchS = 0;
  private glitch = 0;
  private malfunction = false;
  private lastShot = Infinity;
  private recoil = [0, 0];
  private shotSide = 0;
  private lastHp = NaN;
  private disposed = false;

  constructor(
    readonly enemy: Enemy,
    bus?: EventBus,
    id: EntityId = enemy.id,
  ) {
    const t = tuning.render.scrapMech;
    this.flinch = new EnemyFlinch(id, bus);
    this.glowColor.set(t.eyeColor);
    this.hotColor.set(t.hotColor);
    const armor = new MeshToonMaterial({ color: t.armorColor, gradientMap });
    assetTexture('surfaces', 'mech_armor', (map) => {
      if (this.disposed) return;
      armor.map = map;
      armor.needsUpdate = true;
    });
    this.eyeMaterial = new MeshBasicMaterial({
      color: this.glowColor.clone(),
      toneMapped: false,
    });
    this.mats = {
      armor,
      frame: new MeshToonMaterial({ color: t.frameColor, gradientMap }),
      accent: new MeshToonMaterial({ color: t.accentColor, gradientMap }),
      glow: this.eyeMaterial,
      hot: new MeshBasicMaterial({
        color: this.hotColor,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    };
    this.materials.push(...Object.values(this.mats));
    this.build();
    if (typeof window !== 'undefined')
      void loadScrapMechModel().then((model) => {
        if (model && !this.disposed) this.attachModel(model);
      });
    this.nextGlitchS = this.randomGap();

    const count = t.sparkCount;
    this.sparkPos = new Float32Array(count * 3).fill(-999);
    this.sparkVel = new Float32Array(count * 3);
    this.sparkLife = new Float32Array(count);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.sparkPos, 3));
    this.geometries.push(geometry);
    const sparkMaterial = new PointsMaterial({
      color: t.sparkColor,
      size: 0.09,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.push(sparkMaterial);
    this.sparks = new Points(geometry, sparkMaterial);
    this.sparks.frustumCulled = false;
    this.sparks.userData.noOutline = true;

    this.off = bus?.on('health_changed', (e) => {
      if (e.id !== id) return;
      if (e.current < this.lastHp) {
        this.glitch = Math.min(1, this.glitch + t.hitGlitch);
        this.burst(this.randomPointOnHull(), 6);
      }
      this.lastHp = e.current;
    });
  }

  /** Iskry żyją w przestrzeni świata: dołącz je do sceny obok `root`. */
  get sparkPoints(): Object3D {
    return this.sparks;
  }

  private box(
    parent: Object3D,
    part: Part,
    size: [number, number, number],
    at: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
  ): Mesh {
    const geometry = new BoxGeometry(...size);
    this.geometries.push(geometry);
    const mesh = new Mesh(geometry, this.mats[part]);
    this.fallback.push(mesh);
    mesh.position.set(...at);
    mesh.rotation.set(...rot);
    if (part === 'glow' || part === 'hot') mesh.userData.noOutline = true;
    parent.add(mesh);
    return mesh;
  }

  private cylinder(
    parent: Object3D,
    part: Part,
    radiusTop: number,
    radiusBottom: number,
    length: number,
    at: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    segments = 10,
  ): Mesh {
    const geometry = new CylinderGeometry(
      radiusTop,
      radiusBottom,
      length,
      segments,
    );
    this.geometries.push(geometry);
    const mesh = new Mesh(geometry, this.mats[part]);
    this.fallback.push(mesh);
    mesh.position.set(...at);
    mesh.rotation.set(...rot);
    if (part === 'glow' || part === 'hot') mesh.userData.noOutline = true;
    parent.add(mesh);
    return mesh;
  }

  private build(): void {
    const t = tuning.render.scrapMech;
    const hipY = t.hipHeightM;
    this.root.add(this.body);
    this.body.add(this.hips);
    this.hips.position.y = hipY;
    // Miednica i pancerz bioder.
    this.box(this.hips, 'frame', [1.3, 0.45, 0.9], [0, 0, 0]);
    this.box(this.hips, 'armor', [1.55, 0.3, 0.6], [0, 0.05, 0.25]);
    this.cylinder(
      this.hips,
      'frame',
      0.18,
      0.18,
      1.7,
      [0, 0, 0],
      [0, 0, Math.PI / 2],
    );

    for (const side of [-1, 1]) {
      const hip = new Group();
      hip.position.set(side * 0.78, 0, 0);
      this.hips.add(hip);
      this.cylinder(
        hip,
        'accent',
        0.28,
        0.28,
        0.32,
        [0, 0, 0],
        [0, 0, Math.PI / 2],
      );
      // Udo: pancerz z przodu, rama z tyłu, tłok hydrauliczny.
      this.box(hip, 'armor', [0.5, 0.95, 0.6], [0, -0.5, 0.05], [0.05, 0, 0]);
      this.cylinder(hip, 'frame', 0.06, 0.06, 0.8, [side * 0.28, -0.45, -0.25]);
      const knee = new Group();
      knee.position.set(0, -0.98, 0.05);
      hip.add(knee);
      this.cylinder(
        knee,
        'frame',
        0.22,
        0.22,
        0.56,
        [0, 0, 0],
        [0, 0, Math.PI / 2],
      );
      this.box(knee, 'accent', [0.42, 0.3, 0.18], [0, 0.05, 0.26]);
      this.box(knee, 'glow', [0.3, 0.05, 0.04], [0, 0.12, 0.36]);
      // Goleń.
      this.box(knee, 'armor', [0.46, 0.9, 0.55], [0, -0.5, -0.02]);
      this.cylinder(knee, 'frame', 0.07, 0.07, 0.75, [0, -0.45, -0.34]);
      const foot = new Group();
      foot.position.set(0, -0.95, 0);
      knee.add(foot);
      this.box(foot, 'frame', [0.7, 0.22, 1.15], [0, -0.04, 0.12]);
      this.box(foot, 'armor', [0.6, 0.12, 0.5], [0, 0.1, 0.32]);
      for (const toe of [-0.22, 0.22])
        this.box(foot, 'frame', [0.16, 0.14, 0.32], [toe, -0.07, 0.78]);
      this.legs.push({ hip, knee, foot });
    }

    // Tułów: skrzynia, pancerz piersi z pasem ochry, kabina-głowa.
    this.torso.position.y = 0.25;
    this.hips.add(this.torso);
    this.box(this.torso, 'frame', [1.2, 0.5, 0.9], [0, 0.2, 0]);
    this.box(this.torso, 'armor', [2.0, 1.2, 1.45], [0, 0.95, 0]);
    this.box(
      this.torso,
      'armor',
      [1.6, 0.7, 0.3],
      [0, 0.95, 0.82],
      [-0.12, 0, 0],
    );
    this.box(
      this.torso,
      'accent',
      [1.62, 0.12, 0.32],
      [0, 0.62, 0.86],
      [-0.12, 0, 0],
    );
    for (const x of [-0.55, -0.35, 0.35, 0.55])
      this.box(
        this.torso,
        'glow',
        [0.08, 0.35, 0.04],
        [x, 1.05, 0.99],
        [-0.12, 0, 0],
      );
    // Luk sług na brzuchu.
    this.bellyHatch.position.set(0, 0.48, 0.78);
    this.torso.add(this.bellyHatch);
    this.box(this.bellyHatch, 'frame', [0.9, 0.36, 0.08], [0, -0.18, 0]);
    this.box(this.torso, 'hot', [0.8, 0.3, 0.05], [0, 0.32, 0.74]).name =
      'belly_glow';

    this.head.position.set(0, 1.62, 0.25);
    this.torso.add(this.head);
    this.box(this.head, 'armor', [0.95, 0.5, 0.85], [0, 0, 0]);
    this.box(this.head, 'frame', [0.75, 0.16, 0.3], [0, -0.22, 0.38]);
    this.box(this.head, 'glow', [0.7, 0.1, 0.06], [0, 0.05, 0.44]).name = 'eye';
    // Szyba kabiny nad wizjerem i reflektor na zawiasie z widocznym snopem.
    this.box(
      this.head,
      'frame',
      [0.8, 0.14, 0.05],
      [0, 0.2, 0.44],
      [-0.3, 0, 0],
    );
    this.lamp.position.set(0.38, 0.32, 0.25);
    this.head.add(this.lamp);
    this.box(this.lamp, 'frame', [0.26, 0.22, 0.3], [0, 0, 0]);
    this.box(this.lamp, 'glow', [0.2, 0.16, 0.03], [0, 0, 0.16]);
    const beamGeometry = new CylinderGeometry(0.08, 1.1, 7, 16, 1, true);
    beamGeometry.translate(0, -3.5, 0);
    beamGeometry.rotateX(-Math.PI / 2);
    this.geometries.push(beamGeometry);
    this.beamMaterial = new MeshBasicMaterial({
      color: this.glowColor.clone(),
      transparent: true,
      opacity: tuning.render.scrapMech.beamOpacity,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.push(this.beamMaterial);
    const beam = new Mesh(beamGeometry, this.beamMaterial);
    beam.position.z = 0.17;
    beam.userData.noOutline = true;
    this.lamp.add(beam);
    this.box(this.head, 'accent', [0.18, 0.18, 0.06], [0.33, 0.17, 0.44]);
    // Antena wygięta po starym trafieniu.
    this.cylinder(
      this.head,
      'frame',
      0.025,
      0.03,
      0.9,
      [-0.32, 0.6, -0.2],
      [0.2, 0, 0.35],
      5,
    );

    // Płyty bioder (fartuch) i węże hydrauliczne między tułowiem a miednicą.
    for (const [z, tilt] of [
      [0.5, 0.25],
      [-0.5, -0.25],
    ] as const)
      this.box(
        this.hips,
        'armor',
        [1.2, 0.55, 0.08],
        [0, -0.3, z],
        [tilt, 0, 0],
      );
    for (const side of [-1, 1]) {
      this.box(
        this.hips,
        'armor',
        [0.08, 0.6, 0.7],
        [side * 0.7, -0.25, 0],
        [0, 0, side * 0.2],
      );
      this.cylinder(
        this.torso,
        'frame',
        0.045,
        0.045,
        0.9,
        [side * 0.45, 0.05, -0.55],
        [0.5, 0, side * 0.25],
        6,
      );
      this.cylinder(
        this.torso,
        'accent',
        0.04,
        0.04,
        0.8,
        [side * 0.8, 0.45, 0.65],
        [-0.3, 0, side * 0.4],
        6,
      );
    }
    // Antena-talerz łączności na plecach.
    this.cylinder(
      this.torso,
      'frame',
      0.03,
      0.03,
      0.7,
      [0.55, 2.0, -0.4],
      [0, 0, 0],
      5,
    );
    this.cylinder(
      this.torso,
      'armor',
      0.38,
      0.05,
      0.12,
      [0.55, 2.38, -0.4],
      [0.6, 0, 0.2],
      12,
    );
    // Plecy: ul dronów z klapą, kominy wydechowe.
    this.box(this.torso, 'frame', [1.5, 1.0, 0.55], [0, 1.05, -0.95]);
    this.box(this.torso, 'hot', [1.2, 0.75, 0.05], [0, 1.05, -1.23]).name =
      'hive_glow';
    this.hatch.position.set(0, 1.55, -1.25);
    this.torso.add(this.hatch);
    this.box(this.hatch, 'armor', [1.3, 0.95, 0.08], [0, -0.5, 0]);
    for (const x of [-0.55, 0.55]) {
      this.cylinder(this.torso, 'frame', 0.11, 0.13, 0.9, [x, 1.95, -0.85]);
      this.cylinder(this.torso, 'hot', 0.08, 0.08, 0.05, [x, 2.41, -0.85]);
    }

    // Ramiona i karabiny (prawe +x widziane od przodu modelu = lewa strona ekranu).
    for (const side of [-1, 1]) {
      const shoulder = new Group();
      shoulder.position.set(side * 1.22, 1.35, 0);
      this.torso.add(shoulder);
      this.box(shoulder, 'armor', [0.75, 0.55, 0.95], [side * 0.18, 0.18, 0]);
      this.box(shoulder, 'accent', [0.78, 0.1, 0.97], [side * 0.18, 0.47, 0]);
      this.box(shoulder, 'glow', [0.05, 0.08, 0.7], [side * 0.56, 0.2, 0]);
      this.box(shoulder, 'frame', [0.35, 0.8, 0.35], [side * 0.18, -0.4, 0]);
      const elbow = new Group();
      elbow.position.set(side * 0.18, -0.82, 0);
      shoulder.add(elbow);
      this.cylinder(
        elbow,
        'frame',
        0.2,
        0.2,
        0.42,
        [0, 0, 0],
        [0, 0, Math.PI / 2],
      );
      // Przedramię = karabin wzdłuż -Y łokcia (w spoczynku lufy w dół, przy celowaniu w przód);
      // `gun` obraca bryłę zastępczą zbudowaną wzdłuż +Z.
      const gun = new Group();
      gun.rotation.x = Math.PI / 2;
      elbow.add(gun);
      this.box(gun, 'armor', [0.42, 0.46, 1.0], [0, -0.05, 0.4]);
      this.box(gun, 'frame', [0.26, 0.4, 0.3], [0, -0.38, 0.35]);
      this.cylinder(
        gun,
        'frame',
        0.11,
        0.11,
        1.1,
        [0, 0, 1.4],
        [Math.PI / 2, 0, 0],
      );
      this.box(gun, 'accent', [0.32, 0.32, 0.26], [0, 0, 1.95]);
      this.box(gun, 'glow', [0.05, 0.06, 0.7], [side * 0.22, 0.1, 0.4]);
      this.cylinder(
        gun,
        'hot',
        0.16,
        0.16,
        0.06,
        [0, 0, 2.1],
        [Math.PI / 2, 0, 0],
      );
      const flash = this.box(gun, 'hot', [0.5, 0.5, 0.9], [0, 0, 2.5]);
      flash.material = this.mats.hot;
      flash.visible = false;
      // Bęben amunicji z boku karabinu i pas łusek.
      this.cylinder(
        gun,
        'frame',
        0.28,
        0.28,
        0.22,
        [side * 0.33, -0.1, 0.55],
        [0, 0, Math.PI / 2],
        14,
      );
      this.cylinder(
        gun,
        'accent',
        0.12,
        0.12,
        0.24,
        [side * 0.35, -0.1, 0.55],
        [0, 0, Math.PI / 2],
        8,
      );
      this.box(gun, 'armor', [0.48, 0.1, 0.8], [0, 0.27, 1.1]);
      this.arms.push({ shoulder, elbow, gun, flash });
    }
  }

  /**
   * Podmienia bryłę zastępczą na geometrię modelu: siatki części trafiają do tych samych grup
   * (przeguby z animacji), materiały — na materiały widoku po nazwie. Błysk wylotu przesuwa się
   * na koniec lufy modelu. Brak którejś części = zostaje bryła zastępcza.
   */
  private attachModel(model: Object3D): void {
    const groups = new Map<string, Object3D>([
      ['hips', this.hips],
      ['torso', this.torso],
      ['head', this.head],
      ['head_lamp', this.lamp],
      ['hatch_belly', this.bellyHatch],
      ['hatch_back', this.hatch],
    ]);
    // Strona L modelu = +X = arms[1]/legs[1] (pętle budowy idą od side -1).
    (['R', 'L'] as const).forEach((side, i) => {
      const leg = this.legs[i]!;
      const arm = this.arms[i]!;
      groups.set(`leg_${side}_thigh`, leg.hip);
      groups.set(`leg_${side}_shin`, leg.knee);
      groups.set(`leg_${side}_foot`, leg.foot);
      groups.set(`arm_${side}_upper`, arm.shoulder);
      groups.set(`arm_${side}_gun`, arm.elbow);
    });
    const parts = [...groups.keys()].map((name) => model.getObjectByName(name));
    const muzzles = (['R', 'L'] as const).map((side) =>
      model.getObjectByName(`arm_${side}_muzzle`),
    );
    if (parts.some((p) => !p) || muzzles.some((m) => !m)) {
      console.warn(
        'Model Złomiarza bez wszystkich części; zostaje bryła zastępcza.',
      );
      return;
    }
    const flashes = new Set<Mesh>(this.arms.map((arm) => arm.flash));
    for (const mesh of this.fallback) {
      if (flashes.has(mesh)) continue;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      const at = this.geometries.indexOf(mesh.geometry);
      if (at >= 0) this.geometries.splice(at, 1);
    }
    this.fallback.length = 0;
    [...groups.entries()].forEach(([name, group], i) => {
      for (const child of parts[i]!.children) {
        if (!(child instanceof Mesh) || !child.name.startsWith(`${name}__`))
          continue;
        const source = child.material as Material;
        const part = PARTS.find((p) => p === source.name) ?? 'frame';
        const mesh = new Mesh(child.geometry, this.mats[part]);
        mesh.name = child.name;
        mesh.position.copy(child.position);
        mesh.quaternion.copy(child.quaternion);
        mesh.scale.copy(child.scale);
        if (part === 'glow' || part === 'hot') mesh.userData.noOutline = true;
        group.add(mesh);
      }
    });
    // Błysk (0,5 × 0,5 × 0,9 wzdłuż +Z uchwytu `gun`) zaczyna się na wylocie lufy.
    this.arms.forEach((arm, i) => {
      arm.flash.position.set(0, 0, -muzzles[i]!.position.y + 0.45);
    });
  }

  private randomGap(): number {
    const [a, b] = tuning.render.scrapMech.glitchEveryS;
    return a + Math.random() * (b - a);
  }

  private randomPointOnHull(): [number, number, number] {
    const p = this.root.position;
    return [
      p.x + (Math.random() - 0.5) * 2,
      p.y + 2.2 + Math.random() * 1.6,
      p.z + (Math.random() - 0.5) * 2,
    ];
  }

  private burst(at: [number, number, number], count: number): void {
    const n = this.sparkLife.length;
    for (let i = 0; i < count; i++) {
      const k = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % n;
      this.sparkPos.set(at, k * 3);
      const a = Math.random() * TAU;
      const s = 1.5 + Math.random() * 3.5;
      this.sparkVel[k * 3] = Math.cos(a) * s;
      this.sparkVel[k * 3 + 1] = 1 + Math.random() * 3.5;
      this.sparkVel[k * 3 + 2] = Math.sin(a) * s;
      this.sparkLife[k] = 0.4 + Math.random() * 0.5;
    }
  }

  private tickSparks(dt: number): void {
    const n = this.sparkLife.length;
    for (let k = 0; k < n; k++) {
      if (this.sparkLife[k]! <= 0) continue;
      this.sparkLife[k]! -= dt;
      if (this.sparkLife[k]! <= 0) {
        this.sparkPos[k * 3 + 1] = -999;
        continue;
      }
      this.sparkVel[k * 3 + 1]! -= 9.8 * dt;
      for (let c = 0; c < 3; c++)
        this.sparkPos[k * 3 + c]! += this.sparkVel[k * 3 + c]! * dt;
    }
    this.sparks.geometry.attributes.position!.needsUpdate = true;
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const t = tuning.render.scrapMech;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    const { previous: a, current: b } = this.enemy;
    const k = clamp01(alpha);
    const offset = this.enemy.definition.body?.controllerOffset ?? 0;
    this.root.position.set(
      a.position.x + (b.position.x - a.position.x) * k,
      a.position.y + (b.position.y - a.position.y) * k - offset,
      a.position.z + (b.position.z - a.position.z) * k,
    );
    this.timeS += dt;
    if (!this.sparks.parent && this.root.parent)
      this.root.parent.add(this.sparks);
    this.tickSparks(dt);
    const dead = b.state === 'dead';
    const death =
      dead && b.death ? clamp01(b.stateTimeS / b.death.durationS) : 0;
    this.root.visible = !this.enemy.removed;
    const attack = b.attack?.kind;
    if (attack === 'malfunction' && b.state === 'telegraph')
      this.malfunction = true;
    if (b.state !== 'stunned' && attack !== 'malfunction')
      this.malfunction = false;
    const stunned = b.state === 'stunned';

    // Kosmetyczne zacięcia: co kilka sekund iskry i zamrożenie ruchu serw.
    if (!dead) {
      this.nextGlitchS -= dt;
      if (this.nextGlitchS <= 0) {
        this.nextGlitchS = this.randomGap();
        this.freezeS = t.freezeS;
        this.glitch = Math.min(1, this.glitch + 0.5);
        this.burst(this.randomPointOnHull(), 14);
      }
    }
    const frozen = this.freezeS > 0;
    this.freezeS = Math.max(0, this.freezeS - dt);
    this.glitch = Math.max(0, this.glitch - dt * t.glitchDecay);
    const animDt = frozen ? 0 : dt;

    // Obrót „serwem”: ruch skokami (szarpnięcia), nie płynnie.
    const target = a.yaw + wrap(b.yaw - a.yaw) * k;
    if (!this.yawReady) {
      this.yaw = target;
      this.yawReady = true;
    }
    const servo = Math.sin(this.timeS * TAU * t.servoHz) > -0.2 ? 1 : 0.1;
    const diff = wrap(target - this.yaw);
    const step = t.servoTurnRadS * servo * animDt;
    this.yaw += Math.max(-step, Math.min(step, diff));
    if (Math.abs(wrap(target - this.yaw)) > 0.6)
      this.yaw = target - Math.sign(diff) * 0.6;
    this.root.rotation.y = this.yaw;

    // Chód: faza z przebytej drogi.
    const speed = dead ? 0 : b.speed;
    this.gait += (speed * animDt * TAU) / t.strideM;
    const walk = clamp01(speed / 0.6);
    const s = Math.sin(this.gait);
    const c = Math.cos(this.gait);
    const [left, right] = this.legs;
    const step1 = Math.max(0, s),
      step2 = Math.max(0, -s);
    left!.hip.rotation.x = -s * 0.42 * walk;
    right!.hip.rotation.x = s * 0.42 * walk;
    left!.knee.rotation.x = (step1 * 0.75 + 0.08) * walk + 0.05;
    right!.knee.rotation.x = (step2 * 0.75 + 0.08) * walk + 0.05;
    left!.foot.rotation.x = -left!.hip.rotation.x - left!.knee.rotation.x;
    right!.foot.rotation.x = -right!.hip.rotation.x - right!.knee.rotation.x;
    // Ciężkie osiadanie przy każdym kroku i kołysanie na boki.
    const bob = (1 - Math.abs(c)) * 0.14 * walk;
    this.hips.position.y = t.hipHeightM - bob - 0.08 * walk;
    this.hips.rotation.z = c * 0.05 * walk;
    this.torso.rotation.y = -c * 0.06 * walk;
    // Oddech hydrauliki w spoczynku.
    const breathe = Math.sin(this.timeS * 1.3) * 0.015;
    this.torso.position.y = 0.25 + breathe;

    // Ramiona: spoczynek (lufy w dół), celowanie, odrzut.
    const telegraphK =
      b.state === 'telegraph' && b.attack
        ? smooth(b.stateTimeS / Math.max(0.01, b.attack.telegraphS))
        : 0;
    const aiming =
      (attack === 'fan' || attack === 'malfunction') &&
      (b.state === 'telegraph' ||
        b.state === 'swing' ||
        b.state === 'recovery');
    const raise = aiming ? (b.state === 'telegraph' ? telegraphK : 1) : 0;
    if (b.shotTimeS !== undefined && b.shotTimeS < this.lastShot) {
      // Jak `muzzlePoint` w boss.ts: strzały parzyste z lufy +x (arms[1]), nieparzyste z -x (arms[0]).
      const side = (this.shotSide + 1) % 2;
      this.recoil[side] = 1;
      if (attack === 'malfunction') this.recoil[1 - side] = 1;
      this.shotSide++;
      const arm = this.arms[side]!;
      arm.flash.visible = true;
      this.burst(this.randomPointOnHull(), 4);
    }
    this.lastShot = b.shotTimeS ?? Infinity;
    for (let i = 0; i < 2; i++) {
      const arm = this.arms[i]!;
      this.recoil[i] = Math.max(0, this.recoil[i]! - dt / t.recoilS);
      const kick = this.recoil[i]! * this.recoil[i]!;
      const sway = Math.sin(this.gait + i * Math.PI) * 0.12 * walk;
      arm.shoulder.rotation.x = -0.25 - 1.15 * raise + sway - kick * 0.45;
      arm.elbow.rotation.x = -0.35 * (1 - raise) - kick * 0.3;
      arm.shoulder.rotation.z = (i === 0 ? 1 : -1) * 0.06 * (1 - raise);
      if (arm.flash.visible && this.recoil[i]! < 0.7) arm.flash.visible = false;
    }

    // Tupnięcie: noga w górę w zapowiedzi, uderzenie w wymachu.
    if (attack === 'slam') {
      const lift =
        b.state === 'telegraph' ? telegraphK : b.state === 'swing' ? 0 : 0;
      right!.hip.rotation.x = -0.9 * lift;
      right!.knee.rotation.x = 1.2 * lift;
      this.hips.rotation.z = -0.08 * lift;
      if (b.state === 'swing' && b.stateTimeS < dt * 1.5) {
        const p = this.root.position;
        this.burst([p.x, p.y + 0.2, p.z + 0.6], 20);
      }
    }
    // Luki: plecy (rój) i brzuch (roboty).
    const hiveOpen =
      attack === 'swarm' && b.state !== 'cooldown'
        ? b.state === 'telegraph'
          ? telegraphK
          : 1
        : 0;
    this.hatch.rotation.x = -1.6 * hiveOpen;
    const bellyOpen =
      attack === 'summon' && b.state !== 'cooldown'
        ? b.state === 'telegraph'
          ? telegraphK
          : 1
        : 0;
    this.bellyHatch.rotation.x = 1.3 * bellyOpen;
    const hot = this.mats.hot as MeshBasicMaterial;
    hot.opacity = Math.max(0.25 * walk, hiveOpen, bellyOpen, raise * 0.6);

    // Awaria i ogłuszenie: drgawki, iskry, zgaszone oko; zgarbiona sylwetka.
    let jitter = this.glitch * 0.04;
    if (this.malfunction) {
      jitter += 0.06;
      if (Math.random() < dt * 14) this.burst(this.randomPointOnHull(), 3);
    }
    if (stunned) {
      this.torso.rotation.x = 0.28;
      this.head.rotation.x = 0.35;
      for (const arm of this.arms) arm.shoulder.rotation.x = 0.15;
      if (Math.random() < dt * 6) this.burst(this.randomPointOnHull(), 2);
    } else {
      this.torso.rotation.x = 0.03 * walk + Math.sin(this.timeS * 0.7) * 0.01;
      this.head.rotation.x = 0;
    }
    this.head.rotation.y = jitter ? (Math.random() - 0.5) * jitter * 4 : 0;
    this.torso.rotation.z = jitter ? (Math.random() - 0.5) * jitter : 0;
    const flinch = this.flinch.sample(dt, this.yaw) * 0.06;
    this.body.rotation.x = flinch * this.flinch.pitch;
    this.body.rotation.z = flinch * this.flinch.roll;

    // Oko: bursztyn, pulsuje przy zapowiedzi, migocze przy awarii, gaśnie po śmierci.
    const flicker =
      this.malfunction || stunned || this.glitch > 0.3
        ? Math.random() < 0.35
          ? 0.15
          : 1
        : 1;
    const pulse =
      b.state === 'telegraph' ? 1 + 0.6 * Math.sin(this.timeS * 18) : 1;
    this.eyeMaterial.color
      .copy(this.glowColor)
      .multiplyScalar(
        (dead ? Math.max(0, 1 - death * 3) : 1) * flicker * pulse,
      );

    // Reflektor omiata teren, w zapowiedzi celuje w gracza, przy awarii mruga, po śmierci gaśnie.
    this.lamp.rotation.y =
      b.state === 'telegraph' ? 0 : Math.sin(this.timeS * 0.6) * 0.5;
    this.lamp.rotation.x =
      0.42 + (b.state === 'telegraph' ? 0 : Math.sin(this.timeS * 0.37) * 0.08);
    if (this.beamMaterial)
      this.beamMaterial.opacity =
        t.beamOpacity *
        (dead ? Math.max(0, 1 - death * 4) : flicker) *
        (b.state === 'telegraph' ? 1.8 : 1);
    // Śmierć: kolana się uginają, tułów pada do przodu, sypią się iskry.
    if (dead) {
      const fall = smooth(death);
      this.hips.position.y = t.hipHeightM - fall * 1.25;
      for (const leg of this.legs) {
        leg.hip.rotation.x = -1.0 * fall;
        leg.knee.rotation.x = 1.9 * fall;
        leg.foot.rotation.x = -0.9 * fall;
      }
      this.torso.rotation.x = 0.9 * fall;
      for (const arm of this.arms) arm.shoulder.rotation.x = 0.6 * fall;
      this.hatch.rotation.x = -0.8 * fall;
      if (death < 0.95 && Math.random() < dt * 20)
        this.burst(this.randomPointOnHull(), 4);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.off?.();
    this.flinch.dispose();
    this.sparks.removeFromParent();
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
