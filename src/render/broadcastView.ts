import {
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import type { RoomDefinition } from '../world/roomSchema';
import { CityTextures, disposeCityGroup, loadBitmap } from './city/resources';

/** Jedna szyna wideo zasila wszystkie ściany LED w studio. */
export class BroadcastView {
  readonly root = new Group();
  private readonly textures = new CityTextures(loadBitmap);
  private readonly material = new MeshBasicMaterial({ toneMapped: false });
  private readonly feeds = new Map<string, Texture>();
  private active: string;

  constructor(def: NonNullable<RoomDefinition['broadcast']>) {
    this.active = def.liveTexture;
    for (const id of [def.liveTexture, def.hackedTexture])
      this.textures.request('decals', id, (texture) => {
        this.feeds.set(id, texture);
        if (id === this.active) this.show(id);
      });
    for (const screen of def.screens) {
      const mesh = new Mesh(
        new PlaneGeometry(screen.size.w, screen.size.h),
        this.material,
      );
      mesh.name = 'broadcast:' + screen.id;
      mesh.position.copy(screen.position);
      mesh.rotation.y = screen.yaw;
      mesh.userData.noOutline = true;
      this.root.add(mesh);
    }
  }

  show(id: string): void {
    const texture = this.feeds.get(id) ?? null;
    if (this.active === id && this.material.map === texture) return;
    this.active = id;
    this.material.map = texture;
    this.material.name = id;
    this.material.needsUpdate = true;
  }

  dispose(): void {
    this.textures.dispose();
    this.feeds.clear();
    disposeCityGroup(this.root);
  }
}
