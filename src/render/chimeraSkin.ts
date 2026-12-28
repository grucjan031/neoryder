import { MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { Texture } from 'three';
import { tuning } from '../core/tuning';
import { bitmapTexture } from './bitmapTexture';
import { addEnemyRim } from './enemyRim';

/** Skóra Chimery: okaz w kokonie i uwolniony wróg dzielą ciało, atlas i mapy. */
export const chimeraKinds = ['chimera_skin', 'chimera_feral'] as const;
export type ChimeraKind = (typeof chimeraKinds)[number];

const materials = new Map<ChimeraKind, MeshStandardMaterial>();
let maps: Promise<[Texture, Texture] | null> | undefined;

function loadMaps(): Promise<[Texture, Texture] | null> {
  const load = (name: string) =>
    bitmapTexture(`/assets/textures/chimera/${name}.webp`).then((texture) => {
      // Atlas leży według UV z glTF (oś V w dół), a bitmapa jest już odwrócona.
      texture.repeat.y = -1;
      texture.offset.y = 1;
      texture.anisotropy = 4;
      return texture;
    });
  maps ??= Promise.all([load('skin'), load('skin_normal')]).catch(() => {
    console.warn('Brak tekstur skóry Chimery; zostaje sam kolor.');
    return null;
  });
  return maps;
}

export function createChimeraMaterial(kind: ChimeraKind): MeshStandardMaterial {
  const t = tuning.render.chimera;
  const material = new MeshStandardMaterial({ color: t.plainColor });
  if (kind === 'chimera_feral') addEnemyRim(material, t.rim, false, true);
  materials.set(kind, material);
  syncChimeraSkin();
  if (typeof window !== 'undefined')
    void loadMaps().then((loaded) => {
      if (!loaded) return;
      const [color, normal] = loaded;
      color.colorSpace = SRGBColorSpace;
      material.map = material.emissiveMap = color;
      material.normalMap = normal;
      material.needsUpdate = true;
      syncChimeraSkin();
    });
  return material;
}

export function syncChimeraSkin(): void {
  const t = tuning.render.chimera;
  for (const [kind, material] of materials) {
    material.roughness = t.roughness;
    material.normalScale.setScalar(t.relief);
    material.color.set(material.map ? '#ffffff' : t.plainColor);
    // Stałe doświetlenie: w ciemnym kącie zostaje zarys mięśni, nie czarna plama.
    material.emissive.set('#ffffff');
    material.emissiveIntensity = material.map
      ? kind === 'chimera_feral'
        ? t.feralFloor
        : t.skinFloor
      : 0;
  }
}
