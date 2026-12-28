import {
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshToonMaterial,
  SkinnedMesh,
} from 'three';
import type { Object3D } from 'three';
import { tuning } from '../core/tuning';
import { shapeGeometry } from '../scenes/hubPhysique';
import type { Physique } from '../scenes/hubPhysique';
import {
  MAPS_PATH,
  WEAR_PART,
  animateFace,
  attachResident,
  attachWear,
  withoutHead,
} from '../scenes/hubResidents';
import type { ResidentFace } from '../scenes/hubResidents';
import { gradientMap } from './materials';
import { inOutfit, loadBody } from './npcAssets';
import { NpcSleep, mergeBodies, npcPaint } from './npcBody';

export const loadFaces = (): Promise<Object3D | null> => loadBody(MAPS_PATH);

/** Twarz i włosy manekina, które zastępuje własna głowa. */
const MANNEQUIN_HEAD = ['tv_face', 'tv_crop', 'tv_bun', 'head_hood'];
const accent = new MeshToonMaterial({
  color: '#ffae1a',
  emissive: '#ffae1a',
  emissiveIntensity: 0.7,
  gradientMap,
});
let dressed = 0;

/** Kobiety w `npc_mapy.glb`; sylwetka manekina jest męska. */
const WOMEN = new Set(['m02', 'm04', 'm06', 'm08', 'm10', 'm12']);
const WOMAN: Physique = {
  arms: 0.86,
  chest: 0.97,
  waist: 0.9,
  hips: 1.03,
  legs: 0.94,
  bust: 0.012,
};

const MAN: Physique = { arms: 0.9, chest: 0.98, waist: 0.96 };

/** Krój z `npc_mapy.glb` dla noszonego wierzchu; strój pod kamizelką lub fartuchem zostaje gładki. */
const TAILORING: Readonly<Record<string, string>> = {
  top_jacket: 's_jacket',
  top_coat: 's_coat',
  top_hoodie: 's_hoodie',
  top_shirt: 's_shirt',
};
/** Neutralna szarość `CLOTH` z `residents_mapy.py`: w grze staje się kolorem stroju. */
const CLOTH = new Color('#a5a5a5').r;

/** Szwy, mankiety i kieszenie w odcieniach koloru wierzchu; barwne części (skóra, guziki) bez zmian. */
function tailor(
  library: Object3D,
  skin: SkinnedMesh,
  tops: readonly SkinnedMesh[],
  physique: Physique,
): void {
  const top = tops.find((mesh) => mesh.name !== 'top_shirt') ?? tops[0];
  const cut = top && TAILORING[top.name];
  if (!cut) return;
  const { color } = top.material as MeshToonMaterial;
  for (const mesh of attachWear(
    library,
    skin,
    cut,
    WEAR_PART,
    accent,
    physique,
  )) {
    const geometry = mesh.geometry.clone();
    const from = geometry.getAttribute('color');
    const out = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) {
      const [r, g, b] = [from.getX(i), from.getY(i), from.getZ(i)];
      const cloth = Math.abs(r - g) < 1e-4 && Math.abs(g - b) < 1e-4;
      const k = r / CLOTH;
      out.set(
        cloth ? [color.r * k, color.g * k, color.b * k] : [r, g, b],
        i * 3,
      );
    }
    geometry.setAttribute('color', new Float32BufferAttribute(out, 3));
    mesh.geometry = geometry;
  }
}

/**
 * Człowiek na mapie: ubranie z danych i własna głowa złączone w jedną siatkę, z daleka uproszczoną.
 * Z bliska mruga i porusza ustami. Bez biblioteki głów zostaje złączony manekin.
 */
export class NpcFigure {
  readonly skins: SkinnedMesh[];
  readonly sleep: NpcSleep;
  private readonly face: ResidentFace | undefined;
  private readonly loose: Object3D[] = [];
  private detailed = false;

