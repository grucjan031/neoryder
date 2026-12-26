import {
  Color,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  Quaternion,
  Sphere,
  Vector3,
} from 'three';
import type {
  BufferGeometry,
  Camera,
  IUniform,
  Material,
  Object3D,
  WebGLProgramParametersWithUniforms,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { loadBody, loadClips } from '../render/npcAssets';
import { hubCrowd } from '../world/hubCrowd';
import type {
  CrowdClip,
  CrowdPerson,
  CrowdProp,
  HubCrowd,
} from '../world/hubCrowd';
import { wrapAngle } from '../world/hubNpcs';
import { createBlanketGeometry } from './hubBlanket';
import { bakeCrowd } from './hubCrowdBake';
import type { CrowdBake, CrowdTrack } from './hubCrowdBake';
import {
  buildCrowdBody,
  clusterGeometry,
  CROWD_PIECES,
  crowdGun,
  paintedModel,
} from './hubCrowdBody';
import type { CrowdBody } from './hubCrowdBody';
import { createFarMaterial } from './hubNpcFar';
import { DOLNA_PATH } from './hubResidents';
import { loadHubRifle } from './hubRifle';

const RIM = { strength: 0.55, power: 2.6 };
/** Kula, w której mieści się osoba z rekwizytem (m nad stopami, promień). */
const BOUNDS = { centerM: 0.95, radiusM: 1.35 };
const RIFLE_MODEL = 'rifle_ar19';

const VERTEX_HEAD = /* glsl */ `
  attribute vec4 crowdBone;
  attribute vec4 crowdWeight;
  attribute vec2 crowdZone;
  attribute vec4 crowdPose;
  attribute vec3 crowdTint;
  uniform sampler2D crowdBones;
  uniform vec4 crowdNeck;
  void crowdFetch(float bone, float row, float share, inout vec4 r0, inout vec4 r1, inout vec4 r2) {
    ivec2 at = ivec2(int(bone + 0.5) * 3, int(row + 0.5));
    r0 += texelFetch(crowdBones, at, 0) * share;
    r1 += texelFetch(crowdBones, at + ivec2(1, 0), 0) * share;
    r2 += texelFetch(crowdBones, at + ivec2(2, 0), 0) * share;
  }
  void crowdBlend(float bone, float share, inout vec4 r0, inout vec4 r1, inout vec4 r2) {
    crowdFetch(bone, crowdPose.x, share * (1.0 - crowdPose.z), r0, r1, r2);
    crowdFetch(bone, crowdPose.y, share * crowdPose.z, r0, r1, r2);
  }
`;
const VERTEX_ROWS = /* glsl */ `
  vec4 cr0 = vec4(0.0); vec4 cr1 = vec4(0.0); vec4 cr2 = vec4(0.0);
  for (int k = 0; k < 4; k++)
    if (crowdWeight[k] > 0.0) crowdBlend(crowdBone[k], crowdWeight[k], cr0, cr1, cr2);
  float crowdTurn = crowdPose.w * crowdZone.y;
  float crowdSin = sin(crowdTurn);
  float crowdCos = cos(crowdTurn);
  vec3 objectNormal = vec3(dot(cr0.xyz, normal), dot(cr1.xyz, normal), dot(cr2.xyz, normal));
  objectNormal.xz = vec2(crowdCos * objectNormal.x + crowdSin * objectNormal.z, crowdCos * objectNormal.z - crowdSin * objectNormal.x);
`;
const VERTEX_PLACE = /* glsl */ `
  vec4 crowdRest = vec4(position, 1.0);
  vec3 transformed = vec3(dot(cr0, crowdRest), dot(cr1, crowdRest), dot(cr2, crowdRest));
  if (crowdZone.y > 0.0) {
    vec4 n0 = vec4(0.0); vec4 n1 = vec4(0.0); vec4 n2 = vec4(0.0);
    crowdBlend(crowdNeck.w, 1.0, n0, n1, n2);
    vec2 axis = vec2(dot(n0, vec4(crowdNeck.xyz, 1.0)), dot(n2, vec4(crowdNeck.xyz, 1.0)));
    vec2 arm = transformed.xz - axis;
    transformed.xz = axis + vec2(crowdCos * arm.x + crowdSin * arm.y, crowdCos * arm.y - crowdSin * arm.x);
  }
`;

type Uniforms = Record<string, IUniform>;

/** Skórowanie instancji z tekstury póz; ten sam fragment dla koloru i dla przebiegu normalnych. */
function skinInstances(
  shader: WebGLProgramParametersWithUniforms,
  uniforms: Uniforms,
): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
    .replace('#include <beginnormal_vertex>', VERTEX_ROWS)
    .replace('#include <begin_vertex>', VERTEX_PLACE);
}

