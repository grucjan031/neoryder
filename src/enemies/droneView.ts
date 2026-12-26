import {
  Vector3,
  IcosahedronGeometry,
  ConeGeometry,
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { getMaterial } from '../render/materials';
import { droneFields } from './enemySchema';
import { loadEnemyModel } from './enemyView';
import { AimLaser } from './aimLaser';
import type { Enemy } from './types';
import type { EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { EnemyFlinch } from './enemyFlinch';
import { deathPose } from './enemyDeath';
import {
  ALONG_Z,
  box,
  hoop,
  lathe,
  loft,
  mount,
  patch,
  plate,
  propeller,
  tower,
  tube,
} from './machineViews';
import type { Blueprint, Vec } from './machineViews';

const SIDES = [1, -1] as const;
const CORNERS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Osłona wirnika: pierścień o profilu skrzydła z silnikiem na trzech żebrach. Wymiary w promieniach drona. */
function duct(b: Blueprint, center: Vec, radius: number, sides = 12): void {
  const [x, y, z] = center;
  b.add(
    'enemy',
    hoop(
      [
        [radius * 0.97, -0.13],
        [radius * 1.07, -0.1],
        [radius * 1.1, 0.03],
        [radius * 1.0, 0.12],
      ],
      sides,
    ),
    center,
  );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.05, -0.26],
        [0.13, -0.18],
        [0.14, -0.02],
        [0.08, 0.02],
      ],
      7,
    ),
    center,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    b.add(
      'enemyDark',
      tube(
        [
          [x + 0.08 * Math.sin(a), y - 0.1, z + 0.08 * Math.cos(a)],
          [x + radius * Math.sin(a), y - 0.06, z + radius * Math.cos(a)],
        ],
        [0.045, 0.035],
        4,
      ),
    );
  }
}

/** Oczko roju: dwie czerwone skorupy na ciemnej kuli, żądło i trzy wirniki w pierścieniach. */
const SWARM_ROTORS = [0, 1, 2].map((i) => {
  const a = (i / 3) * Math.PI * 2 + Math.PI;
  return [Math.sin(a) * 1.75, 0.5, Math.cos(a) * 1.75] as const;
});

function swarmBody(b: Blueprint): void {
  b.add(
    'enemyDark',
    loft(
      [
        [-1.0, 0.25, 0.22],
        [-0.75, 0.66, 0.6],
        [-0.1, 0.92, 0.88],
        [0.5, 0.8, 0.76],
        [0.72, 0.62, 0.58],
      ],
      10,
      2,
    ),
  );
  const shell =
    (low: number, high: number, wide: number, nose: number) =>
    (u: number, v: number): Vec => {
      const lift = low + (high - low) * v;
      const turn = wide * (2 * u - 1);
      const r = 1.06 + nose * Math.cos(turn) * (1 - v);
      return [
        r * Math.cos(lift) * Math.sin(turn),
        r * Math.sin(lift),
        r * Math.cos(lift) * Math.cos(turn),
      ];
    };
  // Górna skorupa z daszkiem nad okiem, mniejsza żuchwa i policzki po bokach.
  b.add('enemy', patch(shell(0.45, 1.3, 2.2, 0.14), [0, 0, 0], 6, 2, 0.14));
  b.add('enemy', patch(shell(-0.6, -1.2, 1.2, 0.05), [0, 0, 0], 4, 1, 0.12));
  for (const s of SIDES) {
    b.add(
      'enemy',
      patch(
        (u, v) => {
          const turn = s * (1.05 + 1.35 * u);
          const lift = 0.22 - (0.66 - 0.3 * u) * v;
          return [
            1.04 * Math.cos(lift) * Math.sin(turn),
            1.04 * Math.sin(lift),
            1.04 * Math.cos(lift) * Math.cos(turn),
          ];
        },
        [0, 0, 0],
        3,
        1,
        0.12,
      ),
    );
    // Skośne brwi zachodzą na oko, więc patrzy gniewnie.
    b.add(
      'enemy',
      plate(
        [
          [s * 0.02, 0.05],
          [s * 0.6, 0.42],
          [s * 0.62, 0.66],
          [s * 0.02, 0.5],
        ],
        0.14,
        0.04,
      ),
      [0, 0.1, 1.06],
    );
  }
  // Grzebień i dysza z tyłu.
  b.add(
    'enemy',
    plate(
      [
        [-1.0, 0.62],
        [-0.72, 1.5],
        [-0.35, 1.28],
        [0.25, 0.95],
      ],
      0.12,
      0.035,
    ),
    [0, 0, 0],
    [0, -Math.PI / 2, 0],
  );
  b.add(
    'enemyDark',
    hoop(
      [
        [0.26, 0.8],
        [0.44, 0.82],
        [0.38, 1.22],
        [0.28, 1.22],
      ],
      8,
    ),
    [0, -0.05, 0],
    [-Math.PI / 2, 0, 0],
  );
  b.add(
    'enemyDark',
    hoop(
      [
        [0.5, 0.6],
        [0.7, 0.62],
        [0.66, 0.82],
        [0.52, 0.86],
      ],
      12,
    ),
    [0, 0, 0],
    ALONG_Z,
  );
  b.add(
    'enemy',
    tube(
      [
        [0, -0.7, -0.35],
        [0, -1.2, -0.3],
        [0, -1.65, 0.25],
      ],
      [0.2, 0.13, 0.01],
      5,
    ),
  );
  for (const center of SWARM_ROTORS) {
    duct(b, center, 0.86, 10);
    b.add(
      'enemy',
      tube(
        [
          [center[0] * 0.35, 0.35, center[2] * 0.35],
          [center[0] * 0.56, 0.48, center[2] * 0.56],
        ],
        [0.22, 0.12],
        5,
      ),
    );
  }
}

