import {
  Box3,
  BoxGeometry,
  Euler,
  Group,
  Mesh,
  Quaternion,
  Vector3,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { ColliderDesc } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { CollisionGroup, interactionGroups } from '../physics';
import { cloneCityModel, isCityModelFile } from '../render/cityModels';
import { getMaterial } from '../render/materials';
import { cloneRoomModel } from './roomModels';

/** Modele dla bloków układu; 'wall' to rozciągnięta bryła świata (bez modelu). */
export const MODEL_FILES: Record<string, string> = {
  wall_segment: 'wall_segment',
  pillar: 'pillar',
  cover_low: 'cover_low',
  crate: 'crate',
  crate_small: 'crate_small',
};

/**
 * Proste bryły rozciągane do kolizji bloku (docs/assets.md, „Montaż bloków”).
 * Rekwizyty `city_*` i skrzynie zachowują proporcje i skalę 1.
 */
const STRETCH_MODELS = new Set(['pillar', 'cover_low', 'wall_segment']);
/**
 * Ustawia model bloku: początek układu modelu (spód, środek podstawy) w środku
 * spodu bloku. Model rozciągliwy dostaje skalę niejednorodną tak, by jego
 * bounding box był równy `size`, a spód i środek bboxu pokryły się z blokiem.
 * Gdy dłuższy bok podstawy bloku leży w innej osi niż dłuższy bok modelu,
 * model obraca się o 90° wokół Y, żeby profil (np. korona osłony) nie był
 * ściskany wzdłuż długości.
 */
export function placeBlockModel(
  scene: Object3D,
  model: string,
  size: Vec3,
  position: Vec3,
): void {
  const base = new Vector3(position.x, position.y - size.y / 2, position.z);
  scene.position.copy(base);
  if (!STRETCH_MODELS.has(model)) return;
  scene.position.set(0, 0, 0);
  scene.rotation.set(0, 0, 0);
  scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene);
  if (bounds.isEmpty()) {
    scene.position.copy(base);
    return;
  }
  const extent = bounds.getSize(new Vector3());
  const turn =
    extent.x !== extent.z &&
    size.x !== size.z &&
    extent.x > extent.z !== size.x > size.z;
  if (turn) scene.rotation.y = Math.PI / 2;
  // Skala działa w osiach modelu, przed obrotem.
  scene.scale.set(
    (turn ? size.z : size.x) / extent.x,
    size.y / extent.y,
    (turn ? size.x : size.z) / extent.z,
  );
  const centre = bounds.getCenter(new Vector3());
  const anchor = new Vector3(centre.x, bounds.min.y, centre.z)
    .multiply(scene.scale)
    .applyEuler(scene.rotation);
  scene.position.copy(base).sub(anchor);
}

export function blockQuaternion(rotation?: Vec3): Quaternion {
  return new Quaternion().setFromEuler(
    new Euler(rotation?.x, rotation?.y, rotation?.z),
  );
}

export function blockCollider(
  descriptors: typeof ColliderDesc,
  size: Vec3,
  position: Vec3,
  rotation: Quaternion,
  barrel = false,
): ColliderDesc {
  const desc = barrel
    ? descriptors.cylinder(size.y / 2, size.x / 2)
    : descriptors.cuboid(size.x / 2, size.y / 2, size.z / 2);
  return desc
    .setTranslation(position.x, position.y, position.z)
    .setRotation(rotation)
    .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff));
}

export function ceilingGroup(
  root: Object3D,
  blocks: readonly { ceiling?: boolean | undefined }[],
): Group {
  const ceilings = new Group();
  ceilings.name = 'room-ceilings';
  if (blocks.some((b) => b.ceiling)) root.add(ceilings);
  return ceilings;
}

interface BlockVisual {
  size: Vec3;
  position: Vec3;
  model?: string | undefined;
  rotation: Quaternion;
  modelYaw?: number | undefined;
  surface: Parameters<typeof getMaterial>[0];
  modelMaterial?: Parameters<typeof getMaterial>[0] | undefined;
}

export async function addBlockVisual(
  block: BlockVisual,
  blocks: Group,
  models: Group,
  geometries: Set<BufferGeometry>,
  loadModels: boolean,
  disposed: () => boolean,
): Promise<void> {
  const { size, position, model, rotation } = block;
  const geometry = new BoxGeometry(size.x, size.y, size.z);
  geometries.add(geometry);
  const fallback = new Mesh(geometry, getMaterial(block.surface));
  fallback.position.copy(position);
  fallback.quaternion.copy(rotation);
  blocks.add(fallback);
  if (!loadModels || !model) return;
  const city = isCityModelFile(model);
  const file = city ? model : MODEL_FILES[model];
  if (!file) return;
  const scene = city ? await cloneCityModel(file) : await cloneRoomModel(file);
  if (!scene || disposed()) return;
  const material = block.modelMaterial;
  if (!city && material)
    scene.traverse((node) => {
      if (node instanceof Mesh) node.material = getMaterial(material);
    });
  placeBlockModel(scene, file, size, position);
  if (block.modelYaw) scene.rotateY(block.modelYaw);
  const centre = fallback.position;
  scene.position.sub(centre).applyQuaternion(rotation).add(centre);
  scene.quaternion.premultiply(rotation);
  fallback.removeFromParent();
  models.add(scene);
}
