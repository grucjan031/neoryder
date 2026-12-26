import {
  AdditiveBlending,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  TetrahedronGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { EntityId, EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { gradientMap } from './materials';

/** Części modelu, które zostają w materiałach świecących (zapowiedź ataku je pulsuje). */
const KEEP = new Set(['visor', 'executor_blade', 'chest_core', 'baton_tip']);

const SHARDS = 14;
const UP = new Vector3(0, 1, 0);
const point = new Vector3();
const axis = new Vector3();

/**
 * Wygląd Wzorca (boss areny „Wnętrze symulacji”): ciało z ciemnego szkła z czerwoną
 * krawędzią Fresnela, siatką konstrukcyjną i pasem skanu, wokół orbitujące odłamki.
 * Tylko render; stan bossa przychodzi w `update`.
 */
export class ParagonView {
  readonly root = new Group();
  private readonly uniforms = {
    uTime: { value: 0 },
    uRim: { value: new Color() },
    uGrid: { value: new Color() },
    uScan: { value: new Color() },
    uGlitch: { value: 0 },
    uCharge: { value: 0 },
  };
  readonly skin: MeshToonMaterial;
  private readonly shardMaterial: MeshBasicMaterial;
  private readonly haloMaterial: MeshBasicMaterial;
  private readonly shards: InstancedMesh;
  private readonly halo: Mesh;
  /** Środek i oś aureoli; sama aureola kołysze się i obraca wewnątrz. */
  private readonly crown = new Group();
  private readonly crownUp = new Vector3(0, 1, 0);
  private head?: Object3D;
  private hips?: Object3D;
  private readonly hipsRest = new Vector3();
  private settled = false;
  private readonly dummy = new Object3D();
  private readonly inverse = new Matrix4();
  private timeS = 0;
  private charge = 0;
  private glitch = 0;
  private lastHp = NaN;
  private readonly off?: () => void;

  constructor(
    private readonly height: number,
    id?: EntityId,
    bus?: EventBus,
  ) {
    const t = tuning.render.paragon;
    this.off = bus?.on('health_changed', (e) => {
      if (e.id !== id) return;
      if (e.current < this.lastHp)
        this.glitch = Math.min(1, this.glitch + t.hitGlitch);
      this.lastHp = e.current;
    });
    this.uniforms.uRim.value.set(t.rimColor);
    this.uniforms.uGrid.value.set(t.gridColor);
    this.uniforms.uScan.value.set(t.scanColor);
    this.skin = new MeshToonMaterial({
      color: t.bodyColor,
      gradientMap,
    });
    this.skin.userData.bloom = false;
    this.skin.customProgramCacheKey = () => 'paragon-skin';
    this.skin.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vParWorld;',
        )
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvParWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vParWorld;
          uniform float uTime;
          uniform vec3 uRim;
          uniform vec3 uGrid;
          uniform vec3 uScan;
          uniform float uGlitch;
          uniform float uCharge;
          float parHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          float slice = floor(vParWorld.y * 14.0);
          if (uGlitch > 0.01 && parHash(vec2(slice, floor(uTime * 24.0))) < uGlitch * 0.35) discard;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 parN = normalize(normal);
          float fres = pow(1.0 - abs(dot(parN, normalize(vViewPosition))), 2.2);
          vec3 g = abs(fract(vParWorld * 3.0) - 0.5);
          float gridLine = smoothstep(0.035, 0.0, min(min(g.x, g.y), g.z));
          float scan = smoothstep(0.18, 0.0, abs(fract(vParWorld.y * 0.25 - uTime * 0.35) - 0.5) - 0.32);
          totalEmissiveRadiance += uRim * fres * (1.1 + uCharge * 1.5);
          totalEmissiveRadiance += uGrid * gridLine * (0.25 + uCharge * 0.6);
          totalEmissiveRadiance += uScan * scan * 0.35;`,
        );
    };

    this.shardMaterial = new MeshBasicMaterial({
      color: t.rimColor,
      toneMapped: false,
    });
    this.shardMaterial.userData.bloom = true;
    this.shards = new InstancedMesh(
      new TetrahedronGeometry(0.16, 0),
      this.shardMaterial,
      SHARDS,
    );
    this.shards.frustumCulled = false;
    this.shards.userData.noOutline = true;
    this.root.add(this.shards);

    this.haloMaterial = new MeshBasicMaterial({
      color: t.scanColor,
      toneMapped: false,
      transparent: true,
      opacity: 0.85,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.haloMaterial.userData.bloom = true;
    this.halo = new Mesh(
      new TorusGeometry(0.55, 0.025, 4, 48),
      this.haloMaterial,
    );
    this.halo.userData.noOutline = true;
    this.crown.position.y = height;
    this.crown.add(this.halo);
    this.root.add(this.crown);
  }

  /** Podmienia materiały ciała modelu na szkło Wzorca (świecące części zostają). */
  apply(instance: Object3D): void {
    instance.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      let keep = false;
      for (let p: Object3D | null = node; p; p = p.parent)
        if (KEEP.has(p.name)) keep = true;
      if (!keep) node.material = this.skin;
    });
    this.head = instance.getObjectByName('DEF-head');
    this.hips = instance.getObjectByName('DEF-hips');
    if (this.hips)
      this.hipsRest.copy(
        this.root.worldToLocal(this.hips.getWorldPosition(point)),
      );
  }

  /**
   * Aureola trzyma się głowy wzdłuż jej osi, a odłamki krążą wokół bioder, także w wyskoku
   * i przysiadzie. Wołane po ustawieniu pozy; małe opóźnienie daje wrażenie unoszenia.
   */
  follow(frameDt: number): void {
    const t = tuning.render.paragon;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    const share = (rate: number): number =>
      this.settled ? 1 - Math.exp(-rate * dt) : 1;
    if (this.head) {
      this.root.worldToLocal(this.head.getWorldPosition(point));
      axis
        .setFromMatrixColumn(this.head.matrixWorld, 1)
        .transformDirection(this.inverse.copy(this.root.matrixWorld).invert());
      const k = share(t.haloFollowRate);
      this.crownUp.lerp(axis, k).normalize();
      this.crown.position.lerp(
        point.addScaledVector(axis, t.haloAboveHeadM),
        k,
      );
      this.crown.quaternion.setFromUnitVectors(UP, this.crownUp);
    }
    if (this.hips)
      this.shards.position.lerp(
        this.root
          .worldToLocal(this.hips.getWorldPosition(point))
          .sub(this.hipsRest),
        share(t.shardFollowRate),
      );
    this.settled = true;
  }

  update(frameDt: number, state: string): void {
    const t = tuning.render.paragon;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    this.timeS += dt;
    const telegraph = state === 'telegraph' || state === 'aim';
    this.charge += ((telegraph ? 1 : 0) - this.charge) * Math.min(1, dt * 6);
    this.glitch = Math.max(0, this.glitch - dt * t.glitchDecay);
    this.uniforms.uTime.value = this.timeS;
    this.uniforms.uCharge.value = this.charge;
    this.uniforms.uGlitch.value = this.glitch;

    const radius = t.shardOrbitM * (1 - this.charge * 0.45);
    const speed = t.shardSpeed * (1 + this.charge * 3);
    for (let i = 0; i < SHARDS; i++) {
      const a =
        (i / SHARDS) * Math.PI * 2 + this.timeS * speed * (i % 2 ? 1 : -0.7);
      const tier = i % 3;
      const y =
        this.height * (0.35 + tier * 0.22) +
        Math.sin(this.timeS * 2 + i) * 0.12;
      const r = radius * (0.8 + tier * 0.25);
      this.dummy.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      this.dummy.rotation.set(this.timeS * 2 + i, this.timeS * 3 + i * 0.5, 0);
      this.dummy.scale.setScalar(1 + this.charge * 0.6);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
    }
    this.shards.instanceMatrix.needsUpdate = true;
    this.halo.position.y = Math.sin(this.timeS * 1.4) * 0.05;
    this.halo.rotation.set(
      Math.PI / 2 + Math.sin(this.timeS) * 0.15,
      0,
      this.timeS,
    );
    this.halo.scale.setScalar(1 + this.charge * 0.5);
    this.root.visible = state !== 'dead';
  }

  dispose(): void {
    this.off?.();
    this.root.removeFromParent();
    this.skin.dispose();
    this.shardMaterial.dispose();
    this.haloMaterial.dispose();
    this.shards.geometry.dispose();
    this.shards.dispose();
    this.halo.geometry.dispose();
  }
}
