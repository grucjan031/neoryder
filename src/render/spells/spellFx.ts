import {
  BufferGeometry,
  CircleGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type {
  Material,
  PerspectiveCamera,
  Camera,
  ShaderMaterial,
} from 'three';
import {
  DAGGER_TAG,
  SpectralDaggersPower,
} from '../../combat/powers/spectralDaggers';
import { EMBER_TAG, FireballPower } from '../../combat/powers/fireball';
import { GravityWellPower } from '../../combat/powers/gravityWell';
import { HealPower } from '../../combat/powers/heal';
import { PhaseStepPower } from '../../combat/powers/phaseStep';
import { QuantumAlliesPower } from '../../combat/powers/quantumAllies';
import { SoulBindPower } from '../../combat/powers/soulBind';
import { SpectralArmorPower } from '../../combat/powers/spectralArmor';
import { SpectralWolfPower } from '../../combat/powers/spectralWolf';
import { StunPower } from '../../combat/powers/stun';
import { TimeRewindPower } from '../../combat/powers/timeRewind';
import { powerDefinitions } from '../../combat/powers/definitions';
import type { Power } from '../../combat/powers/power';
import type { PowerDefinition } from '../../combat/powers/powerSchema';
import type { Summon } from '../../combat/powers/summon';
import type { ProjectileSystem } from '../../combat/weapons/projectiles';
import type { EntityId, EventBus, GameEvents } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { loadSettings } from '../../core/save';
import type { Tuning } from '../../core/tuning';
import { frameStep } from '../frameClock';
import { FxDensity } from './fxDensity';
import { getLiteFx } from '../fxMode';
import { WarmShow } from '../warmShow';
import { ResonantFigure, WolfFigure, loadSpellModel } from './spellFigures';
import {
  LOOK,
  SPELL_COLOR,
  VEIL,
  fireballMaterial,
  flameMaterial,
  floorMaterial,
  plateMaterial,
  riftMaterial,
  shellMaterial,
  spectralMaterial,
  veilMaterial,
} from './spellMaterials';
import type { Look } from './spellMaterials';
import { SpellParticles } from './spellParticles';
import { SpellRibbon } from './spellRibbon';

export interface SpellFxOptions {
  tuning: Tuning;
  bus: EventBus;
  owner: EntityId;
  projectiles: ProjectileSystem;
  previousOf?(id: EntityId): Vec3 | undefined;
  /** Wysokość podłogi pod punktem albo `null` (pierścienie fal). */
  floorAt(point: Vec3): number | null;
  /** Środek ciała wroga (krwawienie). */
  positionOf?(id: EntityId): Vec3 | null;
  loadModels?: boolean;
}

interface Slot {
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  age: number;
  life: number;
  delay: number;
  radius: number;
  opacity: number;
  /** Zapaść: promień maleje zamiast rosnąć. */
  implode: boolean;
}

interface Rift {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  age: number;
  life: number;
}

const SHELLS = 10;
const RINGS = 12;
const RIFTS = 8;
const STRANDS = 7;
const FIREBALLS = 24;
const PUFFS = 36;
const DAGGERS = 40;
const FLAMES_PER_PATCH = 18;
const PATCHES = 3;
const PLATES = 12;
const WELLS = 2;
const TRAIL_POINTS = 56;
/** Pocisk rysowany wylatuje z dłoni i na tej drodze schodzi na prawdziwy tor. */
const HAND_OFFSET_M = 0.5;
const HAND_BLEND_M = 7;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const AXIS = new Vector3(0, 0, 1);

const UP: Vec3 = { x: 0, y: 1, z: 0 };
/** Iskry sypane co klatkę: stałe obiekty, zmienne pola ustawia miejsce użycia. */
const SPARK = {
  daggerTrail: {
    speed: 1,
    lifeS: 0.26,
    sizeM: 0.05,
    color: SPELL_COLOR.hot,
    dir: UP,
    spread: 0.03,
    stretch: 16,
  },
  flameTrail: {
    speed: 2.4,
    lifeS: 0.5,
    sizeM: 0.2,
    color: SPELL_COLOR.flame,
    dir: UP,
    spread: 0.3,
    drag: 2,
    stretch: 0.12,
    jitterM: 0.1,
  },
  fireSpark: {
    speed: 1.5,
    lifeS: 0.6,
    sizeM: 0.05,
    color: SPELL_COLOR.hot,
    dir: UP,
    spread: 0.5,
    jitterM: 0.2,
  },
  burning: {
    speed: 1.6,
    lifeS: 1,
    sizeM: 0.035,
    color: SPELL_COLOR.flame,
    dir: UP,
    spread: 0.2,
    gravity: -0.6,
    jitterM: 1,
  },
  inflow: {
    speed: 6,
    lifeS: 0.42,
    sizeM: 0.05,
    color: SPELL_COLOR.hot as Color,
    dir: UP,
    spread: 0.02,
  },
  mist: {
    speed: 0.8,
    lifeS: 0.55,
    sizeM: 0.06,
    color: SPELL_COLOR.hot,
    jitterM: 0.5,
    stretch: 0.2,
  },
  rush: {
    speed: 0.6,
    lifeS: 0.3,
    sizeM: 0.09,
    color: SPELL_COLOR.hot,
    jitterM: 0.45,
    stretch: 0.3,
  },
  bond: {
    speed: 0.7,
    lifeS: 0.5,
    sizeM: 0.07,
    color: SPELL_COLOR.hot,
    jitterM: 0.35,
    stretch: 0,
  },
  charge: {
    speed: 0.5,
    lifeS: 0.25,
    sizeM: 0.08,
    color: SPELL_COLOR.pale,
    stretch: 0,
  },
  helix: {
    speed: 1.5,
    lifeS: 1.1,
    sizeM: 0.1,
    color: SPELL_COLOR.hot as Color,
    dir: UP,
    spread: 0.05,
    stretch: 0.5,
  },
};

/** Moce z własnym obrazem poza `SpellFx`, dopóki poziom nie doda im wybuchu lub fali. */
const PLAIN = new Set<PowerDefinition['kind']>([
  'cone',
  'chain',
  'focus',
  'grab',
]);

function usesCommonFx(def: PowerDefinition): boolean {
  return (
    !PLAIN.has(def.kind) ||
    ['echoWaves', 'finale', 'release', 'impactBurst'].some((key) => key in def)
  );
}

function flagged<T extends Mesh>(mesh: T, name: string): T {
  mesh.name = `spell-${name}`;
  mesh.frustumCulled = false;
  mesh.userData.noOutline = true;
  mesh.userData.vfxPool = true;
  mesh.visible = false;
  return mesh;
}

function instanced(
  geometry: BufferGeometry,
  material: Material,
  count: number,
  name: string,
): InstancedMesh {
  const mesh = flagged(new InstancedMesh(geometry, material, count), name);
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  return mesh;
}

/** Sztylet: grot o przekroju rombu, jelec i trzpień; ostrze wzdłuż +Z. */
function daggerGeometry(): BufferGeometry {
  const p: number[] = [];
  const glow: number[] = [];
  const quad = (a: number[], b: number[], c: number[], g: number) => {
    p.push(...a, ...b, ...c);
    glow.push(g, g, g, g, g, g, g, g, g);
  };
  const spindle = (
    z0: number,
    z1: number,
    z2: number,
    w: number,
    h: number,
    g: number,
  ) => {
    const ring = [
      [w, 0, z1],
      [0, h, z1],
      [-w, 0, z1],
      [0, -h, z1],
    ];
    for (let i = 0; i < 4; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % 4]!;
      quad(a, b, [0, 0, z2], g);
      quad(b, a, [0, 0, z0], g * 0.6);
    }
  };
  spindle(-0.02, 0.06, 0.34, 0.034, 0.011, 0.55);
  spindle(-0.17, -0.1, -0.01, 0.012, 0.012, 0.15);
  spindle(-0.035, -0.02, 0.0, 0.062, 0.014, 0.9);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(p, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(glow, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const LOOKS: Partial<Record<PowerDefinition['kind'], Look>> = {
  fireball: LOOK.fire,
  chain: LOOK.electric,
  stun: LOOK.electric,
  timeRewind: LOOK.time,
};

/**
 * Obraz spelli: czyta stan mocy przez gettery i jednorazowe zdarzenia `power_effect`.
 * Wszystko z pul zbudowanych przed walką; w klatce nic nie jest tworzone ani kompilowane.
 * Nie dodaje świateł punktowych.
 */
export class SpellFx {
  readonly root = new Group();
  /** Wspólne z efektami perków, bo liczy się suma na ekranie. */
  readonly density: FxDensity;
  private readonly particles = new SpellParticles(900);
  private readonly sphere = new SphereGeometry(1, 40, 24);
  private readonly plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly shells: Slot[];
  private readonly rings: Slot[];
  private readonly rifts: Rift[];
  private readonly riftGeometry = new PlaneGeometry(2, 2);
  private readonly puffs = Array.from({ length: PUFFS }, () => ({
    at: new Vector3(),
    velocity: new Vector3(),
    age: 1,
    life: 0,
    size: 0,
  }));
  private nextPuff = 0;
  private readonly fire = fireballMaterial();
  private readonly fireballs: InstancedMesh;
  private readonly warm = new WarmShow();
  private readonly flame = flameMaterial();
  private readonly flames: InstancedMesh;
  private readonly patches: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly dagger = spectralMaterial();
  private readonly daggers: InstancedMesh;
  private readonly trail = new SpellRibbon(TRAIL_POINTS);
  private readonly strands: SpellRibbon[];
  private readonly wells: {
    group: Group;
    core: Mesh<SphereGeometry, MeshBasicMaterial>;
    lens: Mesh<BufferGeometry, ShaderMaterial>;
    disc: Mesh<BufferGeometry, ShaderMaterial>;
  }[];
  private readonly plate = plateMaterial();
  private readonly plates: InstancedMesh;
  private readonly veil: Mesh<PlaneGeometry, ShaderMaterial>;
  private wolves: WolfFigure[] = [];
  private resonants: ResonantFigure[] = [];
  private ghost: ResonantFigure | null = null;
  private echo: ResonantFigure | null = null;
  private readonly shown = new Map<object, Summon>();
  private readonly off: (() => void)[] = [];
  private readonly o = new Object3D();
  private readonly v = new Vector3();
  private readonly spot = new Vector3();
  private readonly back = new Vector3();
  private readonly eye = new Vector3();
  private readonly hand = new Vector3();
  private readonly emitted = new Color();
  private time = 0;
  private dt = 0;
  private veilLook: number = VEIL.heal;
  private veilAge = 1;
  private veilLife = 0.001;
  private veilPeak = 0;
  private armor = 0;
  private armorBreak = 0;
  private armorAge = 0;
  private trailFade = 0;
  private wellAge = 0;
  private stepFrom: Vec3 | null = null;
  private disposed = false;
  private trickle = 0;

  constructor(private readonly options: SpellFxOptions) {
    this.density = new FxDensity(options.tuning);
    const slot = (
      material: ShaderMaterial,
      geometry: BufferGeometry,
      name: string,
    ): Slot => {
      const mesh = flagged(new Mesh(geometry, material), name);
      return {
        mesh,
        age: 1,
        life: 0,
        delay: 0,
        radius: 1,
        opacity: 1,
        implode: false,
      };
    };
    this.shells = Array.from({ length: SHELLS }, () =>
      slot(shellMaterial(), this.sphere, 'shell'),
    );
    this.rings = Array.from({ length: RINGS }, () =>
      slot(floorMaterial(), this.plane, 'ring'),
    );
    this.rifts = Array.from({ length: RIFTS }, () => {
      const mesh = flagged(new Mesh(this.riftGeometry, riftMaterial()), 'rift');
      mesh.renderOrder = 2;
      return { mesh, age: 1, life: 0 };
    });
    this.fireballs = instanced(
      new IcosahedronGeometry(1, 3),
      this.fire,
      FIREBALLS + PUFFS,
      'fireball',
    );
    this.flames = instanced(
      new PlaneGeometry(1, 1),
      this.flame,
      FLAMES_PER_PATCH * PATCHES,
      'flames',
    );
    this.patches = Array.from({ length: PATCHES }, () =>
      flagged(new Mesh(this.plane, floorMaterial()), 'patch'),
    );
    this.daggers = instanced(daggerGeometry(), this.dagger, DAGGERS, 'daggers');
    this.strands = Array.from({ length: STRANDS }, () => new SpellRibbon(16));
    this.wells = Array.from({ length: WELLS }, () => {
      const group = new Group();
      const core = flagged(
        new Mesh(this.sphere, new MeshBasicMaterial({ color: '#050108' })),
        'well-core',
      );
      const lens = flagged(new Mesh(this.sphere, shellMaterial()), 'well-lens');
      const disc = flagged(new Mesh(this.plane, floorMaterial()), 'well-disc');
      core.visible = lens.visible = disc.visible = true;
      lens.material.uniforms.uLook!.value = 4;
      disc.material.uniforms.uLook!.value = LOOK.spiral;
      group.add(core, lens, disc);
      group.visible = false;
      return { group, core, lens, disc };
    });
    this.plates = instanced(
      new CircleGeometry(1, 6, Math.PI / 6),
      this.plate,
      PLATES,
      'plates',
    );
    this.plates.renderOrder = 20;
    this.veil = flagged(
      new Mesh(new PlaneGeometry(1, 1), veilMaterial()),
      'veil',
    );
    this.veil.renderOrder = 21;
    this.root.name = 'spell-fx';
    this.root.visible = !getLiteFx();
    const { bus, owner } = options;
    this.off.push(
      bus.on('power_effect', (event) => {
        if (event.user === owner) this.onEffect(event);
      }),
      bus.on('damage_dealt', (event) => {
        if (event.tags.includes('#bleeding')) this.bleed(event);
      }),
    );
  }

  /** Do sceny trafiają tylko pule wyposażonych spelli; reszta nie obciąża przejścia drzewa. */
  private attach(powers: readonly (Power | null)[]): void {
    const kinds = new Set(powers.map((power) => power?.def.kind));
    const add = (...meshes: Object3D[]) => {
      for (const mesh of meshes) if (!mesh.parent) this.root.add(mesh);
    };
    if (powers.some((power) => power && usesCommonFx(power.def)))
      add(
        this.particles.mesh,
        this.veil,
        ...[...this.shells, ...this.rings].map(({ mesh }) => mesh),
      );
    if (kinds.has('fireball'))
      add(this.fireballs, this.flames, ...this.patches);
    if (kinds.has('spectralDaggers')) add(this.daggers);
    if (kinds.has('timeRewind')) add(this.trail.mesh);
    if (kinds.has('soulBind')) add(...this.strands.map(({ mesh }) => mesh));
    if (kinds.has('phaseStep')) add(this.strands[STRANDS - 1]!.mesh);
    if (kinds.has('gravityWell')) add(...this.wells.map(({ group }) => group));
    if (kinds.has('spectralArmor')) add(this.plates);
    if (kinds.has('spectralWolf') || kinds.has('quantumAllies'))
      add(...this.rifts.map(({ mesh }) => mesh));
  }

  /** Wstawia pule i modele wyposażonych mocy; wołać przed rozgrzewką shaderów. */
  async load(powers: readonly (Power | null)[]): Promise<void> {
    this.warm.hide();
    this.attach(powers);
    await this.loadFigures(powers);
    if (!this.disposed && !getLiteFx()) this.warm.show(this.root);
  }

  private async loadFigures(powers: readonly (Power | null)[]): Promise<void> {
    if (
      this.options.loadModels === false ||
      typeof window === 'undefined' ||
      getLiteFx()
    )
      return;
    const kinds = new Set(powers.map((power) => power?.def.kind));
    const wolf =
      kinds.has('spectralWolf') && !this.wolves.length
        ? loadSpellModel('spectral_wolf')
        : null;
    const people =
      (kinds.has('quantumAllies') && !this.resonants.length) ||
      (kinds.has('timeRewind') && !this.ghost) ||
      (kinds.has('phaseStep') && !this.echo)
        ? loadSpellModel('spectral_resonants')
        : null;
    const [wolfModel, peopleModel] = await Promise.all([wolf, people]);
    if (this.disposed) return;
    if (wolfModel) this.wolves = [0, 1].map(() => new WolfFigure(wolfModel));
    if (peopleModel) {
      if (kinds.has('quantumAllies') && !this.resonants.length)
        this.resonants = [0, 1, 2, 3, 4].map(
          (i) => new ResonantFigure(peopleModel, i),
        );
      if (kinds.has('timeRewind') && !this.ghost)
        this.ghost = new ResonantFigure(peopleModel, 0);
      if (kinds.has('phaseStep') && !this.echo)
        this.echo = new ResonantFigure(peopleModel, 0);
    }
    for (const figure of [
      ...this.wolves,
      ...this.resonants,
      this.ghost,
      this.echo,
    ])
      if (figure && !figure.root.parent) this.root.add(figure.root);
  }

  // ------------------------------------------------------------- zdarzenia

  private get flashes(): boolean {
    return loadSettings().flashes;
  }

  private get calm(): boolean {
    return loadSettings().reduceMotion;
  }

  private onEffect(e: GameEvents['power_effect']): void {
    if (getLiteFx()) return;
    const def = powerDefinitions.get(e.power);
    if (!def) return;
    const { kind } = def;
    const look = LOOKS[kind] ?? LOOK.smooth;
    const { hot, pale, deep, flame, spark } = SPELL_COLOR;
    const tint = kind === 'fireball' ? spark : pale;
    const p = this.particles;
    const at = e.point;
    const radius = e.radiusM ?? 0;
    switch (e.effect) {
      case 'burst': {
        const r = radius || 2;
        this.shell(at, r, 0.42, look, 0.85);
        this.ring(at, r * 1.15, 0.5, look, 1);
        p.emit(at, 26, {
          speed: 5 + r * 1.6,
          lifeS: 0.5,
          sizeM: 0.05,
          color: tint,
          gravity: 6,
          drag: 1.6,
        });
        p.emit(at, 14, {
          speed: 2 + r,
          lifeS: 0.65,
          sizeM: 0.13,
          color: kind === 'fireball' ? flame : hot,
          drag: 2.4,
          stretch: 0.08,
        });
        if (kind === 'fireball') {
          this.blast(at, r);
          p.emit({ ...at, y: at.y + 0.3 }, 16, {
            speed: 3,
            lifeS: 1.1,
            sizeM: 0.045,
            color: flame,
            dir: { x: 0, y: 1, z: 0 },
            spread: 0.5,
            gravity: -1.5,
            drag: 1,
          });
        }
        break;
      }
      case 'pulse':
        if (e.dir && radius) {
          const cone =
            kind === 'stun'
              ? def.coneDeg
              : kind === 'quantumAllies'
                ? def.markConeDeg
                : 70;
          const cos = Math.cos((cone * Math.PI) / 360);
          this.shell(at, radius, 0.38, look, 0.9, e.dir, cos);
          this.shell(at, radius * 0.8, 0.34, look, 0.5, e.dir, cos, 0.07);
          this.ring(at, radius, 0.42, look, 0.8, e.dir, cos);
          this.emitted.copy(kind === 'stun' ? pale : hot);
          p.emit(at, 30, {
            speed: radius * 2.4,
            lifeS: 0.35,
            sizeM: 0.05,
            color: this.emitted,
            dir: e.dir,
            spread: 0.3,
          });
        } else if (kind === 'heal') {
          this.startVeil(VEIL.heal, 0.55, 0.5);
          this.ring(
            at,
            'pulse' in def && def.pulse ? def.pulse.radiusM : 1.6,
            0.7,
            LOOK.smooth,
            0.55,
          );
          p.emit(at, 12, {
            speed: 1.4,
            lifeS: 1,
            sizeM: 0.06,
            color: pale,
            dir: { x: 0, y: 1, z: 0 },
            spread: 0.35,
            jitterM: 0.9,
            stretch: 0.1,
          });
        } else if (radius) {
          this.shell(at, radius, 0.3, look, 0.6);
          p.emit(at, 8, {
            speed: 4,
            lifeS: 0.35,
            sizeM: 0.05,
            color: tint,
            gravity: 6,
          });
        }
        break;
      case 'hit':
        p.emit(at, 12, {
          speed: 5.5,
          lifeS: 0.32,
          sizeM: 0.05,
          color: kind === 'spectralWolf' ? hot : tint,
          ...(e.dir ? { dir: e.dir, spread: 0.6 } : {}),
          gravity: 5,
        });
        p.emit(at, 3, {
          speed: 0.6,
          lifeS: 0.22,
          sizeM: 0.34,
          color: hot,
          stretch: 0,
        });
        break;
      case 'mark':
        this.ring(at, 0.9, 0.55, LOOK.time, 0.8);
        p.emit(at, 10, {
          speed: 2.2,
          lifeS: 0.5,
          sizeM: 0.045,
          color: pale,
          dir: { x: 0, y: 1, z: 0 },
          spread: 0.4,
        });
        break;
      case 'riftOpen':
      case 'riftClose':
        this.openRift(
          at,
          kind === 'spectralWolf' ? 1.05 : 1.3,
          e.effect === 'riftOpen' ? 0.75 : 0.55,
        );
        break;
      case 'leap':
        this.ring(at, 1.1, 0.3, LOOK.smooth, 0.5);
        p.emit(at, 10, {
          speed: 4,
          lifeS: 0.35,
          sizeM: 0.05,
          color: hot,
          ...(e.dir
            ? { dir: { x: -e.dir.x, y: 0.2, z: -e.dir.z }, spread: 0.35 }
            : {}),
        });
        break;
      case 'depart':
        if (kind === 'phaseStep') this.stepFrom = { ...at };
        this.ring(at, 1.4, 0.4, look, 0.8);
        p.emit(at, 26, {
          speed: 3,
          lifeS: 0.5,
          sizeM: 0.055,
          color: hot,
          jitterM: 0.6,
          ...(e.dir ? { dir: normal(e.dir), spread: 0.5 } : {}),
        });
        this.startVeil(
          kind === 'timeRewind' ? VEIL.rewind : VEIL.phase,
          kind === 'timeRewind'
            ? this.options.tuning.powers.rewindTravelS + 0.2
            : 0.24,
          0.8,
        );
        break;
      case 'arrive':
        this.ring(at, (radius || 2) * 1.1, 0.7, look, 0.9);
        p.emit(at, 20, {
          speed: 5,
          lifeS: 0.45,
          sizeM: 0.05,
          color: pale,
          drag: 2,
        });
        if (this.stepFrom) {
          this.strands[STRANDS - 1]!.strand(this.stepFrom, at, 0, 1);
          this.stepAge = 0;
          this.stepFrom = null;
        }
        break;
      case 'open':
        if (kind === 'gravityWell') {
          this.wellAge = 0;
          this.shell(
            at,
            radius,
            0.45,
            LOOK.smooth,
            0.6,
            undefined,
            -1,
            0,
            true,
          );
        } else if (kind === 'barrier')
          this.ring(at, radius * 1.15, 0.45, LOOK.smooth, 0.9);
        else if (kind === 'heal') {
          this.startVeil(VEIL.heal, 0.8, 0.75);
          this.ring(at, radius || 1.8, 0.8, LOOK.smooth, 0.7);
          p.emit(at, 26, {
            speed: 1.8,
            lifeS: 1.2,
            sizeM: 0.06,
            color: pale,
            dir: { x: 0, y: 1, z: 0 },
            spread: 0.3,
            jitterM: 1.1,
            stretch: 0.1,
          });
        } else
          p.emit(at, 22, {
            speed: -2.2,
            lifeS: 0.35,
            sizeM: 0.05,
            color: hot,
            jitterM: 1.4,
          });
        break;
      case 'collapse':
        this.shell(at, radius, 0.22, LOOK.smooth, 0.9, undefined, -1, 0, true);
        p.emit(at, 24, {
          speed: 7,
          lifeS: 0.4,
          sizeM: 0.06,
          color: deep,
          drag: 2,
        });
        break;
      case 'swallow':
        p.emit(at, 8, {
          speed: 6,
          lifeS: 0.4,
          sizeM: 0.05,
          color: pale,
          ...(e.dir ? { dir: normal(e.dir), spread: 0.2 } : {}),
        });
        break;
      case 'block':
        p.emit(at, 14, {
          speed: 5,
          lifeS: 0.3,
          sizeM: 0.045,
          color: pale,
          ...(e.dir ? { dir: e.dir, spread: 0.65 } : {}),
          gravity: 4,
        });
        break;
      case 'break':
        if (kind === 'spectralArmor') {
          this.armorBreak = 1;
          this.startVeil(VEIL.break, 0.7, 0.9);
        }
        p.emit(at, 24, {
          speed: 6,
          lifeS: 0.5,
          sizeM: 0.06,
          color: pale,
          gravity: 7,
        });
        break;
      case 'return':
      case 'end':
        p.emit(at, 8, {
          speed: 1.6,
          lifeS: 0.45,
          sizeM: 0.05,
          color: hot,
          jitterM: 0.5,
        });
        break;
    }
  }

  private stepAge = 1;

  /** Kłęby ognia wybuchu: rozlatują się, puchną i gasną. */
  private blast(at: Vec3, radius: number): void {
    const count = radius > 1.5 ? 13 : 5;
    for (let i = 0; i < count; i++) {
      const puff = this.puffs[this.nextPuff]!;
      this.nextPuff = (this.nextPuff + 1) % PUFFS;
      const a = i * GOLDEN + Math.random();
      const up = 1 - ((i + 0.5) / count) * 1.35;
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const reach = radius * (0.55 + Math.random() * 0.4);
      puff.at.set(at.x, at.y, at.z);
      puff.velocity.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
      puff.velocity.multiplyScalar(reach);
      puff.age = -Math.random() * 0.05;
      puff.life = 0.42 + Math.random() * 0.22;
      puff.size = radius * (0.17 + Math.random() * 0.1);
    }
  }

  private stepPuffs(): void {
    for (const puff of this.puffs) {
      if (puff.age >= puff.life) continue;
      puff.age += this.dt;
      const k = Math.min(1, Math.max(0, puff.age / puff.life));
      if (k >= 1 || this.fireballs.count >= FIREBALLS + PUFFS) continue;
      const out = 1 - (1 - k) ** 3;
      const swell = k < 0.25 ? k / 0.25 : (1 - (k - 0.25) / 0.75) ** 1.4;
      this.o.position.copy(puff.at).addScaledVector(puff.velocity, out);
      this.o.position.y += k * k * 0.7;
      this.o.quaternion.identity();
      this.o.scale.setScalar(Math.max(0.005, puff.size * swell));
      this.o.updateMatrix();
      this.fireballs.setMatrixAt(this.fireballs.count++, this.o.matrix);
    }
  }

  /** Krwawienie widmowe: krótkie, ciemne krople w dół; bez czerwieni zarezerwowanej dla wrogów. */
  private bleed({ target, point }: GameEvents['damage_dealt']): void {
    if (getLiteFx()) return;
    const at = this.options.positionOf?.(target) ?? point;
    if (at)
      this.particles.emit(at, 5, {
        speed: 1.1,
        lifeS: 0.55,
        sizeM: 0.045,
        color: SPELL_COLOR.hot,
        gravity: 9,
        jitterM: 0.25,
        stretch: 0.9,
      });
  }

  private shell(
    at: Vec3,
    radius: number,
    life: number,
    look: Look,
    opacity: number,
    dir?: Vec3,
    cos = -1,
    delay = 0,
    implode = false,
  ): void {
    const slot = oldest(this.shells);
    Object.assign(slot, { age: 0, life, delay, radius, opacity, implode });
    slot.mesh.position.set(at.x, at.y, at.z);
    const u = slot.mesh.material.uniforms;
    u.uLook!.value = look;
    u.uCos!.value = cos;
    if (dir) (u.uDir!.value as Vector3).set(dir.x, dir.y, dir.z).normalize();
  }

  private ring(
    at: Vec3,
    radius: number,
    life: number,
    look: Look,
    opacity: number,
    dir?: Vec3,
    cos = -1,
  ): void {
    const floor = this.options.floorAt(at);
    // Fala wysoko nad podłogą nie ma po czym biec.
    if (floor === null || at.y - floor > 3.5) return;
    const slot = oldest(this.rings);
    Object.assign(slot, {
      age: 0,
      life,
      delay: 0,
      radius,
      opacity,
      implode: false,
    });
    slot.mesh.position.set(at.x, floor + 0.05, at.z);
    const u = slot.mesh.material.uniforms;
    u.uLook!.value = look;
    u.uCos!.value = cos;
    if (dir) (u.uDir!.value as Vector3).set(dir.x, 0, dir.z).normalize();
  }

  private openRift(feet: Vec3, height: number, life: number): void {
    const rift = this.rifts.reduce((a, b) =>
      a.age / (a.life || 1) >= b.age / (b.life || 1) ? a : b,
    );
    rift.age = 0;
    rift.life = life;
    rift.mesh.position.set(feet.x, feet.y + height * 0.92, feet.z);
    rift.mesh.scale.set(height * 0.8, height, 1);
    rift.mesh.material.uniforms.uSeed!.value = Math.random();
    this.particles.emit({ x: feet.x, y: feet.y + height, z: feet.z }, 14, {
      speed: 2.5,
      lifeS: 0.6,
      sizeM: 0.05,
      color: SPELL_COLOR.pale,
      jitterM: 0.6,
    });
  }

  private startVeil(look: number, life: number, peak: number): void {
    this.veilLook = look;
    this.veilLife = life;
    this.veilPeak = peak;
    this.veilAge = 0;
  }

  // ------------------------------------------------------------- klatka

  render(
    powers: readonly (Power | null)[],
    alpha: number,
    frameDt: number,
    camera?: Camera,
  ): void {
    if (getLiteFx()) {
      this.root.visible = false;
      return;
    }
    // Przed pierwszą klatką gry (dt = 0) pule zostają odsłonięte dla rozgrzewki.
    if (this.warm.active) {
      if (!(frameDt > 0)) return;
      this.warm.hide();
    }
    const dt = (this.dt = frameStep(frameDt));
    this.time += dt;
    this.trickle += dt;
    if (camera) {
      this.eye.setFromMatrixPosition(camera.matrixWorld);
      // Dłoń rzucająca: w lewo i w dół od oka.
      this.hand.set(-0.42, -0.34, 0).transformDirection(camera.matrixWorld);
      this.hand.multiplyScalar(HAND_OFFSET_M);
    }
    this.density.begin(this.eye);
    const flash = this.flashes ? 1 : 0.45;
    this.stepSlots(this.shells, flash);
    this.stepSlots(this.rings, flash);
    this.stepRifts();
    this.renderProjectiles(powers, alpha);
    let armor: SpectralArmorPower | null = null;
    let rewind: TimeRewindPower | null = null;
    let bind: SoulBindPower | null = null;
    let fire: FireballPower | null = null;
    let well: GravityWellPower | null = null;
    let reflection: PhaseStepPower | null = null;
    let wolves: readonly Summon[] = [];
    let allies: readonly Summon[] = [];
    let leapS = 0.3;
    let recoverS = 0.4;
    for (const power of powers) {
      if (power instanceof SpectralArmorPower) armor = power;
      else if (power instanceof TimeRewindPower) rewind = power;
      else if (power instanceof SoulBindPower) bind = power;
      else if (power instanceof FireballPower) fire = power;
      else if (power instanceof GravityWellPower) well = power;
      else if (power instanceof PhaseStepPower) reflection = power;
      else if (power instanceof SpectralWolfPower) {
        wolves = power.wolves;
        leapS = power.def.leapS;
      } else if (power instanceof QuantumAlliesPower) {
        allies = power.allies;
        recoverS = power.def.recoverS;
      } else if (power instanceof HealPower && power.active) this.helix(camera);
      else if (power instanceof StunPower) this.chargeSparks(power);
    }
    this.renderPatches(fire);
    this.renderWells(well);
    this.renderWolves(wolves, alpha, leapS);
    this.renderAllies(allies, alpha, recoverS);
    this.renderRewind(rewind);
    this.renderReflection(reflection);
    this.renderLinks(bind);
    this.renderArmor(armor, camera, flash);
    this.renderVeil(camera, flash);
    if (this.trickle >= 0.05) this.trickle = 0;
    this.particles.advance(dt);
  }

  private stepSlots(slots: Slot[], flash: number): void {
    for (const slot of slots) {
      if (slot.age >= slot.life) {
        slot.mesh.visible = false;
        continue;
      }
      if (slot.delay > 0) {
        slot.delay -= this.dt;
        slot.mesh.visible = false;
        continue;
      }
      slot.age += this.dt;
      const k = Math.min(1, slot.age / slot.life);
      const grown = slot.implode ? (1 - k) ** 1.6 : 1 - (1 - k) ** 2.6;
      slot.mesh.visible = k < 1;
      slot.mesh.scale.setScalar(Math.max(0.02, slot.radius * grown));
      const u = slot.mesh.material.uniforms;
      u.uProgress!.value = k;
      u.uTime!.value = this.time;
      const opacity =
        slot.opacity *
        flash *
        (slot.implode ? Math.min(1, k * 4) : (1 - k) ** 1.3);
      // Pierścienie leżą na podłodze: przy oku gasi je sam shader.
      u.uOpacity!.value =
        slots === this.shells
          ? opacity *
            this.density.sphere(slot.mesh.position, slot.mesh.scale.x, opacity)
          : opacity;
      if (u.uRadius) u.uRadius.value = slot.radius;
    }
  }

  private stepRifts(): void {
    for (const rift of this.rifts) {
      if (rift.age >= rift.life) {
        rift.mesh.visible = false;
        continue;
      }
      rift.age += this.dt;
      const k = Math.min(1, rift.age / rift.life);
      const open =
        k < 0.25
          ? 1 - (1 - k / 0.25) ** 3
          : k > 0.6
            ? ((1 - k) / 0.4) ** 1.5
            : 1;
      rift.mesh.visible = k < 1;
      rift.mesh.rotation.y = Math.atan2(
        this.eye.x - rift.mesh.position.x,
        this.eye.z - rift.mesh.position.z,
      );
      rift.mesh.material.uniforms.uOpen!.value = open;
      rift.mesh.material.uniforms.uTime!.value = this.time;
    }
  }

  private at(x: number, y: number, z: number): Vector3 {
    return this.spot.set(x, y, z);
  }

  private renderProjectiles(
    powers: readonly (Power | null)[],
    alpha: number,
  ): void {
    this.fireballs.count = this.daggers.count = 0;
    const { projectiles } = this.options;
    const emit = this.trickle >= 0.016;
    projectiles.forEachActive(
      (id, pos, dir, _team, visualScale, _fire, _blade, spell) => {
        if (!spell) return;
        const from = this.options.previousOf?.(id) ?? pos;
        const o = this.o;
        o.position.set(
          from.x + (pos.x - from.x) * alpha,
          from.y + (pos.y - from.y) * alpha,
          from.z + (pos.z - from.z) * alpha,
        );
        const near = 1 - o.position.distanceTo(this.eye) / HAND_BLEND_M;
        if (near > 0) o.position.addScaledVector(this.hand, near);
        const tags = projectiles.tagsOf(id);
        if (tags.includes(DAGGER_TAG)) {
          this.addDagger(dir, 1);
          if (emit) {
            SPARK.daggerTrail.dir = dir;
            this.particles.emit(o.position, 1, SPARK.daggerTrail);
          }
          return;
        }
        if (this.fireballs.count >= FIREBALLS) return;
        const ember = tags.includes(EMBER_TAG);
        const size = ember ? 0.09 : 0.27 * Math.max(0.6, visualScale);
        o.quaternion.identity();
        o.scale.setScalar(size * (1 + Math.sin(this.time * 31) * 0.05));
        o.updateMatrix();
        this.fireballs.setMatrixAt(this.fireballs.count++, o.matrix);
        if (!emit) return;
        const trail = SPARK.flameTrail;
        trail.dir = SPARK.fireSpark.dir = this.back.set(
          -dir.x,
          0.25 - dir.y,
          -dir.z,
        );
        trail.lifeS = ember ? 0.3 : 0.5;
        trail.sizeM = size * 0.75;
        trail.jitterM = size * 0.5;
        this.particles.emit(o.position, ember ? 1 : 3, SPARK.flameTrail);
        if (!ember) this.particles.emit(o.position, 1, SPARK.fireSpark);
      },
    );
    for (const power of powers)
      if (power instanceof SpectralDaggersPower)
        for (const position of power.stuck) {
          this.o.position.set(
            position.x + Math.sin(this.time * 70 + position.x * 9) * 0.008,
            position.y + 0.02,
            position.z,
          );
          this.v
            .set(
              this.eye.x - position.x,
              this.eye.y - position.y,
              this.eye.z - position.z,
            )
            .normalize();
          this.addDagger(this.v, 0.9);
        }
    this.stepPuffs();
    this.fireballs.visible = this.fireballs.count > 0;
    this.daggers.visible = this.daggers.count > 0;
    this.fireballs.instanceMatrix.needsUpdate = this.fireballs.visible;
    this.daggers.instanceMatrix.needsUpdate = this.daggers.visible;
    this.fire.uniforms.uTime!.value = this.time;
    this.dagger.uniforms.uTime!.value = this.time;
  }

  private addDagger(dir: Vec3, scale: number): void {
    if (this.daggers.count >= DAGGERS) return;
    const o = this.o;
    o.quaternion.setFromUnitVectors(
      AXIS,
      this.v.set(dir.x, dir.y, dir.z).normalize(),
    );
    o.scale.setScalar(scale * 2.3);
    o.updateMatrix();
    this.daggers.setMatrixAt(this.daggers.count++, o.matrix);
  }

  private renderPatches(power: FireballPower | null): void {
    const live = power?.patches ?? [];
    const first = Math.max(0, live.length - PATCHES);
    /** Czy punkt leży w nowszej plamie: nakładające się pożary to jeden ogień, nie suma świateł. */
    const covered = (x: number, z: number, y: number, from: number) => {
      for (let i = from + 1; i < live.length; i++) {
        const { point, radiusM } = live[i]!;
        if (
          Math.hypot(point.x - x, point.z - z) < radiusM * 0.9 &&
          Math.abs(point.y - y) < 0.5
        )
          return true;
      }
      return false;
    };
    this.flames.count = 0;
    this.patches.forEach((mesh, index) => {
      // Przy nadmiarze widać najnowsze plamy.
      const patch = live[first + index];
      mesh.visible = !!patch;
      if (!patch) return;
      const age = patch.durationS - patch.remainingS;
      const grow =
        Math.min(1, age / 0.25) * Math.min(1, patch.remainingS / 0.7);
      mesh.position.set(patch.point.x, patch.point.y + 0.04, patch.point.z);
      mesh.scale.setScalar(patch.radiusM * 1.08);
      const u = mesh.material.uniforms;
      u.uLook!.value = LOOK.burning;
      u.uRadius!.value = patch.radiusM;
      u.uTime!.value = this.time;
      u.uOpacity!.value =
        grow *
        (covered(patch.point.x, patch.point.z, patch.point.y, first + index)
          ? 0.25
          : 1);
      for (let i = 0; i < FLAMES_PER_PATCH; i++) {
        const r =
          Math.sqrt((i + 0.5) / FLAMES_PER_PATCH) * patch.radiusM * 0.92;
        const a = i * GOLDEN + index;
        const wave = 0.75 + 0.35 * Math.sin(this.time * 4.3 + i * 2.1);
        const height = (0.85 + ((i * 7) % 5) * 0.14) * wave * grow;
        this.o.position.set(
          patch.point.x + Math.cos(a) * r,
          patch.point.y,
          patch.point.z + Math.sin(a) * r,
        );
        const { x, y, z } = this.o.position;
        if (covered(x, z, y, first + index)) continue;
        this.o.quaternion.identity();
        this.o.scale.set(0.95 * grow + 0.01, height + 0.01, 1);
        this.o.updateMatrix();
        this.flames.setMatrixAt(this.flames.count++, this.o.matrix);
      }
      if (this.trickle >= 0.05) {
        SPARK.burning.jitterM = patch.radiusM * 0.8;
        this.particles.emit(patch.point, 2, SPARK.burning);
      }
    });
    this.flames.visible = this.flames.count > 0;
    this.flames.instanceMatrix.needsUpdate = this.flames.visible;
    this.flame.uniforms.uTime!.value = this.time;
  }

  private renderWells(power: GravityWellPower | null): void {
    this.wellAge += this.dt;
    this.wells.forEach((view, index) => {
      const well = power?.wells[index];
      view.group.visible = !!well;
      if (!well) return;
      const open = Math.min(1, this.wellAge / 0.3);
      const end = Math.min(1, Math.max(0, well.remainingS) / 0.35);
      const swell = 1 + well.swallowed * 0.05;
      const beat = 1 + Math.sin(this.time * 17) * 0.03;
      view.group.position.set(
        well.position.x,
        well.position.y,
        well.position.z,
      );
      view.core.scale.setScalar(
        Math.max(0.01, 0.4 * open * swell * beat * (0.4 + end * 0.6)),
      );
      view.disc.scale.setScalar(Math.max(0.01, well.radiusM * 0.6 * open));
      // Dysk lekko pochylony, więc z wysokości oczu widać spiralę, a nie kreskę.
      view.disc.rotation.set(0.34, 0, 0.16);
      view.lens.scale.setScalar(
        Math.max(0.01, well.radiusM * 0.36 * open * (0.75 + end * 0.25)),
      );
      for (const mesh of [view.disc, view.lens]) {
        const u = mesh.material.uniforms;
        u.uTime!.value = this.time;
        u.uOpacity!.value = open * (mesh === view.disc ? 1 : 0.8);
      }
      if (this.trickle < 0.016) return;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = well.radiusM * (0.55 + Math.random() * 0.4);
        const lift = (Math.random() - 0.4) * 1.6;
        const x = Math.cos(a);
        const z = Math.sin(a);
        SPARK.inflow.speed = r * 2.6;
        SPARK.inflow.color = i ? SPELL_COLOR.hot : SPELL_COLOR.pale;
        SPARK.inflow.dir = this.back.set(
          -x + z * 0.45,
          -lift / r,
          -z - x * 0.45,
        );
        this.particles.emit(
          this.at(
            well.position.x + x * r,
            well.position.y + lift,
            well.position.z + z * r,
          ),
          1,
          SPARK.inflow,
        );
      }
    });
  }

  private renderWolves(
    wolves: readonly Summon[],
    alpha: number,
    leapS: number,
  ): void {
    this.wolves.forEach((figure, index) => {
      const wolf = wolves.find((entry) => entry.index === index);
      if (!wolf) {
        figure.root.visible = false;
        return;
      }
      figure.update(wolf, alpha, this.dt, leapS);
      if (this.trickle >= 0.05 && wolf.speed > 3)
        this.particles.emit(
          this.at(
            figure.root.position.x,
            figure.root.position.y + 0.7,
            figure.root.position.z,
          ),
          2,
          SPARK.mist,
        );
    });
  }

  private renderAllies(
    allies: readonly Summon[],
    alpha: number,
    recoverS: number,
  ): void {
    this.resonants.forEach((figure, index) => {
      const ally = allies.find((entry) => entry.index === index);
      // Ujemny czas stanu = jeszcze nie wyszedł ze szczeliny.
      if (!ally || (ally.state === 'enter' && ally.stateS < 0)) {
        figure.root.visible = false;
        this.shown.delete(figure);
        return;
      }
      if (this.shown.get(figure) !== ally) {
        this.shown.set(figure, ally);
        figure.restart();
      }
      figure.update(ally, alpha, this.dt, recoverS);
      if (this.trickle >= 0.016 && ally.state === 'leap')
        this.particles.emit(
          this.at(
            figure.root.position.x,
            figure.root.position.y + 1,
            figure.root.position.z,
          ),
          2,
          SPARK.rush,
        );
    });
  }

  private renderRewind(power: TimeRewindPower | null): void {
    const samples = power?.trail ?? [];
    const ready =
      !!power &&
      !power.active &&
      power.cooldownRemaining <= 0 &&
      samples.length > 3;
    this.trailFade +=
      ((ready ? 1 : 0) - this.trailFade) * (1 - Math.exp(-this.dt * 7));
    const half = this.options.tuning.player.capsuleHeight / 2;
    const { trail } = this;
    trail.begin();
    if (samples.length > 1) {
      const step = Math.max(1, (samples.length - 1) / (TRAIL_POINTS - 1));
      for (let i = 0; i < samples.length - 1 + 1e-6; i += step) {
        const { position } =
          samples[Math.min(samples.length - 1, Math.round(i))]!;
        const near = Math.hypot(
          position.x - this.eye.x,
          position.z - this.eye.z,
        );
        // Przy samym graczu ślad gaśnie, żeby nie zasłaniał nóg.
        trail.add(
          position.x,
          position.y - half + 0.12,
          position.z,
          Math.min(1, Math.max(0, near - 0.7)),
        );
      }
    }
    trail.end(this.eye, 0.07, 0, this.trailFade * 0.55, this.time);
    const ghost = power?.ghost;
    if (!this.ghost) return;
    const away = ghost
      ? Math.hypot(ghost.position.x - this.eye.x, ghost.position.z - this.eye.z)
      : 0;
    const show = this.trailFade * Math.min(1, Math.max(0, (away - 1) / 1.2));
    const departed = power?.departed;
    if (departed) {
      const { x, y, z } = departed.position;
      this.ghost.set('uAlpha', 0.9);
      this.ghost.set('uEcho', 0.4);
      this.ghost.set('uForm', 1);
      this.ghost.set('uFlash', Math.max(0, 1 - departed.remainingS * 3));
      this.ghost.freeze({ x, y: y - half, z }, departed.yaw, 'dash', this.dt);
    } else if (ghost && show > 0.02) {
      const { x, y, z } = ghost.position;
      this.ghost.set('uAlpha', show * 0.62);
      this.ghost.set('uEcho', 1);
      this.ghost.set('uForm', 1);
      this.ghost.set('uFlash', 0);
      this.ghost.freeze({ x, y: y - half, z }, ghost.yaw, 'idle', this.dt);
    } else this.ghost.root.visible = false;
  }

  private renderReflection(power: PhaseStepPower | null): void {
    const strand = this.strands[STRANDS - 1]!;
    this.stepAge += this.dt;
    strand.end(
      this.eye,
      0.22 * (1 - this.stepAge / 0.4),
      1,
      Math.max(0, 1 - this.stepAge / 0.4),
      this.time,
    );
    if (!this.echo) return;
    const echo = power?.reflections[power.reflections.length - 1];
    if (!echo) {
      this.echo.root.visible = false;
      return;
    }
    const { x, y, z } = echo.position;
    this.echo.set('uAlpha', 1);
    this.echo.set('uEcho', 0.35);
    this.echo.set('uFlash', Math.max(0, 1 - echo.remainingS * 2.5));
    this.echo.freeze(
      { x, y: y - echo.height / 2, z },
      echo.yaw,
      'dash',
      this.dt,
    );
  }

  private renderLinks(power: SoulBindPower | null): void {
    const links = power?.links ?? [];
    const count = links.length;
    for (let i = 0; i < STRANDS - 1; i++) {
      const strand = this.strands[i]!;
      const a = links[i];
      // Dwóch wrogów łączy jedna nić, trzech i więcej zamyka krąg.
      const b =
        count === 2 ? links[i + 1] : links[(i + 1) % Math.max(1, count)];
      if (!a || !b || a === b) {
        strand.hide();
        continue;
      }
      strand.strand(a.position, b.position, 0.25, 1);
      const flash = Math.max(a.flash, b.flash);
      strand.end(
        this.eye,
        0.05 + flash * 0.07,
        1,
        0.75 + flash * 0.25,
        this.time,
      );
    }
    if (this.trickle >= 0.05)
      for (const link of links)
        this.particles.emit(link.position, 1, SPARK.bond);
  }

  private chargeSparks(power: StunPower): void {
    if (this.trickle < 0.05) return;
    power.charges.forEach(({ position }, index) => {
      const a = this.time * 9 + index;
      for (let i = 0; i < 2; i++)
        this.particles.emit(
          this.at(
            position.x + Math.cos(a + i * Math.PI) * 0.45,
            position.y + 0.75,
            position.z + Math.sin(a + i * Math.PI) * 0.45,
          ),
          1,
          SPARK.charge,
        );
    });
  }

  /** Leczenie: podwójna spirala drobin wznosi się wokół gracza. */
  private helix(camera: Camera | undefined): void {
    if (!camera || this.trickle < 0.05) return;
    for (let i = 0; i < 2; i++) {
      const a = this.time * 4.2 + i * Math.PI;
      SPARK.helix.color = i ? SPELL_COLOR.pale : SPELL_COLOR.hot;
      this.particles.emit(
        this.at(
          this.eye.x + Math.cos(a) * 0.95,
          this.eye.y - 1.05,
          this.eye.z + Math.sin(a) * 0.95,
        ),
        1,
        SPARK.helix,
      );
    }
  }

  private renderArmor(
    power: SpectralArmorPower | null,
    camera: Camera | undefined,
    flash: number,
  ): void {
    const active = !!power?.active;
    this.armorAge = active ? this.armorAge + this.dt : 0;
    this.armor +=
      ((active ? 1 : 0) - this.armor) * (1 - Math.exp(-this.dt * 11));
    this.armorBreak = Math.max(0, this.armorBreak - this.dt * 1.8);
    const amount = Math.max(this.armor, this.armorBreak);
    this.plates.visible =
      amount > 0.02 && !!camera && 'isPerspectiveCamera' in camera;
    if (!this.plates.visible) return;
    const lens = camera as PerspectiveCamera;
    this.plates.position.setFromMatrixPosition(lens.matrixWorld);
    this.plates.quaternion.setFromRotationMatrix(lens.matrixWorld);
    const depth = 0.7;
    const h = Math.tan((lens.fov * Math.PI) / 360) * depth;
    const w = h * lens.aspect;
    const burst = this.armorBreak > 0 ? 1 - this.armorBreak : 0;
    for (let i = 0; i < PLATES; i++) {
      // Łuk po bokach i na dole kadru; środek zostaje wolny dla celownika.
      const left = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2) / (PLATES / 2 - 1);
      const a = -0.62 + row * 1.55;
      const settle = Math.min(1, Math.max(0, this.armor * 1.6 - row * 0.5));
      const out = 1 + (1 - settle) * 0.35 + burst * 0.6;
      const float = Math.sin(this.time * 1.7 + i * 1.9) * 0.006;
      this.o.position.set(
        left * Math.cos(a * 0.9) * w * 0.985 * out,
        -Math.sin(a) * h * 0.98 * out + float,
        -depth,
      );
      // Płyty zwrócone do oka, lekko odchylone na zewnątrz.
      this.o.rotation.set(
        this.o.position.y * 0.55,
        -left * 0.62,
        left * (0.1 + row * 0.35) + burst * left * 2,
      );
      this.o.scale.setScalar(
        h * (0.125 + ((i * 5) % 3) * 0.03) * (0.6 + settle * 0.4),
      );
      this.o.updateMatrix();
      this.plates.setMatrixAt(i, this.o.matrix);
    }
    this.plates.count = PLATES;
    this.plates.instanceMatrix.needsUpdate = true;
    const u = this.plate.uniforms;
    u.uTime!.value = this.time;
    // Ostatnia sekunda miga: pancerz zaraz zniknie.
    const ending =
      active && power.remaining < 1 && Math.sin(this.time * 22) < 0 ? 0.45 : 1;
    // Po założeniu płyty bledną; trafienie znów je rozjaśnia.
    const calm = 1 - 0.6 * Math.min(1, Math.max(0, this.armorAge - 0.6) / 0.6);
    u.uAmount!.value =
      Math.min(1, amount) *
      Math.max(calm, Math.min(1, (power?.flash ?? 0) + this.armorBreak)) *
      ending *
      (this.armorBreak > 0 ? this.armorBreak : 1);
    u.uFlash!.value =
      Math.min(1, (power?.flash ?? 0) + this.armorBreak) * flash;
  }

  private renderVeil(camera: Camera | undefined, flash: number): void {
    this.veilAge += this.dt;
    const k = this.veilAge / this.veilLife;
    this.veil.visible = k < 1 && !!camera;
    if (!this.veil.visible) return;
    const u = this.veil.material.uniforms;
    const swell = Math.sin(Math.min(1, k) * Math.PI) ** 0.7;
    u.uLook!.value = this.veilLook;
    u.uAmount!.value = this.veilPeak * swell * (flash < 1 ? 0.4 : 1);
    u.uTime!.value = this.time;
    u.uMotion!.value = this.calm ? 0 : 1;
    if (camera && 'aspect' in camera) u.uAspect!.value = camera.aspect;
  }

  /** Nowy etap, śmierć, odrodzenie: gasi wszystko, co jeszcze leci. */
  clear(): void {
    for (const slot of [...this.shells, ...this.rings]) slot.age = slot.life;
    for (const rift of this.rifts) rift.age = rift.life;
    this.particles.clear();
    for (const puff of this.puffs) puff.age = puff.life;
    this.veilAge = this.veilLife;
    this.armor = this.armorBreak = this.trailFade = 0;
    this.stepAge = 1;
    if (this.warm.active) this.warm.show(this.root);
  }

  dispose(): void {
    this.disposed = true;
    for (const off of this.off.splice(0)) off();
    for (const figure of [
      ...this.wolves,
      ...this.resonants,
      this.ghost,
      this.echo,
    ])
      figure?.dispose();
    this.particles.dispose();
    this.trail.dispose();
    for (const strand of this.strands) strand.dispose();
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    this.root.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      geometries.add(node.geometry as BufferGeometry);
      materials.add(node.material as Material);
      if (node instanceof InstancedMesh) node.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}

function oldest(slots: readonly Slot[]): Slot {
  return slots.reduce((a, b) =>
    a.life - a.age - a.delay <= b.life - b.age - b.delay ? a : b,
  );
}

function normal(dir: Vec3): Vec3 {
  const length = Math.hypot(dir.x, dir.y, dir.z) || 1;
  return { x: dir.x / length, y: dir.y / length, z: dir.z / length };
}