/** Dron z ładunkiem: krępa rama z czterema osłoniętymi wirnikami trzyma w szponach bombę z bursztynowym pasem. */
function bombBody(b: Blueprint): void {
  b.add(
    'enemyDark',
    lathe(
      [
        [0.4, -0.12],
        [0.62, 0.02],
        [0.62, 0.26],
        [0.4, 0.42],
      ],
      8,
    ),
  );
  b.add(
    'enemy',
    loft(
      [
        [-0.72, 0.2, 0.09, 0.4],
        [-0.45, 0.42, 0.2, 0.42],
        [0.4, 0.4, 0.2, 0.42],
        [0.86, 0.16, 0.07, 0.34],
      ],
      8,
      4,
    ),
  );
  for (const [x, z] of CORNERS) {
    duct(b, [x * 1.45, 0.42, z * 1.45], 0.92);
    b.add(
      'enemy',
      tube(
        [
          [x * 0.36, 0.2, z * 0.36],
          [x * 0.62, 0.34, z * 0.62],
          [x * 0.86, 0.38, z * 0.86],
        ],
        [0.17, 0.15, 0.1],
        6,
      ),
    );
    // Szpon obejmujący ładunek.
    b.add(
      'enemyDark',
      tube(
        [
          [x * 0.4, 0.05, z * 0.4],
          [x * 0.68, -0.28, z * 0.68],
          [x * 0.68, -0.85, z * 0.68],
          [x * 0.56, -1.12, z * 0.56],
        ],
        [0.11, 0.1, 0.08, 0.02],
        5,
      ),
    );
  }
  // Bomba dziobem w dół: korpus, obejmy, pas ostrzegawczy, lotki i kolec zapalnika.
  b.add(
    'enemy',
    lathe(
      [
        [0.16, -2.55],
        [0.42, -2.4],
        [0.68, -2.05],
        [0.78, -1.6],
        [0.78, -0.62],
        [0.62, -0.32],
        [0.34, -0.14],
      ],
      14,
    ),
  );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.02, -2.95],
        [0.07, -2.72],
        [0.18, -2.66],
        [0.2, -2.48],
      ],
      8,
    ),
  );
  for (const y of [-0.56, -1.86])
    b.add(
      'enemyDark',
      hoop(
        [
          [0.7, y - 0.09],
          [0.84, y - 0.06],
          [0.84, y + 0.06],
          [0.7, y + 0.09],
        ],
        14,
      ),
    );
  b.add(
    'neon_amber',
    hoop(
      [
        [0.74, -1.62],
        [0.815, -1.6],
        [0.815, -1.5],
        [0.74, -1.48],
      ],
      14,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.add(
      'enemy',
      plate(
        [
          [0.6, -1.95],
          [1.12, -2.1],
          [1.12, -2.5],
          [0.3, -2.45],
        ],
        0.08,
        0.025,
      ),
      [0, 0, 0],
      [0, a - Math.PI / 2, 0],
    );
  }
  // Listwy korpusu między obejmami i właz serwisowy z tyłu.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 1) / 7) * Math.PI * 2;
    b.add(
      'enemyDark',
      box(0.09, 0.62, 0.07, 0.025),
      [0.79 * Math.sin(a), -1.02, 0.79 * Math.cos(a)],
      [0, a, 0],
    );
  }
  // Klapa nad zapalnikiem, pod nią oko patrzy spode łba.
  b.add(
    'enemy',
    plate(
      [
        [-0.44, 0.1],
        [-0.36, -0.06],
        [0, -0.16],
        [0.36, -0.06],
        [0.44, 0.1],
        [0.3, 0.2],
        [-0.3, 0.2],
      ],
      0.2,
      0.045,
    ),
    [0, -0.78, 0.86],
    [0.25, 0, 0],
  );
  // Gniazdo zapalnika (oko) z przodu.
  b.add(
    'enemyDark',
    hoop(
      [
        [0.27, 0.6],
        [0.42, 0.64],
        [0.38, 0.84],
        [0.29, 0.86],
      ],
      10,
    ),
    [0, -1.02, 0],
    ALONG_Z,
  );
}

