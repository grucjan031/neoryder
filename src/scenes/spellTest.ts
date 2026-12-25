import { z } from 'zod';
import { HemisphereLight } from 'three';
import type { Scene as ThreeScene } from 'three';
import { withoutAction } from '../allies/squadPresenter';
import type { GameContext } from '../core/context';
import type { Action, InputSnapshot } from '../core/input';
import { PowerBase } from '../combat/powers/power';
import { powerDefinitions } from '../combat/powers/registry';
import raw from '../data/scenes/spellTest.json';
import labels from '../data/ui/spellTest.pl.json';
import { setInputHint } from '../ui/inputGlyphs';
import { createPowerIcon } from '../ui/powerIcon';
import { loadRoom } from '../world/roomSchema';
import { roomTestRun } from './roomTest';
import { RoomScene } from './roomScene';

const foe = z.strictObject({
  enemy: z.string(),
  x: z.number(),
  z: z.number(),
});
/** Sala prób i ustawienia przeciwników; tę samą halę bierze `perk-test`. */
export const trialHall = z
  .strictObject({
    room: z.unknown(),
    dummies: z.array(foe),
    live: z.array(foe),
    crowd: z.array(foe),
    boss: z.string(),
    /** Mnożnik zdrowia manekinów. */
    dummyHealth: z.number().positive(),
    demoPeriodS: z.number().positive(),
    /** Po ilu sekundach od pokonania wszystkich w próbie wracają przeciwnicy. */
    trialRefillS: z.number().positive(),
  })
  .parse(raw);
export const FOES = ['dummies', 'live', 'crowd', 'boss', 'none'] as const;
export type Foes = (typeof FOES)[number];
const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** Spelle, których sens widać dopiero, gdy ktoś strzela. */
const DEFENSIVE: ReadonlySet<string> = new Set([
  'heal',
  'barrier',
  'spectralArmor',
  'timeRewind',
  'phaseStep',
]);

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

/** Sala prób: każdy spell na każdym poziomie, na manekinach, żywych wrogach i bossie. */
export class SpellTest extends RoomScene {
  override readonly id = 'spell-test';
  private readonly ids = [...powerDefinitions.keys()];
  private readonly start = loadRoom(trialHall.room).playerSpawn;
  private index = 0;
  private level: Level = 1;
  private foes: Foes = 'dummies';
  private free = true;
  private demo = false;
  private demoS = 0;
  private castQueued = false;
  private refillS = 0;
  private panel?: HTMLElement;
  /** Próba ze sklepu Seweryna: opis dla gracza zamiast narzędzi testera. */
  private readonly trial: boolean;
  private readonly cleanup: (() => void)[] = [];

