import {
  BufferAttribute,
  Color,
  Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
} from 'three';
import type { BufferGeometry } from 'three';

type Flat = MeshStandardMaterial | MeshBasicMaterial;

const shared = new Map<string, Flat>();
const members = new WeakSet<Material>();

const plainShader = (material: Material): boolean =>
  material.onBeforeCompile === Material.prototype.onBeforeCompile &&
  material.customProgramCacheKey === Material.prototype.customProgramCacheKey;

const textured = (material: Material): boolean =>
  Object.values(material).some(
    (value: unknown) =>
      !!value && (value as { isTexture?: boolean }).isTexture === true,
  );

const onlyFlags = (material: Material, allowed: readonly string[]): boolean =>
  Object.keys(material.userData).every((key) => allowed.includes(key));

/** Materiał z rejestru liczy wzór z pozycji świata, więc bez tekstury nikt nie czyta `uv` modelu. */
export function ignoresUv(material: Material): boolean {
  return (
    (material instanceof MeshStandardMaterial ||
      material instanceof MeshBasicMaterial) &&
    !textured(material) &&
    !(material.userData.bloomMaterial instanceof Material) &&
    (plainShader(material) ||
      material.customProgramCacheKey().startsWith('urban:'))
  );
}

/**
 * Wspólny materiał dla jednolitych powierzchni, które różnią się tylko kolorem, chropowatością i metalicznością.
 * Te wartości przechodzą do wierzchołków (`paintFlat`), więc wiele materiałów to jedno wywołanie rysowania.
 * `null`: materiał ma teksturę, własny shader, emisję albo przezroczystość i zostaje osobno.
 */
export function flatMaterial(source: Material): Flat | null {
  if (members.has(source)) return source as Flat;
  if (
    source.transparent ||
    source.opacity !== 1 ||
    source.vertexColors ||
    source.alphaTest ||
    source.polygonOffset ||
    source.blending !== NormalBlending ||
    !source.depthWrite ||
    !source.depthTest ||
    !source.visible ||
    !plainShader(source) ||
    textured(source)
  )
    return null;
  if (source.type === 'MeshBasicMaterial') {
    const basic = source as MeshBasicMaterial;
    // Bez jawnej flagi poświata zależy od nasycenia koloru, którego wspólny materiał już nie ma.
    if (
      basic.wireframe ||
      typeof basic.userData.bloom !== 'boolean' ||
      !onlyFlags(basic, ['bloom'])
    )
      return null;
    return share(
      ['basic', basic.side, basic.toneMapped, basic.fog, basic.userData.bloom],
      () => {
        const material = new MeshBasicMaterial();
        material.fog = basic.fog;
        return material;
      },
      basic,
    );
  }
  if (source.type !== 'MeshStandardMaterial') return null;
  const standard = source as MeshStandardMaterial;
  if (
    standard.wireframe ||
    standard.flatShading ||
    standard.emissive.getHex() !== 0 ||
    standard.envMapIntensity !== 1 ||
    !onlyFlags(standard, ['wetness'])
  )
    return null;
  const wetness: unknown = standard.userData.wetness ?? 0;
  return share(
    ['standard', standard.side, standard.toneMapped, standard.fog, wetness],
    () => {
      const material = new MeshStandardMaterial({ roughness: 1, metalness: 1 });
      material.fog = standard.fog;
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute vec2 surface;\nvarying vec2 vSurface;',
          )
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvSurface = surface;',
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec2 vSurface;',
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor = vSurface.x;',
          )
          .replace(
            '#include <metalnessmap_fragment>',
            'float metalnessFactor = vSurface.y;',
          );
      };
      material.customProgramCacheKey = () => 'flat-surface';
      return material;
    },
    standard,
  );
}

function share(key: unknown[], create: () => Flat, source: Flat): Flat {
  const id = JSON.stringify(key);
  let material = shared.get(id);
  if (!material) {
    material = create();
    material.name = `mat_flat_${source.type === 'MeshBasicMaterial' ? 'glow' : 'surface'}`;
    material.vertexColors = true;
    material.side = source.side;
    material.toneMapped = source.toneMapped;
    material.userData = { ...source.userData };
    members.add(material);
    shared.set(id, material);
  }
  return material;
}

/** Zapisuje w wierzchołkach to, czym `source` różnił się od wspólnego materiału. */
export function paintFlat(geometry: BufferGeometry, source: Material): void {
  if (members.has(source)) return;
  const count = geometry.getAttribute('position').count;
  const { r, g, b } = (source as Flat).color ?? new Color();
  const color = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  if (!(source instanceof MeshStandardMaterial)) return;
  const surface = new Float32Array(count * 2);
  for (let i = 0; i < count; i++)
    surface.set([source.roughness, source.metalness], i * 2);
  geometry.setAttribute('surface', new BufferAttribute(surface, 2));
}