/** Dron-tarcza: łamany panel z trzech płyt w czerwonej ramie, za nim kadłub i cztery wirniki w pierścieniach. */
function screenBody(b: Blueprint): void {
  b.add(
    'enemyDark',
    plate(
      [
        [-0.5, -0.72],
        [-0.36, -0.86],
        [0.36, -0.86],
        [0.5, -0.72],
        [0.5, 0.72],
        [0.36, 0.86],
        [-0.36, 0.86],
        [-0.5, 0.72],
      ],
      0.13,
      0.03,
    ),
    [0, 0, 0.34],
  );
  // Belki ramy, klin nad i pod szczeliną światła.
  for (const y of SIDES) {
    b.add('enemy', box(1.0, 0.17, 0.26, 0.045), [0, y * 0.83, 0.35]);
    b.add(
      'enemy',
      plate(
        [
          [-0.4, y * 0.68],
          [0.4, y * 0.68],
          [0.3, y * 0.3],
          [-0.3, y * 0.3],
        ],
        0.1,
        0.03,
      ),
      [0, 0, 0.42],
    );
    b.add('helixShell', box(0.34, 0.05, 0.03, 0.01), [0, y * 0.56, 0.475]);
  }
  b.add('enemyDark', box(1.06, 0.3, 0.1, 0.04), [0, 0, 0.4]);
  for (const s of SIDES) {
    const wing: Vec = [s * 0.8, 0, 0.25];
    const yaw = s * 0.32;
    /** Punkt skrzydła w układzie drona: `x` od osi zawiasu na zewnątrz. */
    const on = (x: number, y: number, z: number): Vec => [
      wing[0] + s * x * Math.cos(yaw) + z * Math.sin(yaw),
      y,
      wing[2] - Math.abs(Math.sin(yaw)) * x + z * Math.cos(yaw),
    ];
    b.add(
      'enemyDark',
      plate(
        [
          [-s * 0.31, -0.74],
          [s * 0.2, -0.74],
          [s * 0.31, -0.58],
          [s * 0.31, 0.58],
          [s * 0.2, 0.74],
          [-s * 0.31, 0.74],
        ],
        0.12,
        0.03,
      ),
      wing,
      [0, yaw, 0],
    );
    b.add('enemy', box(0.15, 1.24, 0.25, 0.045), on(0.31, 0, 0.01), [
      0,
      yaw,
      0,
    ]);
    for (const y of SIDES) {
      b.add('enemy', box(0.56, 0.15, 0.24, 0.045), on(0, y * 0.71, 0.01), [
        0,
        yaw,
        -s * y * 0.12,
      ]);
      b.add(
        'enemy',
        plate(
          [
            [-s * 0.2, y * 0.56],
            [s * 0.19, y * 0.52],
            [s * 0.19, y * 0.16],
            [-s * 0.2, y * 0.26],
          ],
          0.07,
          0.02,
        ),
        on(0, 0, 0.07),
        [0, yaw, 0],
      );
    }
    // Zawias z trzech tulei.
    for (const y of [-0.45, 0, 0.45])
      b.add(
        'enemyDark',
        lathe(
          [
            [0.05, -0.12],
            [0.075, -0.1],
            [0.075, 0.1],
            [0.05, 0.12],
          ],
          7,
        ),
        [s * 0.51, y, 0.4],
      );
  }
  // Śruby ramy i żebra usztywniające na plecach panelu.
  for (const [x, y] of CORNERS)
    b.add(
      'enemyDark',
      lathe(
        [
          [0.055, 0],
          [0.05, 0.035],
          [0.03, 0.045],
        ],
        6,
      ),
      [x * 0.4, y * 0.83, 0.475],
      ALONG_Z,
    );
  for (const y of [-0.5, 0.5])
    b.add('enemy', box(0.94, 0.1, 0.12, 0.03), [0, y, 0.24]);
  // Kadłub za panelem z siłownikami do czterech rogów.
  b.add(
    'enemyDark',
    loft(
      [
        [-0.72, 0.12, 0.1],
        [-0.55, 0.26, 0.2],
        [-0.05, 0.33, 0.27],
        [0.3, 0.24, 0.22],
      ],
      10,
      3.2,
    ),
  );
  b.add(
    'enemy',
    patch(
      (u, v) => {
        const a = 1.5 * (2 * u - 1);
        return [
          (0.38 - 0.1 * v) * Math.sin(a),
          (0.33 - 0.09 * v) * Math.cos(a),
          0.12 - 0.72 * v,
        ];
      },
      [0, -0.05, -0.2],
      6,
      2,
      0.05,
    ),
  );
  b.add(
    'enemy',
    tower(
      [
        [-0.46, 0.05, 0.1, -0.42],
        [-0.26, 0.1, 0.2, -0.3],
        [-0.18, 0.12, 0.24, -0.26],
      ],
      8,
      3,
    ),
  );
  for (const [x, y] of CORNERS) {
    duct(b, [x * 1.75, y * 0.9, 0.05], 0.5);
    b.add(
      'enemyDark',
      tube(
        [
          [x * 0.22, y * 0.1, -0.25],
          [x * 0.75, y * 0.62, -0.22],
          [x * 1.24, y * 0.88, 0.02],
        ],
        [0.09, 0.07, 0.055],
        6,
      ),
    );
  }
}

