import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type {
  CrawlerDefinition,
  FaunaDefinition,
  FlutterDefinition,
  WaterfallDefinition,
} from '../world/faunaSchema';
import {
  SNAKE,
  buildTrail,
  crawlerPose,
  crawlerState,
  flutterPose,
  type Trail,
} from './faunaMotion';
import { gradientMap } from './materials';

const LEGS = 8;

function tinted(geometry: BufferGeometry, shade: number): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.getAttribute('position').count;
  g.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(n * 3).fill(shade), 3),
  );
  return g;
}

/** Przód zwierząt: +Z, stopy na y = 0; jasność wierzchołków mnoży kolor osobnika. */
function spiderBody(): BufferGeometry {
  return mergeGeometries([
    tinted(
      new SphereGeometry(0.11, 12, 8)
        .scale(1, 0.8, 1.25)
        .translate(0, 0.17, -0.13),
      1,
    ),
    tinted(
      new SphereGeometry(0.07, 10, 8)
        .scale(1, 0.75, 1.1)
        .translate(0, 0.15, 0.05),
      0.55,
    ),
    tinted(
      new SphereGeometry(0.05, 8, 6)
        .scale(0.7, 0.3, 1.4)
        .translate(0, 0.25, -0.14),
      2.2,
    ),
    ...[-1, 1].map((s) =>
      tinted(
        new SphereGeometry(0.014, 6, 4).translate(s * 0.026, 0.18, 0.118),
        3,
      ),
    ),
  ]);
}

/** Noga w osi +X: udo w górę, goleń w dół do podłoża; obrót wokół Y to krok. */
function spiderLeg(): BufferGeometry {
  const part = (x0: number, y0: number, x1: number, y1: number, r: number) =>
    tinted(
      new CylinderGeometry(r * 0.7, r, Math.hypot(x1 - x0, y1 - y0), 5)
        .rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)
        .translate((x0 + x1) / 2, (y0 + y1) / 2, 0),
      0.6,
    );
  return mergeGeometries([
    part(0.03, 0.14, 0.17, 0.27, 0.014),
    part(0.17, 0.27, 0.33, 0, 0.011),
  ]);
}

function beetleBody(): BufferGeometry {
  return mergeGeometries([
    tinted(
      new SphereGeometry(0.1, 12, 8)
        .scale(0.85, 0.65, 1.2)
        .translate(0, 0.08, -0.02),
      1,
    ),
    tinted(
      new SphereGeometry(0.055, 10, 6)
        .scale(1, 0.8, 0.9)
        .translate(0, 0.07, 0.12),
      0.4,
    ),
    tinted(new BoxGeometry(0.008, 0.02, 0.2).translate(0, 0.14, -0.03), 0.25),
    tinted(
      new ConeGeometry(0.016, 0.1, 6).rotateX(0.7).translate(0, 0.13, 0.18),
      0.4,
    ),
    ...[-1, 1].flatMap((s) =>
      [-0.07, 0, 0.07].map((z) =>
        tinted(
          new BoxGeometry(0.08, 0.014, 0.014)
            .rotateZ(s * -0.5)
            .translate(s * 0.1, 0.035, z),
          0.35,
        ),
      ),
    ),
  ]);
}

function snakeHead(): BufferGeometry {
  return mergeGeometries([
    tinted(
      new SphereGeometry(0.07, 12, 8)
        .scale(0.95, 0.6, 1.5)
        .translate(0, 0.06, 0.04),
      1,
    ),
    ...[-1, 1].map((s) =>
      tinted(
        new SphereGeometry(0.014, 6, 4).translate(s * 0.05, 0.085, 0.07),
        3,
      ),
    ),
    ...[-1, 1].map((s) =>
      tinted(
        new BoxGeometry(0.006, 0.006, 0.09)
          .rotateY(s * 0.18)
          .translate(s * 0.008, 0.045, 0.18),
        1.9,
      ),
    ),
  ]);
}

