import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  MeshBasicMaterial,
  Shape,
  Group,
  LatheGeometry,
  Mesh,
  MeshToonMaterial,
  Vector2,
  MathUtils,
  Vector3,
  CatmullRomCurve3,
  TubeGeometry,
  SphereGeometry,
  PlaneGeometry,
  TorusGeometry,
  type Object3D,
} from 'three';
import type { BufferGeometry } from 'three';
import { getMaterial, gradientMap } from '../render/materials';
import { hubInteractions } from '../world/hubInteractions';
import type { Vec3 } from '../core/math';
import type { HubProps } from '../world/hubProps';
import type { Tuning } from '../core/tuning';

import { ease, type noodlesState } from './hubCutaway';
const { soup } = hubInteractions;

/** Blat stołu z księgą Klasera (`hideout.json`, `tools/hub/kamienna/_life.mjs`: stół ma górę na 0,82 m). */
const KLASER_TABLE_TOP_M = 0.82;
const KLASER_AMBER = '#ffae1a';
const KLASER_TILT = (18 * Math.PI) / 180;
/** Okładka 0,45 × 0,32 m, grubość 6 cm. */
const KLASER_W = 0.45;
const KLASER_D = 0.32;
const KLASER_T = 0.06;
const KLASER_PULSE_HZ = 0.28;

/** Widoki rekwizytów bez własnych colliderów. */
export class HubPropView {
  readonly root = new Group();
  private readonly pivots = new Map<string, Group>();
  private readonly geometries: BufferGeometry[] = [];
  private readonly bowls: { root: Group; contents: Group; rest: Vector3 }[] =
    [];
  private readonly bowlMaterials: (MeshToonMaterial | MeshBasicMaterial)[] = [];
  /** Świecące elementy księgi Klasera: `base` to barwa spoczynkowa, mnożona w `update` przez puls. */
  private readonly klaserGlow: {
    material: MeshBasicMaterial;
    base: Color;
  }[] = [];
  private klaserTexture: CanvasTexture | null = null;
  private time = 0;

  /** Obrotowy zaczep worka (środek worka wisi `bagCeilingM − focus.y` niżej). */
  pivot(id: string): Group | null {
    return this.pivots.get(id) ?? null;
  }

