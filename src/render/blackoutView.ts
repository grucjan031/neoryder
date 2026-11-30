import { createUrbanMaterial, facadeGrids } from './urbanMaterials';
import { cloneCityModel } from './cityModels';
import type { Color, Material } from 'three';
import { Panorama } from './panorama';
import { blackoutLightScale } from './city/lights';
import {
  CanvasTexture,
  SRGBColorSpace,
  PlaneGeometry,
  MeshStandardMaterial,
  SphereGeometry,
  Group,
  MeshBasicMaterial,
  Mesh,
} from 'three';
import { tuning } from '../core/tuning';
import type { LevelDefinition } from '../world/levelSchema';
import { createDisplayPanels } from './missionView';
import { StyleLights } from './lights';

export function gridBrightness(elapsed: number, flashes: boolean) {
  const config = tuning.missions.blackout;
  const progress = Math.max(0, Math.min(1, elapsed / config.durationS));
  const pulse = flashes
    ? Math.cos(progress * Math.PI * config.flashes) ** 2
    : 1;
  return (1 - progress) * pulse;
}

export class BlackoutView {
  private elapsed = 0;
  private timeS = 0;
  private ambientScale = 1;
  private panorama?: Panorama;
  private facade?: ReturnType<typeof createUrbanMaterial>;
  private readonly placards;
  private readonly beacons;
  private disposed = false;
  private readonly gridModels = new Group();
  private readonly modelLamps: {
    source: MeshBasicMaterial | MeshStandardMaterial;
    material: MeshBasicMaterial;
    color: Color;
  }[] = [];
  private readonly sphere = new SphereGeometry(0.5, 10, 8);
  private readonly lamps;
  private readonly panels;
  private readonly ambient?: StyleLights;
  constructor(level: LevelDefinition, root: Group, restored: boolean) {
    this.lamps = (level.lights ?? [])
      .filter((l) => l.grid)
      .map((light) => ({ light, intensity: light.intensity }));
    const defs = level.displayPanels ?? [];
    this.placards = defs
      .filter((p) => p.label)
      .map((p) => {
        const canvas =
          typeof document === 'undefined'
            ? undefined
            : document.createElement('canvas');
        let texture: CanvasTexture | undefined;
        if (canvas) {
          canvas.width = 768;
          canvas.height = 128;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#151b23';
            ctx.fillRect(0, 0, 768, 128);
            ctx.font = 'bold 78px monospace';
            ctx.fillStyle = p.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.label!, 384, 64, 736);
            texture = new CanvasTexture(canvas);
            texture.colorSpace = SRGBColorSpace;
          }
        }
        const mat = new MeshBasicMaterial({
          map: texture ?? null,
          color: texture ? '#ffffff' : '#151b23',
          toneMapped: false,
        });
        const mesh = new Mesh(new PlaneGeometry(p.size.x, p.size.y), mat);
        mesh.userData.bloom = true;
        mesh.position.copy(p.position);
        mesh.rotation.y = p.yaw;
        root.add(mesh);
        return mesh;
      });
    this.beacons = defs
      .filter((p) => p.beaconHz)
      .map((p) => {
        const material = new MeshBasicMaterial({
          color: p.color,
          toneMapped: false,
        });
        const mesh = new Mesh(this.sphere, material);
        mesh.userData.bloom = true;
        mesh.position.copy(p.position);
        mesh.scale.copy(p.size);
        root.add(mesh);
        return { mesh, hz: p.beaconHz!, color: material.color.clone() };
      });
    const skyline = root.parent?.getObjectByName('city-panorama');
    if (skyline instanceof Panorama) this.panorama = skyline;
    this.panels = [-1, 0, 1, 2].map((band) => {
      const view = createDisplayPanels(
        defs.filter(
          (p) =>
            !p.beaconHz && !p.label && (p.grid ? (p.band ?? 0) : -1) === band,
        ),
      );
      root.add(view.root);
      const materials = view.root.children.flatMap((mesh) =>
        mesh instanceof Mesh && mesh.material instanceof MeshBasicMaterial
          ? [{ material: mesh.material, color: mesh.material.color.clone() }]
          : [],
      );
      return { band, view, materials };
    });
    const depths = level.blocks
      .filter((b) => b.material === 'facade')
      .map((b) => -b.position.z);
    const near = Math.min(...depths),
      span = Math.max(...depths) - near;
    const localFacade = (material: Mesh['material']) => {
      if (
        !(material instanceof MeshStandardMaterial) ||
        !facadeGrids.has(material)
      )
        return material;
      if (!this.facade) {
        this.facade = createUrbanMaterial('facade');
        this.facade.name = material.name;
        facadeGrids
          .get(this.facade)!
          .depth.value.set(near + span / 3, near + (2 * span) / 3);
      }
      return this.facade;
    };
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = Array.isArray(o.material)
        ? o.material.map(localFacade)
        : localFacade(o.material);
    });
    let ambient: StyleLights | undefined;
    root.traverse((o) => {
      if (o instanceof StyleLights) ambient = o;
    });
    this.ambient = ambient;
    if (restored) {
      this.elapsed = Infinity;
      this.update(true, 0, false);
      this.syncAmbient();
    }
  }
  async loadGridModels(
    decor: NonNullable<LevelDefinition['decor']>,
    root: Group,
  ) {
    this.gridModels.name = 'grid-models';
    root.add(this.gridModels);
    await Promise.all(
      decor
        .filter((d) => d.grid)
        .map(async (d) => {
          const model = await cloneCityModel(d.model);
          if (!model || this.disposed) return;
          const materials = new Map<Material, MeshBasicMaterial>();
          const lampMaterial = (source: Material) => {
            if (
              !(
                source instanceof MeshBasicMaterial ||
                source instanceof MeshStandardMaterial
              ) ||
              !(source.userData.bloom || source.name === 'mat_light_panel')
            )
              return source;
            let material = materials.get(source);
            if (!material) {
              material = new MeshBasicMaterial({
                color: d.tint ?? '#fff1d6',
                map: source.map,
                toneMapped: false,
                polygonOffset: source.polygonOffset,
                polygonOffsetFactor: source.polygonOffsetFactor,
                polygonOffsetUnits: source.polygonOffsetUnits,
              });
              material.userData.bloom = true;
              const color = material.color.clone();
              material.color.multiplyScalar(
                gridBrightness(this.elapsed, false),
              );
              this.modelLamps.push({ source, material, color });
              materials.set(source, material);
            }
            return material;
          };
          model.traverse((o) => {
            if (o instanceof Mesh)
              o.material = Array.isArray(o.material)
                ? o.material.map(lampMaterial)
                : lampMaterial(o.material);
          });
          model.position.copy(d.position);
          model.rotation.y = d.yaw ?? 0;
          model.scale.setScalar(d.scale ?? 1);
          this.gridModels.add(model);
        }),
    );
  }
  update(dark: boolean, dt: number, flashes: boolean) {
    this.elapsed = dark ? this.elapsed + dt : 0;
    const brightness = gridBrightness(this.elapsed, flashes);
    for (const { light, intensity } of this.lamps) {
      const scale = gridBrightness(
        this.elapsed - (light.band ?? 0) * tuning.missions.blackout.bandDelayS,
        flashes,
      );
      light.intensity = intensity * scale;
      if (dark) blackoutLightScale.set(light, scale);
      else blackoutLightScale.delete(light);
    }
    for (const { source, material, color } of this.modelLamps) {
      material.color.copy(color).multiplyScalar(brightness);
      if (material.map !== source.map) {
        material.map = source.map;
        material.needsUpdate = true;
      }
    }
    this.timeS += dt;
    for (const { mesh, hz, color } of this.beacons)
      mesh.material.color
        .copy(color)
        .multiplyScalar(
          flashes ? 0.68 + 0.32 * Math.cos(this.timeS * 2 * Math.PI * hz) : 1,
        );
    const bandScale = (band: number) =>
      gridBrightness(
        this.elapsed - band * tuning.missions.blackout.bandDelayS,
        false,
      );
    if (this.facade)
      facadeGrids
        .get(this.facade)!
        .bands.value.set(bandScale(0), bandScale(1), bandScale(2));
    this.panorama?.setWindowGrid(bandScale(0), bandScale(1), bandScale(2));
    for (const { band, materials } of this.panels) {
      if (band < 0) continue;
      const value = gridBrightness(
        this.elapsed - band * tuning.missions.blackout.bandDelayS,
        flashes,
      );
      for (const { material, color } of materials)
        material.color.copy(color).multiplyScalar(value);
    }
    const ambient = tuning.missions.blackout.ambientScale;
    this.ambientScale = ambient + (1 - ambient) * brightness;
  }
  syncAmbient() {
    this.ambient?.sync(this.ambientScale);
  }
  dispose() {
    this.disposed = true;
    this.gridModels.removeFromParent();
    for (const lamp of this.modelLamps) lamp.material.dispose();
    for (const { mesh } of this.beacons) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
    for (const mesh of this.placards) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    this.sphere.dispose();
    this.facade?.userData.bloomMaterial?.dispose();
    this.facade?.dispose();
    this.panorama?.setWindowGrid(1, 1, 1);
    for (const { light } of this.lamps) blackoutLightScale.delete(light);
    for (const { view } of this.panels) view.dispose();
  }
}
