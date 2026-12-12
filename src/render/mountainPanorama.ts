import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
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
import type { Box3, Material, Object3D } from 'three';
import { Rng } from '../core/rng';
import { tuning } from '../core/tuning';
import {
  domeHeight,
  groundHeight,
  mountainNoise,
  octagonDistance,
  rimRadius,
  summitHeight,
} from './mountainLayout';
import {
  createCityBandMaterial,
  createCloudMaterial,
  createCloudSeaMaterial,
  createGlowMaterial,
  createGrassMaterial,
  createGroundMaterial,
  createMountainMaterial,
  createMountainSky,
  createMountainUniforms,
  syncMountainUniforms,
} from './mountainMaterials';
import type { horizonParameters } from './horizon';

interface Part {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotation?: Quaternion;
  data?: [number, number, number, number];
}

/**
 * Tło dzikiego szczytu (boss5): kopuła nieba, murawa kopuły z kępami trawy, zbocze opadające do morza chmur,
 * pasma mgły (także przelewające się przez krawędź) i megamiasto na horyzoncie w jednym kierunku.
 * Tylko render: bez kolizji i zależności od symulacji. Środek szczytu to początek układu (0, 0).
 */
export class MountainPanorama extends Group {
  private signature = '';
  private readonly uniforms;
  private readonly owned: (BufferGeometry | Material)[] = [];
  private key?: DirectionalLight;
  private readonly m = new Matrix4();
  private readonly v = new Vector3();
  private readonly s = new Vector3();
  private readonly q = new Quaternion();
  constructor(
    private readonly seed: string,
    private readonly floorY: number,
    private readonly exclusion?: Box3,
  ) {
    super();
    this.name = 'mountain-panorama';
    this.uniforms = createMountainUniforms(floorY);
  }
  sync(dt: number, horizon?: ReturnType<typeof horizonParameters>): void {
    const t = tuning.mountain;
    this.visible = tuning.render.panoramaEnabled > 0;
    syncMountainUniforms(this.uniforms, dt);
    const signature = JSON.stringify(t);
    if (this.visible && signature !== this.signature) {
      this.signature = signature;
      this.release();
      this.build();
    }
    this.getObjectByName('mountain-sky-dome')?.scale.setScalar(
      horizon?.domeRadiusM ?? t.skyRadiusM,
    );
    this.aimKeyAtMoon();
  }
  /** Światło kluczowe sceny pada od księżyca (z obrazu nieba), z minimalnym wzniesieniem. */
  private aimKeyAtMoon(): void {
    if (!this.visible) return;
    if (!this.key) {
      let root: Object3D | null = this.parent;
      while (root?.parent) root = root.parent;
      if (!root) return;
      root.traverse((o) => {
        if (!this.key && o instanceof DirectionalLight) this.key = o;
      });
      if (!this.key) return;
    }
    const d = this.uniforms.moonDir.value;
    const minEl = (tuning.mountain.moonKeyMinDeg * Math.PI) / 180;
    const horizontal = Math.hypot(d.x, d.z) || 1;
    const el = Math.max(Math.asin(Math.min(1, d.y)), minEl);
    this.key.position.set(
      (d.x / horizontal) * Math.cos(el) * 20,
      Math.sin(el) * 20,
      (d.z / horizontal) * Math.cos(el) * 20,
    );
    this.key.target.position.set(0, 0, 0);
    this.key.target.updateMatrixWorld();
  }
  private mesh(
    name: string,
    geometry: BufferGeometry,
    material: Material,
    parts: Part[] = [{ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 }],
    noOutline = true,
  ): InstancedMesh {
    const data = new Float32Array(parts.length * 4);
    const mesh = new InstancedMesh(geometry, material, parts.length);
    parts.forEach((p, i) => {
      this.q.identity();
      this.m.compose(
        this.v.set(p.x, p.y, p.z),
        p.rotation ?? this.q,
        this.s.set(p.sx, p.sy, p.sz),
      );
      mesh.setMatrixAt(i, this.m);
      data.set(p.data ?? [0, 1, 0, 0], i * 4);
    });
    geometry.setAttribute(
      'mountainData',
      new InstancedBufferAttribute(data, 4),
    );
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = name;
    mesh.frustumCulled = false;
    if (noOutline) mesh.userData.noOutline = true;
    this.owned.push(geometry, material);
    this.add(mesh);
    return mesh;
  }
  private build(): void {
    const t = tuning.mountain;
    const u = this.uniforms;
    const rng = new Rng(this.seed).fork('mountain');
    const floor = this.floorY;
    this.buildGround(rng);

    // --- Zbocze: siatka biegunowa od krawędzi kopuły w dół.
    const segs = Math.max(16, Math.floor(t.terrainSegments));
    const rings = Math.max(8, Math.floor(t.terrainRings));
    const positions: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= rings; i++) {
      const f = i / rings;
      for (let j = 0; j <= segs; j++) {
        const angle = (j / segs) * Math.PI * 2;
        const rim = rimRadius(angle, t.rimApothemM);
        const r = rim - 0.3 + Math.pow(f, 2.2) * t.terrainRadiusM;
        const x = Math.sin(angle) * r,
          z = -Math.cos(angle) * r;
        positions.push(x, floor + summitHeight(x, z) - (i === 0 ? 0.05 : 0), z);
      }
    }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < segs; j++) {
        const a = i * (segs + 1) + j,
          b = a + 1,
          c = a + segs + 1,
          d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    const terrain = new BufferGeometry();
    terrain.setAttribute('position', new Float32BufferAttribute(positions, 3));
    terrain.setIndex(index);
    terrain.computeVertexNormals();
    this.mesh(
      'mountain-terrain',
      terrain,
      createMountainMaterial(u, 'terrain'),
    );

    // --- Morze chmur.
    const sea = new CircleGeometry(t.cloudSeaRadiusM, 200);
    sea.rotateX(-Math.PI / 2);
    const seaMaterial = createCloudSeaMaterial(u);
    const seaMesh = new Mesh(sea, seaMaterial);
    seaMesh.name = 'mountain-cloud-sea';
    seaMesh.position.y = floor + t.cloudSeaY;
    seaMesh.frustumCulled = false;
    seaMesh.renderOrder = -2;
    seaMesh.userData.noOutline = true;
    this.owned.push(sea, seaMaterial);
    this.add(seaMesh);

    this.buildCity();

    // --- Pasma mgły: wokół i pod szczytem, przelewające się przez krawędź, niskie smugi nad areną.
    const clouds: Part[] = [];
    const band = (
      angle: number,
      r: number,
      y: number,
      w: number,
      h: number,
      opacity: number,
      speed: number,
    ) =>
      clouds.push({
        x: Math.sin(angle) * r,
        y,
        z: -Math.cos(angle) * r,
        sx: w,
        sy: h,
        sz: 1,
        data: [
          rng.float(0, 10),
          opacity / Math.max(t.cloudOpacity, 1e-3),
          rng.chance(0.5) ? 1 : 0,
          speed,
        ],
      });
    for (let i = 0; i < t.clouds; i++) {
      const angle = rng.float(0, Math.PI * 2);
      const r =
        t.cloudMinM + Math.pow(rng.next(), 1.4) * (t.cloudMaxM - t.cloudMinM);
      const size = t.cloudSizeM * rng.float(0.6, 1.5) * (0.6 + r / t.cloudMaxM);
      band(
        angle,
        r,
        floor + rng.float(t.cloudMinY, t.cloudMaxY) * Math.min(1, r / 90),
        size,
        size * rng.float(0.28, 0.42),
        t.cloudOpacity * rng.float(0.5, 1),
        rng.float(0.6, 1.4),
      );
    }
    for (let i = 0; i < t.mistBands; i++) {
      const angle = rng.float(0, Math.PI * 2);
      const size = rng.float(16, 30);
      band(
        angle,
        rimRadius(angle, t.rimApothemM) + rng.float(4, 22),
        floor + rng.float(-4, 1.5),
        size,
        size * 0.22,
        t.mistOpacity,
        0.5,
      );
    }
    for (let i = 0; i < t.spillBands; i++) {
      const angle = ((i + rng.float(0, 1)) / t.spillBands) * Math.PI * 2;
      const size = rng.float(14, 26);
      band(
        angle,
        rimRadius(angle, t.wallApothemM) + rng.float(-3, 5),
        floor + domeHeight(0, t.wallApothemM + 2) + rng.float(-0.4, 1.2),
        size,
        size * rng.float(0.16, 0.24),
        t.spillOpacity * rng.float(0.6, 1),
        rng.float(0.6, 1.2),
      );
    }
    for (let i = 0; i < t.mistInnerBands; i++) {
      const angle = rng.float(0, Math.PI * 2);
      const size = rng.float(12, 22);
      band(
        angle,
        rng.float(5, t.wallApothemM - 4),
        floor + rng.float(0.4, 1.4),
        size,
        size * 0.16,
        t.mistInnerOpacity,
        0.35,
      );
    }
    const cloudMesh = this.mesh(
      'mountain-clouds',
      new PlaneGeometry(1, 1),
      createCloudMaterial(u),
      clouds,
    );
    cloudMesh.renderOrder = -1;

    // --- Niebo.
    const sphere = new SphereGeometry(1, 96, 64),
      skyMaterial = createMountainSky(u);
    const sky = new Mesh(sphere, skyMaterial);
    sky.name = 'mountain-sky-dome';
    sky.scale.setScalar(t.skyRadiusM);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    sky.userData.noOutline = true;
    this.owned.push(sphere, skyMaterial);
    this.add(sky);
    void this.exclusion;
  }
  /** Murawa kopuły (siatka biegunowa do krawędzi ośmiokąta) i kępy trawy. */
  private buildGround(rng: Rng): void {
    const t = tuning.mountain;
    const floor = this.floorY;
    const rings = Math.max(8, Math.floor(t.groundRings));
    const segs = Math.max(16, Math.floor(t.groundSegments));
    const positions: number[] = [0, floor + groundHeight(0, 0), 0];
    const ground: number[] = [0, 0];
    const index: number[] = [];
    for (let i = 1; i <= rings; i++) {
      const f = Math.pow(i / rings, 0.85);
      for (let j = 0; j < segs; j++) {
        const angle = (j / segs) * Math.PI * 2;
        const r = rimRadius(angle, t.rimApothemM) * f;
        const x = Math.sin(angle) * r,
          z = -Math.cos(angle) * r;
        const h = groundHeight(x, z);
        positions.push(x, floor + h, z);
        const q = octagonDistance(x, z);
        ground.push(
          h - domeHeight(x, z),
          Math.max(
            0,
            (q - t.wallApothemM + 3) / (t.rimApothemM - t.wallApothemM + 3),
          ),
        );
      }
    }
    const at = (i: number, j: number) =>
      i === 0 ? 0 : 1 + (i - 1) * segs + (j % segs);
    for (let j = 0; j < segs; j++) index.push(0, at(1, j + 1), at(1, j));
    for (let i = 1; i < rings; i++)
      for (let j = 0; j < segs; j++) {
        const a = at(i, j),
          b = at(i, j + 1),
          c = at(i + 1, j),
          d = at(i + 1, j + 1);
        index.push(a, b, c, b, d, c);
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('ground', new Float32BufferAttribute(ground, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const material = createGroundMaterial(this.uniforms);
    const mesh = new Mesh(geometry, material);
    mesh.name = 'mountain-ground';
    mesh.receiveShadow = true;
    this.owned.push(geometry, material);
    this.add(mesh);

    // Kępy: 9 źdźbeł w wachlarzu, ciemna podstawa, płowy czubek.
    const blades = 15;
    const bp: number[] = [],
      bc: number[] = [];
    const base = [0.08, 0.09, 0.06],
      tip = [0.3, 0.29, 0.19];
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + b * 0.7;
      const lean = 0.04 + (b % 4) * 0.035;
      const h = 0.55 + ((b * 37) % 10) / 20;
      const ox = Math.cos(a) * 0.05 * ((b % 3) + 1) * 0.5,
        oz = Math.sin(a) * 0.05 * ((b % 3) + 1) * 0.5;
      const px = -Math.sin(a) * 0.012,
        pz = Math.cos(a) * 0.012;
      const tx = ox + Math.cos(a) * lean,
        tz = oz + Math.sin(a) * lean;
      bp.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tx, h, tz);
      bc.push(...base, ...base, ...tip);
    }
    const tuft = new BufferGeometry();
    tuft.setAttribute('position', new Float32BufferAttribute(bp, 3));
    tuft.setAttribute('color', new Float32BufferAttribute(bc, 3));
    tuft.computeVertexNormals();
    const tufts: Part[] = [];
    for (let i = 0; tufts.length < t.grassTufts && i < t.grassTufts * 3; i++) {
      const angle = rng.float(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * rimRadius(angle, t.wallApothemM + 3.5);
      const x = Math.sin(angle) * r,
        z = -Math.cos(angle) * r;
      const relief = groundHeight(x, z) - domeHeight(x, z);
      // Bez trawy w zagłębieniach ze śniegiem i rzadziej na rzadkiej murawie.
      if (relief < -0.03) continue;
      if (mountainNoise(x * 0.12 + 5, z * 0.12 - 2, 2) < -0.25) continue;
      const h = t.grassHeightM * rng.float(0.55, 1.35);
      const spread = rng.float(0.6, 1.1);
      tufts.push({
        x,
        y: floor + groundHeight(x, z) - 0.02,
        z,
        sx: spread,
        sy: h,
        sz: spread,
        rotation: new Quaternion().setFromAxisAngle(
          new Vector3(0, 1, 0),
          rng.float(0, Math.PI * 2),
        ),
      });
    }
    const grass = this.mesh(
      'mountain-grass',
      tuft,
      createGrassMaterial(this.uniforms),
      tufts,
      false,
    );
    grass.frustumCulled = false;
  }
  /**
   * Megamiasto: dwa pasy z tekstur `summit/city*` (dalszy i bliższy, paralaksa) na wycinkach walca,
   * kłęby chmur u podnóża i szeroka łuna odbita w chmurach. Linia `cityBaseRow` obrazu leży na morzu chmur.
   */
  private buildCity(): void {
    const t = tuning.mountain;
    const u = this.uniforms;
    const yaw = (t.cityYawDeg * Math.PI) / 180;
    const spread = (t.citySpreadDeg * Math.PI) / 180;
    const sea = this.floorY + t.cloudSeaY;
    for (const [layer, dist, arc] of [
      ['far', t.cityFarDistM, spread * 1.12],
      ['near', t.cityDistM, spread],
    ] as const) {
      const height = (dist * arc) / 4;
      const geometry = new CylinderGeometry(
        dist,
        dist,
        height,
        96,
        1,
        true,
        Math.PI - yaw - arc / 2,
        arc,
      );
      const material = createCityBandMaterial(u, layer);
      const band = new Mesh(geometry, material);
      band.name = `mountain-city-band-${layer}`;
      band.position.y = sea - height * (1 - t.cityBaseRow) + height / 2;
      band.frustumCulled = false;
      band.renderOrder = layer === 'far' ? -4 : -3;
      band.userData.noOutline = true;
      this.owned.push(geometry, material);
      this.add(band);
    }
    // Kłęby chmur przed podnóżem miasta.
    const bank: Part[] = [];
    for (let i = 0; i < 26; i++) {
      const a = yaw + (i / 25 - 0.5) * spread * 1.1;
      const dist = t.cityDistM * (0.6 + (i % 3) * 0.1);
      bank.push({
        x: Math.sin(a) * dist,
        y: sea + 20 + (i % 4) * 18,
        z: -Math.cos(a) * dist,
        sx: 700 + (i % 5) * 120,
        sy: 190 + (i % 3) * 50,
        sz: 1,
        data: [i * 1.7, 1.6, i % 2, 0.05],
      });
    }
    const cloudBank = this.mesh(
      'mountain-city-clouds',
      new PlaneGeometry(1, 1),
      createCloudMaterial(u),
      bank,
    );
    cloudBank.renderOrder = -1;
    // Łuna: szerokie, miękkie plamy ciepłego światła nad miastem.
    const glows: Part[] = [];
    for (let i = 0; i < 6; i++) {
      const a = yaw + (i / 5 - 0.5) * spread * 0.8;
      glows.push({
        x: Math.sin(a) * t.cityDistM * 1.05,
        y: sea + 120 + (i % 2) * 160,
        z: -Math.cos(a) * t.cityDistM * 1.05,
        sx: t.cityDistM * spread * 0.4,
        sy: 900,
        sz: 1,
        data: [0, 0.16 * t.cityGlow, i % 3 === 2 ? 2 : i % 2, 0],
      });
    }
    const glowMesh = this.mesh(
      'mountain-city-glow',
      new PlaneGeometry(1, 1),
      createGlowMaterial(u),
      glows,
    );
    glowMesh.renderOrder = -1;
  }
  private release(): void {
    for (const child of [...this.children]) {
      if (child instanceof InstancedMesh) child.dispose();
    }
    for (const resource of this.owned) resource.dispose();
    this.owned.length = 0;
    this.clear();
  }
  dispose(): void {
    this.release();
    this.removeFromParent();
  }
}
