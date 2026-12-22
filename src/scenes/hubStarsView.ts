import {
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { getPowerLevel } from '../render/powerLevel';
import { hubStars, vaultPoint } from '../world/hubStars';

const DUST_COLORS = ['#fff1d6', '#ffae1a', '#3d7bff', '#fff1d6', '#8a5cff'];
/** Zgaszona żarówka i przewód bez prądu. */
const DEAD = new Color('#26304f');
const DEAD_WIRE = new Color('#141b33');
const UP = new Vector3(0, 1, 0);

interface Bulb {
  color: Color;
  level: number;
  phase: number;
  rate: number;
  depth: number;
}

/**
 * Niebo z żarówek pod sklepieniem hali: drobne światełka zawsze, trzy gwiazdozbiory według kampanii.
 * Trzy wywołania rysowania niezależnie od liczby żarówek; bez świateł sceny.
 */
export class HubStarsView {
  readonly root = new Group();
  private readonly bulbs: Bulb[] = [];
  private readonly lamps: InstancedMesh;
  private readonly wires: InstancedMesh;
  private readonly material = new MeshBasicMaterial({ toneMapped: false });
  private readonly wireMaterial = new MeshBasicMaterial({ toneMapped: false });
  private readonly wireColors: Color[] = [];
  private readonly tint = new Color();
  private time = 0;
  private lastPower = -1;

  constructor(completed: ReadonlySet<string>, rng: Rng, t: Tuning['hub']) {
    this.root.name = 'hub-stars';
    this.material.userData.bloom = true;
    this.wireMaterial.userData.bloom = true;
    const { stars, wires } = hubStars(completed, t.starInset);
    const all = stars.length > 0 && stars.every(({ lit }) => lit);
    this.lamps = new InstancedMesh(
      new IcosahedronGeometry(1, 1),
      this.material,
      stars.length + t.starDustCount,
    );
    const matrix = new Matrix4();
    const place = (
      at: { x: number; y: number; z: number },
      size: number,
      bulb: Bulb,
    ): void => {
      matrix.makeScale(size, size, size).setPosition(at.x, at.y, at.z);
      this.lamps.setMatrixAt(this.bulbs.length, matrix);
      this.bulbs.push(bulb);
    };
    for (const star of stars)
      place(star, t.starRadiusM * (star.newest ? 1.5 : star.lit ? 1 : 0.7), {
        color: star.lit ? new Color(star.color) : DEAD,
        level: 1,
        phase: rng.float(0, Math.PI * 2),
        rate: star.newest ? t.starNewestRate : rng.float(0.5, 1.1),
        depth: star.lit ? (star.newest ? 0.55 : 0.12) : 0,
      });
    for (let i = 0; i < t.starDustCount; i++) {
      // Pierwiastek zagęszcza światełka ku szczytowi kolebki.
      const side = rng.next() < 0.5 ? -1 : 1;
      const z = side * 9.5 * rng.next() ** 1.4;
      const x = rng.float(-26, 27);
      place(
        vaultPoint(x, z, rng.float(0.05, t.starInset)),
        t.starDustRadiusM * rng.float(0.6, 1.4),
        {
          color: new Color(DUST_COLORS[i % DUST_COLORS.length]!),
          level: rng.float(0.45, 1) * (all ? t.starAllBoost : 1),
          phase: rng.float(0, Math.PI * 2),
          rate: rng.float(0.4, 2.2),
          depth: rng.float(0.1, 0.6),
        },
      );
    }
    this.wires = new InstancedMesh(
      new CylinderGeometry(1, 1, 1, 5, 1, true),
      this.wireMaterial,
      wires.length,
    );
    const [from, to, along] = [new Vector3(), new Vector3(), new Vector3()];
    const turn = new Quaternion();
    wires.forEach(({ from: a, to: b, lit }, i) => {
      from.copy(stars[a]!);
      to.copy(stars[b]!);
      along.subVectors(to, from);
      const length = along.length();
      turn.setFromUnitVectors(UP, along.normalize());
      matrix.compose(
        from.add(to).multiplyScalar(0.5),
        turn,
        along.set(t.starWireM, length, t.starWireM),
      );
      this.wires.setMatrixAt(i, matrix);
      this.wireColors.push(
        lit
          ? new Color(stars[a]!.color).multiplyScalar(t.starWireLevel)
          : DEAD_WIRE,
      );
    });
    for (const mesh of [this.lamps, this.wires]) {
      mesh.userData.noOutline = true;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
    this.update(0);
  }

  /** Migotanie; spadek napięcia na stacji przygasza także niebo. */
  update(dt: number): void {
    this.time += dt;
    const power = getPowerLevel();
    this.bulbs.forEach(({ color, level, phase, rate, depth }, i) => {
      const wave = 0.5 + 0.5 * Math.sin(this.time * rate * Math.PI + phase);
      this.lamps.setColorAt(
        i,
        this.tint
          .copy(color)
          .multiplyScalar(depth ? power * level * (1 - depth * wave) : 1),
      );
    });
    this.lamps.instanceColor!.needsUpdate = true;
    if (power === this.lastPower) return;
    this.lastPower = power;
    this.wireColors.forEach((color, i) =>
      this.wires.setColorAt(
        i,
        this.tint.copy(color).multiplyScalar(color === DEAD_WIRE ? 1 : power),
      ),
    );
    if (this.wires.instanceColor) this.wires.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.lamps, this.wires]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
    this.wireMaterial.dispose();
  }
}
