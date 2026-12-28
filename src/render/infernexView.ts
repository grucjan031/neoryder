import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Material, Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { EntityId, EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { EnemyFlinch } from '../enemies/enemyFlinch';
import type { Enemy, EnemySnapshot } from '../enemies/types';
import { bitmapTexture } from './bitmapTexture';
import { BossMarks, BossParticles, fxMesh, MARK_Y } from './bossMarks';
import { fireGlsl } from './fireGlsl';
import { infernexPose, type InfernexPose } from './infernexPose';
import { getMaterial, gradientMap } from './materials';
import { clamp01 } from './mutantPose';

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const LEGS = 6;
const RINGS = 9;
const UPPER = 1.75;
const LOWER = 2.35;
const CAPSID_R = 1.02;
const BALL_Y = 1.45;
const TONGUES = 7;
const BALLS = 8;

const fireVertex = /* glsl */ `
  varying vec3 vPos; varying vec3 vN; varying vec3 vView; varying vec2 vUv;
  void main() {
    vPos = position; vUv = uv; vN = normalize(normalMatrix * normal);
    vec4 at = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      at = instanceMatrix * at;
    #endif
    vec4 view = modelViewMatrix * at;
    vView = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

interface Leg {
  angle: number;
  foot: Vector3;
  from: Vector3;
  /** Postęp kroku 0..1; 1 = stopa stoi. */
  step: number;
  ready: boolean;
}

/**
 * Infernex — ognisty wirus (boss4). Bryła bakteriofaga: kapsyd z płyt wokół płonącego rdzenia
 * z okiem, kurczliwy trzon z pierścieni i sześć nóg z kinematyką odwrotną. Stopy stoją w świecie
 * i robią kroki trójkami. Pozy liczy `infernexPose`. Rysuje też strumień ognia, pierścień, kule
 * w trakcie zapowiedzi i ogień na podłodze. Tylko render.
 */
export class InfernexView {
  readonly root = new Group();
  private readonly rig = new Group();
  private readonly head = new Group();
  private readonly world = new Group();
  private readonly marks = new BossMarks();
  private readonly embers: BossParticles;
  private readonly materials: Material[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private readonly textures: Texture[] = [];
  private readonly shell: MeshToonMaterial;
  private readonly joint: MeshBasicMaterial;
  private readonly time = { value: 0 };
  private readonly eyeUniforms = {
    uTime: this.time,
    uLook: { value: new Vector3(0, 0, 1) },
    uLid: { value: 0 },
    uHeat: { value: 0 },
    uEye: { value: new Color() },
  };
  private readonly flameUniforms = { uTime: this.time, uFlame: { value: 0 } };
  private readonly plates: InstancedMesh;
  private readonly plateFrames: {
    normal: Vector3;
    quat: Quaternion;
    seed: number;
  }[] = [];
  private readonly spikes: InstancedMesh;
  private readonly spikeDirs: { dir: Vector3; quat: Quaternion }[] = [];
  private readonly sheath: InstancedMesh;
  private readonly tube: Mesh;
  private readonly plate: Mesh;
  private readonly needle: Mesh;
  private readonly flame: Mesh;
  private readonly core: Mesh;
  private readonly uppers: Mesh[] = [];
  private readonly lowers: Mesh[] = [];
  private readonly knees: Mesh[] = [];
  private readonly legs: Leg[];
  private readonly jet: Mesh;
  private readonly jetCore: Mesh;
  private readonly splash: Mesh;
  private readonly sector: Mesh;
  private readonly sectorUniforms = {
    uFrom: { value: 0 },
    uSpan: { value: 0 },
    uLead: { value: 0 },
    uColor: { value: new Color() },
  };
  private readonly ring: Mesh;
  private readonly ringUniforms = { uTime: this.time, uFade: { value: 0 } };
  private readonly pools: InstancedMesh;
  private readonly poolLife: InstancedBufferAttribute;
  private readonly tongues: InstancedMesh;
  private readonly tongueData: InstancedBufferAttribute;
  private readonly balls: InstancedMesh;
  private readonly flinch: EnemyFlinch;
  private readonly off: (() => void)[] = [];
  private readonly o = new Object3D();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private pose?: InfernexPose;
  private timeS = 0;
  private roll = 0;
  private twist = 0;
  private phase = 1;
  private emberDebt = 0;

  constructor(
    readonly enemy: Enemy,
    bus?: EventBus,
    id: EntityId = enemy.id,
  ) {
    const t = tuning.render.infernex;
    this.flinch = new EnemyFlinch(id, bus);
    const keep = <T extends Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };
    const geo = <T extends BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const fire = (
      fragment: string,
      uniforms: Record<string, { value: unknown }>,
      vertex = fireVertex,
      solid = false,
    ) =>
      keep(
        new ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: `${fireGlsl}\n${fragment}`,
          uniforms,
          transparent: !solid,
          depthWrite: solid,
          toneMapped: false,
          ...(solid ? {} : { blending: AdditiveBlending, side: DoubleSide }),
        }),
      );
    this.shell = keep(
      new MeshToonMaterial({ color: t.shellColor, gradientMap }),
    );
    this.shell.emissive.set(t.veinColor);
    this.shell.emissiveIntensity = 0;
    const dark = keep(
      new MeshToonMaterial({ color: t.limbColor, gradientMap }),
    );
    this.joint = keep(
      new MeshBasicMaterial({ color: t.veinColor, toneMapped: false }),
    );
    if (typeof window !== 'undefined')
      void bitmapTexture('/assets/textures/sim/inf_shell.webp').then((map) => {
        map.colorSpace = SRGBColorSpace;
        map.wrapS = map.wrapT = RepeatWrapping;
        this.textures.push(map);
        this.shell.map = this.shell.emissiveMap = map;
        this.shell.needsUpdate = true;
      });

    // Rdzeń z okiem: wzór zależy od kierunku w układzie głowy.
    this.core = new Mesh(
      geo(new SphereGeometry(0.84, 40, 28)),
      fire(
        /* glsl */ `
        uniform float uTime; uniform vec3 uLook; uniform float uLid; uniform float uHeat; uniform vec3 uEye;
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          float n = fFbm(d * 3.2 + vec3(0.0, -uTime * 0.9, uTime * 0.2));
          vec3 col = fireRamp(clamp(n * 0.95 + uHeat * 0.25, 0.0, 1.0));
          vec3 f = normalize(uLook);
          vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
          vec3 u = cross(f, r);
          vec2 e = vec2(dot(d, r), dot(d, u));
          float front = step(0.0, dot(d, f));
          float rad = length(e);
          float iris = smoothstep(0.5, 0.46, rad) * front;
          float rays = 0.65 + 0.35 * sin(atan(e.y, e.x) * 22.0 + fNoise(vec3(e * 9.0, uTime)) * 5.0);
          vec3 irisCol = mix(uEye * 1.5, vec3(1.0, 0.86, 0.5), smoothstep(0.42, 0.1, rad)) * rays;
          col = mix(col, irisCol, iris);
          col *= 1.0 - 0.85 * smoothstep(0.05, 0.0, abs(rad - 0.5)) * front;
          float slit = length(e * vec2(4.6 - uHeat * 1.6, 1.15));
          col = mix(col, vec3(0.02, 0.0, 0.01), smoothstep(0.42, 0.36, slit) * front);
          float lid = step(0.62 * (1.0 - uLid), abs(e.y)) * front * step(rad, 0.66);
          col = mix(col, vec3(0.09, 0.05, 0.1), lid);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
        this.eyeUniforms,
        fireVertex,
        true,
      ),
    );
    this.head.add(this.core);

    // Kapsyd: płyty dwudziestościanu; z przodu brakuje czterech, tam patrzy oko.
    const ico = new IcosahedronGeometry(1, 0).getAttribute('position');
    const faces: Vector3[][] = [];
    for (let i = 0; i < ico.count; i += 3)
      faces.push(
        [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(ico, i + k)),
      );
    const center = (f: Vector3[]) =>
      new Vector3().add(f[0]!).add(f[1]!).add(f[2]!).normalize();
    const turn = new Quaternion().setFromUnitVectors(
      center(faces[0]!),
      new Vector3(0, 0, 1),
    );
    for (const f of faces) for (const v of f) v.applyQuaternion(turn);
    const side = faces[0]![0]!.distanceTo(faces[0]![1]!);
    for (const f of faces) {
      const normal = center(f);
      if (normal.z > 0.7) continue;
      const y = f[0]!
        .clone()
        .addScaledVector(normal, -f[0]!.dot(normal))
        .normalize();
      const x = new Vector3().crossVectors(y, normal);
      this.plateFrames.push({
        normal,
        quat: new Quaternion().setFromRotationMatrix(
          new Matrix4().makeBasis(x, y, normal),
        ),
        seed: this.plateFrames.length * 2.399,
      });
    }
    this.plates = new InstancedMesh(
      geo(plateGeometry((side / Math.sqrt(3)) * CAPSID_R)),
      this.shell,
      this.plateFrames.length,
    );
    const seen = new Set<string>();
    for (const v of faces.flat()) {
      const key = v
        .toArray()
        .map((n) => n.toFixed(2))
        .join();
      if (seen.has(key) || v.z > 0.75) continue;
      seen.add(key);
      const dir = v.clone().normalize();
      this.spikeDirs.push({
        dir,
        quat: new Quaternion().setFromUnitVectors(UP, dir),
      });
    }
    const club = mergeGeometries(
      [
        new CylinderGeometry(0.045, 0.09, 0.7, 6).translate(0, 0.35, 0),
        new IcosahedronGeometry(0.15, 0).translate(0, 0.78, 0),
        new ConeGeometry(0.07, 0.36, 5).translate(0, 1.0, 0),
      ].map(bare),
    );
    this.spikes = new InstancedMesh(geo(club), dark, this.spikeDirs.length);
    this.head.add(this.plates, this.spikes);

    // Płaszcz płomienia wokół kapsydu: wierzch wyciągnięty w jęzory.
    this.flame = new Mesh(
      geo(new SphereGeometry(1.32, 40, 30)),
      fire(
        /* glsl */ `
        uniform float uTime; uniform float uFlame;
        varying vec3 vPos; varying vec3 vN; varying vec3 vView; varying float vTop;
        void main() {
          float n = fFbm(vec3(vPos.x * 2.1, vPos.y * 1.25 - uTime * 2.6, vPos.z * 2.1));
          float rim = 1.0 - abs(dot(normalize(vN), vView));
          float k = n * 1.35 - 0.42 - vTop * 0.2 + rim * 0.12;
          float a = smoothstep(0.08, 0.4, k) * clamp(uFlame, 0.0, 1.4);
          gl_FragColor = vec4(fireRamp(clamp(k * 1.5, 0.0, 1.0)) * a * 0.62, a);
          #include <colorspace_fragment>
        }`,
        this.flameUniforms,
        /* glsl */ `
        uniform float uTime; uniform float uFlame;
        varying vec3 vPos; varying vec3 vN; varying vec3 vView; varying float vTop;
        void main() {
          vec3 p = position;
          vTop = max(0.0, p.y / 1.32);
          float lick = 0.6 + 0.4 * sin(p.x * 6.0 + uTime * 9.0) * sin(p.z * 6.0 - uTime * 7.0);
          p.y += vTop * vTop * uFlame * 1.7 * lick;
          p.xz *= 1.0 - 0.45 * vTop * vTop * min(1.0, uFlame);
          p.xz += 0.12 * vTop * vec2(sin(uTime * 5.0 + p.y * 3.0), cos(uTime * 4.3 + p.y * 2.6));
          vPos = p; vN = normalize(normalMatrix * normal);
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-view.xyz);
          gl_Position = projectionMatrix * view;
        }`,
      ),
    );
    this.flame.userData.noOutline = true;
    this.head.add(this.flame);

    // Trzon: zębate pierścienie na płonącej rurze, kołnierz i płyta podstawy z igłą.
    this.sheath = new InstancedMesh(
      geo(gearGeometry(0.5, 0.36, 8, 0.12)),
      dark,
      RINGS,
    );
    const molten = fire(
      /* glsl */ `
      uniform float uTime; varying vec3 vPos;
      void main() {
        float n = fFbm(vec3(vPos.xz * 5.0, vPos.y * 2.0 - uTime * 3.5));
        gl_FragColor = vec4(fireRamp(0.35 + n * 0.6), 1.0);
        #include <colorspace_fragment>
      }`,
      { uTime: this.time },
      fireVertex,
      true,
    );
    this.tube = new Mesh(
      geo(new CylinderGeometry(0.31, 0.31, 1, 14).translate(0, 0.5, 0)),
      molten,
    );
    const base: BufferGeometry[] = [gearGeometry(0.92, 0.66, 6, 0.26)];
    for (let i = 0; i < LEGS; i++) {
      const a = ((i + 0.5) / LEGS) * TAU;
      base.push(
        new ConeGeometry(0.12, 0.5, 5)
          .rotateX(Math.PI)
          .translate(Math.sin(a) * 0.6, -0.36, Math.cos(a) * 0.6),
      );
    }
    this.plate = new Mesh(geo(mergeGeometries(base.map(bare))), this.shell);
    this.needle = new Mesh(
      geo(new ConeGeometry(0.2, 1, 8).rotateX(Math.PI).translate(0, -0.5, 0)),
      molten,
    );
    const collar = new Mesh(
      geo(new TorusGeometry(0.52, 0.11, 8, 20).rotateX(Math.PI / 2)),
      this.joint,
    );
    collar.position.y = -0.98;
    this.head.add(collar);
    this.rig.add(this.head, this.sheath, this.tube, this.plate, this.needle);
    this.root.add(this.rig);

    const upper = geo(limbGeometry(0.1, 0.19, 0.11));
    const lower = geo(limbGeometry(0.13, 0.17, 0.018));
    const knee = geo(new IcosahedronGeometry(0.17, 1));
    this.legs = Array.from({ length: LEGS }, (_, i) => ({
      angle: ((i + 0.5) / LEGS) * TAU,
      foot: new Vector3(),
      from: new Vector3(),
      step: 1,
      ready: false,
    }));
    for (let i = 0; i < LEGS; i++) {
      this.uppers.push(new Mesh(upper, this.shell));
      this.lowers.push(new Mesh(lower, dark));
      this.knees.push(new Mesh(knee, this.joint));
    }
    this.world.add(...this.uppers, ...this.lowers, ...this.knees);

    // Strumień ognia wzdłuż +Z o długości 1.
    const jetMaterial = fire(
      /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main() {
        float along = 1.0 - vUv.y;
        float n = fFbm(vec3(vUv.x * 9.0, along * 7.0 - uTime * 9.0, uTime * 1.5));
        float face = abs(dot(normalize(vN), vView));
        float a = smoothstep(0.3, 0.75, n + face * 0.45 - along * 0.22) * smoothstep(0.0, 0.03, along);
        gl_FragColor = vec4(fireRamp(clamp(n * 0.9 + face * 0.35 - along * 0.2, 0.0, 1.0)) * a, a);
        #include <colorspace_fragment>
      }`,
      { uTime: this.time },
    );
    const cone = (r0: number, r1: number) =>
      geo(
        new CylinderGeometry(r0, r1, 1, 24, 12, true)
          .rotateX(-Math.PI / 2)
          .translate(0, 0, 0.5),
      );
    this.jet = fxMesh(cone(0.22, 1), jetMaterial);
    this.jetCore = fxMesh(cone(0.12, 0.42), jetMaterial);
    this.splash = fxMesh(
      geo(new SphereGeometry(1, 24, 16)),
      fire(
        /* glsl */ `
        uniform float uTime; varying vec3 vPos; varying vec3 vN; varying vec3 vView;
        void main() {
          float n = fFbm(vPos * 3.0 + vec3(0.0, -uTime * 4.0, uTime * 2.0));
          float a = smoothstep(0.35, 0.8, n + 0.5 * abs(dot(normalize(vN), vView)) - 0.1);
          gl_FragColor = vec4(fireRamp(n) * a, a);
          #include <colorspace_fragment>
        }`,
        { uTime: this.time },
      ),
    );
    this.sectorUniforms.uColor.value.copy(getMaterial('enemyGlow').color);
    this.sector = fxMesh(
      geo(new CircleGeometry(1, 72).rotateX(-Math.PI / 2)),
      fire(
        /* glsl */ `
        uniform float uFrom; uniform float uSpan; uniform float uLead; uniform vec3 uColor;
        varying vec3 vPos;
        void main() {
          float a = atan(vPos.x, vPos.z) - uFrom;
          a = mod(a * sign(uSpan), 6.2831853);
          float span = abs(uSpan);
          if (a > span) discard;
          float r = length(vPos.xz);
          float edge = smoothstep(0.02, 0.0, min(a, span - a) * r) + smoothstep(0.02, 0.0, 1.0 - r);
          float arrow = smoothstep(0.16, 0.0, abs(a - span * fract(uLead * 2.0))) * 0.5;
          gl_FragColor = vec4(uColor * (0.08 + 0.14 * uLead + edge * 0.7 + arrow * 0.6) * smoothstep(0.04, 0.2, r), 1.0);
          #include <colorspace_fragment>
        }`,
        this.sectorUniforms,
      ),
    );
    this.ring = fxMesh(
      geo(new CylinderGeometry(1, 1, 1, 96, 6, true).translate(0, 0.5, 0)),
      fire(
        /* glsl */ `
        uniform float uTime; uniform float uFade; varying vec2 vUv;
        void main() {
          float n = fFbm(vec3(vUv.x * 70.0, vUv.y * 1.8 - uTime * 3.2, uTime * 0.7));
          float a = smoothstep(0.1, 0.45, n + 0.5 - vUv.y * 1.05) * uFade;
          gl_FragColor = vec4(fireRamp(clamp(n + 0.45 - vUv.y * 0.7, 0.0, 1.0)) * a, a);
          #include <colorspace_fragment>
        }`,
        this.ringUniforms,
      ),
    );

    // Ogień na podłodze: żarząca się plama i języki zwrócone do kamery.
    const limit = tuning.enemies.bossPoolLimit;
    const poolGeometry = geo(new CircleGeometry(1, 28).rotateX(-Math.PI / 2));
    this.poolLife = new InstancedBufferAttribute(new Float32Array(limit), 1);
    poolGeometry.setAttribute('aLife', this.poolLife);
    this.pools = new InstancedMesh(
      poolGeometry,
      fire(
        /* glsl */ `
        uniform float uTime; varying vec3 vAt; varying vec2 vDisc; varying float vLife;
        void main() {
          float r = length(vDisc);
          float n = fFbm(vec3(vAt.xz * 1.7, uTime * 0.8));
          float body = smoothstep(1.0, 0.55, r + (n - 0.5) * 0.7);
          float a = body * vLife;
          gl_FragColor = vec4(fireRamp(clamp(n * 1.15 - 0.08, 0.0, 1.0)) * a * 0.75, a);
          #include <colorspace_fragment>
        }`,
        { uTime: this.time },
        /* glsl */ `
        attribute float aLife; varying vec3 vAt; varying vec2 vDisc; varying float vLife;
        void main() {
          vLife = aLife; vDisc = position.xz;
          vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vAt = at.xyz;
          gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      ),
      limit,
    );
    const tongue = geo(new BufferGeometry());
    tongue.setAttribute(
      'position',
      new Float32BufferAttribute(
        [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0],
        3,
      ),
    );
    this.tongueData = new InstancedBufferAttribute(
      new Float32Array(limit * TONGUES * 2),
      2,
    );
    tongue.setAttribute('aData', this.tongueData);
    this.tongues = new InstancedMesh(
      tongue,
      fire(
        /* glsl */ `
        uniform float uTime; varying vec2 vP; varying vec2 vData;
        void main() {
          float y = vP.y;
          float n = fFbm(vec3(vP.x * 2.6 + vData.y * 7.0, y * 1.9 - uTime * 2.4 - vData.y, vData.y));
          float shape = 1.0 - abs(vP.x) * 2.0 / max(0.05, 1.0 - y * 0.85);
          float k = shape * 0.8 + n * 0.75 - 0.5 - y * 0.35;
          float a = smoothstep(0.0, 0.22, k) * vData.x;
          gl_FragColor = vec4(fireRamp(clamp(k * 1.7, 0.0, 1.0)) * a, a);
          #include <colorspace_fragment>
        }`,
        { uTime: this.time },
        /* glsl */ `
        attribute vec2 aData; varying vec2 vP; varying vec2 vData;
        void main() {
          vP = position.xy; vData = aData;
          vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 to = cameraPosition - base.xyz;
          vec3 right = normalize(vec3(to.z, 0.0, -to.x));
          base.xyz += right * position.x * length(instanceMatrix[0].xyz);
          base.y += position.y * length(instanceMatrix[1].xyz);
          gl_Position = projectionMatrix * viewMatrix * base;
        }`,
      ),
      limit * TONGUES,
    );
    this.balls = new InstancedMesh(
      geo(new SphereGeometry(0.3, 16, 12)),
      molten,
      BALLS,
    );
    for (const mesh of [this.pools, this.tongues, this.balls]) {
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.userData.noOutline = true;
      mesh.renderOrder = 5;
    }
    for (const mesh of [
      this.plates,
      this.spikes,
      this.sheath,
      this.pools,
      this.tongues,
      this.balls,
      ...this.uppers,
      ...this.lowers,
      ...this.knees,
    ])
      mesh.frustumCulled = false;
    this.embers = new BossParticles(
      t.emberCount,
      t.emberColor,
      0.06,
      1.8,
      true,
    );
    this.world.add(
      this.marks.root,
      this.embers.points,
      this.jet,
      this.jetCore,
      this.splash,
      this.sector,
      this.ring,
      this.pools,
      this.tongues,
      this.balls,
    );
    if (!bus) return;
    const burst = (
      at: { x: number; y: number; z: number },
      n: number,
      v: number,
    ) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        this.embers.spray(
          { x: at.x, y: at.y + 0.2, z: at.z },
          [Math.sin(a) * v, 1 + Math.random() * v * 0.7, Math.cos(a) * v],
          0.5 + Math.random() * 0.7,
        );
      }
    };
    this.off.push(
      bus.on('boss_phase', (e) => {
        if (e.id !== id) return;
        this.phase = e.phase;
        const { x, y, z } = this.root.position;
        burst({ x, y: y + 3, z }, 70, 6);
      }),
      bus.on('boss_landed', (e) => {
        if (e.id === id) burst(e.point, 60, 7);
      }),
      bus.on('boss_wall_impact', (e) => {
        if (e.id === id) burst(e.point, 60, 6);
      }),
    );
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const t = tuning.render.infernex;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    const { previous, current: s } = this.enemy;
    const k = clamp01(alpha);
    const mix = (x: number, y: number) => x + (y - x) * k;
    const offset = this.enemy.definition.body?.controllerOffset ?? 0;
    const floor = mix(previous.position.y, s.position.y) - offset;
    const air = mix(previous.airM ?? 0, s.airM ?? 0);
    this.root.position.set(
      mix(previous.position.x, s.position.x),
      floor + air,
      mix(previous.position.z, s.position.z),
    );
    this.root.rotation.y = previous.yaw + wrap(s.yaw - previous.yaw) * k;
    this.root.visible = !this.enemy.removed;
    if (!this.world.parent && this.root.parent)
      this.root.parent.add(this.world);
    this.timeS += dt;
    this.time.value = this.timeS;

    const goal = infernexPose(s, this.timeS);
    const rate = s.state === 'swing' ? t.strikeRate : t.easeRate;
    if (!this.pose) this.pose = { ...goal };
    const ease = 1 - Math.exp(-rate * dt);
    for (const key of Object.keys(goal) as (keyof InfernexPose)[])
      this.pose[key] +=
        (goal[key] - this.pose[key]) *
        (key === 'lid' ? Math.min(1, ease * 3) : ease);
    const lead =
      s.state === 'telegraph' && s.attack
        ? clamp01(s.stateTimeS / Math.max(0.01, s.attack.telegraphS))
        : 0;
    this.renderBody(this.pose, s, dt, lead);
    this.root.updateMatrixWorld(true);
    this.renderLegs(this.pose, s, dt, floor, air);
    this.marks.render(s, lead, floor);
    this.renderJet(s, lead, floor);
    this.renderRing(s);
    this.renderPools(s);
    this.renderBalls(s, lead);
    this.emit(dt, s);
    this.embers.step(dt);
  }

  private renderBody(
    p: InfernexPose,
    s: EnemySnapshot,
    dt: number,
    lead: number,
  ): void {
    const t = tuning.render.infernex;
    const dead = s.state === 'dead';
    // Kula rozkręca się w miejscu, potem toczy bez poślizgu.
    const spin =
      s.attack?.kind === 'charge' && s.state === 'telegraph'
        ? t.revRadS * lead * lead
        : s.speed / BALL_Y;
    if (p.ball > 0.4) this.roll += spin * dt;
    else this.roll = wrap(this.roll) * Math.exp(-12 * dt);
    const flinch = this.flinch.sample(dt, this.root.rotation.y) * 0.16;
    this.rig.rotation.set(
      this.roll + p.lean * (1 - p.ball) + flinch * this.flinch.pitch,
      0,
      p.sway + flinch * this.flinch.roll,
    );
    // Oś toczenia w środku kuli: rig obraca się wokół punktu na wysokości `pivot`.
    const pivot = p.ball * BALL_Y;
    this.rig.position.set(0, pivot, 0);
    const bottom = (p.base - pivot) * (1 - p.ball) - 0.95 * p.ball;
    this.plate.position.y = bottom;
    this.plate.scale.setScalar(1 - 0.3 * p.ball);
    const length = Math.max(0.12, p.sheath);
    this.tube.position.y = bottom + 0.1;
    this.tube.scale.set(1, length, 1);
    this.twist += dt * (0.3 + 1.6 * lead);
    for (let i = 0; i < RINGS; i++) {
      const u = (i + 0.5) / RINGS;
      // Perystaltyka: zgrubienie wędruje trzonem ku głowie.
      const bulge =
        (1 + (0.05 + 0.14 * lead) * Math.sin(u * 7 - this.timeS * 8)) *
        (1.12 - 0.22 * u);
      this.o.position.set(0, bottom + 0.14 + u * length, 0);
      this.o.rotation.set(0, this.twist + i * p.twist, 0);
      this.o.scale.set(bulge, Math.max(0.25, length / 1.5), bulge);
      this.o.updateMatrix();
      this.sheath.setMatrixAt(i, this.o.matrix);
    }
    this.sheath.instanceMatrix.needsUpdate = true;
    this.needle.position.y = bottom - 0.1;
    this.needle.scale.set(1, 0.3 + p.needle * Math.max(0.3, p.base), 1);
    this.needle.visible = p.ball < 0.5;
    this.head.position.y =
      (bottom + length + 1.05) * (1 - p.ball) + 0.08 * p.ball;

    for (const [i, f] of this.plateFrames.entries()) {
      const jitter = Math.sin(this.timeS * 5 + f.seed) * 0.025 * (1 + lead * 2);
      const out = CAPSID_R * 0.79 + p.open * 0.42 + jitter;
      this.o.position.copy(f.normal).multiplyScalar(out);
      if (dead) this.o.position.y -= Math.max(0, p.open - 1.5) * 0.5;
      this.o.quaternion.copy(f.quat);
      this.o.rotateX((p.open * 0.5 + (dead ? p.open * 0.7 : 0)) * 0.8);
      if (dead) this.o.rotateZ(p.open * Math.sin(f.seed) * 1.4);
      this.o.scale.setScalar(dead ? Math.max(0.05, 1 - p.open / 4.2) : 1);
      this.o.updateMatrix();
      this.plates.setMatrixAt(i, this.o.matrix);
    }
    this.plates.instanceMatrix.needsUpdate = true;
    for (const [i, f] of this.spikeDirs.entries()) {
      const pulse = 0.08 * Math.sin(this.timeS * 4 + i * 1.7);
      this.o.position
        .copy(f.dir)
        .multiplyScalar(CAPSID_R * 0.82 + p.open * 0.3);
      this.o.quaternion.copy(f.quat);
      this.o.scale.set(1, 0.45 + 0.75 * p.spikes + pulse, 1);
      if (dead) this.o.scale.multiplyScalar(Math.max(0.05, 1 - p.open / 3));
      this.o.updateMatrix();
      this.spikes.setMatrixAt(i, this.o.matrix);
    }
    this.spikes.instanceMatrix.needsUpdate = true;

    const heat = dead ? 0.1 : t.heatBase + t.heatPerPhase * (this.phase - 1);
    this.shell.emissiveIntensity =
      heat * (1 + 0.2 * Math.sin(this.timeS * 6)) + lead * 0.7;
    this.joint.color.set(t.veinColor).multiplyScalar(dead ? 0.3 : 1 + lead);
    this.eyeUniforms.uEye.value.copy(getMaterial('enemyGlow').color);
    this.eyeUniforms.uLid.value = p.lid;
    this.eyeUniforms.uHeat.value = lead;
    // Oko rozgląda się i drga, a przy zapowiedzi zamiera na celu.
    const calm = 1 - lead;
    this.eyeUniforms.uLook.value.set(
      Math.sin(this.timeS * 1.1) * 0.16 * calm,
      -0.12 - p.lean * 0.1 + Math.sin(this.timeS * 0.8) * 0.08 * calm,
      1,
    );
    this.core.scale.setScalar(
      dead ? Math.max(0.02, 1.15 - p.open / 3.6) : 1 + 0.03 * p.flame,
    );
    this.flameUniforms.uFlame.value = p.flame + 0.12 * (this.phase - 1);
    this.flame.visible = p.flame > 0.03;
    // Płomień zawsze idzie w górę, także gdy ciało się toczy.
    this.flame.quaternion.copy(this.rig.quaternion).invert();
    this.flame.scale.setScalar(1 + 0.28 * p.ball);
  }

  private renderLegs(
    p: InfernexPose,
    s: EnemySnapshot,
    dt: number,
    floor: number,
    air: number,
  ): void {
    const t = tuning.render.infernex;
    const yaw = this.root.rotation.y;
    const planted = air < 0.15 && p.fold < 0.5;
    const moving = s.speed > 0.4;
    const ahead = moving ? s.speed * t.stepS * 0.9 : 0;
    const course = Math.atan2(
      s.position.x - this.enemy.previous.position.x,
      s.position.z - this.enemy.previous.position.z,
    );
    const busy = [0, 1].map((g) =>
      this.legs.some((l, i) => i % 2 === g && l.step < 1),
    );
    this.legs.forEach((leg, i) => {
      const a = yaw + leg.angle;
      const home = this.a.set(
        this.root.position.x +
          Math.sin(a) * p.stance +
          Math.sin(course) * ahead,
        floor,
        this.root.position.z +
          Math.cos(a) * p.stance +
          Math.cos(course) * ahead,
      );
      if (!leg.ready || !planted) {
        leg.foot.copy(home);
        leg.foot.y += air;
        leg.step = 1;
        leg.ready = true;
      } else if (leg.step >= 1) {
        const limit = moving ? t.stepM : t.stepM * 0.45;
        if (leg.foot.distanceTo(home) > limit && !busy[1 - (i % 2)]) {
          leg.from.copy(leg.foot);
          leg.step = 0;
          busy[i % 2] = true;
        }
      }
      if (leg.step < 1) {
        leg.step = Math.min(1, leg.step + dt / t.stepS);
        leg.foot.lerpVectors(leg.from, home, leg.step);
        leg.foot.y = floor + Math.sin(leg.step * Math.PI) * t.stepLiftM;
      }
      // Biodro i zwinięta stopa liczone w układzie rigu, który się toczy.
      const sin = Math.sin(leg.angle),
        cos = Math.cos(leg.angle);
      const hip = this.rig.localToWorld(
        this.b.set(sin * 0.72, this.plate.position.y, cos * 0.72),
      );
      const tuck = 1.25 - 0.35 * p.ball;
      const curl = this.rig.localToWorld(
        this.c.set(
          sin * tuck,
          this.plate.position.y - 1.2 + 3.35 * p.ball,
          cos * tuck,
        ),
      );
      this.solveLeg(i, hip, curl.lerpVectors(leg.foot, curl, clamp01(p.fold)));
    });
  }

  /** Dwie kości: kolano wysoko na zewnątrz, jak u pająka; w kuli na zewnątrz osi rigu. */
  private solveLeg(i: number, hip: Vector3, foot: Vector3): void {
    const p = this.pose!;
    const dir = foot.clone().sub(hip);
    const reach = UPPER + LOWER - 0.02;
    const d = Math.max(LOWER - UPPER + 0.05, Math.min(reach, dir.length()));
    dir.normalize();
    const cos = (UPPER * UPPER + d * d - LOWER * LOWER) / (2 * UPPER * d);
    const x = UPPER * Math.max(-1, Math.min(1, cos));
    const h = Math.sqrt(Math.max(0, UPPER * UPPER - x * x));
    const angle = this.legs[i]!.angle;
    const pole = new Vector3(Math.sin(angle), 0, Math.cos(angle))
      .transformDirection(this.rig.matrixWorld)
      .multiplyScalar(0.5 + p.fold)
      .addScaledVector(UP, 1 - p.ball);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const knee = hip.clone().addScaledVector(dir, x).addScaledVector(pole, h);
    const end = hip.clone().addScaledVector(dir, d);
    const place = (mesh: Mesh, a: Vector3, b: Vector3) => {
      const v = b.clone().sub(a);
      mesh.scale.set(1, v.length(), 1);
      mesh.position.copy(a);
      mesh.quaternion.setFromUnitVectors(UP, v.normalize());
    };
    place(this.uppers[i]!, hip, knee);
    place(this.lowers[i]!, knee, end);
    this.knees[i]!.position.copy(knee);
    for (const mesh of [this.uppers[i]!, this.lowers[i]!, this.knees[i]!])
      mesh.visible = this.root.visible;
  }

  private renderJet(s: EnemySnapshot, lead: number, floor: number): void {
    const jet = s.jet;
    const on = !!jet?.active;
    this.sector.visible = !!jet;
    this.jet.visible = this.jetCore.visible = this.splash.visible = on;
    if (!jet) return;
    const { x, z } = this.root.position;
    this.sector.position.set(x, floor + MARK_Y, z);
    this.sector.scale.setScalar(jet.rangeM);
    const from = on ? jet.yaw : jet.fromYaw;
    this.sectorUniforms.uFrom.value = from;
    this.sectorUniforms.uSpan.value = jet.toYaw - from || 1e-3;
    this.sectorUniforms.uLead.value = on ? 1 : lead;
    if (!on) return;
    const eye = this.head.localToWorld(this.a.set(0, 0, 0.85));
    const end = this.b.set(
      x + Math.sin(jet.yaw) * jet.lengthM,
      floor + 0.9,
      z + Math.cos(jet.yaw) * jet.lengthM,
    );
    const length = eye.distanceTo(end);
    const width = jet.halfWidthM * (1 + 0.12 * Math.sin(this.timeS * 37));
    for (const mesh of [this.jet, this.jetCore]) {
      mesh.position.copy(eye);
      mesh.lookAt(end);
      mesh.scale.set(width, width, length);
    }
    this.splash.position.copy(end);
    this.splash.scale.setScalar(width * 1.35);
  }

  private renderRing(s: EnemySnapshot): void {
    this.ring.visible = !!s.ring;
    if (!s.ring) return;
    const { center, radiusM, maxM } = s.ring;
    this.ring.position.set(center.x, center.y, center.z);
    this.ring.scale.set(radiusM, 1.15, radiusM);
    this.ringUniforms.uFade.value = clamp01((1 - radiusM / maxM) * 5);
  }

  private renderPools(s: EnemySnapshot): void {
    const list = s.state === 'dead' ? [] : (s.pools ?? []);
    let tongues = 0;
    this.o.rotation.set(0, 0, 0);
    list.forEach((pool, i) => {
      const life =
        clamp01(pool.ageS / 0.3) * clamp01((pool.durationS - pool.ageS) / 0.8);
      this.o.position.set(
        pool.center.x,
        pool.center.y + MARK_Y - 0.02 + i * 0.0008,
        pool.center.z,
      );
      this.o.scale.set(pool.radiusM * 1.12, 1, pool.radiusM * 1.12);
      this.o.updateMatrix();
      this.pools.setMatrixAt(i, this.o.matrix);
      this.poolLife.setX(i, life);
      for (let j = 0; j < TONGUES; j++) {
        const seed = pool.center.x * 3.1 + pool.center.z * 5.7 + j * 2.399;
        const r = pool.radiusM * Math.sqrt((j + 0.4) / TONGUES) * 0.85;
        this.o.position.set(
          pool.center.x + Math.sin(seed) * r,
          pool.center.y,
          pool.center.z + Math.cos(seed) * r,
        );
        const size = 0.75 + 0.35 * Math.sin(seed * 7);
        this.o.scale.set(size * 0.85, size * 1.35 * (0.4 + 0.6 * life), 1);
        this.o.updateMatrix();
        this.tongues.setMatrixAt(tongues, this.o.matrix);
        this.tongueData.setXY(tongues++, life, Math.abs(seed % 10));
      }
    });
    this.pools.count = list.length;
    this.tongues.count = tongues;
    if (!tongues) return;
    this.pools.instanceMatrix.needsUpdate = true;
    this.tongues.instanceMatrix.needsUpdate = true;
    this.poolLife.needsUpdate = true;
    this.tongueData.needsUpdate = true;
  }

  /** Zapowiedź salwy: kule wychodzą z rdzenia i krążą wokół głowy. */
  private renderBalls(s: EnemySnapshot, lead: number): void {
    const on = s.attack?.kind === 'fan' && s.state === 'telegraph';
    // Tyle kul, ile wystrzeli w danej fazie: 3, 5, 7.
    const n = on ? Math.min(BALLS, 1 + 2 * this.phase) : 0;
    this.balls.count = n;
    if (!on) return;
    const head = this.head.getWorldPosition(this.a);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + this.timeS * 5 + lead * lead * 4;
      const r = 0.7 + 1.15 * Math.sin(lead * Math.PI * 0.75);
      this.o.position.set(
        head.x + Math.sin(a) * r,
        head.y + Math.sin(a * 2 + i) * 0.3,
        head.z + Math.cos(a) * r,
      );
      this.o.rotation.set(0, a, 0);
      this.o.scale.setScalar(0.2 + 0.85 * lead);
      this.o.updateMatrix();
      this.balls.setMatrixAt(i, this.o.matrix);
    }
    this.balls.instanceMatrix.needsUpdate = true;
  }

  private emit(dt: number, s: EnemySnapshot): void {
    if (s.state === 'dead' && s.stateTimeS > 1) return;
    const t = tuning.render.infernex;
    this.emberDebt += dt * t.emberPerS * (0.5 + (this.pose?.flame ?? 0));
    const head = this.head.getWorldPosition(this.a);
    const r = () => (Math.random() - 0.5) * 1.9;
    for (; this.emberDebt >= 1; this.emberDebt--)
      this.embers.spray(
        { x: head.x + r(), y: head.y + r() * 0.6, z: head.z + r() },
        [r() * 0.5, 0.8 + Math.random() * 1.6, r() * 0.5],
        0.5 + Math.random() * 0.8,
      );
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
    this.flinch.dispose();
    this.marks.dispose();
    this.embers.dispose();
    this.world.removeFromParent();
    this.root.removeFromParent();
    for (const mesh of [
      this.plates,
      this.spikes,
      this.sheath,
      this.pools,
      this.tongues,
      this.balls,
    ])
      mesh.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const texture of this.textures) texture.dispose();
  }
}

