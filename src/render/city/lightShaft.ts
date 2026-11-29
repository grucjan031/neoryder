import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import { tuning } from '../../core/tuning';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { cityVertex, disposeCityGroup } from './resources';

type Shaft = Extract<SetPieceDefinition, { kind: 'lightShaft' }>;

/** Każda kropla zajmuje ten sam indeks w obu pulach. Faza uderzenia uruchamia krąg na podłodze. */
export class LightShaft {
  readonly root = new Group();
  private readonly beams = new Group();
  private readonly transform = new Object3D();
  private readonly drops: InstancedMesh;
  private readonly splashes: InstancedMesh;
  private readonly beamMaterial: ShaderMaterial;
  private readonly offsets: { x: number; z: number; phase: number }[];

  constructor(private readonly def: Shaft) {
    this.root.name = def.kind;
    this.root.position.copy(def.position);
    const { x, y, z } = def.size;
    this.beamMaterial = new ShaderMaterial({
      uniforms: {
        tint: { value: new Color(def.color) },
        opacity: { value: 0 },
      },
      vertexShader: cityVertex,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 tint;
        uniform float opacity;
        void main() {
          float edge = abs(vUv.x * 2. - 1.) / mix(1., .36, vUv.y);
          float weight = (1. - smoothstep(.05, 1., edge)) * smoothstep(0., .3, vUv.y)
            * (1. - smoothstep(.95, 1., vUv.y));
          gl_FragColor = vec4(tint, weight * opacity);
          #include <colorspace_fragment>
        }
      `,
      side: DoubleSide,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const sheet = new PlaneGeometry(1, y);
    for (let i = 0; i < 3; i++) {
      const mesh = new Mesh(sheet, this.beamMaterial);
      mesh.rotation.y = (i * Math.PI) / 3;
      mesh.position.y = -y / 2;
      this.beams.add(mesh);
    }
    this.beams.scale.set(x, 1, z);
    this.root.add(this.beams);
    const count = Math.max(1, Math.floor(tuning.setPieces.rainDrops));
    this.offsets = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * x * 0.75,
      z: (Math.random() - 0.5) * z * 0.75,
      phase: Math.random(),
    }));
    const rain = new MeshBasicMaterial({
      color: def.color,
      opacity: 0.4,
      transparent: true,
      depthWrite: false,
    });
    this.drops = new InstancedMesh(
      new BoxGeometry(0.014, 0.12, 0.014),
      rain,
      count,
    );
    this.splashes = new InstancedMesh(
      new RingGeometry(0.86, 1, 16).rotateX(-Math.PI / 2),
      rain,
      count,
    );
    for (const pool of [this.drops, this.splashes]) {
      pool.instanceMatrix.setUsage(DynamicDrawUsage);
      pool.boundingSphere = new Sphere(
        new Vector3(0, -y / 2, 0),
        Math.hypot(x, y, z),
      );
      this.root.add(pool);
    }
    this.update(0);
  }

  update(time: number): void {
    const t = tuning.setPieces;
    this.beams.rotation.z =
      t.shaftSwayRad * Math.sin(time * 2 * Math.PI * t.shaftSwayHz);
    this.beamMaterial.uniforms.opacity!.value =
      t.shaftOpacity * this.def.intensity;
    const height = this.def.size.y;
    const fall = height / Math.max(0.01, t.rainSpeedMS);
    const splash = Math.max(0.01, t.splashDurationS);
    const period = fall + splash;
    this.offsets.forEach(({ x, z, phase }, i) => {
      const age = (time + phase * period) % period;
      const transform = this.transform;
      transform.position.set(x, -height * Math.min(1, age / fall), z);
      transform.scale.setScalar(age < fall ? 1 : 0);
      transform.updateMatrix();
      this.drops.setMatrixAt(i, transform.matrix);
      transform.position.y = -height + 0.009;
      transform.scale.setScalar(
        Math.max(0, (age - fall) / splash) * t.splashRadiusM,
      );
      transform.updateMatrix();
      this.splashes.setMatrixAt(i, transform.matrix);
    });
    this.drops.instanceMatrix.needsUpdate =
      this.splashes.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    disposeCityGroup(this.root);
  }
}
