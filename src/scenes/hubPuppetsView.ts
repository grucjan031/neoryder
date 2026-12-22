import { Color, Group, MathUtils, Mesh, MeshStandardMaterial } from 'three';
import type { Material } from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import type { HubPuppets, PuppetId } from '../world/hubPuppets';

/** Scena teatrzyku `kz_puppets` względem środka pola wskazania: deski i linia, na której stoją lalki. */
export const PUPPET_STAGE = { y: -0.46, z: 0.02 };
/** Leżąca lalka spoczywa na boku, więc unosi się o połowę szerokości. */
const LYING_LIFT_M = 0.05;

/** Kukiełki na scenie teatrzyku. Lalki stoją zawsze, a ruszają się tylko w czasie sztuki. */
export class HubPuppetsView {
  readonly root = new Group();
  private readonly dolls = new Map<PuppetId, Group>();

  private readonly lit: MeshStandardMaterial[] = [];
  private light: number;

  constructor(
    private readonly sim: HubPuppets,
    private readonly t: Tuning['hub'],
  ) {
    this.light = t.puppetIdleLight;
    this.root.name = 'hub-puppets';
    const { x, y, z } = sim.stage;
    this.root.position.set(x, y + PUPPET_STAGE.y, z + PUPPET_STAGE.z);
    for (const { who } of sim.play.cast) {
      const doll = new Group();
      doll.name = `puppet-${who}`;
      doll.rotation.order = 'ZYX';
      this.dolls.set(who, doll);
      this.root.add(doll);
    }
    this.update(1, 0);
  }

  async load(): Promise<void> {
    await Promise.all(
      [...this.dolls].map(async ([who, doll]) => {
        const model = await cloneCityModel(`kz_puppet_${who}`);
        if (!model) return;
        model.traverse((node) => {
          if (node instanceof Mesh)
            node.material = this.stageLit(node.material);
        });
        doll.add(model);
      }),
    );
    this.setLight(this.light);
  }

  /** Własna kopia materiału: rampa oświetla tylko lalki, a nie pół antresoli. */
  private stageLit(source: Material | Material[]): Material | Material[] {
    if (Array.isArray(source))
      return source.map((m) => this.stageLit(m) as Material);
    if (!(source instanceof MeshStandardMaterial)) return source;
    const copy = source.clone();
    copy.onBeforeCompile = source.onBeforeCompile.bind(source);
    copy.customProgramCacheKey = source.customProgramCacheKey.bind(source);
    copy.emissive = new Color(source.color);
    copy.emissiveMap = source.map;
    this.lit.push(copy);
    return copy;
  }

  private setLight(value: number): void {
    this.light = value;
    for (const material of this.lit) material.emissiveIntensity = value;
  }

  update(alpha: number, dt: number): void {
    const goal = this.sim.playing
      ? this.t.puppetPlayLight
      : this.t.puppetIdleLight;
    if (this.light !== goal)
      this.setLight(
        Math.abs(goal - this.light) < 0.005
          ? goal
          : MathUtils.damp(this.light, goal, this.t.puppetLightRate, dt),
      );
    for (const [who, doll] of this.dolls) {
      const pose = this.sim.pose(who, alpha);
      doll.position.set(
        pose.x,
        pose.y + Math.abs(Math.sin(pose.tilt)) * LYING_LIFT_M,
        0,
      );
      doll.rotation.set(pose.bow, pose.turn, pose.tilt);
    }
  }

  dispose(): void {
    for (const material of this.lit) material.dispose();
  }
}