/** Geometria bez indeksu, gotowa do scalania. */
function bare(g: BufferGeometry): BufferGeometry {
  return g.index ? g.toNonIndexed() : g;
}

/** Trójkątna płyta kapsydu ze ściętym wierzchem; normalna +Z, wierzchołek ku +Y. */
function plateGeometry(r: number): BufferGeometry {
  const layer = (scale: number, z: number) =>
    [0, 1, 2].map(
      (k) =>
        new Vector3(
          Math.sin((-k * TAU) / 3) * r * scale,
          Math.cos((-k * TAU) / 3) * r * scale,
          z,
        ),
    );
  const layers = [layer(0.9, -0.05), layer(0.95, 0.08), layer(0.62, 0.22)];
  const tri: Vector3[] = [];
  for (let l = 0; l < 2; l++)
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3;
      const a = layers[l]![k]!,
        b = layers[l]![n]!,
        c = layers[l + 1]![n]!,
        d = layers[l + 1]![k]!;
      tri.push(a, b, c, a, c, d);
    }
  tri.push(...layers[2]!, ...layers[0]!.slice().reverse());
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      tri.flatMap((v) => v.toArray()),
      3,
    ),
  );
  g.setAttribute(
    'uv',
    new Float32BufferAttribute(
      tri.flatMap((v) => [0.5 + v.x * 0.55, 0.5 + v.y * 0.55]),
      2,
    ),
  );
  g.computeVertexNormals();
  return g;
}

/** Zębaty pierścień: na przemian duży i mały promień. */
function gearGeometry(
  outer: number,
  inner: number,
  teeth: number,
  height: number,
): BufferGeometry {
  const segments = teeth * 4;
  const g = bare(new CylinderGeometry(1, 1, height, segments));
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    if (Math.hypot(x, z) < 0.5) continue;
    const step = Math.round((Math.atan2(x, z) / TAU + 1) * segments);
    const r = step % 4 < 2 ? outer : inner;
    p.setXYZ(i, x * r, p.getY(i), z * r);
  }
  g.computeVertexNormals();
  return g;
}

/** Człon nogi wzdłuż +Y o długości 1: zgrubienie w jednej czwartej długości. */
function limbGeometry(r0: number, r1: number, r2: number): BufferGeometry {
  return mergeGeometries(
    [
      new CylinderGeometry(r1, r0, 0.25, 6).translate(0, 0.125, 0),
      new CylinderGeometry(r2, r1, 0.75, 6).translate(0, 0.625, 0),
    ].map(bare),
  );
}
