import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  AmbientLight,
  LineSegments,
  LineBasicMaterial,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Vector3,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Material,
  RingGeometry,
  TorusGeometry,
  BufferGeometry,
} from 'three';
import type { MissionObjectives } from '../world/missionObjectives';
import { tuning } from '../core/tuning';
import { createUrbanMaterial } from './urbanMaterials';
import { batchStaticGeometry } from './staticBatch';
export { MissionStealthView } from './stealthConeView';

/** Krata z prześwitem i szpula kabla na otwartej platformie. */
export class LiftDeckView {
  readonly root = new Group();
  private readonly material = new MeshStandardMaterial({
    color: 0x515764,
    roughness: 0.48,
    metalness: 0.7,
  });
  private readonly grate: InstancedMesh;
  private readonly spool = new CylinderGeometry(0.6, 0.6, 1.1, 16);
  private readonly warning = new InstancedMesh(
    new BoxGeometry(),
    new MeshBasicMaterial(),
    64,
  );
  constructor(width: number, depth: number) {
    for (let i = 0; i < 64; i++) {
      const side = Math.floor(i / 32),
        along = ((i % 32) + 0.5) / 32 - 0.5;
      this.warning.setMatrixAt(
        i,
        new Matrix4()
          .makeScale(0.2, 0.06, depth / 32)
          .setPosition(
            (side ? 1 : -1) * (width / 2 - 0.1),
            0.02,
            along * depth,
          ),
      );
      this.warning.setColorAt(i, new Color(i % 2 ? 0xffae1a : 0x191b20));
    }
    this.root.add(this.warning);
    const bars = 32;
    this.grate = new InstancedMesh(new BoxGeometry(), this.material, bars * 2);
    for (let i = 0; i < bars; i++) {
      const t = i / (bars - 1) - 0.5;
      this.grate.setMatrixAt(
        i,
        new Matrix4()
          .makeScale(0.09, 0.09, depth)
          .setPosition(t * (width - 0.09), -0.045, 0),
      );
      this.grate.setMatrixAt(
        bars + i,
        new Matrix4()
          .makeScale(width, 0.08, 0.09)
          .setPosition(0, -0.09, t * (depth - 0.09)),
      );
    }
    this.root.add(this.grate);
    const drum = new Mesh(this.spool, this.material);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(-width / 2 + 1, 0.62, depth / 2 - 1);
    this.root.add(drum);
  }
  dispose() {
    this.root.removeFromParent();
    this.warning.dispose();
    this.warning.geometry.dispose();
    this.warning.material.dispose();
    this.grate.dispose();
    this.grate.geometry.dispose();
    this.spool.dispose();
    this.material.dispose();
  }
}

/** Stałe liny wyciągu i koło hamulcowe u stóp Masztu. */
export class MastRigView {
  readonly root = new Group();
  private readonly steel = new MeshStandardMaterial({
    color: 0x565762,
    metalness: 0.72,
    roughness: 0.48,
  });
  private readonly rim = new MeshStandardMaterial({
    color: 0xb47833,
    metalness: 0.62,
    roughness: 0.4,
  });
  constructor(level: import('../world/levelSchema').LevelDefinition) {
    const lifts = level.elevators?.filter((c) => c.open) ?? [];
    const cables = new InstancedMesh(
      new CylinderGeometry(0.045, 0.045, 1, 8),
      this.steel,
      lifts.length * 4,
    );
    let i = 0;
    for (const c of lifts) {
      const low = c.stops[0]!.y,
        high = c.stops.at(-1)!.y;
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          cables.setMatrixAt(
            i++,
            new Matrix4()
              .makeScale(1, high - low, 1)
              .setPosition(
                c.x + sx * (c.width / 2 - 0.22),
                (low + high) / 2,
                c.z + sz * (c.depth / 2 - 0.22),
              ),
          );
    }
    this.root.add(cables);
    if (level.brakeBed) {
      const drum = new Mesh(new CylinderGeometry(2, 2, 1.3, 32), this.steel);
      drum.rotation.x = Math.PI / 2;
      drum.position.copy(level.brakeBed);
      const rim = new Mesh(new TorusGeometry(1.85, 0.19, 8, 40), this.rim);
      rim.position.copy(drum.position);
      rim.position.z -= 0.7;
      this.root.add(drum, rim);
    }
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o instanceof InstancedMesh) o.dispose();
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.steel.dispose();
    this.rim.dispose();
  }
}

