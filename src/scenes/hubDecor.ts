import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import type { BufferGeometry, Texture } from 'three';
import { tuning } from '../core/tuning';
import { Rng } from '../core/rng';
import { loadSettings } from '../core/save';
import { bitmapTexture } from '../render/bitmapTexture';
import { getPowerLevel } from '../render/powerLevel';
import { sourceFlicker } from '../render/city/flicker';
import type { FlickerDef } from '../world/dressingSchema';
import type { Tuning } from '../core/tuning';
import { printMaterial } from '../render/propPrints';
import { HubSigns } from '../render/signs/hubSigns';
import type { PlacedHubSign } from '../render/signs/hubSigns';
import { batchStaticGeometry } from '../render/staticBatch';
import { assetTexture, trackTexture } from '../render/surfaceTextures';
import type {
  HubFireDef,
  HubNeonTextDef,
  HubPanelDef,
  HubStationDef,
} from '../world/hubSchema';
import type { HUB_GLOW_SHAPES } from '../world/hubSchema';

const DEFAULT_TILE_TINT = '#8e9ab0';
const DEFAULT_SIGN_COLOR = '#ffae1a';
const DEFAULT_SIGN_STYLE = 'enamel';
const FLAME_COLOR = '#ffae1a';
const DEFAULT_GLOW_TINT = '#fff1d6';
/** Rozdzielczość gradientu poświaty (px); gładki gradient nie potrzebuje więcej. */
const GLOW_TEXTURE_PX = 64;
/** Poświaty po nieprzezroczystych powierzchniach (addytywne, bez zapisu głębi). */
const GLOW_RENDER_ORDER = 1;
type HubGlowShape = (typeof HUB_GLOW_SHAPES)[number];
// Lista z Vite pozwala pominąć żądanie brakującego pliku (bez błędów HTTP w konsoli).
const availablePosters = new Set(
  Object.keys(import.meta.glob('/public/assets/textures/posters/*.webp')).map(
    (path) => path.slice('/public'.length),
  ),
);
const posterTextures = new Map<string, Texture>();
/** Pliki w drodze: ten sam plakat wisi w kilku miejscach, a wczytuje się raz. */
const posterLoads = new Map<string, Promise<Texture>>();

function loadPoster(path: string): Promise<Texture> {
  const pending = posterLoads.get(path);
  if (pending) return pending;
  const loading = bitmapTexture(path)
    .then((texture) => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      posterTextures.set(path, texture);
      return texture;
    })
    .finally(() => posterLoads.delete(path));
  posterLoads.set(path, loading);
  return loading;
}

/**
 * Komórka scalania statycznej geometrii kryjówki (m). Scalanie w jedną siatkę na
 * materiał wyłączało frustum culling (≈ +70% trójkątów w kadrach z większością
 * kryjówki poza widokiem); komórki XZ zostawiają odrzucanie przy niewielu draw calls.
 * 20 m zamiast 10 m: hala 815 → 656 wywołań rysowania, kosztem ok. +9–26% trójkątów (docs/systems/render.md).
 */
export const HUB_BATCH_CELL_M = 20;
/** Od tej długości (m) pomieszczenie dzieli się na części, żeby nie rysować tego, co za plecami. */
export const LONG_ROOM_M = 22;
/** Podział siatek w długim pomieszczeniu: części po mniej więcej tyle trójkątów na materiał. */
export const LONG_ROOM_BATCH = { cellSize: 8, triangleBudget: 8000 };

/**
 * Kosmetyczna oprawa kryjówki spoza `dressingSchema`: okładziny ścian, ekrany
 * (nadruki `mat_screen_*`), plakaty/banery/murale (`posters/`), szyldy stacji i pomieszczeń (`HubSigns`) i płomienie beczek. Bez colliderów; `dispose` zwalnia
 * geometrie, materiały i tekstury szyldów (współdzielone tekstury zasobów zostają w cache).
 */
