import {
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  Vector2,
  Vector4,
} from 'three';
import type { WebGLProgramParametersWithUniforms } from 'three';
import { z } from 'zod';
import motionData from '../data/render/printMotion.json';
import { assetTexture } from './surfaceTextures';
import { urbanUniforms } from './urbanMaterials';

export type PrintMaterial = MeshStandardMaterial | MeshBasicMaterial;
const PRINT_NAME = /^mat_((label|screen)_[a-z0-9_]+)$/;
const prints = new Map<string, PrintMaterial>();

/** Ruch na ekranach modeli: przewijanie tekstury (`scroll`, udział na sekundę) albo migotanie diod (`blink`). */
const motionSchema = z.record(
  z.string(),
  z
    .object({
      scroll: z.tuple([z.number(), z.number()]).optional(),
      /** Siatka diod w teksturze, zmiany na sekundę i udział diod gasnących. */
      blink: z
        .object({
          cells: z.tuple([z.number().positive(), z.number().positive()]),
          hz: z.number().positive(),
          share: z.number().min(0).max(1),
        })
        .strict()
        .optional(),
    })
    .strict(),
);
export const printMotion = motionSchema.parse(motionData);
/** Pełne sekundy dłuższej sesji psują precyzję shadera, stąd zawijanie. */
const PRINT_TIME_WRAP_S = 2000;
const printTime = { value: 0 };

/** Ekrany (materiały świecące) przygasają razem z siecią; naklejki bez zmian. */
export function syncPrintPower(level: number): void {
  printTime.value = (performance.now() / 1000) % PRINT_TIME_WRAP_S;
  for (const [name, material] of prints)
    if (name.startsWith('mat_screen_')) material.color.setScalar(level);
}

export function isPrintMaterialName(name: string): boolean {
  return PRINT_NAME.test(name);
}

/**
 * Nadruki modeli miejskich mapowane UV: naklejka `mat_label_<x>`
 * (`/assets/textures/labels/label_<x>.webp`, RGBA, odcięcie alfy) albo ekran
 * `mat_screen_<x>` (`/assets/textures/screens/screen_<x>.webp`, świeci w bloomie).
 * Do załadowania tekstury nadruk jest niewidoczny; bez detalu miasta (motyw
 * white) naklejka jest biała, a ekran ciemny.
 */
export function printMaterial(name: string): PrintMaterial | null {
  const match = PRINT_NAME.exec(name);
  if (!match) return null;
  const cached = prints.get(name);
  if (cached) return cached;
  const screen = match[2] === 'screen';
  const offset = {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  };
  const material: PrintMaterial = screen
    ? new MeshBasicMaterial({ toneMapped: false, ...offset })
    : new MeshStandardMaterial({ roughness: 0.7, alphaTest: 0.5, ...offset });
  material.name = name;
  material.visible = false;
  if (screen) material.userData.bloom = true;
  const motion = printMotion[match[1]!];
  if (motion) {
    animatePrint(material, motion);
    prints.set(name, material);
    return material;
  }
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.cityDetail = urbanUniforms.cityDetail;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float cityDetail;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb = mix(vec3(${screen ? '0.03' : '1.0'}), diffuseColor.rgb, cityDetail);`,
      );
  };
  material.customProgramCacheKey = () =>
    screen ? 'printScreen' : 'printLabel';
  const textureId =
    name === 'mat_label_fusion_director_mug' ? 'label_tritium_cask' : match[1]!;
  assetTexture(screen ? 'screens' : 'labels', textureId, (texture) => {
    material.map = texture;
    if (textureId === 'label_tritium_cask') {
      // UV glTF liczą się od góry. Beczka i kubek dzielą obraz z kartką 0451.
      const mug = name === 'mat_label_fusion_director_mug';
      material.map = texture.clone();
      material.map.offset.set(0.1, mug ? 0.39 : 0.095);
      material.map.repeat.set(0.8, mug ? 0.33 : 0.295);
    }
    material.visible = true;
    material.needsUpdate = true;
  });
  prints.set(name, material);
  return material;
}

function animatePrint(
  material: PrintMaterial,
  { scroll = [0, 0], blink }: (typeof printMotion)[string],
): void {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, {
      cityDetail: urbanUniforms.cityDetail,
      printTime,
      printScroll: { value: new Vector2(...scroll) },
      printBlink: {
        value: new Vector4(
          ...(blink?.cells ?? [1, 1]),
          blink?.hz ?? 0,
          blink?.share ?? 0,
        ),
      },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vPrintWorld;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 printWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          printWorld = instanceMatrix * printWorld;
        #endif
        vPrintWorld = (modelMatrix * printWorld).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPrintWorld;
        uniform float cityDetail, printTime; uniform vec2 printScroll; uniform vec4 printBlink;
        float printHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          diffuseColor *= texture2D(map, vMapUv + printScroll * printTime);
          if (printBlink.w > 0.0) {
            // Pole metra świata odróżnia sąsiednie szafy o tej samej teksturze.
            vec2 cell = floor(vMapUv * printBlink.xy) + floor(vPrintWorld.xz * 1.7) * 7.0 + floor(vPrintWorld.y * 2.3);
            float seed = printHash(cell);
            float beat = floor(printTime * printBlink.z * (0.3 + seed) + seed * 9.0);
            diffuseColor.rgb *= mix(1.0, 0.12, step(printHash(cell + beat), printBlink.w));
          }
        #endif
        diffuseColor.rgb = mix(vec3(0.03), diffuseColor.rgb, cityDetail);`,
      );
  };
  material.customProgramCacheKey = () => 'printMotion';
  assetTexture('screens', material.name.slice(4), (texture) => {
    if (scroll[0] || scroll[1]) texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.needsUpdate = true;
    material.map = texture;
    material.visible = true;
    material.needsUpdate = true;
  });
}