/**
 * Widok drona (F2-13): model GLB z `definition.model` (węzły `eye` i `rotor*`) albo,
 * przy braku modelu lub błędzie ładowania, bryła z prymitywów: korpus, oko z przodu (+Z), cztery wirniki.
 */
export class DroneView {
  readonly root = new Group();
  private readonly tilt = new Group();
  private eye: Object3D;
  private rotors: Object3D[] = [];
  private disposed = false;
  private readonly geometries: BufferGeometry[] = [];
  private readonly flight;
  private spin = 0;
  private readonly antenna = new Group();
  private readonly laser?: AimLaser;
  private readonly flinch: EnemyFlinch;

  constructor(
    readonly enemy: Enemy,
    loadModels = true,
    bus?: EventBus,
  ) {
    this.flinch = new EnemyFlinch(enemy.id, bus);
    this.flight = droneFields.parse(enemy.definition.drone);
    const r = this.flight.radiusM;
    const hull = new OctahedronGeometry(r);
    const eye = new SphereGeometry(r * 0.3, 12, 8);
    const rotor = new CylinderGeometry(r * 0.45, r * 0.45, r * 0.06, 16);
    this.geometries.push(hull, eye, rotor);
    const body = new Mesh(hull, getMaterial('enemy'));
    body.name = 'hull';
    body.scale.y = 0.6;
    this.eye = new Mesh(eye, getMaterial('enemyGlow'));
    this.eye.name = 'eye';
    this.eye.position.z = r * 0.75;
    this.tilt.add(body, this.eye);
    for (const [x, z] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const mesh = new Mesh(rotor, getMaterial('enemy'));
      mesh.name = 'rotor';
      mesh.position.set(x * r * 1.1, r * 0.3, z * r * 1.1);
      this.rotors.push(mesh);
      this.tilt.add(mesh);
    }
    this.root.add(this.tilt);
    if (this.flight.look) this.buildLook(this.flight.look, r);
    if (this.flight.antenna) {
      // Haker: maszt z ciemnym talerzem, pierścieniem nadajnika i świecącym czubkiem (bez konturu).
      const mast = new CylinderGeometry(r * 0.06, r * 0.1, r * 1.4, 6);
      const dish = new CylinderGeometry(r * 0.72, r * 0.3, r * 0.16, 12);
      const ring = new TorusGeometry(r * 0.62, r * 0.05, 4, 20);
      const tip = new OctahedronGeometry(r * 0.13);
      const fins = new BoxGeometry(r * 0.9, r * 0.05, r * 0.08);
      this.geometries.push(mast, dish, ring, tip, fins);
      const stem = new Mesh(mast, getMaterial('enemyDark'));
      stem.position.y = r;
      const disk = new Mesh(dish, getMaterial('enemy'));
      disk.position.y = r * 1.6;
      const halo = new Mesh(ring, getMaterial('enemyGlow'));
      halo.position.y = r * 1.72;
      halo.rotation.x = Math.PI / 2;
      const beacon = new Mesh(tip, getMaterial('enemyGlow'));
      beacon.position.y = r * 2.05;
      halo.userData.noOutline = true;
      beacon.userData.noOutline = true;
      const crossbar = new Mesh(fins, getMaterial('enemyDark'));
      crossbar.position.y = r * 1.25;
      this.antenna.name = 'antenna';
      this.antenna.add(stem, disk, halo, beacon, crossbar);
      this.tilt.add(this.antenna);
    }
    if (enemy.definition.laserSight) {
      this.laser = new AimLaser(enemy, r * 0.04);
      this.root.add(this.laser.mesh);
    }
    if (loadModels && enemy.definition.model && !this.flight.look)
      void loadEnemyModel(enemy.definition.model).then((source) => {
        const eye = source?.getObjectByName('eye');
        if (!source || !eye || this.disposed) return;
        const model = source.clone(true);
        const rotors: Object3D[] = [];
        model.traverse((node) => {
          if (node.name.startsWith('rotor')) rotors.push(node);
        });
        this.tilt.clear();
        this.tilt.add(model);
        if (this.flight.antenna && !model.getObjectByName('antenna'))
          this.tilt.add(this.antenna);
        this.eye = model.getObjectByName('eye') ?? eye;
        this.rotors = rotors;
      });
  }