function crowdMaterials(uniforms: Uniforms): Material {
  const material = createFarMaterial(RIM.strength, RIM.power);
  const far = material.onBeforeCompile;
  material.name = 'hub_crowd';
  material.onBeforeCompile = (shader, renderer) => {
    far.call(material, shader, renderer);
    // `begin_vertex` ma już dopisek obwódki; podmieniany jest sam początek.
    skinInstances(shader, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        'varying vec4 vNpcRim;',
        'varying vec4 vNpcRim;\nvarying float vCrowdGlow;',
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vColor.rgb *= mix(vec3(1.0), crowdTint, max(0.0, crowdZone.x));
        vCrowdGlow = max(0.0, -crowdZone.x);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'varying vec4 vNpcRim;',
        'varying vec4 vNpcRim;\nvarying float vCrowdGlow;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vCrowdGlow;',
      );
  };
  material.customProgramCacheKey = () => 'hubCrowd';
  const normals = new MeshNormalMaterial({ toneMapped: false });
  normals.onBeforeCompile = (shader) => {
    skinInstances(shader, uniforms);
    // Kanał alfa tego przebiegu to mokrość materiału.
    shader.fragmentShader = shader.fragmentShader.replace(
      'gl_FragColor.a = 1.0;',
      'gl_FragColor.a = 0.0;',
    );
  };
  normals.customProgramCacheKey = () => 'hubCrowdNormals';
  material.userData.normalMaterial = normals;
  return material;
}

interface Bucket {
  mesh: InstancedMesh;
  pose: InstancedBufferAttribute;
  tint: InstancedBufferAttribute;
  count: number;
}

interface Figure {
  person: CrowdPerson;
  tint: Color;
  clip: CrowdClip;
  /** Położenie w pętli klipu (klatki). */
  frame: number;
  /** Wiersz pozy opuszczonej przy zmianie klipu i ile z niej zostało (1 → 0). */
  fromRow: number;
  fade: number;
  lod: 0 | 1 | 2 | 3;
  /** Zmienna prędkość animacji osoby: dwoje obok siebie nie oddycha równo. */
  rate: number;
}

type Library = Map<string, CrowdBody>;
/** Sylwetki i pozy przygotowuje się raz na sesję: powrót do kryjówki ich nie liczy. */
let bakeCache: Promise<CrowdBake | null> | undefined;
const bodies: Library = new Map();
/** Rekwizyt z bliska i zlepiony na dystans. */
const props = new Map<CrowdProp, readonly [BufferGeometry, BufferGeometry]>();

const loader = new GLTFLoader();
const model = (name: string): Promise<Object3D | null> =>
  loader
    .loadAsync(`/assets/models/city/${name}.glb`)
    .then(({ scene }) => scene)
    .catch(() => null);

const at = (x: number, y: number, z: number, yaw = 0, scale = 1): Matrix4 =>
  new Matrix4()
    .makeRotationY(yaw)
    .scale(new Vector3(scale, scale, scale))
    .setPosition(x, y, z);

