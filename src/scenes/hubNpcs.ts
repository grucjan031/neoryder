import {
  AnimationMixer,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Frustum,
  Group,
  LoopOnce,
  LoopRepeat,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from 'three';
import type {
  Camera,
  AnimationAction,
  BufferGeometry,
  Material,
  WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { inOutfit, loadBody, loadClips } from '../render/npcAssets';
export { inOutfit, loadBody, loadClips } from '../render/npcAssets';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { gradientMap } from '../render/materials';
import { createBlanketGeometry } from './hubBlanket';
import {
  shapeGeometry,
  shapeSkeleton,
  withoutStaticPositions,
} from './hubPhysique';
import { createFarMaterial, mergeFarBody } from './hubNpcFar';
import type { FarPart } from './hubNpcFar';
import { isSeated, npcRootPosition, wrapAngle } from '../world/hubNpcs';
import type { NpcRuntime } from '../world/hubNpcs';
import type { HubNpcDef, NpcAccent, NpcAnimation } from '../world/hubSchema';
import type { ObjectiveNpcLook } from '../world/levelSchema';
import { hubInteractions } from '../world/hubInteractions';
import type { ShotSphere } from './hubCutaway';
import {
  animateFace,
  GARB_PART,
  attachResident,
  attachWear,
  KEEP_HUE_GLSL,
  keepHue,
  showDetail,
  loadResidents,
  subdivided,
  WEAR_PART,
  withoutHead,
} from './hubResidents';
import type { ResidentFace } from './hubResidents';
import type { ConcertSong } from '../audio/concertSong';
import { HubMusician } from './hubMusician';
import { HubTypist } from './hubTypist';
import { bakeNpcActivity } from './hubNpcActivity';
import { clusterGeometry, crowdGun } from './hubCrowdBody';
import { HubRifle, hubRifleMaterials, loadHubRifle } from './hubRifle';
import type { HubRifleMaterials, HubRifleModel } from './hubRifle';

const { soup } = hubInteractions;

/** Akcenty z palety ADR 0006 (bez czerwieni, cyanu i magenty). */
const ACCENT_COLORS: Record<NpcAccent, string> = {
  amber: '#ffae1a',
  green: '#6dff4a',
  violet: '#8a5cff',
  blue: '#3d7bff',
  white: '#fff1d6',
};
/** Pierwsze pięć odcieni zachowuje wygląd kluczowych NPC; dalej oliwka, brąz i śliwka. */
const BODY_COLORS = [
  '#3b4254',
  '#2f3f66',
  '#424856',
  '#2c3f63',
  '#4a4e5a',
  '#4b5040',
  '#50463c',
  '#383c34',
  '#55585c',
  '#484052',
];
const RIM_STRENGTH = 0.55;
const RIM_POWER = 2.6;
const NECK_SHARE = 0.4;
const LEG_BONES = ['L', 'R'].flatMap((side) =>
  ['thigh', 'shin'].map((part) => `DEF-${part}${side}`),
);
/** Dłonie i stopy śpiących chowają się w całości pod kocem, żeby nic przez niego nie przebijało. */
const TUCKED_BONES = ['forearm', 'foot'].flatMap((part) => [
  `DEF-${part}L`,
  `DEF-${part}R`,
]);
const TUCKED_SCALE = 0.001;
type NpcTorso = NonNullable<NonNullable<HubNpcDef['look']>['torso']>;
/** Siatki `npc_civilian.glb` widoczne dla każdego wariantu górnej części stroju. */
const TORSO_PARTS: Record<NpcTorso, readonly string[]> = {
  none: ['top_shirt'],
  vest: ['top_shirt', 'over_vest'],
  apron: ['top_shirt', 'over_apron'],
  jacket: ['top_jacket'],
  hoodie: ['top_hoodie'],
  coat: ['top_coat'],
};
/** Pięć kluczowych postaci bez `look`: strój i rekwizyty ról. */
const KEY_OUTFITS: Record<
  string,
  { torso: NpcTorso; parts: readonly string[] }
> = {
  mira: { torso: 'vest', parts: ['prop_pouches', 'prop_wrench'] },
  wolan: { torso: 'coat', parts: [] },
  szron: { torso: 'jacket', parts: ['role_szron'] },
  bajt: { torso: 'vest', parts: ['prop_backpack'] },
  tomasz: { torso: 'vest', parts: ['prop_pouches'] },
};
/** Części, na których leżą naszyte detale mieszkańców. */
const WORN_PARTS = /^(top|over)_|^civ_pants/;
const UNIFORM_TRIM = /^(over_vest|top_jacket)__accent/;
const ALWAYS_PARTS = ['civ_skin', 'civ_pants', 'civ_boots'];

/** Nazwy części `npc_civilian.glb` w stroju NPC (część obejmuje też węzły `<nazwa>_*`). */
export function npcOutfit(
  def: HubNpcDef,
  look: ObjectiveNpcLook | undefined = def.look,
): string[] {
  const key = KEY_OUTFITS[def.id];
  const torso = look?.torso ?? key?.torso ?? 'vest';
  const prop = look?.prop;
  const props =
    prop === undefined
      ? (key?.parts ?? [])
      : prop === 'none'
        ? []
        : [`prop_${prop}`];
  const head = look?.headwear === 'hood' ? ['head_hood'] : [];
  return [...ALWAYS_PARTS, ...TORSO_PARTS[torso], ...props, ...head];
}

/** Ciepła biel z palety ADR 0006 (obiekty interaktywne). */
const MARKER_COLOR = '#fff1d6';
const LOW_POSES: readonly NpcAnimation[] = [
  'Crouch_Idle_Loop',
  'Fixing_Kneeling',
];

/** Deterministyczna liczba z [0, 1) z identyfikatora (przesunięcie animacji; to nie losowość symulacji). */
/** Czy mixer NPC ma się teraz zaktualizować (dt sumuje się między aktualizacjami). */
export function npcAnimDue(
  near: boolean,
  visible: boolean,
  frames: number,
  farFrames: number,
  hiddenFrames: number,
): boolean {
  if (visible && near) return true;
  const every = visible || near ? farFrames : hiddenFrames;
  return frames >= Math.max(1, Math.round(every));
}

const hash = (text: string): number => {
  let value = 2166136261;
  for (const char of text)
    value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return (value >>> 0) / 4294967296;
};

type HeadwearShape =
  BoxGeometry | SphereGeometry | CylinderGeometry | TorusGeometry | 'hair_bob';

function createBobGeometry(): BufferGeometry {
  const segments = 32;
  const rows = 20;
  const equator = Math.PI / 2;
  const napeArc = 2.42;
  const geometry = new SphereGeometry(
    1,
    segments,
    rows,
    0,
    2 * Math.PI,
    0,
    equator,
  );
  const position = geometry.getAttribute('position');

  // W przestrzeni DEF-head czubek skóry sięga y ≈ 0,260 m, a potylica z ≈ −0,123 m.
  // Czasza opada od linii czoła do żuchwy po bokach i na karku.
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= segments; column++) {
      const angle = (column / segments) * 2 * Math.PI;
      const forward = Math.sin(angle);
      const hemArc = MathUtils.lerp(
        napeArc,
        1.33,
        MathUtils.smoothstep(forward, 0.2, 0.85),
      );
      const arc = (row / rows) * hemArc;
      const crown = arc <= equator;
      const skirt = (arc - equator) / (napeArc - equator);
      const radius = crown ? Math.sin(arc) : 1 - 0.09 * skirt ** 2;
      position.setXYZ(
        row * (segments + 1) + column,
        -0.111 * Math.cos(angle) * radius,
        0.148 + (crown ? 0.131 : 0.177) * Math.cos(arc),
        -0.01 + (forward >= 0 ? 0.138 : 0.144) * forward * radius,
      );
    }
  }

  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  const shell = mergeVertices(geometry);
  geometry.dispose();
  shell.computeVertexNormals();
  return shell;
}

