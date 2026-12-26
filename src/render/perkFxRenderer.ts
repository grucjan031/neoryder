import {
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type { ShaderMaterial } from 'three';
import type { EntityId, EventBus, GameEvents } from '../core/events';
import type { TreeId } from '../core/metaTypes';
import { Rng } from '../core/rng';
import { talentIndex } from '../progression/talentSchema';
import type { PerkId } from '../progression/talentSchema';
import type { FxDensity } from './spells/fxDensity';
import { floorMaterial, LOOK, shellMaterial } from './spells/spellMaterials';
import { SpellRibbon } from './spells/spellRibbon';

const ARCS = 6;
const BURSTS = 5;
const RINGS = 3;
const ARC_PERKS: readonly PerkId[] = ['resSplit', 'gunArcRelay'];
const BURST_PERKS: readonly PerkId[] = [
  'resSoulBurst',
  'gunChainReaction',
  'gunSparkArsenal',
  'melUndying',
];
const RING_PERKS: readonly PerkId[] = ['melQuake'];
const ARC_POINTS = 9;
const ARC_LIFE_S = 0.22;
const BURST_LIFE_S = 0.4;
const FLICKER_S = 0.045;

/** Barwy zakładek; cyan należy do gracza, magenta do Rezonansu. */
const COLORS: Record<TreeId, { hot: Color; pale: Color }> = {
  resonance: { hot: new Color('#ff2bd6'), pale: new Color('#ffe1f8') },
  gunner: { hot: new Color('#ff9a2e'), pale: new Color('#fff0cf') },
  blade: { hot: new Color('#00cfff'), pale: new Color('#e2fbff') },
};

interface Arc {
  ribbon: SpellRibbon;
  from: Vector3;
  to: Vector3;
  leftS: number;
  flickerS: number;
}

interface Wave {
  mesh: Mesh<SphereGeometry | PlaneGeometry, ShaderMaterial>;
  leftS: number;
  lifeS: number;
  radiusM: number;
}

function tint(material: ShaderMaterial, tree: TreeId): void {
  material.uniforms.uHot = { value: COLORS[tree].hot };
  material.uniforms.uPale = { value: COLORS[tree].pale };
  material.uniformsNeedUpdate = true;
}

/** Łuki, wybuchy i fale perków talentów (kosmetyka) ze zdarzenia `perk_effect`. */
export class PerkFxRenderer {
  readonly root = new Group();
  private readonly arcs: Arc[] = [];
  private readonly bursts: Wave[] = [];
  private readonly rings: Wave[] = [];
  private readonly rng = new Rng('perk-fx');
  private readonly eye = new Vector3();
  private readonly side = new Vector3();
  private readonly along = new Vector3();
  private readonly off: () => void;
  private timeS = 0;

  constructor(bus: EventBus, owner: EntityId) {
    this.root.name = 'perk-fx';
    this.off = bus.on('perk_effect', (event) => {
      if (event.user === owner) this.spawn(event);
    });
  }

  /** Buduje tylko pule, których potrzebują posiadane perki, zanim zacznie się walka. */
  prepare(owned: (id: string) => boolean): void {
    const needs = (ids: readonly PerkId[]) => ids.some(owned);
    if (!this.arcs.length && needs(ARC_PERKS))
      for (let i = 0; i < ARCS; i++) {
        const ribbon = new SpellRibbon(ARC_POINTS);
        this.root.add(ribbon.mesh);
        this.arcs.push({
          ribbon,
          from: new Vector3(),
          to: new Vector3(),
          leftS: 0,
          flickerS: 0,
        });
      }
    if (!this.bursts.length && needs(BURST_PERKS)) {
      const sphere = new SphereGeometry(1, 24, 14);
      for (let i = 0; i < BURSTS; i++)
        this.bursts.push(this.wave(sphere, shellMaterial()));
    }
    if (!this.rings.length && needs(RING_PERKS)) {
      const plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
      for (let i = 0; i < RINGS; i++)
        this.rings.push(this.wave(plane, floorMaterial()));
    }
  }

  private wave(
    geometry: SphereGeometry | PlaneGeometry,
    material: ShaderMaterial,
  ): Wave {
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;
    mesh.renderOrder = 3;
    mesh.userData.noOutline = true;
    mesh.userData.vfxPool = true;
    this.root.add(mesh);
    return { mesh, leftS: 0, lifeS: 1, radiusM: 1 };
  }

  /** Liczba widocznych efektów (testy). */
  get active(): number {
    return [...this.arcs, ...this.bursts, ...this.rings].filter(
      ({ leftS }) => leftS > 0,
    ).length;
  }

  private spawn(event: GameEvents['perk_effect']): void {
    const tree = talentIndex.get(event.perk)?.tree.tree;
    if (!tree) return;
    if (event.kind === 'arc') {
      if (!event.from || !this.arcs.length) return;
      const arc = this.arcs.reduce((a, b) => (b.leftS < a.leftS ? b : a));
      tint(arc.ribbon.mesh.material, tree);
      arc.from.copy(event.from);
      arc.to.copy(event.point);
      arc.leftS = ARC_LIFE_S;
      arc.flickerS = 0;
      return;
    }
    const pool = event.kind === 'ring' ? this.rings : this.bursts;
    if (!pool.length) return;
    const wave = pool.reduce((a, b) => (b.leftS < a.leftS ? b : a));
    tint(wave.mesh.material, tree);
    wave.mesh.position.copy(event.point);
    if (event.kind === 'ring') wave.mesh.position.y += 0.06;
    wave.mesh.material.uniforms.uLook!.value =
      event.kind === 'ring' ? LOOK.electric : LOOK.smooth;
    wave.radiusM = event.radiusM ?? 1;
    wave.leftS = wave.lifeS = event.durationS ?? BURST_LIFE_S;
  }

  advance(dt: number, eye?: Vector3, density?: FxDensity): void {
    if (!(dt >= 0)) return;
    this.timeS += dt;
    if (eye) this.eye.copy(eye);
    for (const arc of this.arcs) {
      if (arc.leftS <= 0) continue;
      arc.leftS -= dt;
      if (arc.leftS <= 0) {
        arc.ribbon.hide();
        continue;
      }
      arc.flickerS -= dt;
      if (arc.flickerS <= 0) {
        arc.flickerS = FLICKER_S;
        this.zigzag(arc);
      }
      const fade = arc.leftS / ARC_LIFE_S;
      arc.ribbon.end(this.eye, 0.09, 1, fade, this.timeS);
    }
    for (const wave of [...this.bursts, ...this.rings]) {
      if (wave.leftS <= 0) continue;
      wave.leftS -= dt;
      wave.mesh.visible = wave.leftS > 0;
      if (!wave.mesh.visible) continue;
      const progress = 1 - wave.leftS / wave.lifeS;
      wave.mesh.scale.setScalar(
        wave.radiusM * Math.max(0.05, 1 - (1 - progress) ** 2),
      );
      const { uniforms } = wave.mesh.material;
      uniforms.uTime!.value = this.timeS;
      uniforms.uProgress!.value = progress;
      const opacity = (1 - progress) * 0.85;
      uniforms.uOpacity!.value =
        density && this.bursts.includes(wave)
          ? opacity *
            density.sphere(wave.mesh.position, wave.mesh.scale.x, opacity)
          : opacity;
      if (uniforms.uRadius) uniforms.uRadius.value = wave.radiusM;
    }
  }

  private zigzag({ ribbon, from, to }: Arc): void {
    this.along.subVectors(to, from);
    const jitter = Math.min(0.28, this.along.length() * 0.08);
    this.side.set(-this.along.z, 0, this.along.x);
    if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0);
    this.side.normalize();
    ribbon.begin();
    for (let i = 0; i < ARC_POINTS; i++) {
      const k = i / (ARC_POINTS - 1);
      const sway = Math.sin(k * Math.PI) * jitter;
      const a = this.rng.float(-sway, sway);
      ribbon.add(
        from.x + this.along.x * k + this.side.x * a,
        from.y + this.along.y * k + this.rng.float(-sway, sway),
        from.z + this.along.z * k + this.side.z * a,
        1,
      );
    }
  }

  dispose(): void {
    this.off();
    for (const { ribbon } of this.arcs) ribbon.dispose();
    this.bursts[0]?.mesh.geometry.dispose();
    this.rings[0]?.mesh.geometry.dispose();
    for (const { mesh } of [...this.bursts, ...this.rings])
      mesh.material.dispose();
    this.root.removeFromParent();
  }
}