  constructor(
    private readonly props: HubProps,
    t: Tuning['hub'],
  ) {
    for (const def of props.defs) {
      if (def.kind === 'noodles') this.addBowl(def.id, def.focus.position);
      if (def.kind === 'klaser') this.addKlaser(def.id, def.focus.position);
      if (def.kind !== 'bag') continue;
      const pivot = new Group();
      pivot.name = `hub:bag:${def.id}`;
      pivot.position.set(
        def.focus.position.x,
        t.bagCeilingM,
        def.focus.position.z,
      );
      const length = t.bagCeilingM - def.focus.position.y;
      const size = def.focus.size;
      const add = (
        geometry: BufferGeometry,
        material: 'fabric' | 'rubber' | 'metal',
        y: number,
      ): void => {
        this.geometries.push(geometry);
        const mesh = new Mesh(geometry, getMaterial(material));
        mesh.position.y = y;
        pivot.add(mesh);
      };
      // Worek: toczony, wybrzuszony u dołu, ściągnięty taśmami, na czterech paskach i linie.
      const radius = size.x / 2;
      const half = size.y / 2;
      const profile = [
        [0.02, -half],
        [0.72, -half],
        [0.95, -half + 0.05],
        [1, -half * 0.55],
        [0.97, 0],
        [0.93, half * 0.6],
        [0.9, half - 0.06],
        [0.8, half],
        [0.02, half],
      ].map(([k, y]) => new Vector2(k! * radius, y!));
      add(new LatheGeometry(profile, 22), 'fabric', -length);
      const band = (y: number, k: number, height: number): void =>
        add(
          new CylinderGeometry(
            radius * k + t.bagRimExtraM,
            radius * k + t.bagRimExtraM,
            height,
            22,
            1,
          ),
          'rubber',
          -length + y,
        );
      band(-half + t.bagRimHeightM, 0.96, t.bagRimHeightM);
      band(-half * 0.2, 0.96, t.bagRimHeightM * 0.6);
      band(half - t.bagRimHeightM, 0.91, t.bagRimHeightM);
      const rope = length - half;
      const strap = 0.3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const strapGeometry = new TubeGeometry(
          new CatmullRomCurve3([
            new Vector3(
              Math.cos(a) * radius * 0.82,
              0,
              Math.sin(a) * radius * 0.82,
            ),
            new Vector3(0, strap, 0),
          ]),
          2,
          0.014,
          6,
        );
        add(strapGeometry, 'rubber', -rope);
      }
      add(new TorusGeometry(0.045, 0.012, 6, 14), 'metal', -rope + strap);
      add(
        new CylinderGeometry(
          t.bagRopeRadiusM,
          t.bagRopeRadiusM,
          rope - strap,
          t.bagRopeSegments,
        ),
        'metal',
        -(rope - strap) / 2,
      );
      this.pivots.set(def.id, pivot);
      this.root.add(pivot);
    }
  }

  /** Księga Klasera: ciemna okładka z bursztynowym rombem i okręgiem, na podstawce pod kątem, z poświatą na blat. */
  private addKlaser(id: string, position: Vec3): void {
    const group = new Group();
    group.name = `hub:klaser:${id}`;
    group.position.set(position.x, KLASER_TABLE_TOP_M, position.z);
    // Księga przechylona frontem do wejścia do sali (−Z).
    const rise = KLASER_D * Math.sin(KLASER_TILT);
    const lift = 0.02;
    const geo = <G extends BufferGeometry>(g: G): G => {
      this.geometries.push(g);
      return g;
    };
    const dark = new MeshToonMaterial({ color: '#15171d', gradientMap });
    const paper = new MeshToonMaterial({ color: '#a89a78', gradientMap });
    const stand = new MeshToonMaterial({ color: '#2a2d36', gradientMap });
    this.bowlMaterials.push(dark, paper, stand);
    const glowMaterial = (
      color: string,
      factor: number,
      additive = false,
    ): MeshBasicMaterial => {
      const base = new Color(color).multiplyScalar(factor);
      const material = new MeshBasicMaterial({
        color: base.clone(),
        toneMapped: false,
        ...(additive
          ? {
              blending: AdditiveBlending,
              transparent: true,
              depthWrite: false,
              map: this.glowTextureOnce(),
            }
          : {}),
      });
      this.bowlMaterials.push(material);
      this.klaserGlow.push({ material, base });
      return material;
    };
    const part = (
      parent: Group,
      g: BufferGeometry,
      m: MeshToonMaterial | MeshBasicMaterial,
      x: number,
      y: number,
      z: number,
    ): Mesh => {
      const mesh = new Mesh(geo(g), m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    // Podstawka: płyta i dwa trójkątne policzki dające kąt.
    part(
      group,
      new BoxGeometry(KLASER_W + 0.08, 0.02, KLASER_D + 0.1),
      stand,
      0,
      0.01,
      0,
    );
    const wedge = new Shape();
    const frontZ = -KLASER_D / 2;
    const backZ = frontZ + KLASER_D * Math.cos(KLASER_TILT);
    const frontY = 0.02 + lift - 0.002;
    wedge.moveTo(frontZ, 0.02);
    wedge.lineTo(backZ, 0.02);
    wedge.lineTo(backZ, frontY + rise);
    wedge.lineTo(frontZ, frontY);
    for (const x of [-KLASER_W / 2 + 0.04, KLASER_W / 2 - 0.02]) {
      const cheek = part(
        group,
        new ExtrudeGeometry(wedge, { depth: 0.02, bevelEnabled: false }),
        stand,
        x,
        0,
        0,
      );
      // Kształt leży w (z księgi, y); wytłoczenie idzie wzdłuż −x.
      cheek.rotation.y = -Math.PI / 2;
    }

    // Księga obrócona wokół dolnej (przedniej) krawędzi.
    const pivot = new Group();
    pivot.position.set(0, 0.02 + lift, -KLASER_D / 2);
    pivot.rotation.x = -KLASER_TILT;
    group.add(pivot);
    const book = new Group();
    book.position.set(0, KLASER_T / 2, KLASER_D / 2);
    pivot.add(book);
    const cover = 0.014;
    part(
      book,
      new BoxGeometry(KLASER_W, cover, KLASER_D),
      dark,
      0,
      KLASER_T / 2 - cover / 2,
      0,
    );
    part(
      book,
      new BoxGeometry(KLASER_W, cover, KLASER_D),
      dark,
      0,
      -KLASER_T / 2 + cover / 2,
      0,
    );
    part(
      book,
      new BoxGeometry(KLASER_W - 0.03, KLASER_T - cover * 2, KLASER_D - 0.02),
      paper,
      0.012,
      0,
      0,
    );
    // Grzbiet z przetłoczeniami.
    part(
      book,
      new BoxGeometry(0.03, KLASER_T, KLASER_D),
      dark,
      -KLASER_W / 2 + 0.015,
      0,
      0,
    );
    const ridge = glowMaterial(KLASER_AMBER, 0.55);
    for (const z of [-0.09, 0, 0.09])
      part(
        book,
        new BoxGeometry(0.034, KLASER_T * 0.5, 0.008),
        ridge,
        -KLASER_W / 2 + 0.015,
        0,
        z,
      );

    // Znak na okładce: romb z wpisanym okręgiem i ramka.
    const top = KLASER_T / 2 + 0.002;
    const line = glowMaterial(KLASER_AMBER, 1.5);
    const centerX = 0.02;
    const half = 0.115;
    const edge = half * Math.SQRT2;
    for (const [dx, dz, ry] of [
      [half / 2, half / 2, Math.PI / 4],
      [-half / 2, half / 2, -Math.PI / 4],
      [half / 2, -half / 2, -Math.PI / 4],
      [-half / 2, -half / 2, Math.PI / 4],
    ] as const) {
      const bar = part(
        book,
        new BoxGeometry(edge + 0.012, 0.004, 0.016),
        line,
        centerX + dx,
        top,
        dz,
      );
      bar.rotation.y = ry;
    }
    part(
      book,
      new TorusGeometry(half * 0.61, 0.0075, 6, 40),
      line,
      centerX,
      top,
      0,
    ).rotation.x = Math.PI / 2;
    const frame = glowMaterial(KLASER_AMBER, 0.45);
    const fw = KLASER_W - 0.09;
    const fd = KLASER_D - 0.05;
    const fx = 0.02;
    part(book, new BoxGeometry(fw, 0.002, 0.005), frame, fx, top, fd / 2);
    part(book, new BoxGeometry(fw, 0.002, 0.005), frame, fx, top, -fd / 2);
    part(book, new BoxGeometry(0.005, 0.002, fd), frame, fx + fw / 2, top, 0);
    part(book, new BoxGeometry(0.005, 0.002, fd), frame, fx - fw / 2, top, 0);

    // Poświata nad okładką i na blacie.
    const coverGlow = part(
      book,
      new PlaneGeometry(0.5, 0.42),
      glowMaterial(KLASER_AMBER, 0.1, true),
      centerX,
      top + 0.004,
      0,
    );
    coverGlow.rotation.x = -Math.PI / 2;
    const tableGlow = part(
      group,
      new PlaneGeometry(1.9, 1.4),
      glowMaterial(KLASER_AMBER, 0.55, true),
      0,
      0.004,
      0,
    );
    tableGlow.rotation.x = -Math.PI / 2;
    for (const mesh of [coverGlow, tableGlow]) {
      mesh.userData.noOutline = true;
      mesh.userData.glow = true;
      mesh.renderOrder = 5;
    }
    this.root.add(group);
  }

  private glowTextureOnce(): CanvasTexture | undefined {
    if (this.klaserTexture) return this.klaserTexture;
    if (typeof document === 'undefined') return undefined;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    this.klaserTexture = new CanvasTexture(canvas);
    return this.klaserTexture;
  }

  /** Delikatne pulsowanie poświaty księgi (stały puls: stan nie wie o nieobejrzanych fragmentach). */
  update(dt: number): void {
    if (this.klaserGlow.length === 0) return;
    this.time += dt;
    const k = 0.88 + 0.12 * Math.sin(this.time * Math.PI * 2 * KLASER_PULSE_HZ);
    for (const { material, base } of this.klaserGlow)
      material.color.copy(base).multiplyScalar(k);
  }

  private addBowl(id: string, position: Vec3): void {
    const bowl = new Group();
    bowl.name = `hub:soup:${id}`;
    bowl.position.copy(position).add(soup.bowlOffset);
    const r = soup.bowlRadiusM;
    const h = soup.bowlHeightM;
    const shell = new LatheGeometry(
      [
        new Vector2(0, 0),
        new Vector2(r * 0.55, 0),
        new Vector2(r * 0.85, h * 0.4),
        new Vector2(r, h),
        new Vector2(r * 0.9, h),
        new Vector2(r * 0.65, h * 0.3),
        new Vector2(0, h * 0.3),
      ],
      24,
    );
    const contents = new Group();
    bowl.add(contents);
    const materials = new Map<string, MeshToonMaterial>();
    const mesh = (
      parent: Group,
      geo: BufferGeometry,
      color: string,
      x = 0,
      y = 0,
      z = 0,
    ) => {
      let mat = materials.get(color);
      if (!mat) {
        mat = new MeshToonMaterial({ color, gradientMap });
        materials.set(color, mat);
        this.bowlMaterials.push(mat);
      }
      this.geometries.push(geo);
      const part = new Mesh(geo, mat);
      part.position.set(x, y, z);
      parent.add(part);
      return part;
    };
    mesh(bowl, shell, soup.bowlColor);
    mesh(
      bowl,
      new TorusGeometry(r * 0.95, r * 0.045, 8, 32),
      soup.rimColor,
      0,
      h,
    ).rotation.x = Math.PI / 2;
    mesh(
      bowl,
      new CylinderGeometry(r * 0.64, r * 0.6, h * 0.05, 24),
      soup.brothColor,
      0,
      h * 0.33,
    );
    mesh(
      contents,
      new CylinderGeometry(r * 0.85, r * 0.8, h * 0.09, 24),
      soup.brothColor,
      0,
      h * 0.77,
    );
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * r * 0.14,
        w = Math.sqrt((r * 0.79) ** 2 - z * z);
      const points = Array.from(
        { length: 15 },
        (_, j) =>
          new Vector3(
            (j / 7 - 1) * w,
            h * 0.85 + r * 0.014 * Math.sin(j + i),
            z + r * 0.065 * Math.sin(j + i),
          ),
      );
      mesh(
        contents,
        new TubeGeometry(new CatmullRomCurve3(points), 24, r * 0.022, 5, false),
        soup.noodleColor,
      );
    }
    mesh(
      contents,
      new SphereGeometry(r * 0.32, 14, 10),
      soup.eggColor,
      r * 0.32,
      h * 0.94,
      r * 0.26,
    ).scale.set(0.76, 0.52, 1);
    mesh(
      contents,
      new SphereGeometry(r * 0.15, 12, 8),
      soup.brothColor,
      r * 0.32,
      h * 1.13,
      r * 0.26,
    ).scale.y = 0.65;
    mesh(
      contents,
      new BoxGeometry(r * 0.56, r * 0.55, r * 0.035),
      soup.noriColor,
      -r * 0.31,
      h * 1.14,
      -r * 0.44,
    ).rotation.x = -0.32;
    for (let i = 0; i < 6; i++)
      mesh(
        contents,
        new TorusGeometry(r * 0.068, r * 0.014, 5, 10),
        soup.onionColor,
        r * 0.48 * Math.cos(i * 2),
        h * 0.96,
        r * 0.48 * Math.sin(i * 2),
      ).rotation.x = Math.PI / 2;
    for (const side of [-1, 1])
      mesh(
        bowl,
        new CylinderGeometry(r * 0.023, r * 0.012, r * 2.32, 8),
        soup.woodColor,
        r * (0.43 + side * 0.075),
        h * 1.06,
        0,
      ).rotation.x = Math.PI / 2;
    this.bowls.push({ root: bowl, contents, rest: bowl.position.clone() });
    this.root.add(bowl);
  }

  get bowl() {
    return this.bowls[0]?.root;
  }

  get bowlRest() {
    const rest = this.bowls[0]?.rest;
    return rest && this.root.localToWorld(rest.clone());
  }

  get bowlCenter() {
    return this.bowl?.localToWorld(new Vector3(0, soup.bowlHeightM / 2, 0));
  }

  get bowlFull() {
    const contents = this.bowls[0]?.contents;
    return contents?.visible && contents.scale.y === 1;
  }

  /** Po `render`: z daleka detale mają poniżej piksela, a każdy kosztuje osobne wywołania rysowania. */
  cull(eye: Vec3, rangeM: number): void {
    for (const node of this.root.children) {
      const near =
        Math.hypot(node.position.x - eye.x, node.position.z - eye.z) <= rangeM;
      const bowl = this.bowls.some(({ root }) => root === node);
      node.visible = bowl ? node.visible && near : near;
    }
  }

  render(
    alpha: number,
    state?: ReturnType<typeof noodlesState>,
    hand?: Object3D,
    push?: Vec3,
    servingHand?: Object3D,
  ): void {
    for (const { root, contents, rest } of this.bowls) {
      root.position.copy(rest);
      root.rotation.set(0, 0, 0);
      root.visible = state?.visible ?? true;
      const fill = state?.fill ?? 1;
      contents.visible = fill > 0;
      contents.scale.setScalar(MathUtils.lerp(0.55, 1, fill));
      contents.position.y = -(1 - fill) * soup.bowlHeightM * 0.1;
      if (!state) continue;
      if (hand && ['pickUp', 'eat', 'putDown'].includes(state.phase)) {
        const grip = hand.localToWorld(new Vector3().copy(soup.handOffset));
        this.root.worldToLocal(grip);
        const weight =
          state.phase === 'pickUp'
            ? ease(state.progress)
            : state.phase === 'putDown'
              ? 1 - ease(state.progress)
              : 1;
        root.position.copy(grip);
        const rot = soup.handRotation;
        root.rotation.set(rot.x * weight, rot.y * weight, rot.z * weight);
      }
      if (push && (state.phase === 'push' || state.phase === 'take'))
        root.position.addScaledVector(
          push,
          state.phase === 'push' ? ease(state.progress) : 1,
        );
      if (servingHand && (state.phase === 'serve' || state.phase === 'take')) {
        const grip = this.root.worldToLocal(
          servingHand.getWorldPosition(new Vector3()),
        );
        const weight =
          state.phase === 'serve'
            ? 1 - ease(state.progress)
            : ease(state.progress);
        root.position.lerp(grip, weight);
      }
    }
    for (const bag of this.props.bags) {
      const pivot = this.pivots.get(bag.id)!;
      pivot.rotation.z = -(
        bag.previous.x +
        (bag.angle.x - bag.previous.x) * alpha
      );
      pivot.rotation.x =
        bag.previous.z + (bag.angle.z - bag.previous.z) * alpha;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.bowlMaterials) material.dispose();
    this.klaserTexture?.dispose();
  }
}
