import { AdditiveBlending } from 'three';
import type { Material, Object3D } from 'three';
import { eachVisible } from './frameScene';

/**
 * Obiekty bez konturu nie trafiają do przebiegu normalnych/głębi:
 * - jawna flaga `userData.noOutline` (efekt, przezroczysty quad),
 * - automatycznie: przezroczyste materiały addytywne albo bez zapisu głębi (poświaty, stożki
 *   światła, halo) — gruby tusz stylu komiksowego rysowałby im twardą krawędź.
 * - materiał listowia (`userData.foliage`): tusz zalewałby drobne liście na czarno.
 */
const hidden: Object3D[] = [];

const restore = (): void => {
  for (const object of hidden) object.visible = true;
  hidden.length = 0;
};

const glowLike = (material: Material): boolean =>
  material.userData.foliage === true ||
  (material.transparent &&
    (material.blending === AdditiveBlending || !material.depthWrite));

/** Czy wśród widocznych obiektów jest listowie (ukrywane w przebiegu normalnych). */
export function hasFoliage(objects: readonly Object3D[]): boolean {
  let found = false;
  eachVisible(objects, (object) => {
    found ||=
      (object as { material?: Material }).material?.userData?.foliage === true;
  });
  return found;
}

export function skipsOutline(object: Object3D): boolean {
  if (object.userData.noOutline === true) return true;
  const material = (object as { material?: Material | Material[] }).material;
  if (!material) return false;
  return Array.isArray(material)
    ? material.length > 0 && material.every(glowLike)
    : glowLike(material);
}

/** `objects`: lista obiektów klatki; bez niej całe drzewo pod `root`. */
export function hideNoOutline(
  root: Object3D,
  objects: readonly Object3D[] = root.children,
): () => void {
  hidden.length = 0;
  eachVisible(objects, (object) => {
    if (skipsOutline(object)) hidden.push(object);
  });
  for (const object of hidden) object.visible = false;
  return restore;
}
