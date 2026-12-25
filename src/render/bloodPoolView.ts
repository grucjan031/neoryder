import {
  CanvasTexture,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { bloodGrowth, type BloodPool } from '../civilians/bloodPools';
import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Nieregularna plama: biała maska z alfą, ciemniejsza w środku; kolor nadaje materiał. */
export function drawBloodTexture(
  canvas: HTMLCanvasElement,
  t: Tuning['civilians']['blood'],
): void {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rng = new Rng('blood-pool-texture');
  ctx.clearRect(0, 0, size, size);
  const half = size / 2;
  const blob = (x: number, y: number, radius: number, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.7, `rgba(255,255,255,${alpha * 0.9})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  // Rdzeń, dużo nieregularnych bryzg, kilka odległych kropel.
  blob(half, half, size * 0.4, 1);
  for (let i = 0; i < t.blobs; i++) {
    const angle = rng.float(0, Math.PI * 2);
    const distance = rng.float(0.05, t.blobSpread) * half;
    const radius = rng.float(0.1, 0.34) * half * (1 - distance / half / 1.4);
    blob(
      half + Math.cos(angle) * distance,
      half + Math.sin(angle) * distance * rng.float(0.8, 1.1),
      Math.max(2, radius),
      rng.float(0.7, 1),
    );
  }
  for (let i = 0; i < t.blobs / 3; i++) {
    const angle = rng.float(0, Math.PI * 2);
    const distance = rng.float(0.55, 0.92) * half;
    blob(
      half + Math.cos(angle) * distance,
      half + Math.sin(angle) * distance,
      rng.float(0.012, 0.04) * half * 2,
      rng.float(0.6, 0.95),
    );
  }
  // Ciemniejsze, grubsze środek względem jasnych brzegów (zgaszony, zakrzepły połysk).
  ctx.globalCompositeOperation = 'source-atop';
  const shade = ctx.createRadialGradient(half, half, 0, half, half, half);
  shade.addColorStop(0, 'rgba(0,0,0,0.38)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0.1)');
  shade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
}

/** Wspólny `InstancedMesh` dla wszystkich plam krwi; jedna ramka rysowania. */
export class BloodPoolView {
  readonly mesh: InstancedMesh;
  private readonly texture: CanvasTexture | undefined;
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly scale = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly axis = new Vector3(0, 1, 0);
  private readonly hidden = new Matrix4().makeScale(0, 0, 0);

  constructor(private readonly t: Tuning['civilians']['blood']) {
    const geometry = new PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    let map: CanvasTexture | undefined;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.max(32, Math.floor(t.textureSize));
      drawBloodTexture(canvas, t);
      map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;
    }
    this.texture = map;
    const material = new MeshStandardMaterial({
      color: t.color,
      map,
      emissive: t.emissive,
      emissiveIntensity: t.emissiveIntensity,
      emissiveMap: map,
      transparent: true,
      opacity: t.opacity,
      roughness: t.roughness,
      metalness: t.metalness,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: DoubleSide,
    });
    material.userData.bloom = false;
    this.mesh = new InstancedMesh(
      geometry,
      material,
      Math.max(1, Math.floor(t.maxPools)),
    );
    this.mesh.name = 'bloodPools';
    this.mesh.userData.noOutline = true;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  render(pools: readonly BloodPool[]): void {
    let visible = 0;
    for (const pool of pools) {
      const growth = bloodGrowth(pool);
      if (growth <= 0) {
        this.mesh.setMatrixAt(visible++, this.hidden);
        continue;
      }
      this.position.set(pool.x, pool.y + this.t.liftM, pool.z);
      this.rotation.setFromAxisAngle(this.axis, pool.rotation);
      this.scale.set(
        pool.sizeM * pool.stretch * growth,
        1,
        (pool.sizeM / pool.stretch) * growth,
      );
      this.matrix.compose(this.position, this.rotation, this.scale);
      this.mesh.setMatrixAt(visible++, this.matrix);
    }
    this.mesh.count = visible;
    this.mesh.visible = visible > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.texture?.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