interface NpcView {
  def: HubNpcDef;
  look: ObjectiveNpcLook;
  root: Group;
  state: NpcRuntime;
  actions: Map<string, AnimationAction>;
  action?: AnimationAction;
  animation?: string;
  activity?: string;
  stride?: { action: AnimationAction; phase: number; jog: boolean };
  resumeWeight: number;
  resumeTime: number;
  twist: number;
  spine?: Object3D;
  /** Przywracamy pozę sprzed korekt także dla stałych kluczy, które mikser pomija. */
  corrections: { bone: Object3D; rotation: Quaternion }[];
  animDt: number;
  animFrames: number;
  visible: boolean;
  /** Nowa poza od ostatniego przejścia macierzy sceny. */
  posed: boolean;
  /** Macierze całej postaci od nowa, bez względu na widoczność. */
  refresh: () => void;
  /** Wierzchnia warstwa stroju w odcieniu NPC z poświatą krawędzi w akcencie. */
  material: MeshToonMaterial;
  accent: MeshBasicMaterial;
  mixer?: AnimationMixer;
  neck?: Object3D;
  head?: Object3D;
  chest?: Object3D;
  /** Nogi leżącego: poza spoczynkowa szkieletu zamiast kroku z animacji stania. */
  legs?: { bone: Object3D; rest: Quaternion }[];
  tucked?: Object3D[];
  face?: ResidentFace;
  /** Strój z gęstszą siatką z bliska (łaty trzymają się tkaniny). */
  garments: { mesh: Mesh; near: BufferGeometry; far: BufferGeometry }[];
  detailed?: boolean;
  /** Na dystans: jedna scalona siatka stroju zamiast osobnych części. */
  farBody?: { mesh: SkinnedMesh; parts: Mesh[] };
  musician?: HubMusician;
  typist?: HubTypist | null;
  rifle?: HubRifle | null;
  /** Rozmawia w tej klatce: odrywa ręce od klawiatury. */
  speaking?: boolean;
  /** Wygładzone pochylenie głowy do gracza (rad, dodatnie = w górę). */
  pitch: number;
  skins: SkinnedMesh[];
  /** Świecące drobiazgi stroju, które z daleka mają mniej niż piksel. */
  glints: Mesh[];
  marker: Mesh;
  /** Materiały na wyłączność NPC (geometrie i materiały wspólne są w HubNpcs). */
  owned: Material[];
}

const frustum = new Frustum();
const frustumMatrix = new Matrix4();
const cullSphere = new Sphere();

function npcInFrustum(
  frustum: Frustum,
  view: NpcView,
  t: Tuning['hub'],
): boolean {
  const scale = view.root.scale.y;
  cullSphere.center.set(
    view.root.position.x,
    view.root.position.y + (view.def.lying ? 0 : t.npcBoundsCenterM * scale),
    view.root.position.z,
  );
  // Leżący ma korzeń przy stopach, więc sfera sięga po głowę.
  cullSphere.radius =
    (t.npcBoundsRadiusM + (view.def.lying ? t.npcBoundsCenterM : 0)) * scale +
    t.npcCullMarginM;
  return frustum.intersectsSphere(cullSphere);
}

const yawAxis = new Vector3(0, 1, 0);
const parentWorld = new Quaternion();
const delta = new Quaternion();

const facing = new Vector3();
const headWorld = new Vector3();
const pitchAxis = new Vector3();

/** Obraca kość o `angle` wokół osi świata (niezależnie od orientacji lokalnych osi kości). */
function turnBone(bone: Object3D, axis: Vector3, angle: number): void {
  const parent = bone.parent;
  if (!parent || angle === 0) return;
  parent.getWorldQuaternion(parentWorld);
  delta.setFromAxisAngle(axis, angle);
  // lokalnie: inv(parentWorld) * delta * parentWorld * rotacja
  bone.quaternion
    .premultiply(parentWorld)
    .premultiply(delta)
    .premultiply(parentWorld.invert())
    .normalize();
  bone.updateMatrixWorld(true);
}

/**
 * Postacie kryjówki: cywil `npc_civilian.glb` na szkielecie UAL (skórowane warianty stroju wybierane
 * przez `look`, rekwizyty na kościach), animacje z `npc_anims.glb`. Wierzchnia warstwa w odcieniu NPC
 * ze słabą poświatą krawędzi w akcencie z palety neonów. Obrót głowy i tułowia: `updateNpcLook`.
 */
export class HubNpcs {
  readonly root = new Group();
  private readonly views: NpcView[] = [];
  private readonly geometries = new Map<string, BufferGeometry>();
  private serving?: AnimationAction;
  /** Zakończone klipy podawania do zwolnienia po crossfadzie z powrotem do animacji bazowej. */
  private readonly retiring: {
    mixer: AnimationMixer;
    action: AnimationAction;
    leftS: number;
  }[] = [];
  /** Materiały wspólne dla wszystkich NPC (skóra, buty, koszule, spodnie, rekwizyty), klucz: kolor. */
  private readonly shared = new Map<string, MeshToonMaterial>();
  private farMaterial?: MeshToonMaterial;
  private readonly rifles = new Map<string, HubRifleModel | null>();
  private readonly lowRifles = new Map<string, BufferGeometry>();
  private rifleMaterials?: HubRifleMaterials;
  private disposed = false;
  private readonly position = { x: 0, y: 0, z: 0 };
  private readonly rootPosition = { x: 0, y: 0, z: 0 };
  private readonly markerGeometry = new OctahedronGeometry(0.5);
  private readonly markerMaterial = new MeshBasicMaterial({
    color: new Color(MARKER_COLOR),
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    fog: false,
  });
  private time = 0;
  private alpha = 1;
  private readonly eye = { x: 0, y: 0, z: 0 };

