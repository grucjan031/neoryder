import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Group,
  Sprite,
  SpriteMaterial,
} from 'three';
import type { Object3D } from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import type { HubFavors } from '../world/hubFavors';
import type { HubFavorPlaces } from '../world/hubSchema';

interface Placed {
  root: Group;
  visible: () => boolean;
  /** Połysk przedmiotu do znalezienia. */
  glint: Sprite | null;
  floats: boolean;
  baseY: number;
  loaded: boolean;
}

function glintTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++)
    gradient.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 3})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/** Przedmioty bieżących kroków i ślady załatwionych spraw. Modele wczytują się, dopiero gdy są potrzebne. */
export class HubFavorsView {
  readonly root = new Group();
  private readonly placed: Placed[] = [];
  private readonly glow: SpriteMaterial;
  private time = 0;

  constructor(
    places: HubFavorPlaces,
    favors: HubFavors,
    private readonly t: Tuning['hub'],
    /** Tafla kanału; `null`, gdy układ nie ma wody. */
    waterY: number | null,
    /** Obrotowy korzeń worka i odległość jego środka od zaczepu. */
    bag: { pivot: Object3D; centerY: number } | null,
    private readonly loadModels: boolean,
  ) {
    this.root.name = 'hub-favors';
    this.glow = new SpriteMaterial({
      map: glintTexture(),
      color: new Color(t.favorGlintColor),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    for (const { id, item } of places.spots) {
      if (!item) continue;
      const floats = item.floats === true && waterY !== null;
      this.add(
        item,
        this.root,
        item.position.y + (floats ? waterY : 0),
        () => favors.spots().some((spot) => spot.id === id),
        true,
        floats,
      );
    }
    for (const trace of places.traces) {
      const parent = trace.attach === 'bag' ? bag?.pivot : this.root;
      if (!parent) continue;
      this.add(
        trace,
        parent,
        trace.position.y + (trace.attach ? bag!.centerY : 0),
        () =>
          trace.step === undefined
            ? favors.isDone(trace.favor)
            : favors.stepOf(trace.favor) >= trace.step,
        false,
        false,
      );
    }
  }

  private add(
    def:
      | HubFavorPlaces['traces'][number]
      | ({ model: string } & Pick<
          HubFavorPlaces['traces'][number],
          'position' | 'yaw' | 'scale'
        >),
    parent: Object3D,
    y: number,
    visible: () => boolean,
    glint: boolean,
    floats: boolean,
  ): void {
    const root = new Group();
    root.name = def.model;
    root.position.set(def.position.x, y, def.position.z);
    root.rotation.y = def.yaw ?? 0;
    root.visible = false;
    let sprite: Sprite | null = null;
    if (glint) {
      sprite = new Sprite(this.glow);
      sprite.position.y =
        this.t.favorGlintY + (floats ? this.t.favorFloatGlintY : 0);
      sprite.userData.noOutline = true;
      root.add(sprite);
    }
    parent.add(root);
    this.placed.push({
      root,
      visible,
      glint: sprite,
      floats,
      baseY: y,
      loaded: false,
    });
    root.userData.scale = def.scale ?? 1;
  }

  /** Po zmianie postępu: pokazuje i chowa modele, brakujące wczytuje. */
  async refresh(): Promise<void> {
    await Promise.all(
      this.placed.map(async (item) => {
        item.root.visible = item.visible();
        if (!item.root.visible || item.loaded || !this.loadModels) return;
        item.loaded = true;
        const model = await cloneCityModel(item.root.name);
        if (!model) return;
        model.scale.setScalar(item.root.userData.scale as number);
        item.root.add(model);
      }),
    );
  }

  update(dt: number): void {
    this.time += dt;
    const pulse =
      0.5 + 0.5 * Math.sin(this.time * this.t.favorGlintHz * Math.PI * 2);
    for (const { root, glint, floats, baseY } of this.placed) {
      if (!root.visible) continue;
      glint?.scale.setScalar(this.t.favorGlintM * (0.65 + 0.35 * pulse));
      if (!floats) continue;
      root.position.y = baseY + Math.sin(this.time * 1.3) * 0.025;
      root.rotation.x = Math.sin(this.time * 0.9) * 0.09;
      root.rotation.z = 0.16 + Math.sin(this.time * 0.7) * 0.08;
    }
  }

  dispose(): void {
    this.glow.map?.dispose();
    this.glow.dispose();
    for (const { root } of this.placed) root.removeFromParent();
  }
}