export class HubDecor {
  readonly root = new Group();
  private readonly geometries: BufferGeometry[] = [];
  /** Okładziny o tej samej teksturze, barwie i szorstkości dzielą materiał. */
  private readonly tileMaterials = new Map<string, MeshStandardMaterial>();
  private readonly materials: (MeshStandardMaterial | MeshBasicMaterial)[] = [];
  private readonly textures: Texture[] = [];
  private readonly flames: { mesh: Mesh; phase: number }[] = [];
  private readonly signs: HubSigns;
  /** Migotanie szyldów z własnym wzorem, po nazwie. */
  private readonly flickers = new Map<
    string,
    { flicker: FlickerDef; seed: number }
  >();
  private readonly rng: Rng;
  private flameTexture: CanvasTexture | null = null;
  private readonly glowTextures = new Map<HubGlowShape, CanvasTexture>();
  /** Jeden materiał na kształt poświaty; barwa i jasność siedzą w wierzchołkach, więc cała komórka to jedna siatka. */
  private readonly glowMaterials = new Map<HubGlowShape, MeshBasicMaterial>();
  private timeS = 0;
  private disposed = false;

  constructor(
    panels: readonly HubPanelDef[],
    stations: readonly HubStationDef[],
    fires: readonly HubFireDef[] = [],
    private readonly hubTuning: Tuning['hub'] = tuning.hub,
    neonTexts: readonly HubNeonTextDef[] = [],
    seed: string | number = 'hub-labels',
  ) {
    this.rng = new Rng(seed);
    const statics = new Group();
    for (const panel of panels)
      statics.add(
        panel.kind === 'tiles'
          ? this.tiles(panel)
          : panel.kind === 'poster'
            ? this.poster(panel)
            : panel.kind === 'glow'
              ? this.glow(panel)
              : this.screen(panel),
      );
    const merged = new Set<BufferGeometry>();
    // Poświaty są addytywne (kolejność rysowania bez znaczenia), więc też się scalają.
    batchStaticGeometry(statics, merged, {
      cellSize: HUB_BATCH_CELL_M,
      batchTransparent: (object) => object.userData.glow === true,
    });
    this.geometries.push(...merged);
    if (statics.children.length) this.root.add(...statics.children);
    const place = (
      text: string,
      def: NonNullable<HubStationDef['sign']> & { cross?: boolean | undefined },
      name: string,
    ): PlacedHubSign => {
      if (def.flicker)
        this.flickers.set(name, {
          flicker: def.flicker,
          seed: this.rng.fork(name.replace(/^label:/, '')).getState(),
        });
      return {
        ...def,
        name,
        text,
        color: def.color ?? DEFAULT_SIGN_COLOR,
        style: def.style ?? DEFAULT_SIGN_STYLE,
      };
    };
    this.signs = new HubSigns([
      ...stations.flatMap((station) =>
        station.sign
          ? [place(station.label, station.sign, `label:${station.id}`)]
          : [],
      ),
      // Ten sam napis bywa w kilku miejscach, a migotanie idzie po nazwie: miejsce rozróżnia numer.
      ...neonTexts.map((neon, i) =>
        place(neon.text, neon, `neonText:${neon.text}#${i}`),
      ),
    ]);
    // Siatki prosto pod korzeniem: `HubRoomView.trackLoose` chowa je razem z pomieszczeniem.
    if (this.signs.root.children.length)
      this.root.add(...this.signs.root.children);
    fires.forEach((fire, index) => this.fire(fire, index));
  }