  private constructor(
    private readonly near: SkinnedMesh,
    private readonly far: SkinnedMesh | undefined,
    figure: Object3D,
    face?: ResidentFace,
  ) {
    this.skins = far ? [near, far] : [near];
    this.sleep = new NpcSleep(figure, near, ...(far ? [far] : []));
    if (!face || !far) return;
    this.face = face;
    for (const node of [face.lids, face.mouth, face.lip])
      if (node) this.loose.push(node);
    this.show(false);
    // Twarz z bliska ma własny shader; bez próbki w rozgrzewce kompilował się dopiero przy podejściu.
    for (const node of this.loose) node.userData.warmUpOnly = true;
  }

  /** `instance`: sklonowany model cywila tylko z noszonymi częściami. `null`: części nie da się złączyć. */
  static build(
    instance: Object3D,
    library: Object3D | null,
    id: string | undefined,
  ): NpcFigure | null {
    const face =
      library && id
        ? attachResident(library, instance, id, accent, {
            girth: 1,
            headScale: 1,
            phase: (dressed++ * 0.618) % 1,
            asleep: false,
          })
        : null;
    if (!face?.far) {
      const merged = mergeBodies(instance);
      return merged && new NpcFigure(merged.near, undefined, instance);
    }
    const physique = WOMEN.has(id!) ? WOMAN : MAN;
    const tops: SkinnedMesh[] = [];
    let skin: SkinnedMesh | undefined;
    let covered = false;
    const replaced: Object3D[] = [];
    let recolored: MeshToonMaterial | undefined;
    instance.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      if (inOutfit(node.name, MANNEQUIN_HEAD)) replaced.push(node);
      if (!(node instanceof SkinnedMesh)) return;
      if (node.name.startsWith('over_')) covered = true;
      if (node.name in TAILORING) tops.push(node);
      if (node.name.startsWith('civ_skin')) {
        skin = node;
        node.geometry = withoutHead(node);
        // Dłonie i szyja w kolorze skóry głowy.
        recolored = (node.material as MeshToonMaterial).clone();
        recolored.color.set(face.skin);
        node.material = recolored;
      }
      node.geometry = shapeGeometry(node.geometry, physique);
    });
    for (const node of replaced) node.removeFromParent();
    if (skin && library && !covered) tailor(library, skin, tops, physique);
    const loose = [face.lids, face.mouth, face.lip].flatMap((n) => n ?? []);
    for (const root of loose)
      root.traverse((node) => {
        if (node instanceof Mesh) node.material = npcPaint();
      });
    const merged = mergeBodies(instance, {
      near: face.near.filter((node) => !loose.includes(node)),
      far: face.far,
      loose,
    });
    recolored?.dispose();
    return merged && new NpcFigure(merged.near, merged.far, instance, face);
  }

  private show(detailed: boolean): void {
    this.detailed = detailed;
    this.near.visible = detailed;
    this.far!.visible = !detailed;
    for (const node of this.loose) node.visible = detailed;
  }

  /** Raz na klatkę: pełna twarz z bliska, mruganie i mowa. */
  animate(timeS: number, speaking: boolean, asleep: boolean): void {
    if (!this.face) return;
    const { npcDetailM, npcDetailMarginM } = tuning.hub;
    const limit = npcDetailM + (this.detailed ? 1 : -1) * npcDetailMarginM;
    const detailed = this.sleep.distance < limit;
    // Rozgrzewka chowa swoje próbki, więc liczy się też ich stan, nie tylko ostatnia decyzja.
    if (
      detailed !== this.detailed ||
      this.loose.some((node) => node.visible !== detailed)
    )
      this.show(detailed);
    if (!detailed) return;
    this.face.asleep = asleep;
    animateFace(this.face, timeS, speaking, tuning.hub);
  }

  /** Ragdoll może wyjechać poza stałą kulę postaci. */
  setCulled(culled: boolean): void {
    for (const skin of this.skins) skin.frustumCulled = culled;
  }

  dispose(): void {
    this.near.skeleton.dispose();
    for (const skin of this.skins) skin.geometry.dispose();
  }
}