  /**
   * Bryły sług boss2: robot złomiarz (skrzynka z ramieniem spawalniczym) i dron kamikaze.
   * `bomb` (B-Z11): krępa rama z czterema wirnikami trzyma w szponach bombę z bursztynowym pasem.
   * `screen` (B-Z15): łamany panel z trzech płyt w czerwonej ramie, za nim kadłub i wirniki w rogach.
   * `swarm` (B-Z18): mała kula w czerwonych skorupach z trzema wirnikami i dużym okiem z przodu.
   */
  private buildLook(
    look: 'scrapBot' | 'kamikaze' | 'bomb' | 'screen' | 'swarm' | 'spore',
    r: number,
  ): void {
    this.tilt.clear();
    this.rotors = [];
    const add = (
      geometry: BufferGeometry,
      material: 'enemy' | 'enemyDark' | 'enemyGlow',
      x: number,
      y: number,
      z: number,
      name = '',
    ): Mesh => {
      this.geometries.push(geometry);
      const mesh = new Mesh(geometry, getMaterial(material));
      mesh.position.set(x, y, z);
      mesh.name = name;
      if (material === 'enemyGlow') mesh.userData.noOutline = true;
      this.tilt.add(mesh);
      return mesh;
    };
    /** Śmigło (węzeł `rotor`) o promieniu w promieniach drona. */
    const rotor = (radius: number, x: number, y: number, z: number): void => {
      const [mesh] = mount(
        `drone:rotor:${radius}:${r}`,
        this.tilt,
        (b) => b.add('enemyDark', propeller(radius)),
        { name: 'rotor', scale: r },
      ) as [Mesh];
      mesh.position.set(x, y, z);
      this.rotors.push(mesh);
    };
    /** Wypukła soczewka oka, przodem do +Z. */
    const lens = (radius: number, x: number, y: number, z: number): Mesh => {
      const [mesh] = mount(
        `drone:lens:${radius}:${r}`,
        this.tilt,
        (b) =>
          b.add(
            'enemyGlow',
            lathe(
              [
                [radius, -0.08],
                [radius * 0.95, radius * 0.18],
                [radius * 0.68, radius * 0.42],
                [radius * 0.28, radius * 0.54],
              ],
              12,
            ),
            [0, 0, 0],
            ALONG_Z,
          ),
        { name: 'eye', scale: r },
      ) as [Mesh];
      mesh.position.set(x, y, z);
      return mesh;
    };
    if (look === 'scrapBot') {
      add(new BoxGeometry(r * 1.6, r * 1.1, r * 1.8), 'enemyDark', 0, 0, 0);
      add(
        new BoxGeometry(r * 1.2, r * 0.35, r * 1.2),
        'enemy',
        0,
        r * 0.7,
        -r * 0.1,
      );
      this.eye = add(
        new BoxGeometry(r * 0.9, r * 0.22, r * 0.12),
        'enemyGlow',
        0,
        r * 0.2,
        r * 0.92,
        'eye',
      );
      // Ramię spawalnicze i dysza.
      const arm = add(
        new BoxGeometry(r * 0.18, r * 0.18, r * 1.1),
        'enemy',
        r * 0.85,
        -r * 0.2,
        r * 0.6,
      );
      arm.rotation.x = 0.35;
      add(
        new CylinderGeometry(r * 0.12, r * 0.06, r * 0.3, 6),
        'enemyDark',
        r * 0.85,
        -r * 0.45,
        r * 1.15,
      ).rotation.x = Math.PI / 2;
      add(
        new CylinderGeometry(r * 0.04, r * 0.04, r * 1.2, 4),
        'enemyDark',
        -r * 0.5,
        r * 1.3,
        -r * 0.6,
      );
      add(
        new OctahedronGeometry(r * 0.1),
        'enemyGlow',
        -r * 0.5,
        r * 1.95,
        -r * 0.6,
      );
      // Dwie dysze nośne pod spodem (kręcą się jak wirniki).
      for (const x of [-1, 1]) {
        const ring = add(
          new TorusGeometry(r * 0.42, r * 0.08, 4, 12),
          'enemyDark',
          x * r * 0.55,
          -r * 0.62,
          0,
          'rotor',
        );
        ring.rotation.x = Math.PI / 2;
        this.rotors.push(ring);
      }
    } else if (look === 'bomb') {
      mount(`drone:bomb:${r}`, this.tilt, bombBody, { scale: r });
      for (const [x, z] of CORNERS)
        rotor(0.84, x * r * 1.45, r * 0.46, z * r * 1.45);
      this.eye = lens(0.27, 0, -r * 1.02, r * 0.76);
    } else if (look === 'spore') {
      // Boss4: zarodnik Infernexa, czyli mały kapsyd z kolcami i jednym okiem.
      add(new IcosahedronGeometry(r, 0), 'enemyDark', 0, 0, 0);
      const spikes = new IcosahedronGeometry(1, 0).getAttribute('position');
      const seen = new Set<string>();
      for (let i = 0; i < spikes.count; i++) {
        const n = new Vector3().fromBufferAttribute(spikes, i);
        const key = n
          .toArray()
          .map((v) => v.toFixed(2))
          .join();
        if (seen.has(key)) continue;
        seen.add(key);
        const spike = add(
          new ConeGeometry(r * 0.16, r * 0.9, 5),
          'enemy',
          n.x * r * 1.3,
          n.y * r * 1.3,
          n.z * r * 1.3,
        );
        spike.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), n);
      }
      this.eye = add(
        new SphereGeometry(r * 0.5, 10, 8),
        'enemyGlow',
        0,
        0,
        r * 0.62,
        'eye',
      );
    } else if (look === 'swarm') {
      mount(`drone:swarm:${r}`, this.tilt, swarmBody, { scale: r });
      for (const [x, y, z] of SWARM_ROTORS)
        rotor(0.78, x * r, y * r + r * 0.04, z * r);
      this.eye = lens(0.5, 0, 0, r * 0.72);
    } else if (look === 'screen') {
      mount(`drone:screen:${r}`, this.tilt, screenBody, { scale: r });
      for (const [x, y] of CORNERS)
        rotor(0.45, x * r * 1.75, y * r * 0.9 + r * 0.03, r * 0.05);
      // Pasek świecący w szczelinie panelu (gaśnie przy zagłuszeniu).
      [this.eye] = mount(
        `drone:screenEye:${r}`,
        this.tilt,
        (b) =>
          b.add(
            'enemyGlow',
            plate(
              [
                [-0.44, 0],
                [-0.36, -0.07],
                [0.36, -0.07],
                [0.44, 0],
                [0.36, 0.07],
                [-0.36, 0.07],
              ],
              0.06,
              0.015,
            ),
          ),
        { name: 'eye', scale: r },
      ) as [Mesh];
      this.eye.position.z = r * 0.45;
    } else {
      add(new SphereGeometry(r, 10, 8), 'enemyDark', 0, 0, 0);
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, -1],
      ] as const) {
        const spike = add(
          new CylinderGeometry(0, r * 0.22, r * 0.7, 4),
          'enemy',
          x * r,
          y * r,
          z * r,
        );
        spike.lookAt(x * 4 * r, y * 4 * r, z * 4 * r);
        spike.rotateX(Math.PI / 2);
      }
      this.eye = add(
        new SphereGeometry(r * 0.38, 8, 6),
        'enemyGlow',
        0,
        0,
        r * 0.85,
        'eye',
      );
      const blade = add(
        new BoxGeometry(r * 2.6, r * 0.05, r * 0.3),
        'enemy',
        0,
        r * 1.05,
        0,
        'rotor',
      );
      this.rotors.push(blade);
    }
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const { previous: a, current: b } = this.enemy;
    const t = Math.max(0, Math.min(1, alpha));
    this.root.position.set(
      a.position.x + (b.position.x - a.position.x) * t,
      a.position.y + (b.position.y - a.position.y) * t,
      a.position.z + (b.position.z - a.position.z) * t,
    );
    const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    this.root.rotation.y = a.yaw + delta * t;
    const death =
      b.state === 'dead' && b.death && b.stateTimeS < b.death.durationS
        ? b.death
        : null;
    this.root.visible =
      (b.state !== 'dead' || death !== null) && !this.enemy.removed;
    const stunned = b.state === 'stunned';
    const flinch =
      this.flinch.sample(frameDt, this.root.rotation.y) *
      tuning.vfx.droneFlinchTiltRad;
    this.tilt.rotation.x = flinch * this.flinch.pitch;
    this.tilt.rotation.z = stunned
      ? this.flight.stunTiltRad
      : (a.lean ?? 0) + ((b.lean ?? 0) - (a.lean ?? 0)) * t;
    this.tilt.rotation.z += flinch * this.flinch.roll;
    if (death) {
      const pose = deathPose(
        b.stateTimeS / death.durationS,
        true,
        tuning.enemies,
      );
      this.root.position.set(
        b.position.x + death.dir.x * pose.slide,
        b.position.y - pose.drop,
        b.position.z + death.dir.z * pose.slide,
      );
      this.flinch.setDirection(death.dir, this.root.rotation.y);
      this.tilt.rotation.set(
        pose.tilt * this.flinch.pitch,
        0,
        pose.tilt * this.flinch.roll,
      );
    }
    this.spin +=
      Math.PI * 2 * this.flight.rotorSpinHz * frameDt * (stunned ? 0.2 : 1);
    for (const rotor of this.rotors) rotor.rotation.y = this.spin;
    const pulse =
      b.state === 'aim'
        ? 1 +
          this.flight.pulseScale *
            (1 + Math.sin(b.stateTimeS * this.flight.pulseHz * Math.PI * 2))
        : 1;
    this.eye.scale.setScalar(
      this.flight.kamikaze
        ? 1 +
            this.flight.pulseScale *
              Math.max(
                0,
                Math.sin(b.stateTimeS * this.flight.pulseHz * Math.PI * 2),
              )
        : pulse,
    );
    // Dron-tarcza zagłuszony (EMP): pasek gaśnie i wirniki zwalniają.
    if (this.flight.look === 'screen')
      this.eye.visible = !b.support?.screen?.off;
    this.laser?.render(this.root);
  }

  dispose(): void {
    this.disposed = true;
    this.flinch.dispose();
    this.laser?.dispose();
    this.root.removeFromParent();
    this.root.clear();
    for (const geometry of this.geometries) geometry.dispose();
  }
}