  /** Migotanie płomieni i szyldów, czas kosmetyczny renderu. */
  update(dt: number): void {
    this.timeS += Math.max(0, dt);
    const flashes = loadSettings().flashes;
    const power = getPowerLevel();
    this.signs.update(power, (name) => {
      const own = this.flickers.get(name)!;
      return sourceFlicker(own.flicker, this.timeS, own.seed, flashes);
    });
    const t = this.hubTuning;
    for (const flame of this.flames) {
      const phase = this.timeS * t.fireFlickerHz + flame.phase;
      const flicker =
        1 +
        t.fireFlickerAmplitude * Math.sin(phase) +
        t.fireFlickerSecondaryAmplitude *
          Math.sin(
            phase * t.fireFlickerSecondaryRate + t.fireFlickerSecondaryPhase,
          );
      flame.mesh.scale.set(
        t.fireSizeScale * (1 - t.fireSway * (flicker - 1)),
        t.fireSizeScale * flicker,
        1,
      );
      const material = flame.mesh.material as MeshBasicMaterial;
      material.color.setScalar(t.fireBrightness);
      material.opacity = t.fireOpacity;
    }
  }

  private plane(panel: {
    position: { x: number; y: number; z: number };
    size: { w: number; h: number };
    yaw: number;
  }): { geometry: PlaneGeometry; place: (mesh: Mesh) => void } {
    const geometry = new PlaneGeometry(panel.size.w, panel.size.h);
    this.geometries.push(geometry);
    return {
      geometry,
      place: (mesh) => {
        mesh.position.set(panel.position.x, panel.position.y, panel.position.z);
        mesh.rotation.y = panel.yaw;
      },
    };
  }

