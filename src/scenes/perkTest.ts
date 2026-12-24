import { HemisphereLight } from 'three';
import type { Scene as ThreeScene } from 'three';
import type { GameContext } from '../core/context';
import type { InputSnapshot } from '../core/input';
import labels from '../data/ui/perkTest.pl.json';
import { implantDefinitions } from '../progression/implants';
import { powerDefinitions } from '../combat/powers/registry';
import { talentIndex, talentTrees } from '../progression/talentSchema';
import { describeTalent, resolveTalents } from '../progression/talents';
import { loadRoom } from '../world/roomSchema';
import { roomTestRun } from './roomTest';
import { RoomScene } from './roomScene';
import { fill, FOES, trialHall, type Foes } from './spellTest';

const PERKS = [...talentIndex.keys()];
/** Zestaw, na którym widać perki wszystkich trzech zakładek. */
const LOADOUT = {
  weapons: ['pistol', 'rifle'],
  powers: ['push', 'chain', 'fireball'],
};

/** Id perka, ścieżki, zakładki albo `all` → lista perków. */
function resolve(name: string): string[] {
  if (name === 'all') return PERKS;
  if (talentIndex.has(name)) return [name];
  for (const tree of talentTrees.values()) {
    if (tree.tree === name)
      return tree.paths.flatMap(({ perks }) => perks.map(({ id }) => id));
    const path = tree.paths.find(({ id }) => id === name);
    if (path) return path.perks.map(({ id }) => id);
  }
  return [];
}

/** Trzeci slot spella otwiera perk z zasadą `thirdPower`, jak w warsztacie. */
const slotsFor = (ids: readonly string[]): number =>
  resolveTalents(ids).perks.includes('thirdPower') ? 3 : 2;

/** Sala prób perków: każdy perk włączany na żywo, na manekinach, żywych wrogach i bossie. */
export class PerkTest extends RoomScene {
  override readonly id = 'perk-test';
  private readonly start = loadRoom(trialHall.room).playerSpawn;
  private index = 0;
  private foes: Foes = 'live';
  private free = true;
  private active: string[];
  private readonly spells: readonly string[];
  private readonly spellLevels: Record<string, 2 | 3>;
  private panel?: HTMLElement;
  private readonly cleanup: (() => void)[] = [];

  constructor(
    params = new URLSearchParams(globalThis.location?.search ?? ''),
    loadModels = true,
  ) {
    const room = loadRoom(trialHall.room);
    const run = roomTestRun(room, params);
    const active = (params.get('perk') ?? '').split(',').flatMap(resolve);
    const spells = (params.get('spells') ?? '')
      .split(',')
      .filter((id) => powerDefinitions.has(id))
      .slice(0, 3);
    const level = params.get('level');
    const powers = spells.length ? spells : LOADOUT.powers;
    const powerLevels: Record<string, 2 | 3> = {};
    if (level === '2' || level === '3')
      for (const id of powers) powerLevels[id] = level === '3' ? 3 : 2;
    const implants = params.get('implants') ?? '';
    super(
      room,
      {
        ...run,
        talents: active,
        implants:
          implants === 'all'
            ? [...implantDefinitions.keys()]
            : implants.split(',').filter((id) => implantDefinitions.has(id)),
        powerLevels,
        loadout: {
          ...run.loadout,
          weapons: LOADOUT.weapons,
          powers: powers.slice(0, slotsFor(active)),
          startHeld: params.get('held') === 'gun' ? 'gun' : 'blade',
        },
      },
      {
        id: room.id,
        firstBreakS: 0,
        breakS: 0,
        maxAlive: 24,
        minSpawnDistance: 0,
        spawnPoints: room.spawnPoints,
        waves: [],
      },
      { manualEncounter: true, hideCredits: true, loadModels },
    );
    this.active = active;
    this.spells = powers;
    this.spellLevels = powerLevels;
    this.index = Math.max(0, PERKS.indexOf(active[0] ?? ''));
    this.foes = FOES.find((entry) => entry === params.get('foes')) ?? 'live';
  }

