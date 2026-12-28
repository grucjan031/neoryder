import type { EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { applyBoons } from '../world/runEventSchema';
import { Stats } from '../core/stats';
import { tuning } from '../core/tuning';
import playerData from '../data/scenes/roomPlayer.json';
import type { RunManager } from '../world/run';
import type { SectorDefinition } from '../world/sectorSchema';
import {
  ImplantSystem,
  implantDefinitions,
  type ImplantDefinition,
} from './implants';
import { resolveGear } from './gear';
import { resolveTalents } from './talents';
import { offerReward } from './rewards';
import { moduleDefinitions } from './moduleSchema';
import { stockShop, type ShopItem } from './shop';
import { upgradeOptions } from './rest';

/** Operacje ekonomii poza pokojem, bez DOM i stanu renderu. */
export class RunEconomy {
  private rewardNode: string | null = null;
  private shopNode: string | null = null;
  private rewards: string[] = [];
  private stock: ShopItem[] = [];
  constructor(
    private readonly run: RunManager,
    private readonly bus: EventBus,
    readonly sector: SectorDefinition,
    readonly definitions: ReadonlyMap<
      string,
      ImplantDefinition
    > = implantDefinitions,
    private readonly isModuleUnlocked: (id: string) => boolean = () => false,
  ) {}

  private build() {
    const stats = new Stats({ maxHealth: playerData.maxHealth });
    const { talents, gear, boons, implants } = this.run.state;
    for (const modifier of [
      ...resolveTalents(talents).modifiers,
      ...resolveGear(gear ?? []).modifiers,
    ])
      stats.add(modifier);
    applyBoons(stats, boons);
    const run = this.run;
    const system = new ImplantSystem({
      stats,
      definitions: this.definitions,
      health: {
        get current() {
          return run.state.hp;
        },
        set: (hp) => run.setHp(hp),
      },
    });
    system.set(implants, { adjustHealth: false });
    return { system, stats };
  }
  maxHealth(): number {
    return this.build().stats.get('maxHealth');
  }
  /** Ile zdrowia faktycznie przybędzie po leczeniu w sklepie albo na odpoczynku. */
  healAmount(): number | undefined {
    const { economy } = this.sector;
    const { screen } = this.run;
    if (!economy || (screen !== 'shop' && screen !== 'rest')) return undefined;
    const max = this.maxHealth();
    const share =
      screen === 'shop' ? economy.shopHealFraction : economy.restHealFraction;
    const raw = Math.max(0, Math.min(max * share, max - this.run.state.hp));
    return raw <= 1e-6 ? 0 : Math.ceil(raw - 1e-9);
  }
  offerReward(): readonly string[] {
    if (this.run.screen !== 'reward') return [];
    if (this.rewardNode !== this.run.state.currentNodeId) {
      this.rewardNode = this.run.state.currentNodeId;
      this.rewards = offerReward(
        this.run.state,
        this.run.currentNode!.type,
        new Rng(this.run.state.seed),
        this.sector,
        this.definitions,
        this.bus,
        this.run.rarityUp,
      );
    }
    return [...this.rewards];
  }
  stockShop(): readonly ShopItem[] {
    if (this.run.screen !== 'shop') return [];
    if (this.shopNode !== this.run.state.currentNodeId) {
      this.shopNode = this.run.state.currentNodeId;
      this.stock = stockShop(
        this.run.state,
        new Rng(this.run.state.seed),
        this.sector,
        this.definitions,
      );
    }
    return this.stock.map((item) => ({ ...item }));
  }
  addBoon(id: string): boolean {
    const { stats, system } = this.build();
    if (!this.run.addBoon(id)) return false;
    system.adjustForModifiers(() => applyBoons(stats, this.run.state.boons));
    return true;
  }
  loseImplant(id: string): boolean {
    return this.build().system.remove(id) && this.run.removeImplant(id);
  }
  upgrade(id: string, source: 'upgrade' | 'event'): boolean {
    if (!this.upgradeOptions().includes(id)) return false;
    return this.acquire(this.definitions.get(id)!.upgradesTo!, source, id);
  }
  acquire(
    id: string,
    source: 'reward' | 'shop' | 'event' | 'upgrade',
    from?: string,
  ): boolean {
    const { system } = this.build();
    if (from) {
      if (!system.upgrade(from) || !this.run.upgradeImplant(from, id))
        return false;
    } else if (!system.add(id, source) || !this.run.addImplant(id))
      return false;
    this.bus.emit('implant_acquired', {
      id,
      rarity: this.definitions.get(id)!.rarity,
      source,
    });
    return true;
  }
  addDebugImplant(id: string): boolean {
    return (
      this.run.active && this.definitions.has(id) && this.acquire(id, 'reward')
    );
  }
  offerModules(): string[] {
    if (this.run.screen !== 'reward' || this.run.currentNode?.type !== 'elite')
      return [];
    const state = this.run.state;
    const pool = [...moduleDefinitions.keys()]
      .sort()
      .filter(
        (id) => !state.foundModules?.includes(id) && !this.isModuleUnlocked(id),
      );
    return new Rng(state.seed)
      .fork(`module:${state.currentNodeId}`)
      .shuffle(pool)
      .slice(0, Math.max(0, tuning.run.eliteModuleOfferSize));
  }
  chooseReward(id?: string, moduleId?: string): boolean {
    if (this.run.screen !== 'reward') return false;
    if (moduleId !== undefined && !this.offerModules().includes(moduleId))
      return false;
    const options = this.offerReward();
    if (!options.length)
      this.run.addCredits(this.sector.economy?.puzzleCredits ?? 0);
    else if (!id || !options.includes(id) || !this.acquire(id, 'reward'))
      return false;
    if (moduleId !== undefined) this.run.addFoundModule(moduleId);
    return this.run.completeReward();
  }
  buy(id: string): boolean {
    if (this.run.screen !== 'shop' || !this.sector.economy) return false;
    const economy = this.sector.economy;
    const item = this.stockShop().find((item) => item.id === id);
    const heal = id === 'heal';
    if (!heal && (!item || this.run.state.implants.includes(id))) return false;
    if (heal && this.run.state.hp >= this.maxHealth()) return false;
    const price = heal ? economy.shopHealPrice : item!.price;
    if (price > 0 && !this.run.spendCredits(price)) return false;
    if (heal)
      this.run.heal(
        this.maxHealth() * economy.shopHealFraction,
        this.maxHealth(),
      );
    else {
      this.acquire(id, 'shop');
      this.stock = this.stock.filter((entry) => entry.id !== id);
    }
    this.bus.emit('shop_purchase', {
      item: id,
      kind: heal ? 'heal' : 'implant',
      price,
    });
    return true;
  }
  upgradeOptions(): string[] {
    return upgradeOptions(this.run.state, this.definitions);
  }
  rest(choice: 'heal' | 'upgrade', id?: string): boolean {
    if (this.run.screen !== 'rest' || !this.sector.economy) return false;
    if (choice === 'heal')
      this.run.heal(
        this.maxHealth() * this.sector.economy.restHealFraction,
        this.maxHealth(),
      );
    else if (!id || !this.upgrade(id, 'upgrade')) return false;
    this.bus.emit('rest_used', {
      choice,
      implant: choice === 'upgrade' ? id! : null,
    });
    return this.run.leaveRest();
  }
}