  constructor(
    params = new URLSearchParams(globalThis.location?.search ?? ''),
    loadModels = true,
  ) {
    const room = loadRoom(trialHall.room);
    const first = params.get('spell') ?? 'push';
    const wanted = Number(params.get('level') ?? 1);
    const level = LEVELS.find((entry) => entry === wanted) ?? 1;
    const run = roomTestRun(room, params);
    super(
      room,
      {
        ...run,
        loadout: { ...run.loadout, powers: [first] },
        powerLevels: { [first]: level },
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
    this.index = Math.max(0, this.ids.indexOf(first));
    this.level = level;
    this.trial = params.get('trial') === '1';
    const foes = params.get('foes');
    this.foes =
      FOES.find((entry) => entry === foes) ??
      (this.trial && DEFENSIVE.has(this.spell) ? 'live' : 'dummies');
    this.demo = params.get('demo') === '1';
  }

  get spell(): string {
    return this.ids[this.index]!;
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
    register('spell', labels.helpSpell, ([id, level]) => {
      const index = this.ids.indexOf(id ?? '');
      if (index < 0) return fill(labels.unknown, { ids: this.ids.join(', ') });
      this.select(index, Number(level ?? this.level));
      return this.title();
    });
    register('spell level', labels.helpLevel, ([level]) => {
      this.select(this.index, Number(level));
      return this.title();
    });
    register('spell cast', labels.helpCast, () => {
      this.castQueued = true;
      return this.title();
    });
    register('spell foes', labels.helpFoes, ([kind]) => {
      const next = FOES.find((entry) => entry === kind);
      if (!next) return labels.helpFoes;
      this.foes = next;
      this.populate();
      return labels.foes[next];
    });
    register('spell hurt', labels.helpHurt, ([value]) => {
      const amount = Number(value ?? 50);
      if (!(amount > 0)) return labels.helpHurt;
      this.damage.deal(this.playerId, {
        source: null,
        amount,
        tags: ['#debug'],
      });
      return fill(labels.hurt, { amount });
    });
    register('spell free', labels.helpFree, () => {
      this.free = !this.free;
      return this.free ? labels.on : labels.off;
    });
    register('spell demo', labels.helpDemo, () => {
      this.toggleDemo();
      return this.demo ? labels.on : labels.off;
    });
    if (typeof document === 'undefined') return;
    this.panel = document.createElement('aside');
    this.panel.dataset.testid = 'spell-test';
    if (this.trial) this.panel.className = 'spell-trial';
    else
      this.panel.style.cssText =
        'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:6;max-width:46rem;padding:10px 16px;background:rgb(9 11 17 / 78%);color:#f1ecf5;font:14px/1.45 system-ui,sans-serif;text-align:center;border-radius:6px;pointer-events:none';
    document.body.append(this.panel);
    if (this.trial) {
      this.describe();
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      const step = { PageUp: -1, PageDown: 1 }[event.code];
      if (step !== undefined)
        this.select(
          (this.index + step + this.ids.length) % this.ids.length,
          this.level,
        );
      else if (event.code === 'Insert')
        this.select(this.index, (this.level % 3) + 1);
      else if (event.code === 'Delete') {
        this.foes = FOES[(FOES.indexOf(this.foes) + 1) % FOES.length]!;
        this.populate();
      } else if (event.code === 'End') this.toggleDemo();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    this.cleanup.push(() => window.removeEventListener('keydown', onKey));
    this.describe();
  }

  private title(): string {
    const def = powerDefinitions.get(this.spell)!;
    return `${def.name} · ${fill(labels.level, { level: this.level })}`;
  }

  private describe(): void {
    if (!this.panel) return;
    const def = powerDefinitions.get(this.spell)!;
    const line = (tag: string, text: string) => {
      const node = document.createElement(tag);
      node.textContent = text;
      return node;
    };
    if (this.trial) {
      const pips = line('span', '');
      pips.className = 'spell-trial__pips';
      for (const level of LEVELS) {
        const pip = document.createElement('i');
        pip.toggleAttribute('data-on', level <= this.level);
        pips.append(pip);
      }
      const art = createPowerIcon(this.spell, 'spell-trial__art');
      const head = document.createElement('header');
      head.append(line('strong', this.title()), pips);
      const text = document.createElement('div');
      text.append(
        head,
        line(
          'p',
          def.levels?.[this.level - 1]?.description || def.summary || '',
        ),
        setInputHint(document.createElement('small'), labels.trial.keys),
        setInputHint(document.createElement('small'), labels.trial.leave),
      );
      this.panel.replaceChildren(art, text);
      return;
    }
    this.panel.replaceChildren(
      line('strong', `${this.title()} · ${labels.foes[this.foes]}`),
      line(
        'div',
        def.levels?.[this.level - 1]?.description || (def.summary ?? ''),
      ),
      line('small', this.demo ? labels.demo : labels.keys),
    );
  }

  private select(index: number, level: number): void {
    this.index = index;
    this.level = LEVELS.find((entry) => entry === level) ?? 1;
    void this.equipSpells([this.spell], { [this.spell]: this.level });
    this.describe();
  }

  private toggleDemo(): void {
    this.demo = !this.demo;
    this.demoS = 0;
    this.describe();
  }

  /** Ustawia przeciwników od nowa; manekiny nie atakują i mają zapas zdrowia. */
  private populate(): void {
    this.refillS = 0;
    const passive = this.foes === 'dummies' || this.foes === 'none';
    this.prepareEncounter({ invulnerable: false, passive });
    this.teleportPlayer(this.start, 0);
    this.describe();
    if (this.foes === 'none') return;
    const list =
      this.foes === 'boss'
        ? [{ enemy: trialHall.boss, x: 0, z: -14 }]
        : trialHall[this.foes];
    for (const { enemy, x, z: depth } of list)
      this.spawnEncounterEnemy(
        enemy,
        { x, y: 0, z: depth },
        this.foes === 'dummies'
          ? [
              {
                stat: 'maxHealth',
                type: 'mult',
                value: trialHall.dummyHealth,
                source: 'spell-test',
              },
            ]
          : [],
      );
  }

  override step(dt: number, input: InputSnapshot): void {
    if (this.free && dt > 0) {
      this.refillEnergy();
      for (const power of this.powers.all)
        if (
          power instanceof PowerBase &&
          !power.active &&
          power.cooldownRemaining > 0
        )
          power.reduceCooldown(Infinity);
    }
    if (this.trial && dt > 0) {
      if (input.pressed.has('swap')) {
        this.select(this.index, (this.level % 3) + 1);
        input = withoutAction(input, 'swap');
      }
      if (input.pressed.has('power2')) {
        this.foes = this.foes === 'live' ? 'dummies' : 'live';
        this.populate();
        input = withoutAction(input, 'power2');
      } else if (this.foes !== 'none' && this.aliveEnemies() === 0) {
        this.refillS += dt;
        if (this.refillS >= trialHall.trialRefillS) this.populate();
      }
    }
    if (this.demo && dt > 0) {
      this.demoS -= dt;
      if (this.demoS <= 0) {
        this.demoS = trialHall.demoPeriodS;
        if (this.aliveEnemies() === 0) this.populate();
        this.select(this.index, (this.level % 3) + 1);
        this.castQueued = true;
      }
    }
    // Sala prób nie kończy się śmiercią.
    if (dt > 0) this.keepAlive(20);
    if (this.castQueued && dt > 0) {
      this.castQueued = false;
      input = {
        ...input,
        pressed: new Set<Action>([...input.pressed, 'power']),
      };
    }
    super.step(dt, input);
  }

  override query(name: string): unknown {
    if (name === 'spell') return { id: this.spell, level: this.level };
    return super.query(name);
  }

  override dispose(): void {
    for (const off of this.cleanup.splice(0)) off();
    this.panel?.remove();
    super.dispose();
  }
}
