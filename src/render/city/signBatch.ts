import {
  AdditiveBlending,
  DataArrayTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  SRGBColorSpace,
} from 'three';
import type { Matrix4, Texture } from 'three';
import { tuning } from '../../core/tuning';

/** Napis z własną siatką: do czasu wczytania tekstur rysuje się sam, potem jego stan czyta wspólna siatka. */
export interface BatchedSign {
  material: ShaderMaterial;
  matrix: Matrix4;
}

const vertex = /* glsl */ `
  attribute vec4 signTint, signState;
  attribute vec3 signLook;
  varying vec2 vUv;
  flat varying vec4 vTint, vState;
  flat varying vec3 vLook;
  void main() {
    vUv = uv;
    vTint = signTint;
    vState = signState;
    vLook = signLook;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

/** Ten sam program co dla pojedynczego napisu; wartości napisu przychodzą z instancji zamiast z uniformów. */
const batchedFragment = (single: string): string =>
  single
    .replace('uniform sampler2D map;', 'uniform mediump sampler2DArray map;')
    .replace('uniform vec3 tint;', '')
    .replace(
      /uniform float brightness[^;]*;/,
      `uniform float scanLines, scanHz, glitchUv;
  flat varying vec4 vTint, vState;
  flat varying vec3 vLook;
  #define tint vTint.rgb
  #define brightness vTint.a
  #define time vState.x
  #define partial vState.y
  #define noiseSeed vState.z
  #define holo vState.w
  #define glitch vLook.x
  #define opacity vLook.y`,
    )
    // Warstwy tablicy nie są odwracane przy wysyłaniu, więc odwraca je odczyt.
    .replace(
      /texture2D\(map, ([^;]*?)\)(\.[rgb]\b|;)/g,
      'texture(map, layered($1))$2',
    )
    .replace(
      'void main() {',
      'vec3 layered(vec2 at) { return vec3(at.x, 1.0 - at.y, vLook.z); }\n  void main() {',
    );

const pixels = (texture: Texture): Uint8ClampedArray | undefined => {
  const image = texture.image as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context?.drawImage(image, 0, 0);
  return context?.getImageData(0, 0, image.width, image.height).data;
};

const loaded = (texture: unknown): texture is Texture =>
  typeof HTMLImageElement !== 'undefined' &&
  (texture as Texture | null)?.image instanceof HTMLImageElement;

/**
 * Napisy o jednym rozmiarze tekstury w jednej siatce instancji. Mieszanie jest addytywne i bez zapisu głębi,
 * więc kolejność rysowania nie zmienia obrazu, a szyldów widać bywa kilkadziesiąt, każdy w trzech przebiegach.
 */
export class SignBatch extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  private readonly tint: InstancedBufferAttribute;
  private readonly state: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;

  private constructor(
    private readonly signs: readonly BatchedSign[],
    fragment: string,
    array: DataArrayTexture,
    layers: readonly number[],
  ) {
    const geometry = new PlaneGeometry(1, 1);
    const attribute = (name: string, size: number) => {
      const values = new InstancedBufferAttribute(
        new Float32Array(signs.length * size),
        size,
      ).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
      geometry.setAttribute(name, values);
      return values;
    };
    const tint = attribute('signTint', 4);
    const state = attribute('signState', 4);
    const look = attribute('signLook', 3);
    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: batchedFragment(fragment),
      uniforms: {
        map: { value: array },
        scanLines: { value: 0 },
        scanHz: { value: 0 },
        glitchUv: { value: 0 },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    material.userData.bloom = true;
    super(geometry, material, signs.length);
    this.tint = tint;
    this.state = state;
    this.look = look;
    this.name = 'sign-batch';
    this.userData.noOutline = true;
    this.renderOrder = tuning.city.glowRenderOrder;
    signs.forEach((sign, i) => {
      this.setMatrixAt(i, sign.matrix);
      look.setZ(i, layers[i]!);
    });
    this.sync();
  }

  /** Pusta lista, dopóki brakuje choć jednej tekstury: wtedy każdy napis zostaje przy własnej siatce. */
  static build(signs: readonly BatchedSign[], fragment: string): SignBatch[] {
    const map = (sign: BatchedSign) =>
      sign.material.uniforms.map!.value as Texture;
    if (!signs.every((sign) => loaded(map(sign)))) return [];
    const sizes = new Map<string, BatchedSign[]>();
    for (const sign of signs) {
      const { width, height } = map(sign).image as HTMLImageElement;
      const key = `${width}x${height}`;
      sizes.set(key, [...(sizes.get(key) ?? []), sign]);
    }
    const batches: SignBatch[] = [];
    for (const group of sizes.values()) {
      if (group.length < 2) continue;
      // Napisy proszące o ten sam plik przed jego wczytaniem dostają osobne tekstury: warstwa jest jedna.
      const file = (sign: BatchedSign) =>
        (map(sign).image as HTMLImageElement).src;
      const files = [...new Set(group.map(file))];
      const textures = files.map((src) =>
        map(group.find((sign) => file(sign) === src)!),
      );
      const { width, height } = textures[0]!.image as HTMLImageElement;
      const data = new Uint8Array(width * height * 4 * textures.length);
      const complete = textures.every((texture, layer) => {
        const image = pixels(texture);
        if (image) data.set(image, layer * width * height * 4);
        return !!image;
      });
      if (!complete) continue;
      const array = new DataArrayTexture(data, width, height, textures.length);
      array.format = RGBAFormat;
      array.colorSpace = SRGBColorSpace;
      array.magFilter = LinearFilter;
      array.minFilter = LinearMipmapLinearFilter;
      array.generateMipmaps = true;
      array.needsUpdate = true;
      batches.push(
        new SignBatch(
          group,
          fragment,
          array,
          group.map((sign) => files.indexOf(file(sign))),
        ),
      );
    }
    return batches;
  }

  has(sign: BatchedSign): boolean {
    return this.signs.includes(sign);
  }

  /** Przepisuje stan napisów z ich uniformów. */
  sync(): void {
    this.signs.forEach(({ material: { uniforms: u } }, i) => {
      const { r, g, b } = u.tint!.value as { r: number; g: number; b: number };
      this.tint.setXYZW(i, r, g, b, u.brightness!.value as number);
      this.state.setXYZW(
        i,
        u.time!.value as number,
        u.partial!.value as number,
        u.noiseSeed!.value as number,
        u.holo!.value as number,
      );
      this.look.setXY(i, u.glitch!.value as number, u.opacity!.value as number);
    });
    const shared = this.signs[0]!.material.uniforms;
    for (const name of ['scanLines', 'scanHz', 'glitchUv'])
      this.material.uniforms[name]!.value = shared[name]!.value;
    this.tint.needsUpdate = true;
    this.state.needsUpdate = true;
    this.look.needsUpdate = true;
  }

  releaseTexture(): void {
    (this.material.uniforms.map!.value as DataArrayTexture).dispose();
  }
}