  constructor(
    states: readonly NpcRuntime[],
    private readonly tuning: Tuning,
    lookFor?: (id: string) => ObjectiveNpcLook | undefined,
  ) {
    this.markerMaterial.color.multiplyScalar(tuning.hub.markerGlow);
    // Biel jest za mało nasycona dla heurystyki bloomu, a kontur rysowałby wokół znacznika ciemną obwódkę.
    this.markerMaterial.userData.bloom = true;
    states.forEach((state, index) => {
      const def = state.def;
      const look: ObjectiveNpcLook = { ...def.look, ...lookFor?.(def.id) };
      const root = new Group();
      root.name = `npc:${def.id}`;
      const baseYaw = (def.rotationDeg * Math.PI) / 180;
      root.position.copy(npcRootPosition(def));
      root.rotation.y = baseYaw;
      if (def.bedRest) root.rotation.set(-Math.PI * 0.4, baseYaw, 0, 'YXZ');
      if (def.lying) {
        root.rotation.set(-Math.PI / 2, baseYaw, 0, 'YXZ');
        this.addBlanket(def, baseYaw);
      }
      const scale = def.scale ?? 1;
      const girth = look.girth ?? 1;
      root.scale.set(scale * girth, scale, scale * girth);
      // Postać w niewidocznej sali: kilkadziesiąt kości nie musi co klatkę liczyć macierzy.
      root.updateMatrixWorld = (force) => {
        if (root.visible) Group.prototype.updateMatrixWorld.call(root, force);
      };
      this.root.add(root);
      const marker = new Mesh(this.markerGeometry, this.markerMaterial);
      marker.name = `npcMarker:${def.id}`;
      marker.visible = false;
      marker.userData.noOutline = true;
      marker.position.y =
        tuning.hub.markerHeightM -
        (isSeated(def)
          ? tuning.hub.markerSeatedDropM
          : def.animation && LOW_POSES.includes(def.animation)
            ? tuning.hub.markerLowDropM
            : 0);
      root.add(marker);
      this.views.push({
        marker,
        def,
        look,
        root,
        state,
        actions: new Map(),
        resumeWeight: 0,
        resumeTime: 0,
        twist: 0,
        corrections: [],
        animDt: 0,
        pitch: 0,
        garments: [],
        visible: true,
        posed: true,
        refresh: () => root.updateMatrixWorld(true),
        animFrames:
          index % Math.max(1, Math.round(tuning.hub.npcAnimFarFrames)),
        material: this.material(
          def.accent,
          look.shade ?? index % 5,
          look.colors?.outer,
        ),
        accent: this.accentMaterial(def.accent),
        skins: [],
        glints: [],
        owned: [],
      });
    });
  }

  /** Koc kładzie się na posłaniu, nie na szkielecie: śpiący oddycha pod spodem. */
  private addBlanket(def: HubNpcDef, yaw: number): void {
    const phase = hash(`${def.id}:blanket`);
    const colors = this.tuning.hub.npcBlanketColors;
    const geometry = createBlanketGeometry(phase);
    this.geometries.set(`blanket:${def.id}`, geometry);
    const mesh = new Mesh(
      geometry,
      this.cloth(colors[Math.floor(phase * colors.length)]!),
    );
    mesh.name = `npcBlanket:${def.id}`;
    mesh.position.set(def.position.x, def.position.y ?? 0, def.position.z);
    mesh.rotation.y = yaw;
    const scale = def.scale ?? 1;
    mesh.scale.set(1, scale, scale);
    this.root.add(mesh);
  }

  private geometry(shape: HeadwearShape): BufferGeometry {
    const key =
      shape === 'hair_bob'
        ? shape
        : `${shape.type}:${JSON.stringify(shape.parameters)}`;
    const shared = this.geometries.get(key);
    if (shared) {
      if (shape !== 'hair_bob') shape.dispose();
      return shared;
    }
    const geometry = shape === 'hair_bob' ? createBobGeometry() : shape;
    this.geometries.set(key, geometry);
    return geometry;
  }

