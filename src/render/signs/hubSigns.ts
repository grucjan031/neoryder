import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Material, Texture } from 'three';
import type { FlickerDef } from '../../world/dressingSchema';
import { buildHubSign } from './hubSign';
import type { HubSignSpec, SignHalo } from './hubSign';
import { SignBuffer } from './signGeometry';

export interface PlacedHubSign extends HubSignSpec {
  /** Nazwa siatek szyldu z własnym migotaniem (pozostałe scalają się w komórki). */
  name: string;
  position: { x: number; y: number; z: number };
  yaw: number;
  flicker?: FlickerDef | undefined;
}

/** Bok komórki scalania (m): mniejszy niż pokój, żeby szyldy znikały razem ze swoim wnętrzem. */
export const SIGN_CELL_M = 9;
/** Szyldy powyżej i poniżej tego poziomu (m) nie dzielą siatki: Dolna ma własne odrzucanie kadru. */
const LOWER_FLOOR_Y = -0.5;
/** `position` leży kilka centymetrów przed ścianą, a szyld ma do niej przylegać (m). */
const WALL_GAP_M = 0.03;
const HALO_PX = 64;
const HALO_ORDER = 1;

const solidMaterial = (): MeshStandardMaterial => {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.08,
  });
  const power = { value: 1 };
  material.userData.power = power;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.signPower = power;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float lit;\nvarying float vLit;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLit = lit;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vLit;\nuniform float signPower;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vLit * signPower;',
      );
  };
  material.customProgramCacheKey = () => 'hub-sign';
  return material;
};

const glowMaterial = (): MeshBasicMaterial => {
  const material = new MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  material.userData.bloom = true;
  return material;
};

const haloMaterial = (map: Texture | null): MeshBasicMaterial => {
  const material = new MeshBasicMaterial({
    map,
    vertexColors: true,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.bloom = false;
  return material;
};

function haloTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = HALO_PX;
  const context = canvas.getContext('2d');
  if (!context || !('createRadialGradient' in context)) return null;
  const c = HALO_PX / 2;
  const gradient = context.createRadialGradient(c, c, 0, c, c, c);
  // Przybliżenie smoothstep: bez widocznej krawędzi plamy.
  for (const [at, value] of [
    [0, 255],
    [0.2, 214],
    [0.4, 142],
    [0.6, 72],
    [0.8, 22],
    [1, 0],
  ] as const)
    gradient.addColorStop(at, `rgb(${value} ${value} ${value})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, HALO_PX, HALO_PX);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function haloGeometry(
  halos: readonly { halo: SignHalo; matrix: Matrix4 }[],
): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const v = new Vector3();
  for (const { halo, matrix } of halos)
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      v.set(
        halo.x + (sx * halo.w) / 2,
        halo.y + (sy * halo.h) / 2,
        halo.z,
      ).applyMatrix4(matrix);
      position.push(v.x, v.y, v.z);
      color.push(halo.color.r, halo.color.g, halo.color.b);
      uv.push((sx + 1) / 2, (sy + 1) / 2);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

interface MaterialSet {
  solid: MeshStandardMaterial;
  glow: MeshBasicMaterial;
  halo: MeshBasicMaterial;
}

interface Bucket {
  name: string;
  solid: SignBuffer;
  glow: SignBuffer;
  halos: { halo: SignHalo; matrix: Matrix4 }[];
  materials: MaterialSet;
}

/**
 * Szyldy kryjówki: geometria wszystkich szyldów w komórce to najwyżej trzy siatki (blacha, światło,
 * poświaty). Szyld z migotaniem ma własne materiały i siatki o nazwie `name`.
 */
export class HubSigns {
  readonly root = new Group();
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: Material[] = [];
  private readonly shared: MaterialSet;
  private readonly own = new Map<string, MaterialSet>();
  private readonly map: CanvasTexture | null;

  constructor(signs: readonly PlacedHubSign[]) {
    this.root.name = 'hub-signs';
    this.map = signs.length ? haloTexture() : null;
    this.shared = this.materialSet();
    const buckets = new Map<string, Bucket>();
    const up = new Vector3(0, 1, 0);
    for (const sign of signs) {
      const { x, y, z } = sign.position;
      const key = sign.flicker
        ? sign.name
        : `signs:${Math.floor(x / SIGN_CELL_M)},${Math.floor(z / SIGN_CELL_M)}${y < LOWER_FLOOR_Y ? ',dolna' : ''}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        let materials = this.shared;
        if (sign.flicker) {
          materials = this.materialSet();
          this.own.set(sign.name, materials);
        }
        bucket = {
          name: key,
          solid: new SignBuffer(),
          glow: new SignBuffer(),
          halos: [],
          materials,
        };
        buckets.set(key, bucket);
      }
      const matrix = new Matrix4()
        .makeRotationAxis(up, sign.yaw)
        .setPosition(
          x - Math.sin(sign.yaw) * WALL_GAP_M,
          y,
          z - Math.cos(sign.yaw) * WALL_GAP_M,
        );
      const parts = buildHubSign(sign);
      bucket.solid.append(parts.solid, matrix);
      bucket.glow.append(parts.glow, matrix);
      for (const halo of parts.halos) bucket.halos.push({ halo, matrix });
    }
    for (const bucket of buckets.values()) this.emit(bucket);
  }

  private materialSet(): MaterialSet {
    const set = {
      solid: solidMaterial(),
      glow: glowMaterial(),
      halo: haloMaterial(this.map),
    };
    this.materials.push(set.solid, set.glow, set.halo);
    return set;
  }

  private emit(bucket: Bucket): void {
    const add = (
      kind: string,
      geometry: BufferGeometry,
      material: Material,
    ): Mesh => {
      this.geometries.push(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.name = `${bucket.name}:${kind}`;
      this.root.add(mesh);
      return mesh;
    };
    if (bucket.solid.triangles)
      add('solid', bucket.solid.toGeometry(true), bucket.materials.solid);
    if (bucket.glow.triangles)
      add(
        'glow',
        bucket.glow.toGeometry(false),
        bucket.materials.glow,
      ).userData.noOutline = true;
    if (bucket.halos.length) {
      const mesh = add(
        'halo',
        haloGeometry(bucket.halos),
        bucket.materials.halo,
      );
      mesh.userData.noOutline = true;
      mesh.renderOrder = HALO_ORDER;
    }
  }

  /** `power`: poziom zasilania; `flicker(name)`: mnożnik szyldu z własnym migotaniem. */
  update(power: number, flicker: (name: string) => number): void {
    this.apply(this.shared, power);
    for (const [name, set] of this.own) this.apply(set, power * flicker(name));
  }

  private apply(set: MaterialSet, value: number): void {
    (set.solid.userData.power as { value: number }).value = value;
    set.glow.color.setScalar(value);
    set.halo.color.setScalar(value);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.map?.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.own.clear();
  }
}
