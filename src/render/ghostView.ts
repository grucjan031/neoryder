import {
  AnimationMixer,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { GhostState } from '../core/ghostSave';
import type { Tuning } from '../core/tuning';
import {
  ghostPose,
  sampleGhost,
  type GhostPose,
  type GhostTrack,
} from '../world/ghost';
import { gradientMap } from './materials';
import { inOutfit, loadBody, loadClips } from './npcAssets';
import { mergeBody } from './npcBody';

const PARTS = ['civ_skin', 'civ_pants', 'civ_boots', 'top_jacket', 'head_hood'];
/** Klip i pochylenie sylwetki (rad, dodatnie w przód) dla stanu nagrania. */
const POSES: Record<GhostState, { clip: string; lean: number; rate: number }> =
  {
    idle: { clip: 'Idle_Loop', lean: 0, rate: 1 },
    run: { clip: 'Sprint_Loop', lean: 0, rate: 1 },
    slide: { clip: 'Crouch_Idle_Loop', lean: -0.55, rate: 1 },
    jump: { clip: 'Sprint_Loop', lean: -0.1, rate: 0.25 },
    dash: { clip: 'Sprint_Loop', lean: 0.35, rate: 1.6 },
  };
const TRAIL_POINTS = 10;
/** Smuga jest słabsza od sylwetki. */
const TRAIL_ALPHA = 0.6;
/** Dłuższy odcinek smugi to przerwa w nagraniu (m). */
const TRAIL_BREAK_M = 4;
const HEIGHT_M = 1.8;

let extraClips: Promise<AnimationClip[]> | undefined;
const loadSprint = () =>
  (extraClips ??= new GLTFLoader()
    .loadAsync('/assets/models/enemy_animations.glb')
    .then(({ animations }) => animations)
    .catch((): AnimationClip[] => []));

function hologram(t: Tuning['ghost']): ShaderMaterial {
  return new ShaderMaterial({
    name: 'ghost',
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new Color(t.color) },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uLine: { value: t.scanLineM },
      uDissolve: { value: 0 },
    },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vNormalView;
      varying vec3 vToEye;
      varying float vHeight;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        vNormalView = transformedNormal;
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vHeight = (modelMatrix * vec4(transformed, 1.0)).y;
        vToEye = -mvPosition.xyz;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity, uTime, uLine, uDissolve;
      varying vec3 vNormalView;
      varying vec3 vToEye;
      varying float vHeight;
      void main() {
        float band = floor(vHeight / uLine);
        if (fract(sin(band * 12.9898) * 43758.5453) < uDissolve) discard;
        float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vToEye)));
        float scan = mix(0.45, 1.0, step(0.4, fract(vHeight / uLine - uTime * 1.6)));
        float alpha = uOpacity * (0.45 + 0.9 * rim * rim) * scan;
        gl_FragColor = vec4(uColor * (0.8 + rim), alpha);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Hologram najlepszej próby: jedna sylwetka i smuga (dwa wywołania rysowania). Tylko obraz:
 * bez cienia, kolizji i udziału w symulacji; test głębi chowa go za ścianami.
 */
export class GhostView {
  readonly root = new Group();
  private readonly figure = new Group();
  private readonly pose: GhostPose = ghostPose();
  private readonly tail: GhostPose = ghostPose();
  private readonly material: ShaderMaterial;
  private readonly trail: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly actions = new Map<string, AnimationAction>();
  private readonly weights = new Map<AnimationAction, number>();
  private mixer?: AnimationMixer;
  private body?: SkinnedMesh;
  private lean = 0;
  private disposed = false;
  private readonly eye = new Vector3();