async function buildProp(
  prop: CrowdProp,
  bones: readonly string[],
): Promise<BufferGeometry | null> {
  const load = bones.indexOf('load');
  const ground = bones.indexOf('ground');
  const from = async (
    name: string,
    place: Matrix4,
    bone: number,
  ): Promise<BufferGeometry | null> => {
    const source = await model(name);
    return source && paintedModel(source, place, bone);
  };
  switch (prop) {
    case 'rifle': {
      const rifle = await loadHubRifle(RIFLE_MODEL);
      return rifle && crowdGun(rifle.geometry, bones.indexOf('gun'));
    }
    case 'crate':
      return from('kz_ferry_crate_jars', at(0, -0.14, 0, 0, 0.82), load);
    case 'satchel':
      return from(
        'blk_schoolbag',
        at(0, 1.13, -0.19, Math.PI),
        bones.indexOf('DEF-spine003'),
      );
    case 'stretcher':
      return from('dol_stretcher', at(0, -0.05, 0), ground);
    case 'cart':
      return from('brk_laundry_cart', at(0, 0, 1.02, Math.PI / 2), ground);
    case 'blanket': {
      const mesh = new Mesh(
        createBlanketGeometry(0.4),
        new MeshBasicMaterial({ color: '#59604f' }),
      );
      return paintedModel(mesh, new Matrix4(), ground);
    }
    default:
      return CROWD_PIECES[prop](load);
  }
}

const matrix = new Matrix4();
const spot = new Vector3();
const turn = new Quaternion();
const size = new Vector3();
const up = new Vector3(0, 1, 0);
const sphere = new Sphere();
const frustum = new Frustum();
const projection = new Matrix4();

/**
 * Rysuje tłum: jedna siatka instancji na sylwetkę i poziom szczegółu. Pozy są wypalone w teksturze, więc
 * procesor liczy na osobę tylko jej miejsce i numer klatki.
 */
export class HubCrowdView {
  readonly root = new Group();
  private readonly figures: Figure[];
  private readonly buckets = new Map<string, Bucket>();
  private material?: Material;
  private bake: CrowdBake | null = null;
  private alpha = 1;
  private shown = 0;
  private disposed = false;

  /** Cios szeregu (0 = lewa, 1 = prawa) w klatce, w której pięść dochodzi do końca. */
  onStrike: ((index: number, point: Vec3) => void) | null = null;
  /** Szereg uderza w jednej fazie, więc zegarem odgłosów jest jedna osoba. */
  private readonly striker: CrowdPerson | undefined;

  constructor(
    crowd: HubCrowd,
    private readonly tuning: Tuning['hub'],
  ) {
    this.root.name = 'hub-crowd';
    this.striker = crowd.people.find(
      ({ clip, phase, far }) => clip === 'jab' && phase === 0 && !far,
    );
    this.figures = crowd.people.map((person) => ({
      person,
      tint: new Color(person.tint),
      clip: person.clip,
      frame: 0,
      fromRow: 0,
      fade: 0,
      lod: 3,
      rate: 0.94 + ((person.phase * 7.31) % 1) * 0.12,
    }));
  }

