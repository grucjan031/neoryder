import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import type { DamageInfo, DamageSystem } from '../../src/combat/damage';
import type { Health } from '../../src/combat/damage/health';
import type { HeldItem } from '../../src/combat/heldItem';
import type { PlasmaBlade } from '../../src/combat/melee/plasmaBlade';
import type { PlayerEnergy } from '../../src/combat/powers/energy';
import type { PowerBase } from '../../src/combat/powers/power';
import type { PowerSlots } from '../../src/combat/powers/slots';
import type { StatusSystem } from '../../src/combat/status';
import type { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import type { Weapon } from '../../src/combat/weapons/weapon';
import type { EntityId, GameEvents } from '../../src/core/events';
import { EventBus } from '../../src/core/events';
import type { Action, InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import type { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import type { EnemyManager } from '../../src/enemies/manager';
import type { PlayerController } from '../../src/player/playerController';
import type { PerkId } from '../../src/progression/talentSchema';
import { perkParams } from '../../src/progression/talentSchema';
import { PerkTest } from '../../src/scenes/perkTest';
import type { ScenePerks } from '../../src/scenes/scenePerks';
import { CommandRegistry } from '../../src/ui/debugCommands';

/** Wnętrze sceny potrzebne testom efektów. */
interface Inside {
  damage: DamageSystem;
  statuses: StatusSystem;
  health: Health;
  energy: PlayerEnergy;
  powers: PowerSlots;
  weapons: Weapon[];
  blade: PlasmaBlade;
  heldItem: HeldItem;
  player: PlayerController;
  playerStats: Stats;
  projectiles: ProjectileSystem;
  manager: EnemyManager;
  perks: ScenePerks;
  playerId: EntityId;
}

const none = new Set<Action>();
export const idle: InputSnapshot = {
  held: none,
  pressed: none,
  released: none,
  lookDelta: { x: 0, y: 0 },
};
export const press = (...actions: Action[]): InputSnapshot => ({
  ...idle,
  held: new Set(actions),
  pressed: new Set(actions),
});
export const hold = (...actions: Action[]): InputSnapshot => ({
  ...idle,
  held: new Set(actions),
});

export interface PerkRig extends Inside {
  scene: PerkTest;
  bus: EventBus;
  commands: CommandRegistry;
  /** Zdarzenia `perk_triggered` tego perka. */
  fired(perk: PerkId): GameEvents['perk_triggered'][];
  hits: GameEvents['damage_dealt'][];
  effects: GameEvents['perk_effect'][];
  run(seconds: number, input?: InputSnapshot): void;
  step(input?: InputSnapshot, dt?: number): void;
  spawn(kind: string, x: number, z: number, hp?: number): EntityId;
  hp(id: EntityId): number;
  at(id: EntityId): Vec3;
  /** Trafienie gracza prosto w `DamageSystem`. */
  hit(id: EntityId, info: Partial<DamageInfo> & { amount: number }): void;
  spell(id: EntityId, amount: number, extra?: Partial<DamageInfo>): void;
  gun(id: EntityId, amount: number, extra?: Partial<DamageInfo>): void;
  cut(id: EntityId, amount: number, extra?: Partial<DamageInfo>): void;
  /** Kończy odnowienia spelli. */
  ready(): void;
  dispose(): void;
}

export const DUMMY_HP = 225;
export const numbers = perkParams;

/** Prawdziwy pokój walki z podanymi perkami; wrogowie nie atakują, energia nie wraca sama. */
export async function perkRig(
  perks: readonly PerkId[],
  extra: Record<string, string> = {},
): Promise<PerkRig> {
  const scene = new PerkTest(
    new URLSearchParams({ perk: perks.join(','), foes: 'none', ...extra }),
    false,
  );
  const bus = new EventBus();
  const commands = new CommandRegistry();
  await scene.init(
    {
      bus,
      commands,
      rng: new Rng('perk-rig'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
      camera: new PerspectiveCamera(),
    },
    new ThreeScene(),
  );
  commands.execute('perk free');
  const inside = scene as unknown as Inside;
  inside.playerStats.add({
    stat: 'energyRegen',
    type: 'mult',
    value: 0,
    source: 'test',
  });
  const hits: GameEvents['damage_dealt'][] = [];
  const effects: GameEvents['perk_effect'][] = [];
  const triggered: GameEvents['perk_triggered'][] = [];
  bus.on('damage_dealt', (event) => {
    if (event.target !== inside.playerId) hits.push(event);
  });
  bus.on('perk_effect', (event) => effects.push(event));
  bus.on('perk_triggered', (event) => triggered.push(event));
  const step = (input = idle, dt = SIM_DT) => scene.step(dt, input);
  const hit: PerkRig['hit'] = (id, info) =>
    void inside.damage.deal(id, {
      source: inside.playerId,
      tags: [],
      point: rig.at(id),
      ...info,
    });
  const rig: PerkRig = Object.assign(Object.create(scene) as Inside, {
    scene,
    bus,
    commands,
    hits,
    effects,
    fired: (perk: PerkId) => triggered.filter((event) => event.perk === perk),
    step,
    run(seconds: number, input = idle) {
      for (let t = 0; t < seconds - 1e-6; t += SIM_DT)
        step(t === 0 ? input : { ...idle, held: input.held });
    },
    spawn(kind: string, x: number, z: number, hp?: number) {
      // Manekin: zwykły strzelec z większym zdrowiem, bez bloku i pancerza.
      const dummy = kind === 'dummy';
      const id = scene.spawnEncounterEnemy(
        dummy ? 'gunner' : kind,
        { x, y: 0, z },
        dummy
          ? [
              {
                stat: 'maxHealth',
                type: 'mult',
                value: DUMMY_HP / 45,
                source: 'test',
              },
            ]
          : [],
      );
      // Hurtboxy trafiają do zapytań fizyki dopiero po kroku świata.
      step();
      if (id === null) throw new Error(`Nie udało się postawić: ${kind}`);
      if (hp !== undefined) inside.damage.health(id)!.set(hp);
      return id;
    },
    hp: (id: EntityId) => inside.damage.health(id)?.current ?? 0,
    at(id: EntityId) {
      let position: Vec3 = { x: 0, y: 0, z: 0 };
      inside.manager.forEach((enemy) => {
        if (enemy.id === id)
          position = {
            ...enemy.current.position,
            y: enemy.current.position.y + (enemy.definition.body?.centerY ?? 0),
          };
      });
      return position;
    },
    hit,
    spell: (id: EntityId, amount: number, extra = {}) =>
      hit(id, { amount, powerId: 'push', tags: ['#power'], ...extra }),
    gun: (id: EntityId, amount: number, extra = {}) =>
      hit(id, { amount, weaponId: 'pistol', tags: ['#gun'], ...extra }),
    cut: (id: EntityId, amount: number, extra = {}) =>
      hit(id, { amount, tags: ['#melee', '#bladeCut'], ...extra }),
    ready() {
      for (const power of inside.powers.all)
        (power as PowerBase).reduceCooldown(Infinity);
    },
    dispose: () => scene.dispose(),
  });
  return rig;
}