  constructor(private readonly t: Tuning['ghost']) {
    this.root.name = 'ghost';
    this.root.visible = false;
    this.material = hologram(t);
    const geometry = new BufferGeometry();
    const positions = new BufferAttribute(
      new Float32Array(TRAIL_POINTS * 2 * 3),
      3,
    );
    const colors = new BufferAttribute(
      new Float32Array(TRAIL_POINTS * 2 * 4),
      4,
    );
    geometry.setAttribute('position', positions);
    geometry.setAttribute('color', colors);
    const index: number[] = [];
    for (let i = 0; i < TRAIL_POINTS - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setIndex(index);
    this.trail = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    this.trail.frustumCulled = false;
    this.trail.userData.noOutline = true;
    this.root.add(this.trail, this.figure);
  }

  async load(): Promise<void> {
    const [template, clips, sprint] = await Promise.all([
      loadBody(),
      loadClips(),
      loadSprint(),
    ]);
    if (this.disposed || !template) return;
    const instance = clone(template);
    const placeholder = new MeshToonMaterial({ gradientMap });
    const unused: Object3D[] = [];
    instance.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      if (!inOutfit(node.name, PARTS)) unused.push(node);
      else node.material = placeholder;
    });
    for (const node of unused) node.removeFromParent();
    const body = mergeBody(instance);
    placeholder.dispose();
    if (!body) return;
    body.material = this.material;
    body.userData.noOutline = true;
    this.body = body;
    this.figure.add(instance);
    this.mixer = new AnimationMixer(instance);
    for (const clip of [...clips, ...sprint])
      if (Object.values(POSES).some((p) => p.clip === clip.name)) {
        const action = this.mixer.clipAction(clip);
        this.actions.set(clip.name, action);
        this.weights.set(action, 0);
      }
  }

  /** Pozycja stóp ostatnio narysowanej sylwetki. */
  get at() {
    const { x, y, z } = this.pose;
    return { x, y, z };
  }

  hide(): void {
    this.root.visible = false;
  }

  /** `timeS` to czas na osi nagrania, `dt` czas klatki do płynnej zmiany pozy. */
  update(track: GhostTrack, timeS: number, dt: number, camera?: Vector3): void {
    const t = this.t;
    const pose = sampleGhost(track, timeS, this.pose);
    const dissolve = pose ? Math.min(1, pose.overS / t.dissolveS) : 1;
    let near = 1;
    if (pose && camera) {
      this.eye.set(
        pose.x,
        Math.min(pose.y + HEIGHT_M, Math.max(pose.y, camera.y)),
        pose.z,
      );
      near = Math.min(
        1,
        Math.max(
          0,
          (camera.distanceTo(this.eye) - t.fadeNearM) /
            (t.fadeFarM - t.fadeNearM),
        ),
      );
    }
    this.root.visible = !!pose && !!this.body && dissolve < 1 && near > 0;
    if (!pose || !this.root.visible) return;
    const opacity = t.opacity * near * (1 - dissolve);
    this.figure.position.set(pose.x, pose.y, pose.z);
    // Model patrzy w +Z, gracz przy obrocie 0 w −Z.
    this.figure.rotation.set(0, pose.yaw + Math.PI, 0, 'YXZ');
    const target = POSES[pose.state];
    const blend = Math.min(1, dt / t.blendS);
    this.lean += (target.lean - this.lean) * blend;
    this.figure.rotation.x = this.lean;
    const wanted = this.actions.get(target.clip);
    for (const [action, previous] of this.weights) {
      const weight =
        previous + ((action === wanted ? 1 : 0) - previous) * blend;
      this.weights.set(action, weight);
      action.enabled = weight > 0.001;
      if (!action.enabled) continue;
      action.play().setEffectiveWeight(weight);
      const rate = action === wanted ? target.rate : 1;
      action.time = (timeS * rate) % action.getClip().duration;
    }
    this.mixer?.update(0);
    this.material.uniforms.uOpacity!.value = opacity;
    this.material.uniforms.uTime!.value = timeS;
    this.material.uniforms.uDissolve!.value = dissolve;
    this.updateTrail(track, timeS, t.opacity * (1 - dissolve), camera);
  }

  private updateTrail(
    track: GhostTrack,
    timeS: number,
    opacity: number,
    camera?: Vector3,
  ): void {
    const t = this.t;
    const positions = this.trail.geometry.getAttribute('position');
    const colors = this.trail.geometry.getAttribute('color');
    const color = this.material.uniforms.uColor!.value as Color;
    let x = this.pose.x,
      y = this.pose.y,
      z = this.pose.z,
      sideX = 0,
      sideZ = 0,
      broken = false;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const past = Math.max(0, timeS - (i * t.trailS) / (TRAIL_POINTS - 1));
      const at = sampleGhost(track, past, this.tail)!;
      const dx = x - at.x,
        dz = z - at.z,
        length = Math.hypot(dx, dz);
      broken ||= length > TRAIL_BREAK_M;
      if (!broken) {
        if (length > 0.01) {
          sideX = (-dz / length) * (t.trailWidthM / 2);
          sideZ = (dx / length) * (t.trailWidthM / 2);
        }
        x = at.x;
        y = at.y;
        z = at.z;
      }
      const taper = 1 - i / (TRAIL_POINTS - 1);
      positions.setXYZ(i * 2, x + sideX * taper, y + 0.05, z + sideZ * taper);
      positions.setXYZ(
        i * 2 + 1,
        x - sideX * taper,
        y + 0.05,
        z - sideZ * taper,
      );
      // Każdy punkt zanika osobno: koniec smugi bywa tuż przed kamerą.
      const near = camera
        ? Math.min(
            1,
            Math.max(
              0,
              (Math.hypot(camera.x - x, camera.z - z) - t.fadeFarM) /
                t.fadeFarM,
            ),
          )
        : 1;
      const alpha = broken ? 0 : opacity * taper * near * TRAIL_ALPHA;
      colors.setXYZW(i * 2, color.r, color.g, color.b, alpha);
      colors.setXYZW(i * 2 + 1, color.r, color.g, color.b, alpha);
    }
    positions.needsUpdate = true;
    colors.needsUpdate = true;
  }

  dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    if (this.mixer) this.mixer.uncacheRoot(this.mixer.getRoot());
    this.body?.skeleton.dispose();
    this.body?.geometry.dispose();
    this.material.dispose();
    this.trail.geometry.dispose();
    this.trail.material.dispose();
    this.root.removeFromParent();
  }
}