/** Skrzydło po stronie +X, zawias na osi Z. */
function wing(): BufferGeometry {
  const g = new BufferGeometry();
  const outline: [number, number][] = [
    [0, 0.03],
    [0.06, 0.1],
    [0.13, 0.1],
    [0.14, 0.04],
    [0.09, -0.005],
    [0.11, -0.06],
    [0.06, -0.09],
    [0, -0.03],
  ];
  const position: number[] = [];
  for (let i = 1; i < outline.length - 1; i++)
    for (const [x, z] of [outline[0]!, outline[i]!, outline[i + 1]!])
      position.push(x, 0, z);
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

interface Crawler {
  def: CrawlerDefinition;
  trail: Trail;
}

/**
 * Żywe dekoracje pokoju: węże, pająki, chrząszcze, motyle i strugi wodospadu.
 * Wyłącznie render: bez kolizji, celowania i wpływu na symulację.
 */
export class FaunaView {
  readonly root = new Group();
  private readonly meshes: InstancedMesh[] = [];
  private readonly materials: Material[] = [];
  private readonly snakes: Crawler[] = [];
  private readonly spiders: Crawler[] = [];
  private readonly beetles: Crawler[] = [];
  private readonly flutters: FlutterDefinition[] = [];
  private readonly falls: WaterfallDefinition[] = [];
  private readonly snakeBodies?: InstancedMesh;
  private readonly snakeHeads?: InstancedMesh;
  private readonly spiderBodies?: InstancedMesh;
  private readonly spiderLegs?: InstancedMesh;
  private readonly beetleBodies?: InstancedMesh;
  private readonly wings?: InstancedMesh;
  private readonly drops?: InstancedMesh;
  private readonly dummy = new Object3D();
  private readonly matrix = new Matrix4();
  private readonly local = new Matrix4();
  private readonly hidden = new Matrix4().makeScale(0, 0, 0);
  private readonly rotation = new Quaternion();
  private readonly euler = new Euler(0, 0, 0, 'YXZ');
  private readonly offset = new Vector3();
  private readonly unit = new Vector3(1, 1, 1);

  constructor(parent: Group, definitions: readonly FaunaDefinition[]) {
    this.root.name = 'room-fauna';
    parent.add(this.root);
    for (const def of definitions) {
      if (def.kind === 'butterfly') this.flutters.push(def);
      else if (def.kind === 'waterfall') this.falls.push(def);
      else {
        const list =
          def.kind === 'snake'
            ? this.snakes
            : def.kind === 'spider'
              ? this.spiders
              : this.beetles;
        list.push({ def, trail: buildTrail(def.path) });
      }
    }
    const skin = new MeshToonMaterial({ vertexColors: true, gradientMap });
    const scales = new MeshToonMaterial({ gradientMap });
    // Jak listowie: gruby tusz zamieniał małe zwierzęta w czarne plamy.
    skin.userData.foliage = true;
    scales.userData.foliage = true;
    this.materials.push(skin, scales);
    const colors = (list: readonly Crawler[], per: number) =>
      list.flatMap(({ def }) => Array<string>(per).fill(def.color));
    if (this.snakes.length) {
      this.snakeBodies = this.instanced(
        new SphereGeometry(0.062, 10, 7),
        scales,
        this.snakes.flatMap(({ def }) =>
          Array.from({ length: SNAKE.segments }, (_, i) =>
            // Pierścienie: co trzeci segment ciemniejszy.
            new Color(def.color).multiplyScalar(i % 3 === 2 ? 0.35 : 1),
          ),
        ),
      );
      this.snakeHeads = this.instanced(
        snakeHead(),
        skin,
        colors(this.snakes, 1),
      );
    }
    if (this.spiders.length) {
      this.spiderBodies = this.instanced(
        spiderBody(),
        skin,
        colors(this.spiders, 1),
      );
      this.spiderLegs = this.instanced(
        spiderLeg(),
        skin,
        colors(this.spiders, LEGS),
      );
    }
    if (this.beetles.length)
      this.beetleBodies = this.instanced(
        beetleBody(),
        skin,
        colors(this.beetles, 1),
      );
    if (this.flutters.length) {
      const glow = new MeshBasicMaterial({ side: DoubleSide });
      glow.userData.foliage = true;
      this.materials.push(glow);
      this.wings = this.instanced(
        wing(),
        glow,
        this.flutters.flatMap((f) => Array<string>(f.count * 2).fill(f.color)),
      );
    }
    if (this.falls.length) {
      const water = new MeshBasicMaterial({
        color: '#c8d8f0',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      this.materials.push(water);
      this.drops = this.instanced(
        new BoxGeometry(1, 1, 1),
        water,
        Array<string>(this.falls.reduce((n, f) => n + f.count, 0)).fill(
          '#ffffff',
        ),
      );
      this.drops.userData.noOutline = true;
    }
    this.render(0);
  }

  private instanced(
    geometry: BufferGeometry,
    material: Material,
    colors: readonly (string | Color)[],
  ): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, colors.length);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Zwierzęta rozchodzą się po całej mapie: obwiednia z pierwszej klatki byłaby błędna.
    mesh.frustumCulled = false;
    colors.forEach((c, i) => mesh.setColorAt(i, new Color(c)));
    this.meshes.push(mesh);
    this.root.add(mesh);
    return mesh;
  }

  private place(
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
  ): Matrix4 {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.setScalar(scale);
    this.dummy.updateMatrix();
    return this.dummy.matrix;
  }

  private renderSnakes(timeS: number): void {
    this.snakes.forEach(({ def, trail }, n) => {
      const state = crawlerState(def, trail, timeS);
      const length = SNAKE.lengthM * def.scale;
      for (let i = -1; i < SNAKE.segments; i++) {
        const along = (Math.max(0, i) / SNAKE.segments) * length;
        const pose = crawlerPose(trail, state, along);
        const mesh = i < 0 ? this.snakeHeads! : this.snakeBodies!;
        const slot = i < 0 ? n : n * SNAKE.segments + i;
        if (!pose) {
          mesh.setMatrixAt(slot, this.hidden);
          continue;
        }
        // Fala stoi w przestrzeni, więc całe ciało przechodzi po śladzie głowy.
        const k = (Math.PI * 2 * SNAKE.wavesPerM) / def.scale;
        const s = state.headM - along;
        const side = Math.sin(s * k) * SNAKE.waveM * def.scale;
        const turn = Math.atan(Math.cos(s * k) * SNAKE.waveM * def.scale * k);
        const t = Math.max(0, i) / SNAKE.segments;
        const girth = (1.05 - 0.8 * t * t) * def.scale;
        mesh.setMatrixAt(
          slot,
          this.place(
            pose.x + Math.cos(pose.yaw) * side,
            pose.y + (i < 0 ? 0 : 0.055 * girth),
            pose.z - Math.sin(pose.yaw) * side,
            pose.yaw + turn,
            i < 0 ? def.scale : girth,
          ),
        );
      }
    });
  }

  private renderSpiders(timeS: number): void {
    this.spiders.forEach(({ def, trail }, n) => {
      const state = crawlerState(def, trail, timeS);
      const pose = crawlerPose(trail, state, 0);
      if (!pose) {
        this.spiderBodies!.setMatrixAt(n, this.hidden);
        for (let i = 0; i < LEGS; i++)
          this.spiderLegs!.setMatrixAt(n * LEGS + i, this.hidden);
        return;
      }
      const gait = (state.headM / def.scale) * 14;
      this.matrix.copy(
        this.place(
          pose.x,
          pose.y + Math.abs(Math.sin(gait)) * 0.012,
          pose.z,
          pose.yaw,
          def.scale,
        ),
      );
      this.spiderBodies!.setMatrixAt(n, this.matrix);
      for (let i = 0; i < LEGS; i++) {
        const side = i < 4 ? 1 : -1;
        const row = i % 4;
        const phase = gait + ((row + (side > 0 ? 0 : 1)) % 2) * Math.PI;
        const spread = (row - 1.5) * 0.5;
        this.euler.set(
          0,
          (side > 0 ? 0 : Math.PI) + side * (spread + Math.sin(phase) * 0.28),
          Math.max(0, Math.cos(phase)) * 0.22,
        );
        this.rotation.setFromEuler(this.euler);
        this.offset.set(0, 0, 0.06 - row * 0.04);
        this.local.compose(this.offset, this.rotation, this.unit);
        this.spiderLegs!.setMatrixAt(
          n * LEGS + i,
          this.local.premultiply(this.matrix),
        );
      }
    });
  }

  private renderFlutters(timeS: number): void {
    let slot = 0;
    for (const def of this.flutters)
      for (let i = 0; i < def.count; i++) {
        const pose = flutterPose(def, i, timeS);
        this.matrix.copy(
          this.place(pose.x, pose.y, pose.z, pose.yaw, def.scale),
        );
        for (const side of [1, -1]) {
          this.euler.set(0, 0, side * pose.flap);
          this.rotation.setFromEuler(this.euler);
          this.offset.set(side, 1, 1);
          this.local.compose(new Vector3(), this.rotation, this.offset);
          this.wings!.setMatrixAt(slot++, this.local.premultiply(this.matrix));
        }
      }
  }

  private renderFalls(timeS: number): void {
    let slot = 0;
    for (const f of this.falls) {
      const cos = Math.cos(f.yaw ?? 0),
        sin = Math.sin(f.yaw ?? 0);
      for (let i = 0; i < f.count; i++) {
        const r = (i * 0.618034) % 1;
        const fall = (timeS * (0.55 + 0.35 * ((i * 0.382) % 1)) + r) % 1;
        const u = ((i + 0.5) / f.count - 0.5) * f.widthM;
        const out = 0.06 + 0.12 * ((i * 0.271) % 1);
        this.dummy.position.set(
          f.position.x + u * cos + out * sin,
          f.position.y - fall * fall * f.heightM,
          f.position.z - u * sin + out * cos,
        );
        this.dummy.rotation.set(0, f.yaw ?? 0, 0);
        this.dummy.scale.set(0.05 + 0.06 * r, 0.35 + 1.1 * fall, 0.02);
        this.dummy.updateMatrix();
        this.drops!.setMatrixAt(slot++, this.dummy.matrix);
      }
    }
  }

  render(timeS: number): void {
    this.renderSnakes(timeS);
    this.renderSpiders(timeS);
    this.beetles.forEach(({ def, trail }, n) => {
      const state = crawlerState(def, trail, timeS);
      const pose = crawlerPose(trail, state, 0);
      this.beetleBodies!.setMatrixAt(
        n,
        pose
          ? this.place(
              pose.x,
              pose.y,
              pose.z,
              pose.yaw + Math.sin(state.headM * 30) * 0.06,
              def.scale,
            )
          : this.hidden,
      );
    });
    this.renderFlutters(timeS);
    this.renderFalls(timeS);
    for (const mesh of this.meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const material of this.materials) material.dispose();
  }
}
