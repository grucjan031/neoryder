import {
  Box3,
  BoxGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { tuning } from '../core/tuning';
import type { horizonParameters } from './horizon';
import { buildSkyline } from './skyline';
import {
  createAdMaterial,
  createBeaconMaterial,
  createBuildingMaterial,
  createFlybyMaterial,
  createSkyMaterial,
  createSkyUniforms,
  createTrafficMaterial,
} from './skyMaterials';

/**
 * Wyłącznie tło: seed osobnego strumienia, brak ciał fizycznych, brak świateł.
 * Standardowo 7 meshy: wieżowce (1 InstancedMesh), światła ostrzegawcze, pojazdy,
 * 3 hologramy reklam i kopuła nieba (łuna + chmury) w podgrupie `sky`.
 * Dla wysoko położonych map (`dropM >= tuning.horizon.elevated.minDropM`) dokłada
 * 6 billboardów na sąsiednich wieżowcach oraz osobną pulę bliskich przelotów (1 InstancedMesh).
 */
export class Panorama extends Group {
  private signature = '';
  private readonly uniforms = createSkyUniforms();
  private readonly horizonColor = new Color();
  private readonly quad = new PlaneGeometry(1, 1);
  private readonly sphere = new SphereGeometry(1, 32, 16);
  private readonly buildingMaterial = createBuildingMaterial(this.uniforms);
  private readonly beaconMaterial = createBeaconMaterial(this.uniforms);
  private readonly trafficMaterial = createTrafficMaterial(this.uniforms);
  private readonly flybyMaterial = createFlybyMaterial(this.uniforms);
  private readonly skyMaterial = createSkyMaterial(this.uniforms);
  private readonly sky = new Group();
  private readonly owned: (BufferGeometry | Material)[] = [];
  constructor(
    private readonly seed: string,
    private readonly floorY: number,
    private readonly exclusion?: Box3,
    private readonly dropM = 0,
  ) {
    super();
    this.name = 'city-panorama';
    this.uniforms.floorY.value = floorY;
    this.uniforms.roomFloorY.value = floorY + dropM;
    this.sky.name = 'city-sky';
    const dome = new Mesh(this.sphere, this.skyMaterial);
    dome.name = 'sky-dome';
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    dome.userData.noOutline = true;
    this.sky.add(dome);
  }
  setWindowGrid(near: number, middle: number, far: number) {
    this.uniforms.windowGrid.value.set(near, middle, far);
  }
  sync(dt: number, horizon?: ReturnType<typeof horizonParameters>): void {
    const t = tuning.render;
    const c = tuning.city;
    const h = tuning.horizon;
    const he = h.elevated;
    const ce = c.elevated;
    const elevated = this.dropM >= he.minDropM;
    this.visible = t.panoramaEnabled > 0;
    const u = this.uniforms;
    u.time.value += dt;
    u.elevated.value = elevated ? 1 : 0;
    u.roomFloorY.value = this.floorY + this.dropM;
    u.wall.value.set(c.panoramaWall);
    u.windowEmission.value = c.panoramaWindowEmission;
    u.beaconBrightness.value = c.panoramaBeaconBrightness;
    u.glowStrength.value = c.skyGlowStrength;
    u.cloudStrength.value = c.skyCloudStrength;
    u.cloudSpeed.value = c.skyCloudSpeed;
    u.windowCycleHz.value = ce.windowCycleHz;
    u.windowAnimatedShare.value = ce.windowAnimatedShare;
    u.windowFadeShare.value = ce.windowFadeShare;
    u.hazeNearM.value = ce.hazeNearM;
    u.hazeFarM.value = ce.hazeFarM;
    u.canyonGlowDepthM.value = ce.canyonGlowDepthM;
    u.canyonGlowStrength.value = ce.canyonGlowStrength;
    u.flybyPeriodS.value = ce.flybyPeriodS;
    u.flybySpeedMps.value = ce.flybySpeedMps;
    u.flybySize.value.set(ce.flybyLengthM, ce.flybyHeightM);
    u.skyHazeColor.value
      .set(t.fogColor)
      .lerp(this.horizonColor.set(t.skyHorizon), 0.35);
    this.sky.scale.setScalar(
      horizon?.domeRadiusM ?? tuning.horizon.legacyDomeM,
    );
    this.position.set(
      horizon?.expanded ? horizon.center.x : 0,
      0,
      horizon?.expanded ? horizon.center.z : 0,
    );
    const facadeBounds = this.exclusion
      ? {
          minX: this.exclusion.min.x - this.position.x,
          maxX: this.exclusion.max.x - this.position.x,
          minZ: this.exclusion.min.z - this.position.z,
          maxZ: this.exclusion.max.z - this.position.z,
        }
      : undefined;
    const signature = [
      t.panoramaDensity,
      t.panoramaHeight,
      c.panoramaTraffic,
      h.firstLandmarkM,
      h.secondLandmarkM,
      h.thirdLandmarkM,
      h.trafficMinM,
      h.trafficMaxM,
      h.freestandingAdM,
      this.dropM,
      elevated ? 1 : 0,
      ...(elevated
        ? [
            he.minDropM,
            he.towerCount,
            he.towerNearM,
            he.towerFarM,
            he.towerClearanceM,
            he.towerMinWidthM,
            he.towerMaxWidthM,
            he.crownMinY,
            he.crownMaxY,
            he.setbackHeightM,
            he.setbackScale,
            he.mastHeightM,
            he.mastWidthM,
            he.beaconPeriodS,
            he.beaconSizeM,
            he.adCount,
            he.adMinY,
            he.adMaxY,
            he.adOffsetM,
            he.canyonTrafficMinY,
            he.canyonTrafficMaxY,
            he.windowTrafficMax,
            he.windowTrafficNearM,
            he.windowTrafficFarM,
            he.windowTrafficMinY,
            he.windowTrafficMaxY,
            he.flybyClearanceM,
            he.flybyNorthY,
            he.flybyWestY,
            ...(facadeBounds
              ? [
                  facadeBounds.minX,
                  facadeBounds.maxX,
                  facadeBounds.minZ,
                  facadeBounds.maxZ,
                ]
              : []),
          ]
        : []),
      ...(horizon?.ringsM ?? [
        h.firstRingM,
        h.secondRingM,
        h.thirdRingM,
        h.fourthRingM,
      ]),
    ].join(':');
    if (!this.visible || signature === this.signature) return;
    this.signature = signature;
    this.release();
    this.add(this.sky);
    const layout = buildSkyline(this.seed, {
      floorY: this.floorY,
      dropM: this.dropM,
      ...(facadeBounds && { facadeBounds }),
      ...(horizon && {
        ringsM: horizon.ringsM,
        ringOffsetM: horizon.ringOffsetM,
      }),
      density: t.panoramaDensity,
      height: t.panoramaHeight,
      traffic: c.panoramaTraffic,
    });
    const matrix = new Matrix4();
    const rotation = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const position = new Vector3();
    const scale = new Vector3();

    // Wieżowce: jedna instancja na bryłę; parametry okien w atrybutach instancji.
    const box = new BoxGeometry(1, 1, 1);
    const cubeBounds = new Box3(
      new Vector3(-0.5, -0.5, -0.5),
      new Vector3(0.5, 0.5, 0.5),
    );
    const worldBounds = new Box3();
    const buildingMatrix = (b: (typeof layout.buildings)[number]) => {
      rotation.setFromAxisAngle(up, b.yaw);
      position.set(b.x, b.baseY + b.height / 2, b.z);
      scale.set(b.width, b.height, b.depth);
      return matrix.compose(position, rotation, scale);
    };
    const visibleBuildings = this.exclusion
      ? layout.buildings.filter(
          (b) =>
            !worldBounds
              .copy(cubeBounds)
              .applyMatrix4(buildingMatrix(b))
              .translate(this.position)
              .intersectsBox(this.exclusion!),
        )
      : layout.buildings;
    const n = visibleBuildings.length;
    const params = new Float32Array(n * 4);
    const params2 = new Float32Array(n * 4);
    box.setAttribute('params', new InstancedBufferAttribute(params, 4));
    box.setAttribute('params2', new InstancedBufferAttribute(params2, 4));
    const buildings = new InstancedMesh(box, this.buildingMaterial, n);
    buildings.name = 'skyline-buildings';
    visibleBuildings.forEach((b, i) => {
      buildings.setMatrixAt(i, buildingMatrix(b));
      params.set([b.seed, b.kind, b.windowColor, b.lit], i * 4);
      params2.set([b.accent, b.tone, b.layer, 0], i * 4);
    });
    buildings.instanceMatrix.needsUpdate = true;
    buildings.computeBoundingSphere();
    buildings.frustumCulled = false;
    this.owned.push(box);
    this.add(buildings);

    // Światła ostrzegawcze (bursztyn / ciepła biel): billboardy addytywne z bloomem.
    const beaconQuad = this.quad.clone();
    const beaconData = new Float32Array(layout.beacons.length * 4);
    beaconQuad.setAttribute(
      'beacon',
      new InstancedBufferAttribute(beaconData, 4),
    );
    const beacons = new InstancedMesh(
      beaconQuad,
      this.beaconMaterial,
      layout.beacons.length,
    );
    beacons.name = 'skyline-beacons';
    layout.beacons.forEach((b, i) => {
      beacons.setMatrixAt(i, matrix.makeTranslation(b.x, b.y, b.z));
      beaconData.set([b.size, b.period, b.phase, b.color], i * 4);
    });
    beacons.instanceMatrix.needsUpdate = true;
    beacons.frustumCulled = false;
    beacons.userData.noOutline = true;
    this.owned.push(beaconQuad);
    this.add(beacons);

    // Pojazdy: para świateł (ciepła biel z przodu, bursztyn z tyłu), ruch w shaderze.
    const trafficQuad = this.quad.clone();
    const lanes = new Float32Array(layout.lanes.length * 2 * 4);
    const lights = new Float32Array(layout.lanes.length * 2 * 2);
    layout.lanes.forEach((l, i) => {
      for (let k = 0; k < 2; k++) {
        lanes.set([l.radius, l.height, l.speed, l.phase], (i * 2 + k) * 4);
        lights.set(
          [
            k === 0 ? 1.4 * Math.sign(l.speed) : -1.4 * Math.sign(l.speed),
            k === 0 ? 1 : 0,
          ],
          (i * 2 + k) * 2,
        );
      }
    });
    trafficQuad.setAttribute('lane', new InstancedBufferAttribute(lanes, 4));
    trafficQuad.setAttribute('light', new InstancedBufferAttribute(lights, 2));
    const traffic = new InstancedMesh(
      trafficQuad,
      this.trafficMaterial,
      layout.lanes.length * 2,
    );
    traffic.name = 'skyline-traffic';
    traffic.frustumCulled = false;
    traffic.userData.noOutline = true;
    this.owned.push(trafficQuad);
    this.add(traffic);

    // Bliskie przeloty za szybą (tylko wysoko położone mapy, 1 InstancedMesh = 1 draw call).
    if (layout.flybys.length > 0) {
      const flybyQuad = this.quad.clone();
      const origins = new Float32Array(layout.flybys.length * 4);
      const dirs = new Float32Array(layout.flybys.length * 4);
      layout.flybys.forEach((f, i) => {
        origins.set([f.startX, f.height, f.startZ, f.phaseFrac], i * 4);
        dirs.set([f.dirX, f.dirZ, f.spanM, 0], i * 4);
      });
      flybyQuad.setAttribute(
        'flyOrigin',
        new InstancedBufferAttribute(origins, 4),
      );
      flybyQuad.setAttribute('flyDir', new InstancedBufferAttribute(dirs, 4));
      const flyby = new InstancedMesh(
        flybyQuad,
        this.flybyMaterial,
        layout.flybys.length,
      );
      flyby.name = 'skyline-flyby';
      flyby.frustumCulled = false;
      flyby.userData.noOutline = true;
      this.owned.push(flybyQuad);
      this.add(flyby);
    }

    // Hologramy reklam na fasadach (3 na zwykłych mapach, 6 na wysoko położonych).
    layout.ads.forEach((ad, i) => {
      const material = createAdMaterial(
        this.uniforms,
        ad.color,
        ad.style,
        i * 3.7 + 1,
        ad.width,
        ad.height,
      );
      const panel = new Mesh(this.quad, material);
      panel.name = 'skyline-ad';
      panel.position.set(ad.x, ad.y, ad.z);
      panel.rotation.y = ad.yaw;
      panel.scale.set(ad.width, ad.height, 1);
      panel.userData.noOutline = true;
      this.owned.push(material);
      this.add(panel);
    });
  }
  private release(): void {
    for (const child of this.children)
      if (child instanceof InstancedMesh) child.dispose();
    for (const item of this.owned) item.dispose();
    this.owned.length = 0;
    this.clear();
  }
  dispose(): void {
    this.release();
    this.removeFromParent();
    this.quad.dispose();
    this.sphere.dispose();
    this.buildingMaterial.dispose();
    this.beaconMaterial.dispose();
    this.trafficMaterial.dispose();
    this.flybyMaterial.dispose();
    this.skyMaterial.dispose();
  }
}