  private accentMaterial(accent: NpcAccent): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color: new Color(ACCENT_COLORS[accent]),
      toneMapped: false,
    });
    material.userData.bloom = true;
    return material;
  }

  /** Wspólny materiał tkaniny/rekwizytu w danym kolorze (dwustronny: otwarte rękawy i brzegi). */
  /** `own`: kolor stroju osoby, który ma przetrwać kolorowe światło (jak skóra). */
  private cloth(color: string, own = false): MeshToonMaterial {
    const key = own ? `own:${color}` : color;
    let material = this.shared.get(key);
    if (!material) {
      material = new MeshToonMaterial({
        color: new Color(color),
        gradientMap,
        side: DoubleSide,
      });
      if (own) keepHue(material);
      this.shared.set(key, material);
    }
    return material;
  }

  /** Skóra dłoni w odcieniu twarzy, z tym samym wyrównaniem barwy światła. */
  private skin(color: string): MeshToonMaterial {
    const key = `skin:${color}`;
    let material = this.shared.get(key);
    if (!material) {
      material = new MeshToonMaterial({ color: new Color(color), gradientMap });
      keepHue(material);
      this.shared.set(key, material);
    }
    return material;
  }

  /** Materiał części stroju po nazwie materiału z Blendera. */
  private partMaterial(view: NpcView, name: string): Material {
    const t = this.tuning.hub;
    const pick = (colors: readonly string[], salt: string): string =>
      colors[Math.floor(hash(`${view.def.id}${salt}`) * colors.length)]!;
    switch (name) {
      case 'mat_npc_outer':
        return view.material;
      case 'mat_npc_accent':
        return view.accent;
      case 'mat_npc_shirt':
        return this.cloth(
          view.look.colors?.shirt ?? pick(t.npcShirtColors, ':shirt'),
          view.look.colors?.shirt !== undefined,
        );
      case 'mat_npc_pants':
        return this.cloth(
          view.look.colors?.pants ?? pick(t.npcPantsColors, ':pants'),
          view.look.colors?.pants !== undefined,
        );
      case 'mat_npc_boots':
        return this.cloth(t.npcBootsColor);
      case 'mat_npc_skin':
        return this.cloth(t.npcSkinColor);
      case 'mat_npc_metal':
        return this.cloth(t.npcMetalColor);
      default:
        return this.cloth(t.npcGearColor);
    }
  }

  private material(
    accent: NpcAccent,
    index: number,
    own?: string,
  ): MeshToonMaterial {
    const material = new MeshToonMaterial({
      color: new Color(own ?? BODY_COLORS[index % BODY_COLORS.length]!),
      gradientMap,
      side: DoubleSide,
    });
    const rim = { value: new Color(ACCENT_COLORS[accent]) };
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.npcRimColor = rim;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 npcRimColor;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += npcRimColor * ${RIM_STRENGTH.toFixed(2)} * pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), ${RIM_POWER.toFixed(2)});`,
        );
      if (own)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `${KEEP_HUE_GLSL}\n#include <opaque_fragment>`,
        );
    };
    material.customProgramCacheKey = () =>
      `npcRim_${accent}${own ? '_own' : ''}`;
    return material;
  }

  /** Wczytuje model i klipy; bez modelu NPC zostają bez widoku (collider i dialog działają). */
  async load(): Promise<void> {
    const [template, clips, residents] = await Promise.all([
      loadBody(),
      loadClips(),
      loadResidents(this.views.map(({ def }) => def.id)),
      this.loadRifles(),
    ]);
    if (this.disposed || !template) return;
    const moves = withoutStaticPositions(clips);
    for (const view of this.views) {
      const instance = clone(template);
      const { physique, colors } = view.look;
      const t = this.tuning.hub;
      const bodyMeshes: Mesh[] = [];
      instance.traverse((node) => {
        if (node instanceof Mesh) bodyMeshes.push(node);
      });
      const face =
        residents &&
        attachResident(
          residents,
          instance,
          view.def.look?.face ?? view.def.id,
          view.accent,
          {
            girth: view.look.girth ?? 1,
            headScale:
              (view.def.scale ?? 1) < t.npcChildScale ? t.npcChildHead : 1,
            phase: hash(`${view.def.id}:blink`),
            asleep: view.def.bedRest === true || view.def.asleep === true,
          },
        );
      if (face) view.face = face;
      // Kaptur manekina nie pasuje do własnej fryzury mieszkańca.
      const parts = npcOutfit(view.def, view.look).filter(
        (part) => !face || part !== 'head_hood',
      );
      const unused: Object3D[] = [];
      const farParts: FarPart[] = [];
      const rigid: (() => void)[] = [];
      for (const node of bodyMeshes) {
        // Świecący pas na piersi to mundur manekina; mieszkaniec ma własne detale.
        const uniform = face && UNIFORM_TRIM.test(node.name);
        if (uniform || !inOutfit(node.name, parts)) {
          unused.push(node);
          continue;
        }
        const name = (node.material as Material).name;
        node.material =
          face && name === 'mat_npc_skin'
            ? this.skin(face.skin)
            : this.partMaterial(view, name);
        if (name === 'mat_npc_accent') node.userData.noOutline = true;
        const addFar = (): void => {
          if (!face || name === 'mat_npc_accent') return;
          const outer = node.material === view.material;
          farParts.push({
            mesh: node,
            color: (node.material as MeshToonMaterial).color,
            ...(outer && { rim: view.accent.color }),
            keepHue:
              name === 'mat_npc_skin' ||
              (outer && colors?.outer !== undefined) ||
              (name === 'mat_npc_shirt' && colors?.shirt !== undefined) ||
              (name === 'mat_npc_pants' && colors?.pants !== undefined),
          });
        };
        if (!(node instanceof SkinnedMesh)) {
          rigid.push(addFar);
        } else {
          node.frustumCulled = true;
          node.boundingSphere = new Sphere(
            new Vector3(0, this.tuning.hub.npcBoundsCenterM, 0),
            this.tuning.hub.npcBoundsRadiusM,
          );
          view.skins.push(node);
          if (face && node.name.startsWith('civ_skin'))
            node.geometry = shapeGeometry(withoutHead(node), physique);
          else if (face && WORN_PARTS.test(node.name)) {
            const near = subdivided(subdivided(node.geometry));
            node.geometry = shapeGeometry(node.geometry, physique);
            view.garments.push({
              mesh: node,
              near: shapeGeometry(near, physique),
              far: node.geometry,
            });
          }
          addFar();
        }
      }
      for (const node of unused) node.removeFromParent();
      // Skórowane części stroju dzielą jeden szkielet: jedna aktualizacja macierzy kości na NPC.
      const [first, ...rest] = view.skins;
      if (first)
        for (const skin of rest) skin.bind(first.skeleton, skin.bindMatrix);
      view.skins.length = Math.min(view.skins.length, 1);
      if (first && face && residents) {
        const wear = (part: typeof WEAR_PART | typeof GARB_PART): Mesh[] =>
          attachWear(
            residents,
            first,
            view.def.id,
            part,
            view.accent,
            physique,
          );
        face.near.push(...wear(WEAR_PART));
        // Peleryny i kołnierze przebijałyby koc śpiącego.
        if (!view.def.lying)
          for (const mesh of wear(GARB_PART)) this.addPainted(mesh, farParts);
      }
      // Skórowana część musi być pierwsza: jej szkielet niesie całą scaloną postać.
      for (const add of rigid) add();
      const farHead: FarPart[] = [];
      face?.far?.traverse((node) => {
        if (node instanceof Mesh) this.addPainted(node, farHead);
      });
      this.farMaterial ??= createFarMaterial(RIM_STRENGTH, RIM_POWER);
      const merged = mergeFarBody([...farParts, ...farHead], this.farMaterial);
      if (merged) {
        merged.visible = false;
        for (const { mesh } of farHead) mesh.removeFromParent();
        view.farBody = {
          mesh: merged,
          parts: farParts.map(({ mesh }) => mesh),
        };
      }
      shapeSkeleton(instance, physique);
      const { activity } = view.state;
      const neutral =
        activity &&
        moves.find(
          (clip) =>
            clip.name === (activity.seated ? 'Sitting_Idle_Loop' : 'Idle_Loop'),
        );
      const baked =
        activity && neutral && bakeNpcActivity(instance, neutral, activity);
      view.activity = baked?.name;
      view.root.add(instance);
      if (first) this.sleepOffscreen(view, first.skeleton);
      view.head = instance.getObjectByName('DEF-head');
      if (view.def.lying) {
        view.tucked = TUCKED_BONES.flatMap(
          (name) => instance.getObjectByName(name) ?? [],
        );
        view.legs = LEG_BONES.flatMap((name) => {
          const bone = instance.getObjectByName(name);
          return bone ? [{ bone, rest: bone.quaternion.clone() }] : [];
        });
      }
      view.chest = instance.getObjectByName('DEF-spine003');
      if (view.head && !face) this.dress(view, view.head);
      view.neck = instance.getObjectByName('DEF-neck');
      if (
        !view.def.route &&
        !view.def.lying &&
        !view.def.bedRest &&
        !view.def.asleep
      )
        view.spine = instance.getObjectByName('DEF-spine001');
      for (const bone of [view.spine, view.neck, view.head])
        if (bone)
          view.corrections.push({ bone, rotation: bone.quaternion.clone() });
      if (view.def.typing)
        view.typist = HubTypist.attach(view.root, hash(view.def.id), t);
      const rifle = view.def.rifle && this.rifles.get(view.def.rifle);
      if (rifle) {
        this.rifleMaterials ??= hubRifleMaterials();
        view.rifle = HubRifle.attach(
          view.root,
          rifle,
          this.rifleMaterials,
          t,
          physique?.arms,
        );
        const far = this.lowRifle(view.def.rifle!, rifle.geometry);
        view.root.traverse((node) => {
          if (node instanceof Mesh && node.geometry === rifle.geometry)
            view.garments.push({ mesh: node, near: rifle.geometry, far });
        });
      }
      view.root.traverse((node) => {
        if (
          !(node instanceof Mesh) ||
          node === view.marker ||
          !(node.material instanceof MeshBasicMaterial)
        )
          return;
        const geometry = node.geometry as BufferGeometry;
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        if (geometry.boundingSphere!.radius < t.npcGlintSizeM / 2)
          view.glints.push(node);
      });
      const mixer = new AnimationMixer(instance);
      const phase = hash(view.def.id);
      const rate = 0.92 + hash(`${view.def.id}!`) * 0.16;
      for (const clip of baked ? [...moves, baked] : moves) {
        const action = mixer.clipAction(clip);
        action.setLoop(LoopRepeat, Infinity);
        action.time = phase * clip.duration;
        action.setEffectiveTimeScale(rate);
        if (
          view.def.route &&
          clip.name === (view.def.route.moveAnimation ?? 'Walk_Loop') &&
          (clip.name === 'Walk_Loop' || clip.name === 'Jog_Fwd_Loop')
        ) {
          view.stride = { action, phase, jog: clip.name === 'Jog_Fwd_Loop' };
        }
        view.actions.set(clip.name, action);
      }
      view.animation = view.activity ?? view.state.animation(false);
      view.action = view.actions.get(view.animation);
      view.action?.play();
      view.mixer = mixer;
    }
  }

  private lowRifle(name: string, source: BufferGeometry): BufferGeometry {
    let low = this.lowRifles.get(name);
    if (!low) {
      low = clusterGeometry(crowdGun(source, 0), this.tuning.hub.npcRifleCellM);
      this.lowRifles.set(name, low);
    }
    return low;
  }

  /** Jedna siatka na model broni, wspólna dla straży. */
  private async loadRifles(): Promise<void> {
    const names = new Set(this.views.flatMap(({ def }) => def.rifle ?? []));
    await Promise.all(
      [...names].map(async (name) =>
        this.rifles.set(name, await loadHubRifle(name)),
      ),
    );
  }

  /**
   * Postać poza kadrem nie przelicza macierzy kości, a widoczna robi to raz na klatkę: kolejne
   * przebiegi obrazu (obrys, poświata) dostają te same kości. Daleka postać, która w tej klatce ani nie
   * dostała nowej pozy, ani się nie przesunęła, też zostaje bez liczenia.
   */
  private sleepOffscreen(view: NpcView, skeleton: Skeleton): void {
    const { root } = view;
    let moved = true;
    const { position, quaternion } = root;
    const place = [NaN, 0, 0, 0, 0];
    view.refresh = () => {
      moved = true;
      Object3D.prototype.updateMatrixWorld.call(root, true);
    };
    // Three.js woła dzieci z `force` co klatkę (węzły nad postacią liczą się od nowa), więc o pominięciu
    // decyduje stan postaci, nie ta flaga.
    root.updateMatrixWorld = () => {
      if (view.mixer) {
        if (!view.visible) return;
        if (
          !view.posed &&
          !view.detailed &&
          place[0] === position.x &&
          place[1] === position.y &&
          place[2] === position.z &&
          place[3] === quaternion.y &&
          place[4] === quaternion.w
        )
          return;
      }
      view.posed = false;
      place[0] = position.x;
      place[1] = position.y;
      place[2] = position.z;
      place[3] = quaternion.y;
      place[4] = quaternion.w;
      view.refresh();
    };
    skeleton.update = () => {
      if (!moved) return;
      moved = false;
      Skeleton.prototype.update.call(skeleton);
    };
  }

  /** Część z Blendera malowana kolorami wierzchołków; świecące detale zostają osobno (bloom). */
  private addPainted(mesh: Mesh, parts: FarPart[]): void {
    const material = mesh.material as MeshToonMaterial;
    if (material.vertexColors)
      parts.push({ mesh, color: material.color, keepHue: true });
  }

  /**
   * Niebojowe akcesoria na głowie (czapka, gogle, okulary, słuchawki) w osi lokalnej kości:
   * +Y w górę, +Z do przodu; głowa ma środek w y ≈ 0,1 m i promień ≈ 0,1 m. Kaptur jest częścią
   * `npc_civilian.glb` (`head_hood`).
   */
  private dress(view: NpcView, head: Object3D): void {
    const headwear = view.look.headwear ?? view.def.id;
    const accent = view.accent;
    const cloth = new MeshToonMaterial({
      color: new Color('#262b36'),
      gradientMap,
    });
    view.owned.push(cloth);
    const add = (
      geometry: HeadwearShape,
      material: Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      rz = 0,
    ): void => {
      const mesh = new Mesh(this.geometry(geometry), material);
      mesh.name = `headwear:${headwear}`;
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, 0, rz);
      mesh.userData.noOutline = true;
      head.add(mesh);
    };
    const cap = (stripe: boolean): void => {
      add(
        new SphereGeometry(0.112, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        cloth,
        0,
        0.115,
        -0.004,
      );
      add(new BoxGeometry(0.17, 0.012, 0.085), cloth, 0, 0.122, 0.105);
      if (stripe)
        add(new BoxGeometry(0.1, 0.012, 0.004), accent, 0, 0.133, 0.15);
    };
    switch (headwear) {
      case 'hair_bob':
        cloth.color.set('#322219');
        cloth.side = DoubleSide;
        add('hair_bob', cloth, 0, 0, 0);
        break;
      case 'mira':
        add(
          new CylinderGeometry(0.11, 0.11, 0.03, 14, 1, true),
          cloth,
          0,
          0.155,
          0,
        );
        add(new BoxGeometry(0.11, 0.014, 0.004), accent, 0, 0.155, 0.111);
        break;
      case 'wolan':
      case 'goggles':
        add(
          new CylinderGeometry(0.112, 0.112, 0.02, 14, 1, true),
          cloth,
          0,
          0.106,
          0,
        );
        for (const side of [-1, 1])
          add(
            new CylinderGeometry(0.024, 0.024, 0.014, 10),
            accent,
            side * 0.042,
            0.106,
            0.108,
            Math.PI / 2,
          );
        add(new BoxGeometry(0.02, 0.008, 0.008), accent, 0, 0.108, 0.112);
        break;
      case 'szron':
      case 'cap_stripe':
        cap(true);
        break;
      case 'bajt':
      case 'headphones':
        add(
          new TorusGeometry(0.112, 0.01, 6, 18, Math.PI),
          cloth,
          0,
          0.1,
          0,
          0,
          0,
        );
        for (const side of [-1, 1])
          add(
            new CylinderGeometry(0.036, 0.036, 0.03, 12),
            accent,
            side * 0.112,
            0.1,
            0,
            0,
            Math.PI / 2,
          );
        break;
      case 'tomasz':
      case 'cap':
        cap(false);
        if (headwear === 'tomasz')
          add(new BoxGeometry(0.17, 0.03, 0.02), accent, 0, 0.07, 0.108);
        break;
      case 'beanie':
        add(
          new SphereGeometry(0.116, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          cloth,
          0,
          0.12,
          -0.004,
        );
        add(
          new CylinderGeometry(0.117, 0.117, 0.035, 14),
          cloth,
          0,
          0.125,
          -0.004,
        );
        add(new BoxGeometry(0.045, 0.02, 0.006), accent, 0.04, 0.13, 0.108);
        break;
      case 'glasses':
        for (const side of [-1, 1]) {
          add(
            new TorusGeometry(0.033, 0.006, 6, 12),
            accent,
            side * 0.04,
            0.11,
            0.108,
          );
          add(
            new BoxGeometry(0.007, 0.007, 0.1),
            cloth,
            side * 0.078,
            0.11,
            0.06,
          );
        }
        add(new BoxGeometry(0.02, 0.008, 0.008), cloth, 0, 0.11, 0.108);
        break;
      case 'bandana':
        add(
          new CylinderGeometry(0.113, 0.113, 0.042, 14, 1, true),
          cloth,
          0,
          0.155,
          0,
        );
        add(new BoxGeometry(0.12, 0.018, 0.008), accent, 0, 0.155, 0.11);
        add(
          new BoxGeometry(0.045, 0.09, 0.025),
          cloth,
          0.075,
          0.11,
          -0.1,
          0,
          0.3,
        );
        break;
    }
  }

  get helaHead() {
    return this.views.find(({ def }) => def.id === soup.npc)?.head;
  }

  shotObstacles(focus: Vector3): ShotSphere[] {
    const result: ShotSphere[] = [];
    for (const view of this.views) {
      if (view.root.position.distanceToSquared(focus) > 25) continue;
      for (const bone of [view.head, view.chest]) {
        if (bone)
          result.push({
            owner: view.def.id,
            center: bone.getWorldPosition(new Vector3()),
            radius: this.tuning.hub.cutaway.npcSphereM * view.root.scale.x,
          });
      }
    }
    return result;
  }

  get servingHand() {
    return (
      this.serving &&
      this.views
        .find(({ def }) => def.id === soup.npc)
        ?.root.getObjectByName('DEF-handL')
    );
  }

  private beginServing(): void {
    if (this.serving) return;
    const view = this.views.find(({ def }) => def.id === soup.npc);
    const clip = view?.actions.get(soup.clip)?.getClip();
    if (!view?.mixer || !clip) return;
    // Osobna akcja, bo ten sam klip jest też wykorzystywany w pętli bezczynności.
    const action = view.mixer.clipAction(clip.clone());
    // Czas klipu ustawia symulacja (`step`), mixer go nie przesuwa.
    action.paused = true;
    action.clampWhenFinished = true;
    this.serving = action.setLoop(LoopOnce, 1).play();
    view.action?.crossFadeTo(action, this.tuning.hub.npcAnimFadeS, false);
    view.action = action;
  }

  /** Daje mieszkańcowi gitarę; `null`, gdy go nie ma albo nie ma modelu. */
  async giveGuitar(id: string, song: ConcertSong): Promise<HubMusician | null> {
    const view = this.views.find(({ def }) => def.id === id);
    const guitar = view?.mixer && (await cloneCityModel('kz_acoustic'));
    if (!view || !guitar) return null;
    const musician = HubMusician.attach(
      view.root,
      guitar,
      song,
      this.tuning.hub,
    );
    if (musician) view.musician = musician;
    return musician;
  }

  faceCounter(active: boolean): void {
    const hela = this.views.find(({ def }) => def.id === soup.npc);
    if (hela) hela.state.faceBase = active;
  }

  /** Interpolacja stanu symulacji i kosmetyczne mixery. Bez alokacji w pętli widoków. */
  render(
    alpha: number,
    dt: number,
    camera: Vec3,
    speaker: string | null,
    pending: ((id: string) => boolean) | null = null,
    gesture: number | null = null,
  ): void {
    const t = this.tuning.hub;
    this.time += dt;
    this.alpha = alpha;
    this.eye.x = camera.x;
    this.eye.y = camera.y;
    this.eye.z = camera.z;
    this.releaseRetired(dt);
    if (gesture !== null) this.beginServing();
    const pulse =
      1 +
      Math.sin(this.time * t.markerPulseHz * Math.PI * 2) * t.markerPulseAmp;
    this.markerMaterial.opacity = Math.min(1, 0.75 + (pulse - 1) * 1.4);
    for (const view of this.views) {
      const state = view.state;
      const showMarker =
        pending !== null && speaker !== view.def.id && pending(view.def.id);
      view.marker.visible = showMarker;
      if (showMarker) {
        const s = t.markerSizeM * pulse;
        view.marker.scale.set(
          s * t.markerWidthRatio,
          s,
          s * t.markerWidthRatio,
        );
      }
      const serving = view.def.id === soup.npc && this.serving;
      const yaw =
        state.previousBodyYaw +
        wrapAngle(state.look.bodyYaw - state.previousBodyYaw) * alpha;
      this.position.x =
        state.previousPosition.x +
        (state.position.x - state.previousPosition.x) * alpha;
      this.position.y =
        state.previousPosition.y +
        (state.position.y - state.previousPosition.y) * alpha;
      this.position.z =
        state.previousPosition.z +
        (state.position.z - state.previousPosition.z) * alpha;
      // Na stołku i przy niewielkim skręcie stojącego pracuje kręgosłup, nie podeszwy.
      if (view.spine)
        view.twist = MathUtils.clamp(
          wrapAngle(yaw - state.baseYaw),
          -t.npcSeatedBodyMaxRad,
          t.npcSeatedBodyMaxRad,
        );
      view.root.rotation.y = yaw - view.twist;
      npcRootPosition(
        view.def,
        view.root.rotation.y,
        this.position,
        this.rootPosition,
      );
      view.root.position.copy(this.rootPosition);
      view.speaking = speaker === view.def.id;
      const animation =
        view.activity && !view.speaking && !state.controlled
          ? view.activity
          : state.animation(view.speaking);
      if (serving) {
        if (gesture === null && view.mixer) {
          // Klip skończony: akcja zostaje w `view.action`, by crossfade wrócił do animacji bazowej.
          this.retiring.push({
            mixer: view.mixer,
            action: serving,
            leftS: t.npcAnimFadeS,
          });
          this.serving = undefined;
          view.animation = undefined;
        } else if (gesture !== null)
          serving.time = gesture * serving.getClip().duration;
      }
      if (!this.serving || view.def.id !== soup.npc) {
        const action = view.actions.get(animation);
        if (action && animation !== view.animation) {
          this.transition(view, action);
          view.action = action;
          view.animation = animation;
        }
      }
      if (!view.mixer) continue;
      view.animDt += dt;
      view.animFrames++;
      const distance = Math.hypot(
        camera.x - this.position.x,
        camera.y - this.position.y,
        camera.z - this.position.z,
      );
      const near = distance <= t.npcAnimFarM;
      this.setDetail(view, distance);
      if (
        !npcAnimDue(
          near,
          view.visible,
          view.animFrames,
          t.npcAnimFarFrames,
          t.npcAnimHiddenFrames,
        )
      )
        continue;
      this.pose(view);
      if (view.face && state.awake) view.face.asleep = false;
      if (view.face && view.detailed)
        animateFace(view.face, this.time, speaker === view.def.id, t);
    }
  }

  /** Przerwane przenikanie startuje z faktycznych wag. Nie zerujemy fazy po rozmowie. */
  private transition(view: NpcView, action: AnimationAction): void {
    const fade = this.tuning.hub.npcAnimFadeS;
    view.resumeWeight = action.isScheduled() ? action.getEffectiveWeight() : 0;
    view.resumeTime = view.mixer!.time;
    for (const other of view.actions.values()) {
      if (other === action || !other.isScheduled() || !other.enabled) continue;
      other.setEffectiveWeight(other.getEffectiveWeight());
      if (other !== view.action) other.fadeOut(fade);
    }
    action.enabled = true;
    action.setEffectiveWeight(1).play();
    view.action?.crossFadeTo(action, fade, false);
  }

  /** Pełna twarz i detale stroju tylko z bliska; margines zapobiega migotaniu na granicy. */
  private setDetail(view: NpcView, distance: number): void {
    const t = this.tuning.hub;
    const [first] = view.glints;
    if (first) {
      const shown =
        distance <= t.npcGlintM + (first.visible ? t.npcDetailMarginM : 0);
      if (shown !== first.visible)
        for (const glint of view.glints) glint.visible = shown;
    }
    if (!view.face) return;
    const limit = view.detailed
      ? t.npcDetailM + t.npcDetailMarginM
      : t.npcDetailM;
    const detailed = distance <= limit;
    if (detailed === view.detailed) return;
    view.detailed = detailed;
    view.root.userData.noMirror = !detailed;
    showDetail(view.face, detailed);
    for (const { mesh, near, far } of view.garments)
      mesh.geometry = detailed ? near : far;
    if (!view.farBody) return;
    view.farBody.mesh.visible = !detailed;
    for (const part of view.farBody.parts) part.visible = detailed;
  }

  private releaseRetired(dt: number): void {
    for (let i = this.retiring.length - 1; i >= 0; i--) {
      const entry = this.retiring[i]!;
      entry.leftS -= dt;
      if (entry.leftS > 0) continue;
      const clip = entry.action.getClip();
      entry.mixer.uncacheAction(clip);
      entry.mixer.uncacheClip(clip);
      this.retiring.splice(i, 1);
    }
  }

  /**
   * Test kadru NPC po ustawieniu kamery w bieżącej klatce. NPC wracający do kadru z zaległym dt
   * dostaje od razu aktualną pozę, więc po powrocie nie ma skoku animacji.
   */
  cull(
    camera: Camera,
    hidden: (point: { x: number; z: number }) => boolean = () => false,
  ): void {
    const t = this.tuning.hub;
    frustumMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    frustum.setFromProjectionMatrix(frustumMatrix);
    for (const view of this.views) {
      view.root.visible = !hidden(view.root.position);
      const visible = view.root.visible && npcInFrustum(frustum, view, t);
      if (visible && !view.visible && view.mixer && view.animDt > 0)
        this.pose(view);
      view.visible = visible;
    }
  }

  private pose(view: NpcView): void {
    const state = view.state;
    const alpha = this.alpha;
    const dt = view.animDt;
    for (const { bone, rotation } of view.corrections)
      bone.quaternion.copy(rotation);
    if (view.resumeWeight > 0 && view.action) {
      const u = Math.min(
        1,
        (view.mixer!.time + dt - view.resumeTime) /
          this.tuning.hub.npcAnimFadeS,
      );
      view.action.setEffectiveWeight(MathUtils.lerp(view.resumeWeight, 1, u));
      if (u >= 1) view.resumeWeight = 0;
    }
    const stride = view.stride;
    if (stride && view.action === stride.action) {
      const t = this.tuning.hub;
      const cycle =
        (stride.jog ? t.npcJogCycleM : t.npcWalkCycleM) * view.root.scale.z;
      const travel = MathUtils.lerp(
        state.previousTravelM,
        state.travelM,
        alpha,
      );
      const action = stride.action;
      action.paused = !state.controlled;
      if (!state.controlled)
        action.time =
          ((stride.phase + travel / cycle) % 1) * action.getClip().duration;
    }
    view.mixer!.update(dt);
    for (const { bone, rotation } of view.corrections)
      rotation.copy(bone.quaternion);
    if (view.twist) view.spine?.rotateY(view.twist);
    view.animDt = 0;
    view.animFrames = 0;
    view.posed = true;
    const headYaw =
      state.previousHeadYaw +
      (state.look.headYaw - state.previousHeadYaw) * alpha;
    view.refresh();
    if (view.def.asleep && !state.awake) {
      this.nod(view);
      for (const skin of view.skins) skin.skeleton.update();
      return;
    }
    if (view.neck) turnBone(view.neck, yawAxis, headYaw * NECK_SHARE);
    if (view.head) turnBone(view.head, yawAxis, headYaw * (1 - NECK_SHARE));
    this.lookUp(view, dt);
    view.musician?.pose(dt);
    view.typist?.pose(dt, !view.speaking);
    view.rifle?.pose(dt, view.speaking === true, state.route.moving);
    for (const skin of view.skins) skin.skeleton.update();
  }

  /** Śpiącemu na siedząco głowa opada na pierś, leżącemu przechyla się na bok. */
  private nod(view: NpcView): void {
    const { head, neck } = view;
    if (!head) return;
    const t = this.tuning.hub;
    const phase = hash(`${view.def.id}:nod`);
    const breath = Math.sin(this.time * t.npcSleepBreathHz * Math.PI * 2);
    if (view.def.lying) {
      for (const { bone, rest } of view.legs ?? []) bone.quaternion.copy(rest);
      for (const bone of view.tucked ?? []) bone.scale.setScalar(TUCKED_SCALE);
      view.refresh();
      facing.set(0, 1, 0).transformDirection(view.root.matrixWorld);
      turnBone(head, facing, (phase < 0.5 ? -1 : 1) * t.npcSleepTurnRad);
      return;
    }
    facing.set(0, 0, 1).transformDirection(view.root.matrixWorld);
    pitchAxis.set(-facing.z, 0, facing.x).normalize();
    const angle = -t.npcSleepNodRad * (0.9 + phase * 0.2 + breath * 0.06);
    if (neck) turnBone(neck, pitchAxis, angle * NECK_SHARE);
    turnBone(head, pitchAxis, angle * (1 - NECK_SHARE));
    turnBone(head, facing, (phase - 0.5) * t.npcSleepNodRad * 0.6);
  }

  /**
   * Pochylenie głowy do oczu gracza: siedzący i klęczący podnoszą wzrok, gdy ktoś stanie przed nimi.
   * Kosmetyka; kierunek w poziomie prowadzi symulacja (`updateNpcLook`).
   */
  private lookUp(view: NpcView, dt: number): void {
    const { head, neck } = view;
    if (!head) return;
    const t = this.tuning.hub;
    head.getWorldPosition(headWorld);
    facing.set(0, 0, 1).transformDirection(head.matrixWorld);
    const dx = this.eye.x - headWorld.x;
    const dz = this.eye.z - headWorld.z;
    const flat = Math.hypot(dx, dz);
    const forward = Math.hypot(facing.x, facing.z);
    let target = 0;
    if (flat > 0.05 && flat < t.npcTurnRangeM && forward > 0.05) {
      const aligned = (facing.x * dx + facing.z * dz) / (flat * forward);
      const rise = Math.atan2(
        this.eye.y - headWorld.y - t.npcEyeAboveHeadM * view.root.scale.y,
        flat,
      );
      target =
        MathUtils.clamp(
          rise - Math.atan2(facing.y, forward),
          -t.npcPitchMaxRad,
          t.npcPitchMaxRad,
        ) * MathUtils.smoothstep(aligned, 0.45, 0.85);
    }
    view.pitch = MathUtils.damp(view.pitch, target, t.npcPitchRate, dt);
    const pitch =
      view.pitch -
      MathUtils.lerp(view.state.previousNod, view.state.nod, this.alpha) *
        t.npcNodRad;
    if (Math.abs(pitch) < 0.002 || forward <= 0.05) return;
    pitchAxis.set(-facing.z, 0, facing.x).normalize();
    if (neck) turnBone(neck, pitchAxis, pitch * NECK_SHARE);
    turnBone(head, pitchAxis, pitch * (neck ? 1 - NECK_SHARE : 1));
  }

  /** Liczba NPC aktualnie w kadrze (debug). */
  get visibleCount(): number {
    return this.views.reduce((sum, view) => sum + (view.visible ? 1 : 0), 0);
  }

  /** Pozycje głów i kierunek tułowia (debug, portrety `tools/screens/hideoutPortraits.mjs`). */
  heads() {
    return this.views.map(({ def, state, head, activity, animation }) => ({
      id: def.id,
      activity: activity && activity === animation ? activity : null,
      nod: state.nod,
      yaw: state.look.bodyYaw,
      head: head?.getWorldPosition(new Vector3()).toArray() ?? [],
    }));
  }

  bodyYaw(id: string): number | undefined {
    return this.views.find((view) => view.def.id === id)?.state.look.bodyYaw;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const view of this.views) {
      view.mixer?.stopAllAction();
      view.mixer?.uncacheRoot(view.mixer.getRoot());
      for (const skin of view.skins) skin.skeleton.dispose();
      view.material.dispose();
      view.farBody?.mesh.geometry.dispose();
      view.rifle?.dispose();
      view.accent.dispose();
      for (const resource of view.owned) resource.dispose();
    }
    this.views.length = 0;
    for (const material of this.shared.values()) material.dispose();
    this.shared.clear();
    this.farMaterial?.dispose();
    for (const model of this.rifles.values()) model?.geometry.dispose();
    this.rifles.clear();
    for (const geometry of this.lowRifles.values()) geometry.dispose();
    this.lowRifles.clear();
    if (this.rifleMaterials)
      for (const material of Object.values({ ...this.rifleMaterials }))
        material.dispose();
    this.markerGeometry.dispose();
    this.markerMaterial.dispose();
    for (const geometry of this.geometries.values()) geometry.dispose();
    this.geometries.clear();
    this.root.removeFromParent();
    this.root.clear();
  }
}