  async load(): Promise<void> {
    const t = this.tuning;
    const [template, library, clips] = await Promise.all([
      loadBody(),
      loadBody(DOLNA_PATH),
      loadClips(),
    ]);
    if (this.disposed || !template || !library) return;
    this.bake = await (bakeCache ??= loadHubRifle(RIFLE_MODEL).then((rifle) =>
      bakeCrowd(template, clips, rifle, t),
    ));
    if (this.disposed || !this.bake) return;
    const { texture, bones, tracks } = this.bake;
    const counts = new Map<string, number>();
    for (const { person } of this.figures) {
      counts.set(person.cast, (counts.get(person.cast) ?? 0) + 1);
      if (person.prop) {
        counts.set(`+${person.prop}`, (counts.get(`+${person.prop}`) ?? 0) + 1);
        if (!props.has(person.prop)) {
          const geometry = await buildProp(person.prop, bones);
          if (geometry)
            props.set(person.prop, [
              geometry,
              clusterGeometry(geometry, t.crowdPropCellM),
            ]);
        }
      }
      if (bodies.has(person.cast)) continue;
      const built = buildCrowdBody(
        template,
        library,
        person.cast,
        hubCrowd.casts[person.cast]!,
        person.scale < t.npcChildScale,
        t,
      );
      if (built) bodies.set(person.cast, built);
    }
    if (this.disposed) return;
    const neck = library && template.getObjectByName('DEF-neck');
    const rest =
      neck?.getWorldPosition(new Vector3()) ?? new Vector3(0, 1.5, 0);
    this.material = crowdMaterials({
      crowdBones: { value: texture },
      crowdNeck: {
        value: {
          x: rest.x,
          y: rest.y,
          z: rest.z,
          w: bones.indexOf('DEF-neck'),
        },
      },
    });
    for (const [key, count] of counts) {
      if (key.startsWith('+')) {
        props
          .get(key.slice(1) as CrowdProp)
          ?.forEach((geometry, lod) =>
            this.addBucket(`${key}:${lod}`, geometry, count, lod > 0),
          );
        continue;
      }
      const body = bodies.get(key);
      if (body)
        [body.near, body.mid, body.low, body.far].forEach((geometry, lod) =>
          this.addBucket(`${key}:${lod}`, geometry, count, lod > 0),
        );
    }
    for (const figure of this.figures) {
      const track = tracks[figure.clip];
      figure.frame = figure.person.phase * track.frames;
    }
    this.fill(null, () => false);
    // Do pierwszego kadru wszystko jest widoczne: rozgrzewka kompiluje program i wysyła siatki na kartę.
    for (const bucket of this.buckets.values()) {
      bucket.mesh.visible = true;
      bucket.mesh.count = Math.max(1, bucket.count);
    }
  }

