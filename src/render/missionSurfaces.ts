import { renderWarmUpActive } from './renderWarmUp';
import { surfaceTexture, type SurfaceTexture } from './surfaceTextures';
import { urbanKinds, urbanLooks } from './urbanMaterials';

/**
 * Rozpoczyna dekodowanie map poziomu równolegle z budową pokoju i modeli. Osobny plik, bo
 * `renderWarmUp.ts` wchodzi do startu menu, a mapy powierzchni ciągną `three`.
 */
export function prepareMissionSurfaces(
  blocks: readonly { material?: string | undefined }[],
): void {
  if (!renderWarmUpActive()) return;
  const materials = new Set(blocks.map((block) => block.material));
  const textures = new Set<SurfaceTexture>();
  for (const kind of urbanKinds) {
    if (!materials.has(kind)) continue;
    const look = urbanLooks[kind];
    if ('flat' in look && look.flat) continue;
    textures.add(look.texture);
  }
  if (textures.size) textures.add('grime');
  for (const texture of textures) surfaceTexture(texture);
}