/** Lokalna smuga opadu porusza się z graczem również w uproszczonej burzy. */
export class MastRainView {
  private readonly flash = new AmbientLight(0xc8d5ff, 0);
  private readonly positions = new Float32Array(180 * 6);
  private readonly geometry = new BufferGeometry();
  private readonly material = new LineBasicMaterial({
    color: 0x8291ad,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  readonly root = new LineSegments(this.geometry, this.material);
  constructor() {
    this.root.name = 'mast-rain';
    this.geometry.setAttribute(
      'position',
      new Float32BufferAttribute(this.positions, 3),
    );
    this.root.frustumCulled = false;
    this.root.add(this.flash);
  }
  update(
    position: { x: number; y: number; z: number },
    time: number,
    windy: boolean,
    flashes: boolean,
  ) {
    this.root.position.copy(position);
    const points = this.geometry.getAttribute('position');
    const slant = windy ? 0.85 : 0.32;
    for (let i = 0; i < 180; i++) {
      const y = 10 - ((time * 13 + i * 7.39) % 20);
      const x = ((i * 5.39) % 22) - 11;
      const z = ((i * 9.73 - y * slant + 40) % 22) - 11;
      points.setXYZ(i * 2, x, y, z);
      points.setXYZ(i * 2 + 1, x, y - 0.65, z + slant * 0.65);
    }
    points.needsUpdate = true;
    const lightning = flashes && time % 13.7 < 0.13;
    this.flash.intensity = lightning ? 1.4 : 0;
    this.material.opacity = lightning ? 0.9 : windy ? 0.55 : 0.38;
  }
  dispose() {
    this.root.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Stałe powierzchnie emisyjne. Jedno wywołanie rysowania na kolor. */
export function createDisplayPanels(
  panels: NonNullable<
    import('../world/levelSchema').LevelDefinition['displayPanels']
  >,
) {
  const root = new Group();
  const geometry = new BoxGeometry();
  const meshes: InstancedMesh<BoxGeometry, MeshBasicMaterial>[] = [];
  const groups = new Map<string, typeof panels>();
  for (const p of panels) {
    const key = p.color + '/' + (p.gain ?? 1);
    const group = groups.get(key) ?? [];
    group.push(p);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const color = new Color(group[0]!.color).multiplyScalar(
      group[0]!.gain ?? 1,
    );
    const mesh = new InstancedMesh(
      geometry,
      new MeshBasicMaterial({ color }),
      group.length,
    );
    group.forEach((p, i) => {
      const matrix = new Matrix4()
        .makeRotationY(p.yaw)
        .scale(new Vector3().copy(p.size))
        .setPosition(p.position.x, p.position.y, p.position.z);
      mesh.setMatrixAt(i, matrix);
    });
    root.add(mesh);
    meshes.push(mesh);
  }
  return {
    root,
    dispose() {
      for (const mesh of meshes) {
        mesh.material.dispose();
        mesh.dispose();
      }
      geometry.dispose();
      root.removeFromParent();
    },
  };
}

/** Oprawa celów nie uczestniczy w symulacji ani kolizjach. */
export class MissionView {
  readonly root = new Group();
  private readonly entries = new Map<
    string,
    {
      object: Group;
      bar: Mesh;
      ring: Mesh;
      lamp?: Mesh;
      gate?: Mesh;
      lever?: Group;
      shutdownFlash?: { count: number; until: number };
      /** Diody szafy serwera: jedna siatka instancjonowana, jasność przez kolor instancji. */
      serverLeds?: { mesh: InstancedMesh; colors: Color[] };
    }
  >();
  private readonly box = new BoxGeometry(1, 1, 1);
  private readonly ringGeometry: RingGeometry;
  private readonly zoneGeometries: RingGeometry[] = [];
  private readonly metal = new MeshBasicMaterial({ color: '#56627a' });
  private readonly red = new MeshStandardMaterial({
    color: '#e0262b',
    emissive: '#e0262b',
    emissiveIntensity: tuning.mission.mastEmissionMin,
    toneMapped: false,
  });
  private readonly white = new MeshBasicMaterial({ color: '#fff1d6' });
  private readonly amber = new MeshBasicMaterial({ color: '#ffae1a', side: 2 });
  private readonly serverMetal = createUrbanMaterial('metal', '#263344');
  private readonly serverPanels = createUrbanMaterial('machine', '#121d2b');
  private readonly serverLed = Object.assign(
    new MeshBasicMaterial({ toneMapped: false }),
    { userData: { bloom: true } },
  );
  private readonly consoleGlass = new MeshStandardMaterial({
    color: '#b6cfdf',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  private readonly merged = new Set<BufferGeometry>();
  private readonly ledColor = new Color();
  constructor(
    private readonly model: MissionObjectives,
    radius: number,
  ) {
    this.ringGeometry = new RingGeometry(radius - 0.06, radius, 48);
    for (const objective of model.mission.objectives.filter((o) =>
      model.ids.includes(o.id),
    )) {
      const position =
        model.position(objective) ??
        (objective.kind === 'pickup' && objective.dropAtKill
          ? objective.offset
          : null);
      if (!position) continue;
      const object = new Group();
      object.position.set(position.x, position.y, position.z);
      // Stałe części oprawy łączymy po zbudowaniu w jedną siatkę na materiał.
      const statics = new Group();
      object.add(statics);
      const cube = (
        x: number,
        y: number,
        z: number,
        sx: number,
        sy: number,
        sz: number,
        material: Material = this.metal,
        dynamic = false,
      ): Mesh => {
        const mesh = new Mesh(this.box, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        (dynamic ? object : statics).add(mesh);
        return mesh;
      };
      let lamp: Mesh | undefined;
      let gate: Mesh | undefined;
      let lever: Group | undefined;
      let serverLeds: { mesh: InstancedMesh; colors: Color[] } | undefined;
      if (
        (objective.kind === 'interact' && objective.prop === 'authored') ||
        ('withEscort' in objective && objective.withEscort)
      ) {
        // Meble, wyłączniki i klapa są już częścią geometrii tego poziomu.
      } else if (objective.kind === 'sabotage') {
        for (const x of [-0.25, 0.25])
          for (const z of [-0.25, 0.25]) cube(x, 1.5, z, 0.07, 3, 0.07);
        for (const y of [0.6, 1.2, 1.8, 2.4]) {
          cube(0, y, 0, 0.6, 0.07, 0.6);
          const brace = cube(0, y + 0.3, 0.25, 0.06, 0.8, 0.06);
          brace.rotation.z = Math.PI / 4;
        }
        cube(0, 0.3, 0, 0.8, 0.6, 0.7);
        for (const side of [-1, 1]) {
          for (const offset of [-0.22, 0, 0.22]) {
            cube(offset, 0.4, side * 0.36, 0.1, 0.08, 0.04, this.red);
            cube(side * 0.41, 0.4, offset, 0.04, 0.08, 0.1, this.red);
          }
        }
        cube(0, 3.02, 0, 0.6, 0.08, 0.6);
        lamp = cube(0, 3.24, 0, 0.46, 0.36, 0.46, this.red, true);
        cube(0, 3.46, 0, 0.6, 0.08, 0.6);
      } else if (objective.kind === 'pickup' && objective.wipeS) {
        cube(0, 0.04, 0, 0.54, 0.08, 0.36, this.serverMetal);
        cube(0, 0.085, 0, 0.44, 0.012, 0.27, this.white);
        lamp = cube(0.2, 0.097, 0, 0.035, 0.012, 0.22, this.red, true);
      } else if (
        objective.kind === 'interact' &&
        objective.id.startsWith('przekaznik-')
      ) {
        cube(0, 0.55, 0, 0.12, 1.1, 0.12);
        cube(0, 1.2, 0, 0.48, 0.45, 0.27, this.serverMetal);
        cube(0, 1.3, 0.14, 0.21, 0.035, 0.02, this.amber);
      } else if (objective.kind === 'pickup') {
        cube(0, 0.3, 0, 0.6, 0.4, 0.4, this.white);
        cube(0, 0.51, 0, 0.4, 0.02, 0.12, this.metal);
      } else if (objective.kind === 'interact' && objective.prop === 'lever') {
        object.rotation.y = objective.yaw ?? 0;
        lever = new Group();
        lever.position.set(0, 0.98, 0.68);
        object.add(lever);
        for (const x of [-0.22, 0.22]) {
          cube(x, 0.98, 0.72, 0.15, 0.21, 0.24, this.serverMetal);
          const arm = new Mesh(this.box, this.metal);
          arm.scale.set(0.08, 0.66, 0.08);
          arm.position.set(x, 0.32, 0);
          lever.add(arm);
        }
        const grip = new Mesh(this.box, this.amber);
        grip.scale.set(0.64, 0.13, 0.15);
        grip.position.y = 0.64;
        lever.add(grip);
      } else if (objective.kind === 'interact' && objective.prop) {
        if (objective.prop === 'toolbox') {
          cube(0, 0.26, 0, 0.9, 0.52, 0.54, this.serverMetal);
          cube(0, 0.54, 0, 0.94, 0.08, 0.58, this.metal);
          for (const x of [-0.3, 0.3])
            cube(x, 0.44, 0.28, 0.08, 0.16, 0.03, this.amber);
        } else {
          cube(0, 0.16, 0, 0.5, 0.32, 0.28, this.metal);
          cube(0, 0.33, 0, 0.19, 0.02, 0.11, this.amber);
        }
      } else if (objective.kind === 'interact') {
        cube(0, 1.25, -0.5, 1.6, 2.5, 0.8, this.serverMetal);
        for (const x of [-0.73, 0.73])
          cube(x, 1.25, -0.065, 0.08, 2.4, 0.08, this.serverMetal);
        // Tył i boki szafy: gracz podchodzi do niej z każdej strony.
        cube(0, 1.52, -0.915, 1.36, 1.5, 0.03, this.serverPanels);
        for (let y = 0.95; y < 2.2; y += 0.19)
          cube(0, y, -0.94, 1.2, 0.05, 0.04, this.metal);
        cube(0, 0.42, -0.915, 1.36, 0.42, 0.03, this.metal);
        cube(0, 0.42, -0.935, 0.34, 0.2, 0.02, this.amber);
        cube(0.5, 2.62, -0.62, 0.12, 0.24, 0.12, this.metal);
        for (const side of [-1, 1]) {
          cube(side * 0.815, 1.5, -0.5, 0.03, 1.4, 0.56, this.serverPanels);
          for (let y = 1; y < 2.1; y += 0.24)
            cube(side * 0.835, y, -0.5, 0.03, 0.05, 0.46, this.metal);
          cube(side * 0.815, 0.4, -0.5, 0.03, 0.12, 0.56, this.amber);
        }
        const rows = [0.35, 0.7, 1.05, 1.4, 1.75, 2.1];
        const leds = new InstancedMesh(
          this.box,
          this.serverLed,
          rows.length * 2,
        );
        const colors: Color[] = [];
        const matrix = new Matrix4();
        rows.forEach((y, row) => {
          cube(0, y, -0.07, 1.3, 0.28, 0.06, this.serverPanels);
          for (const x of [-0.48, -0.32, -0.16, 0, 0.16])
            cube(x, y, -0.03, 0.045, 0.16, 0.02, this.serverMetal);
          for (const [column, [x, color]] of (
            [
              [0.36, '#ffae1a'],
              [0.53, '#6dff4a'],
            ] as const
          ).entries()) {
            matrix.makeScale(0.09, 0.025, 0.025).setPosition(x, y, -0.025);
            leds.setMatrixAt(row * 2 + column, matrix);
            colors.push(new Color(color));
          }
        });
        object.add(leds);
        serverLeds = { mesh: leds, colors };
      } else if (objective.kind === 'shutdown') {
        cube(0, 0.12, 0, 1.65, 0.24, 1.25, this.serverMetal);
        cube(0, 0.76, 0, 0.72, 1.05, 0.64);
        cube(0, 1.37, 0, 1.48, 0.22, 0.96, this.serverPanels);
        for (const side of [-1, 1]) {
          cube(side * 1.68, 0.62, 0, 0.08, 1.24, 2.1, this.consoleGlass);
          cube(side * 1.68, 0.08, 0, 0.16, 0.16, 2.2, this.serverMetal);
        }
        const lights = new InstancedMesh(
          this.box,
          this.serverLed,
          1 + (objective.capsules?.length ?? 0) * 2,
        );
        const matrix = new Matrix4();
        lights.setMatrixAt(
          0,
          matrix.makeScale(1.18, 0.04, 0.68).setPosition(0, 1.51, 0),
        );
        for (const [i, p] of (objective.capsules ?? []).entries()) {
          const x = p.x - position.x,
            y = p.y - position.y,
            z = p.z - position.z;
          lights.setMatrixAt(
            1 + i * 2,
            matrix.makeScale(0.1, 0.09, 0.08).setPosition(x + 0.14, y, z),
          );
          lights.setMatrixAt(
            2 + i * 2,
            matrix
              .makeScale(0.54, 0.35, 0.025)
              .setPosition(x + 1.12, y - 0.57, z + 0.072),
          );
        }
        object.add(lights);
        serverLeds = { mesh: lights, colors: [] };
      } else if (objective.kind === 'defend') {
        cube(0, 0.08, 0, 2.4, 0.16, 1.8);
        cube(0, 0.65, 0, 1.6, 1.1, 0.8);
        const console = cube(0, 1.24, 0, 1.9, 0.12, 1.1);
        console.rotation.x = 0.18;
        cube(0, 1.35, -0.12, 1.35, 0.04, 0.55, this.white);
        cube(0, 1.75, -0.3, 1.55, 0.8, 0.14);
        cube(0, 1.75, -0.22, 1.35, 0.6, 0.03, this.amber);
        for (const y of [1.6, 1.75, 1.9])
          cube(-0.1, y, -0.19, 0.95, 0.04, 0.02, this.metal);
        cube(0.55, 1.38, 0.3, 0.35, 0.12, 0.25, this.amber);
        for (const x of [-0.85, 0.85])
          cube(x, 0.7, 0.45, 0.05, 1, 0.05, this.amber);
      } else if (
        objective.kind === 'exit' &&
        objective.unlockAfter.some((id) =>
          model.mission.objectives.some(
            (o) =>
              o.id === id && (o.kind === 'defend' || o.kind === 'interact'),
          ),
        )
      ) {
        // Rama wyjścia stoi przodem do +Z; `yaw` obraca ją ku nadchodzącemu graczowi.
        object.rotation.y = objective.yaw ?? 0;
        // Obie strony są takie same: z wielu misji gracz widzi najpierw tył bramki.
        for (const x of [-1, 1]) {
          cube(x, 1.6, 0, 0.2, 3.2, 0.3);
          cube(x * 1.22, 0.55, 0, 0.26, 1.1, 0.7);
          cube(x * 1.22, 1.16, 0, 0.3, 0.12, 0.78);
          for (const z of [-1, 1]) {
            cube(x, 1.6, z * 0.18, 0.06, 3, 0.04, this.amber);
            cube(x * 1.22, 0.7, z * 0.37, 0.14, 0.4, 0.03, this.amber);
          }
        }
        cube(0, 3.2, 0, 2.2, 0.3, 0.4);
        cube(0, 3.44, 0, 1.5, 0.18, 0.6);
        for (const z of [-1, 1])
          cube(0, 3.2, z * 0.22, 1.6, 0.1, 0.05, this.white);
        gate = cube(0, 1.5, 0, 1.8, 3, 0.16, this.metal, true);
        // Skrzydło blokady: płyciny, listwy i bursztynowy pas zamiast gładkiej płyty.
        const leaf = (
          x: number,
          y: number,
          w: number,
          h: number,
          d: number,
          material: Material,
        ) => {
          const part = new Mesh(this.box, material);
          part.position.set(x, y, 0);
          part.scale.set(w, h, d);
          gate!.add(part);
        };
        for (const x of [-0.24, 0.24])
          for (const y of [-0.32, 0.02, 0.34])
            leaf(x, y, 0.4, 0.27, 1.35, this.serverMetal);
        leaf(0, 0, 0.025, 1, 1.6, this.serverMetal);
        leaf(0, -0.15, 0.98, 0.022, 1.7, this.amber);
        if (
          objective.unlockAfter.some((id) =>
            model.mission.objectives.some(
              (o) => o.id === id && o.kind === 'interact',
            ),
          )
        ) {
          cube(0, 0.06, 0.7, 2.2, 0.12, 2);
          for (const x of [-1, 1])
            cube(x, 0.14, 0.7, 0.08, 0.04, 2, this.amber);
        }
      } else {
        cube(0, 0.05, 0, 1.6, 0.1, 1.6, this.metal);
        for (const edge of [-0.75, 0.75]) {
          cube(edge, 0.11, 0, 0.06, 0.03, 1.6, this.white);
          cube(0, 0.11, edge, 1.6, 0.03, 0.06, this.white);
        }
        const wheel = new Mesh(this.ringGeometry, this.white);
        wheel.rotation.x = -Math.PI / 2;
        wheel.scale.setScalar(0.2);
        wheel.position.y = 0.25;
        statics.add(wheel);
        cube(0, 0.2, 0, 0.08, 0.4, 0.08, this.white);
        cube(0, 0.25, 0, 0.6, 0.06, 0.06, this.white);
      }
      let geometry = this.ringGeometry;
      if (objective.kind === 'defend') {
        geometry = new RingGeometry(
          objective.radiusM - 0.1,
          objective.radiusM,
          96,
        );
        this.zoneGeometries.push(geometry);
      }
      const ring = new Mesh(geometry, this.amber);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      object.add(ring);
      const bar = cube(
        0,
        objective.kind === 'sabotage'
          ? 1.1
          : objective.kind === 'defend'
            ? 1.5
            : 0.9,
        0.5,
        1,
        0.08,
        0.08,
        this.amber,
        true,
      );
      batchStaticGeometry(statics, this.merged);
      this.entries.set(objective.id, {
        object,
        ring,
        bar,
        lamp,
        gate,
        lever,
        serverLeds,
        shutdownFlash:
          objective.kind === 'shutdown' ? { count: 0, until: 0 } : undefined,
      });
      this.root.add(object);
    }
  }
  update(timeS = performance.now() / 1000): void {
    for (const objective of this.model.mission.objectives) {
      const view = this.entries.get(objective.id);
      if (!view) continue;
      if (view.gate) view.gate.visible = !this.model.unlocked(objective);
      view.object.visible =
        (this.model.objectives[objective.id] !== 'done' ||
          objective.kind === 'defend' ||
          objective.kind === 'interact' ||
          objective.kind === 'shutdown') &&
        (objective.kind !== 'pickup' || this.model.unlocked(objective));
      view.ring.visible =
        this.model.unlocked(objective) &&
        this.model.objectives[objective.id] !== 'done';
      view.bar.scale.x = Math.max(0.01, this.model.progress[objective.id] ?? 0);
      const progress = this.model.progress[objective.id] ?? 0;
      if (view.lever) {
        const travel =
          this.model.objectives[objective.id] === 'done' ? 1 : progress;
        view.lever.rotation.x = Math.PI * (0.18 - travel * 0.72);
      }
      const leds = view.serverLeds;
      if (leds && objective.kind === 'shutdown') {
        const done = this.model.objectives[objective.id] === 'done';
        const flash = view.shutdownFlash!;
        const count = this.model.interruptions[objective.id] ?? 0;
        if (flash.count !== count) {
          flash.count = count;
          flash.until = timeS + objective.interruptS;
        }
        const interrupted =
          this.model.paused[objective.id] || timeS < flash.until;
        for (let i = 0; i < leds.mesh.count; i++) {
          const color = done
            ? '#66ee79'
            : i % 2 === 1
              ? '#7e326b'
              : interrupted
                ? '#ffac41'
                : '#5284ff';
          this.ledColor.set(color);
          if (!done && interrupted && i === 0)
            this.ledColor.multiplyScalar(0.65 + 0.35 * Math.sin(timeS * 9));
          leds.mesh.setColorAt(i, this.ledColor);
        }
        leds.mesh.instanceColor!.needsUpdate = true;
        view.bar.visible = this.model.activeShutdown?.id === objective.id;
      } else if (leds) {
        const rows = leds.colors.length / 2;
        for (let i = 0; i < leds.colors.length; i++) {
          const row = Math.floor(i / 2);
          const filled = progress >= (row + 1) / rows;
          const pulse = (1 + Math.sin(timeS * Math.PI * 2 - row)) / 2;
          // Dawna emisja 0,15–0,8 przy kolorze bazowym ≈ jasność 0,55–1,3.
          const level = filled ? 1.3 : 0.55 + pulse * 0.35;
          leds.mesh.setColorAt(
            i,
            this.ledColor.copy(leds.colors[i]!).multiplyScalar(level),
          );
        }
        leds.mesh.instanceColor!.needsUpdate = true;
      }
      const fuse = this.model.fuses[objective.id];
      if (objective.kind === 'pickup' && objective.wipeS && view.lamp) {
        const wipe = this.model.wipe;
        view.object.visible = wipe?.id === objective.id;
        view.bar.visible = false;
        if (wipe && view.object.visible) {
          view.object.position.copy(wipe.position);
          const config = tuning.missions.tablet;
          const hz =
            objective.wipeS - wipe.elapsedS < config.blinkBelowS
              ? config.urgentPulseHz
              : config.pulseHz;
          view.lamp.visible = Math.cos(wipe.elapsedS * hz * 2 * Math.PI) >= 0;
        }
        continue;
      }
      if (view.lamp) {
        const config = tuning.mission;
        const frequency =
          fuse === undefined ? config.mastPulseHz : config.mastFusePulseHz;
        const pulse = (1 + Math.sin(timeS * Math.PI * 2 * frequency)) / 2;
        this.red.emissiveIntensity =
          config.mastEmissionMin +
          pulse * (config.mastEmissionMax - config.mastEmissionMin);
      }
    }
  }
  dispose(): void {
    this.root.removeFromParent();
    for (const entry of this.entries.values())
      if (entry.shutdownFlash) entry.serverLeds?.mesh.dispose();
    this.box.dispose();
    this.ringGeometry.dispose();
    for (const geometry of this.zoneGeometries) geometry.dispose();
    for (const geometry of this.merged) geometry.dispose();
    for (const material of [
      this.metal,
      this.red,
      this.white,
      this.amber,
      this.serverMetal,
      this.serverPanels,
      this.consoleGlass,
      this.serverLed,
    ])
      material.dispose();
  }
}