  /** Tekstura okładziny powtarza się co `tileM` metrów dzięki skali UV geometrii. */
  private tiles(panel: HubPanelDef): Mesh {
    const { geometry, place } = this.plane(panel);
    const tileM = panel.tileM ?? 3;
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (uv.getX(i) * panel.size.w) / tileM,
        (uv.getY(i) * panel.size.h) / tileM,
      );
    const tint = panel.tint ?? DEFAULT_TILE_TINT;
    const roughness = panel.roughness ?? 0.55;
    const key = `${panel.texture}|${tint}|${roughness}`;
    let material = this.tileMaterials.get(key);
    if (!material) {
      const created = new MeshStandardMaterial({
        color: new Color(tint),
        roughness,
        metalness: 0,
      });
      material = created;
      this.tileMaterials.set(key, created);
      this.materials.push(created);
      assetTexture('surfaces', panel.texture, (texture) => {
        if (this.disposed) return;
        created.map = texture;
        created.needsUpdate = true;
      });
    }
    const mesh = new Mesh(geometry, material);
    place(mesh);
    return mesh;
  }

  /** Ekran: materiał nadruku `mat_screen_*` (świeci w bloomie); UV odwrócone w V jak w glTF (tekstury bez flipY). */
  private screen(panel: HubPanelDef): Mesh {
    const { geometry, place } = this.plane(panel);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const material =
      printMaterial(`mat_${panel.texture}`) ?? this.mapScreen(panel.texture);
    const mesh = new Mesh(geometry, material);
    mesh.userData.noOutline = true;
    place(mesh);
    return mesh;
  }

  /**
   * Ekran zestawu mapy (`screens/met_screen_*.webp`, poza nazewnictwem nadruków `screen_*`):
   * świecący materiał bez tonemappingu, w bloomie jak nadruki ekranów.
   */
  private mapScreen(texture: string): MeshBasicMaterial {
    if (!/^met_screen_[a-z0-9_]+$/.test(texture))
      throw new Error(`Nieprawidłowa nazwa ekranu: ${texture}`);
    const material = new MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    material.userData.bloom = true;
    this.materials.push(material);
    assetTexture('screens', texture, (map) => {
      if (this.disposed) return;
      material.map = map;
      material.color.set(0xffffff);
      material.needsUpdate = true;
    });
    return material;
  }

  /** Plakat, baner albo mural: płaszczyzna z `posters/<texture>.webp`; alfa tekstury wycina kształt (mozaika w łuku). */
  private poster(panel: HubPanelDef): Mesh {
    const { geometry, place } = this.plane(panel);
    const material = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0,
      alphaTest: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    // Podświetlony kaseton: plakat świeci własną teksturą (emisja z mapy).
    const glow = (panel.glow ?? 0) * this.hubTuning.posterGlowStrength;
    if (glow > 0) {
      material.emissive.set(0xffffff);
      material.emissiveIntensity = glow;
    }
    this.materials.push(material);
    const path = `/assets/textures/posters/${panel.texture}.webp`;
    if (typeof window !== 'undefined') {
      const cached = posterTextures.get(path);
      if (cached) {
        material.map = cached;
        if (glow > 0) material.emissiveMap = cached;
      } else if (availablePosters.has(path)) {
        trackTexture(
          loadPoster(path)
            .then((texture) => {
              if (this.disposed) return;
              material.map = texture;
              if (glow > 0) material.emissiveMap = texture;
              material.needsUpdate = true;
            })
            .catch(() => console.warn(`Nie wczytano plakatu ${path}.`)),
        );
      } else {
        console.warn(`Brak tekstury ${path}; użyto wzoru zastępczego.`);
        material.color.set('#3a4458');
      }
    }
    const mesh = new Mesh(geometry, material);
    mesh.userData.noOutline = true;
    place(mesh);
    return mesh;
  }

  /**
   * Poświata bez źródła światła (kinkiet na kaflach, okno wagonu, łuna świetlówki): addytywny quad
   * z gradientem w kształcie `panel.texture`, barwa `tint` × `glow` × `tuning.hub.glowStrength`, bez bloomu.
   */
  private glow(panel: HubPanelDef): Mesh {
    const { geometry, place } = this.plane(panel);
    const shape = panel.texture as HubGlowShape;
    const tint = panel.tint ?? DEFAULT_GLOW_TINT;
    const strength = panel.glow ?? this.hubTuning.glowDefault;
    const { r, g, b } = new Color(tint).multiplyScalar(
      strength * this.hubTuning.glowStrength,
    );
    geometry.setAttribute(
      'color',
      new Float32BufferAttribute(
        Array.from({ length: 4 }, () => [r, g, b]).flat(),
        3,
      ),
    );
    let material = this.glowMaterials.get(shape);
    if (!material) {
      material = new MeshBasicMaterial({
        vertexColors: true,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const map = this.glowTexture(shape);
      if (map) material.map = map;
      this.glowMaterials.set(shape, material);
      this.materials.push(material);
    }
    const mesh = new Mesh(geometry, material);
    mesh.userData.noOutline = true;
    mesh.userData.glow = true;
    mesh.renderOrder = GLOW_RENDER_ORDER;
    place(mesh);
    return mesh;
  }

  /** Gradient poświaty (biały, barwę daje materiał); jedna tekstura na kształt. */
  private glowTexture(shape: HubGlowShape): CanvasTexture | null {
    const cached = this.glowTextures.get(shape);
    if (cached) return cached;
    if (typeof document === 'undefined') return null;
    const size = GLOW_TEXTURE_PX;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const image = context.createImageData(size, size);
    const falloff = this.hubTuning.glowFalloff;
    for (let py = 0; py < size; py++)
      for (let px = 0; px < size; px++) {
        // v = 0 to górny wiersz płótna = górna krawędź quada (CanvasTexture ma flipY).
        const u = (px + 0.5) / size;
        const v = (py + 0.5) / size;
        const across = Math.abs(u * 2 - 1);
        const vertical = Math.abs(v * 2 - 1);
        let a: number;
        if (shape === 'radial') {
          // smoothstep: miękka krawędź plamy (bez widocznego okręgu).
          const t = Math.min(1, Math.max(0, 1 - Math.hypot(across, vertical)));
          a = t * t * (3 - 2 * t);
        } else if (shape === 'soft')
          a = Math.min(1, (1 - across) * 4) * Math.min(1, (1 - vertical) * 4);
        else {
          // Łuna od krawędzi źródła: najjaśniej przy źródle, wachlarz rozszerza się od niego.
          const fromSource = shape === 'up' ? 1 - v : v;
          const spread = 0.45 + 0.55 * fromSource;
          a =
            Math.min(1, Math.max(0, 1 - across / spread) * 1.6) *
            Math.sqrt(1 - fromSource);
        }
        const alpha = Math.pow(Math.max(0, a), falloff);
        const i = (py * size + px) * 4;
        image.data[i] = 255;
        image.data[i + 1] = 255;
        image.data[i + 2] = 255;
        image.data[i + 3] = Math.round(alpha * 255);
      }
    context.putImageData(image, 0, 0);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    this.glowTextures.set(shape, texture);
    this.textures.push(texture);
    return texture;
  }

  /** Płomień: kilka skrzyżowanych płaszczyzn z gradientem, mieszanie addytywne i bloom. */
  private fire(def: HubFireDef, seed: number): void {
    if (typeof document === 'undefined') return;
    this.flameTexture ??= this.makeFlameTexture();
    const t = this.hubTuning;
    const size = def.size ?? t.fireDefaultSizeM;
    const geometry = new PlaneGeometry(size, size * t.fireHeightRatio);
    geometry.translate(0, (size * t.fireHeightRatio) / 2, 0);
    this.geometries.push(geometry);
    const material = new MeshBasicMaterial({
      map: this.flameTexture,
      color: new Color().setScalar(t.fireBrightness),
      opacity: t.fireOpacity,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      side: DoubleSide,
    });
    material.userData.bloom = true;
    this.materials.push(material);
    for (let i = 0; i < t.firePlanes; i++) {
      const mesh = new Mesh(geometry, material);
      mesh.position.set(def.position.x, def.position.y, def.position.z);
      mesh.rotation.y = (i * Math.PI) / t.firePlanes;
      mesh.scale.set(t.fireSizeScale, t.fireSizeScale, 1);
      mesh.name = `fire:${seed}:${i}`;
      mesh.userData.noOutline = true;
      this.root.add(mesh);
      this.flames.push({
        mesh,
        phase: seed * t.fireSeedPhase + i * t.firePlanePhase,
      });
    }
  }

  private makeFlameTexture(): CanvasTexture | null {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) return null;
    // Język ognia na całą wysokość: od jasnej podstawy do gasnącego czubka, z dwoma bocznymi językami
    // i gorącym rdzeniem (dodawane warstwy, płomień nie jest pojedynczą plamą).
    const tongue = (
      tip: [number, number],
      left: number,
      right: number,
      base: number,
      alpha: number,
    ): void => {
      const gradient = context.createLinearGradient(0, base, 0, tip[1]);
      gradient.addColorStop(0, '#fff1d6');
      gradient.addColorStop(0.3, FLAME_COLOR);
      gradient.addColorStop(0.7, '#ffae1a99');
      gradient.addColorStop(1, '#ffae1a00');
      context.globalAlpha = alpha;
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(tip[0], tip[1]);
      context.bezierCurveTo(
        right,
        tip[1] + 30,
        right + 6,
        base - 24,
        right - 4,
        base - 6,
      );
      context.quadraticCurveTo(
        (left + right) / 2,
        base + 4,
        left + 4,
        base - 6,
      );
      context.bezierCurveTo(
        left - 6,
        base - 24,
        left,
        tip[1] + 30,
        tip[0],
        tip[1],
      );
      context.fill();
    };
    context.globalCompositeOperation = 'lighter';
    tongue([32, 2], 8, 56, 94, 0.85);
    tongue([20, 22], 6, 34, 92, 0.5);
    tongue([45, 16], 30, 58, 92, 0.5);
    const core = context.createRadialGradient(32, 80, 2, 32, 76, 20);
    core.addColorStop(0, '#fff1d6');
    core.addColorStop(1, '#ffae1a00');
    context.globalAlpha = 0.9;
    context.fillStyle = core;
    context.fillRect(0, 50, 64, 46);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    this.textures.push(texture);
    return texture;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.root.clear();
    this.signs.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
    this.flames.length = 0;
    this.tileMaterials.clear();
  }
}
