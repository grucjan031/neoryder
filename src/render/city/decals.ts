import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
} from 'three';
import type { Camera } from 'three';
import { tuning } from '../../core/tuning';
import type { DecalDef } from '../../world/dressingSchema';
import { CityTextures, disposeCityGroup, loadBitmap } from './resources';
import { batchStaticDecals } from '../staticBatch';
import type { TextureLoad } from './resources';

/** Przed wodą, szkłem i poświatami, które mogą stać między naklejką a kamerą. */
const GROUNDED_RENDER_ORDER = -1;

export class DecalRenderer {
  readonly root = new Group();
  private readonly textures: CityTextures;
  private disposed = false;

  constructor(defs: readonly DecalDef[], load: TextureLoad = loadBitmap) {
    this.textures = new CityTextures(load);
    const materials = new Map<
      string,
      MeshBasicMaterial | MeshLambertMaterial
    >();
    const decals: Mesh[] = [];
    const grounded = new Set<Mesh>();
    for (const def of defs) {
      // Wspólna płaszczyzna zachowuje kolejność głębi rozłącznych naklejek.
      const plane = def.grounded
        ? 'grounded'
        : def.surface === 'floor'
          ? [def.position.y]
          : [
              def.yaw,
              def.position.x * Math.sin(def.yaw) +
                def.position.z * Math.cos(def.yaw),
            ];
      const key = JSON.stringify([
        def.textureFolder,
        def.texture,
        def.tint ?? '#ffffff',
        def.opacity ?? 1,
        def.lit === true,
        plane,
      ]);
      let material = materials.get(key);
      if (!material) {
        // `lit`: materiał oświetlany (punktowe, hemisfera, mgła); domyślnie nieoświetlony.
        const params = {
          color: def.tint ?? '#ffffff',
          transparent: true,
          opacity: def.opacity ?? 1,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
          side: DoubleSide,
          // Płaska naklejka nie ma tyłu do osobnego przebiegu.
          forceSinglePass: true,
        };
        const shared = def.lit
          ? new MeshLambertMaterial(params)
          : new MeshBasicMaterial(params);
        shared.userData.bloom = false;
        this.textures.request(
          def.textureFolder ?? 'decals',
          def.texture,
          (texture) => {
            shared.map = texture;
            shared.needsUpdate = true;
          },
        );
        materials.set(key, shared);
        material = shared;
      }
      const geometry = new PlaneGeometry(def.size.w, def.size.h);
      if (def.textureBand) {
        const [top, bottom] = def.textureBand;
        const uv = geometry.getAttribute('uv');
        for (let i = 0; i < uv.count; i++)
          uv.setY(i, 1 - bottom + uv.getY(i) * (bottom - top));
      }
      const mesh = new Mesh(geometry, material);
      mesh.position.copy(def.position);
      if (def.surface === 'floor') {
        mesh.rotation.set(-Math.PI / 2, 0, def.yaw);
        mesh.position.y += tuning.city.surfaceOffsetM;
      } else {
        mesh.rotation.y = def.yaw;
        mesh.position.x += Math.sin(def.yaw) * tuning.city.surfaceOffsetM;
        mesh.position.z += Math.cos(def.yaw) * tuning.city.surfaceOffsetM;
      }
      mesh.userData.noOutline = true;
      if (def.grounded) {
        mesh.renderOrder = GROUNDED_RENDER_ORDER;
        grounded.add(mesh);
      }
      this.root.add(mesh);
      decals.push(mesh);
    }
    batchStaticDecals(this.root, decals, grounded);
  }
  update(dtWorldS: number, dtRealS: number, camera: Camera): void {
    void dtWorldS;
    void dtRealS;
    void camera;
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.textures.dispose();
    disposeCityGroup(this.root);
  }
}