  override async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    await super.init(ctx, three);
    if (this.disposed) return;
    this.root.add(new HemisphereLight(0xdce6ff, 0x8590a8, 1.5));
    this.populate();
    const register = (
      name: string,
      help: string,
      run: (args: string[]) => string,
    ) => {
      const off = ctx.commands?.register(name, help, run);
      if (off) this.cleanup.push(off);
    };
    register('perk', labels.helpPerk, ([name]) => {
      const ids = resolve(name ?? '');
      if (!ids.length)
        return fill(labels.unknown, { ids: `all, ${PERKS.join(', ')}` });
      this.index = PERKS.indexOf(ids[0]!);
      this.toggle(ids);
      return this.title();
    });
    register('perk none', labels.helpNone, () => {
      this.enable([]);
      return this.title();
    });
    register('perk foes', labels.helpFoes, ([kind]) => {
      const next = FOES.find((entry) => entry === kind);
      if (!next) return labels.helpFoes;
      this.foes = next;
      this.populate();
      return labels.foes[next];
    });
    register('perk hurt', labels.helpHurt, ([value]) => {
      const amount = Number(value ?? 50);
      if (!(amount > 0)) return labels.helpHurt;
      this.damage.deal(this.playerId, {
        source: null,
        amount,
        tags: ['#debug'],
      });
      return fill(labels.hurt, { amount });
    });
    register('perk energy', labels.helpEnergy, ([value]) => {
      const amount = Number(value);
      if (!(amount >= 0)) return labels.helpEnergy;
      this.free = false;
      this.setEnergy(amount);
      return fill(labels.energy, { amount });
    });
    register('perk free', labels.helpFree, () => {
      this.free = !this.free;
      return fill(labels.free, {
        state: this.free ? labels.enabled : labels.disabled,
      });
    });
    if (typeof document === 'undefined') return;
    this.panel = document.createElement('aside');
    this.panel.dataset.testid = 'perk-test';
    this.panel.style.cssText =
      'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:6;width:max-content;max-width:min(60rem,92vw);padding:10px 16px;background:rgb(9 11 17 / 78%);color:#f1ecf5;font:14px/1.45 system-ui,sans-serif;text-align:center;border-radius:6px;pointer-events:none';
    document.body.append(this.panel);
    const onKey = (event: KeyboardEvent) => {
      const step = { PageUp: -1, PageDown: 1 }[event.code];
      if (step !== undefined)
        this.index = (this.index + step + PERKS.length) % PERKS.length;
      else if (event.code === 'Insert') this.toggle([PERKS[this.index]!]);
      else if (event.code === 'Home') this.enable([]);
      else if (event.code === 'Delete') {
        this.foes = FOES[(FOES.indexOf(this.foes) + 1) % FOES.length]!;
        this.populate();
      } else return;
      this.describe();
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    this.cleanup.push(() => window.removeEventListener('keydown', onKey));
    this.describe();
  }

  /** Włącza brakujące; gdy wszystkie już działają, wyłącza je. */
  private toggle(ids: readonly string[]): void {
    const all = ids.every((id) => this.active.includes(id));
    this.enable(
      all
        ? this.active.filter((id) => !ids.includes(id))
        : [...new Set([...this.active, ...ids])],
    );
  }

  private enable(ids: string[]): void {
    const slots = slotsFor(ids);
    const changed = slots !== slotsFor(this.active);
    this.active = ids;
    this.setTalents(ids);
    if (changed)
      void this.equipSpells(this.spells.slice(0, slots), this.spellLevels);
    this.describe();
  }

  private title(): string {
    const id = PERKS[this.index]!;
    const { node, path } = talentIndex.get(id)!;
    const state = this.active.includes(id) ? labels.on : labels.off;
    return `${path.name} · ${node.name} (${id}): ${state}`;
  }

  private describe(): void {
    if (!this.panel) return;
    const line = (tag: string, text: string) => {
      const node = document.createElement(tag);
      node.textContent = text;
      return node;
    };
    const { node } = talentIndex.get(PERKS[this.index]!)!;
    this.panel.replaceChildren(
      line('strong', this.title()),
      line('div', describeTalent(node)),
      line(
        'small',
        `${fill(labels.active, { n: this.active.length })} · ${labels.foes[this.foes]} · ${labels.keys}`,
      ),
    );
  }

  private populate(): void {
    const passive = this.foes === 'dummies' || this.foes === 'none';
    this.prepareEncounter({ invulnerable: false, passive });
    this.teleportPlayer(this.start, 0);
    this.describe();
    if (this.foes === 'none') return;
    const list =
      this.foes === 'boss'
        ? [{ enemy: trialHall.boss, x: 0, z: -14 }]
        : trialHall[this.foes];
    for (const { enemy, x, z } of list)
      this.spawnEncounterEnemy(
        enemy,
        { x, y: 0, z },
        this.foes === 'dummies'
          ? [
              {
                stat: 'maxHealth',
                type: 'mult',
                value: trialHall.dummyHealth,
                source: 'perk-test',
              },
            ]
          : [],
      );
  }

  override step(dt: number, input: InputSnapshot): void {
    if (this.free && dt > 0) {
      this.refillEnergy();
      this.keepAlive(20);
    }
    if (dt > 0 && this.foes !== 'none' && this.aliveEnemies() === 0)
      this.populate();
    super.step(dt, input);
  }

  override query(name: string): unknown {
    if (name === 'perks') return [...this.active];
    return super.query(name);
  }

  override dispose(): void {
    for (const off of this.cleanup.splice(0)) off();
    this.panel?.remove();
    super.dispose();
  }
}