  private addBucket(
    key: string,
    source: BufferGeometry,
    count: number,
    distant: boolean,
  ): void {
    // Atrybuty instancji są osobne na wizytę, siatka wspólna.
    const geometry = source.clone();
    for (const [name, attribute] of Object.entries(source.attributes))
      geometry.setAttribute(name, attribute);
    geometry.setIndex(source.index);
    const instanced = (width: number): InstancedBufferAttribute => {
      const attribute = new InstancedBufferAttribute(
        new Float32Array(count * width),
        width,
      );
      attribute.setUsage(DynamicDrawUsage);
      return attribute;
    };
    const pose = instanced(4);
    const tint = instanced(3);
    geometry.setAttribute('crowdPose', pose);
    geometry.setAttribute('crowdTint', tint);
    const mesh = new InstancedMesh(geometry, this.material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.name = `crowd:${key}`;
    mesh.frustumCulled = false;
    mesh.userData.noMirror = distant;
    this.root.add(mesh);
    this.buckets.set(key, { mesh, pose, tint, count: 0 });
  }

  render(alpha: number, dt: number): void {
    this.alpha = alpha;
    if (!this.bake) return;
    const { tracks } = this.bake;
    for (const figure of this.figures) {
      const { person } = figure;
      figure.fade = Math.max(0, figure.fade - dt / this.tuning.crowdFadeS);
      if (person.clip !== figure.clip) {
        const old = tracks[figure.clip];
        figure.fromRow = old.row + (Math.floor(figure.frame) % old.frames);
        figure.fade = 1;
        const next = tracks[person.clip];
        figure.frame = person.phase * next.frames;
        figure.clip = person.clip;
      }
      const track = tracks[figure.clip];
      const pace =
        track.strideMs > 0
          ? person.strideMs / (track.strideMs * person.scale)
          : figure.person.phase === 0
            ? 1
            : figure.rate;
      const moved = figure.frame + (dt * pace * track.frames) / track.durationS;
      if (person === this.striker) this.strike(figure.frame, moved, track);
      // Cofający się odtwarza krok od tyłu.
      figure.frame = moved - Math.floor(moved / track.frames) * track.frames;
    }
  }

  private strike(from: number, to: number, track: CrowdTrack): void {
    this.tuning.crowdStrikeS.forEach((atS, index) => {
      const frame = (atS / track.durationS) * track.frames;
      const at = frame < from ? frame + track.frames : frame;
      if (at >= from && at < to) this.onStrike?.(index, this.striker!.position);
    });
  }

  /** Po ustawieniu kamery: wybór szczegółu, odrzucenie niewidocznych i zapis instancji. */
  cull(camera: Camera, hidden: (point: Vec3) => boolean): void {
    if (!this.bake) return;
    projection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    frustum.setFromProjectionMatrix(projection);
    this.fill(camera.getWorldPosition(new Vector3()), hidden);
  }

  private fill(eye: Vector3 | null, hidden: (point: Vec3) => boolean): void {
    const t = this.tuning;
    const { tracks } = this.bake!;
    for (const bucket of this.buckets.values()) bucket.count = 0;
    this.shown = 0;
    for (const figure of this.figures) {
      const { person } = figure;
      if (person.hidden && eye) continue;
      const { previous, position } = person;
      spot.set(
        MathUtils.lerp(previous.x, position.x, this.alpha),
        MathUtils.lerp(previous.y, position.y, this.alpha),
        MathUtils.lerp(previous.z, position.z, this.alpha),
      );
      if (eye) {
        sphere.center.set(spot.x, spot.y + BOUNDS.centerM, spot.z);
        sphere.radius = BOUNDS.radiusM;
        if (!frustum.intersectsSphere(sphere) || hidden(spot)) continue;
        const distance = eye.distanceTo(sphere.center);
        const margin = t.crowdLodMarginM;
        const near = t.crowdNearM + (figure.lod === 0 ? margin : 0);
        const mid = t.crowdMidM + (figure.lod <= 1 ? margin : 0);
        const low = t.crowdFarM + (figure.lod <= 2 ? margin : 0);
        figure.lod =
          distance < near ? 0 : distance < mid ? 1 : distance < low ? 2 : 3;
      }
      this.shown++;
      const yaw =
        person.previousYaw +
        wrapAngle(person.yaw - person.previousYaw) * this.alpha;
      const { girth } = hubCrowd.casts[person.cast]!.look;
      const track = tracks[figure.clip];
      const whole = Math.floor(figure.frame) % track.frames;
      const pose: [number, number, number, number] = [
        track.row + whole,
        track.row + ((whole + 1) % track.frames),
        figure.frame - Math.floor(figure.frame),
        person.headYaw,
      ];
      if (figure.fade > 0) {
        pose[0] = figure.fromRow;
        pose[1] = track.row + whole;
        pose[2] = 1 - MathUtils.smoothstep(figure.fade, 0, 1);
      }
      turn.setFromAxisAngle(up, yaw);
      size.set(person.scale * girth, person.scale, person.scale * girth);
      matrix.compose(spot, turn, size);
      this.write(`${person.cast}:${figure.lod}`, figure, pose);
      if (person.prop && person.holding) {
        size.setScalar(person.scale);
        matrix.compose(spot, turn, size);
        this.write(`+${person.prop}:${figure.lod === 0 ? 0 : 1}`, figure, pose);
      }
    }
    for (const { mesh, count, pose, tint } of this.buckets.values()) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count === 0) continue;
      for (const attribute of [mesh.instanceMatrix, pose, tint]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  }

  private write(
    key: string,
    figure: Figure,
    pose: readonly [number, number, number, number],
  ): void {
    const bucket = this.buckets.get(key);
    if (!bucket) return;
    const i = bucket.count++;
    bucket.mesh.setMatrixAt(i, matrix);
    bucket.pose.setXYZW(i, ...pose);
    bucket.tint.setXYZ(i, figure.tint.r, figure.tint.g, figure.tint.b);
  }

  /** Liczba osób w kadrze (debug). */
  get visibleCount(): number {
    return this.shown;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const { mesh } of this.buckets.values()) {
      // Siatki sylwetek zostają w pamięci na następną wizytę; karta oddaje bufory.
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.buckets.clear();
    (this.material?.userData.normalMaterial as Material | undefined)?.dispose();
    this.material?.dispose();
    this.bake?.texture.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
