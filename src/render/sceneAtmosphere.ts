import {
  Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { Box3, PerspectiveCamera, Scene, Vector2 } from 'three';
import { tuning } from '../core/tuning';
import { Panorama } from './panorama';
import { ForestPanorama } from './forestPanorama';
import { MountainPanorama } from './mountainPanorama';
import { createCityGroundMaterial } from './skyMaterials';
import { horizonParameters, type WorldEnvelope } from './horizon';
import { applyTheme, resolveTheme } from './themes';

export class SceneAtmosphere {
  readonly theme;
  private readonly restore: () => void;
  private readonly background;
  private readonly previousFloor: unknown;
  private readonly previousRipples: unknown;
  private readonly previousClip: { near: number; far: number } | undefined;
  private ground?: Mesh<PlaneGeometry, MeshBasicMaterial | ShaderMaterial>;
  private waterPlane?: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private panorama?: Panorama | ForestPanorama | MountainPanorama;
  private panoramaKind = '';
  private disposed = false;
  constructor(
    private readonly scene: Scene,
    themeId: string | undefined,
    private readonly seed: string,
    private readonly floorY: number,
    private readonly panoramaExclusion?: Box3,
    private readonly envelope?: WorldEnvelope,
    private readonly camera?: PerspectiveCamera,
    private readonly water?: { shoreZ: number; y: number; color: string },
    deferSync = false,
    private readonly panoramaDropM = 0,
  ) {
    this.previousClip = camera && { near: camera.near, far: camera.far };
    this.theme = resolveTheme(themeId);
    this.background = scene.background;
    this.previousFloor = scene.userData.reflectionFloorY;
    this.previousRipples = scene.userData.rainRippleAmount;
    this.restore = applyTheme(this.theme);
    scene.background = new Color(tuning.render.world);
    scene.userData.reflectionFloorY = floorY;
    scene.userData.rainRippleAmount = this.theme.rain.enabled
      ? this.theme.rain.density
      : 0;
    if (!deferSync) this.sync(0);
  }
  horizon() {
    if (!this.envelope) return undefined;
    const base = horizonParameters(this.envelope, {
      nearM: tuning.render.fogNear,
      farM: tuning.render.fogFar,
    });
    if (tuning.render.panoramaKind === 'mountain') {
      // Szczyt: dalekie zbocza i morze chmur; bliska płaszczyzna zostaje (viewmodel), mgła jak w motywie.
      const m = tuning.mountain;
      const domeRadiusM = m.skyRadiusM;
      const far = Math.max(
        base.far,
        m.cloudSeaRadiusM + base.radiusM + tuning.horizon.clipClearanceM,
      );
      return { ...base, expanded: false, domeRadiusM, far };
    }
    if (tuning.render.panoramaKind === 'forest') {
      const domeRadiusM = tuning.forest.skyRadiusM;
      const far = Math.max(
        base.far,
        domeRadiusM + base.radiusM + tuning.horizon.clipClearanceM,
      );
      return {
        ...base,
        domeRadiusM,
        far,
        near: Math.max(base.near, far / tuning.horizon.nearRatio),
      };
    }
    const h = tuning.horizon;
    if (this.panoramaDropM < h.elevated.minDropM) return base;
    // Wysoko położona mapa (np. 60. piętro): dalekie pierścienie leżą głęboko w kanionie,
    // więc płaszczyzna `far` i kopuła muszą objąć pełną przekątną 3D aż do dna miasta.
    const dropReach =
      Math.hypot(
        base.ringsM[3]! + h.domeClearanceM,
        this.panoramaDropM + h.elevated.crownMaxY,
      ) + base.radiusM;
    const domeRadiusM = Math.max(base.domeRadiusM, dropReach);
    const far = Math.max(base.far, domeRadiusM + h.clipClearanceM);
    const near = Math.max(base.near, far / h.nearRatio);
    return { ...base, domeRadiusM, far, near };
  }
  sync(dt: number): void {
    if (this.disposed) return;
    const horizon = this.horizon();
    if (
      horizon &&
      this.camera &&
      (this.camera.near !== horizon.near || this.camera.far !== horizon.far)
    ) {
      this.camera.near = horizon.near;
      this.camera.far = horizon.far;
      this.camera.updateProjectionMatrix();
    }
    this.scene.userData.horizon = horizon?.expanded ? horizon : undefined;
    const elevated = this.panoramaDropM >= tuning.horizon.elevated.minDropM;
    const showGround =
      tuning.render.panoramaKind !== 'forest' &&
      tuning.render.panoramaKind !== 'mountain' &&
      !!(horizon && (horizon.expanded || elevated));
    if (showGround) {
      if (!this.ground) {
        this.ground = new Mesh(
          new PlaneGeometry(2, 2),
          elevated ? createCityGroundMaterial() : new MeshBasicMaterial(),
        );
        // Zaraz po kopule nieba (-10), przed resztą obiektów przezroczystych.
        if (elevated) this.ground.renderOrder = -9;
        this.ground.name = 'outer-ground';
        this.ground.rotation.x = -Math.PI / 2;
        this.scene.add(this.ground);
      }
      this.ground.position.set(
        horizon.center.x,
        this.envelope!.bounds.min.y -
          (elevated ? this.panoramaDropM : 0) -
          tuning.horizon.groundOffsetM,
        horizon.center.z,
      );
      this.ground.scale.setScalar(horizon.far + horizon.radiusM);
      if (this.ground.material instanceof ShaderMaterial) {
        const e = tuning.horizon.elevated;
        const u = this.ground.material.uniforms;
        // Brzeg gaśnie przed płaszczyzną `far` kamery, więc nic go nie ucina.
        const reach = Math.max(
          1,
          Math.sqrt(Math.max(0, horizon.far ** 2 - this.panoramaDropM ** 2)) -
            horizon.radiusM -
            tuning.horizon.clipClearanceM,
        );
        (u.center!.value as Vector2).set(horizon.center.x, horizon.center.z);
        (u.fadeRange!.value as Vector2).set(reach * e.groundFadeStart, reach);
        (u.groundColor!.value as Color).set(tuning.horizon.groundColor);
        u.streetPitchM!.value = e.groundStreetPitchM;
        u.lightStrength!.value = e.groundLightStrength;
      } else this.ground.material.color.set(tuning.horizon.groundColor);
      if (horizon.expanded && this.water) {
        if (!this.waterPlane) {
          this.waterPlane = new Mesh(
            new PlaneGeometry(1, 1),
            new MeshBasicMaterial({ color: this.water.color }),
          );
          this.waterPlane.name = 'outer-water';
          this.waterPlane.rotation.x = -Math.PI / 2;
          this.scene.add(this.waterPlane);
        }
        const extent = horizon.far + horizon.radiusM;
        this.waterPlane.position.set(
          horizon.center.x,
          this.water.y,
          this.water.shoreZ + extent / 2,
        );
        this.waterPlane.scale.set(2 * extent, extent, 1);
      }
      if (horizon.expanded)
        (this.scene.background as Color).set(tuning.render.fogColor);
    } else if (this.ground) {
      (this.scene.background as Color).set(tuning.render.world);
    }
    if (this.ground) this.ground.visible = showGround;
    if (this.waterPlane) this.waterPlane.visible = !!horizon?.expanded;
    const kind =
      tuning.render.panoramaKind === 'forest' ||
      tuning.render.panoramaKind === 'mountain'
        ? tuning.render.panoramaKind
        : 'city';
    if (this.panoramaKind !== kind) {
      this.panorama?.dispose();
      this.panorama = undefined;
      this.panoramaKind = kind;
    }
    if (!this.panorama && tuning.render.panoramaEnabled > 0) {
      this.panorama =
        kind === 'forest'
          ? new ForestPanorama(this.seed, this.floorY, this.panoramaExclusion)
          : kind === 'mountain'
            ? new MountainPanorama(
                this.seed,
                this.floorY,
                this.panoramaExclusion,
              )
            : new Panorama(
                this.seed,
                this.floorY - this.panoramaDropM,
                this.panoramaExclusion,
                this.panoramaDropM,
              );
      this.scene.add(this.panorama);
    }
    this.panorama?.sync(dt, horizon);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.panorama?.dispose();
    this.ground?.removeFromParent();
    this.ground?.geometry.dispose();
    this.ground?.material.dispose();
    this.waterPlane?.removeFromParent();
    this.waterPlane?.geometry.dispose();
    this.waterPlane?.material.dispose();
    delete this.scene.userData.horizon;
    if (this.camera && this.previousClip) {
      this.camera.near = this.previousClip.near;
      this.camera.far = this.previousClip.far;
      this.camera.updateProjectionMatrix();
    }
    this.scene.background = this.background;
    if (this.previousFloor === undefined)
      delete this.scene.userData.reflectionFloorY;
    else this.scene.userData.reflectionFloorY = this.previousFloor;
    if (this.previousRipples === undefined)
      delete this.scene.userData.rainRippleAmount;
    else this.scene.userData.rainRippleAmount = this.previousRipples;
    this.restore();
  }
}
