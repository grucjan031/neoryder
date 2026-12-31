import { choiceStatus } from '../../progression/runEvents';
import { runBoons, type EventChoice } from '../../world/runEventSchema';
import { RARITIES } from '../../core/runTypes';
import { Scene } from 'three';
import { FeelSystem } from '../../core/feel';
import { EventBus } from '../../core/events';
import { GameLoop, SIM_DT } from '../../core/loop';
import { Rng } from '../../core/rng';
import type { RunState } from '../../core/runTypes';
import { createMemorySaveStore } from '../../core/save';
import { tuning } from '../../core/tuning';
import { MetaManager } from '../../progression/meta';
import { saveMetaManager } from '../../progression/metaSave';
import { implantDefinitions } from '../../progression/implants';
import { RoomScene } from '../../scenes/roomScene';
import { RunScene, type RunSavePort } from '../../scenes/run';
import { CommandRegistry } from '../../ui/debugCommands';
import type {
  RunScreenActions,
  RunScreens,
  RunScreenView,
} from '../../ui/runScreens';
import { selectThreatIndicators } from '../../ui/threatIndicator';
import {
  setDifficultyOverride,
  type DifficultyId,
} from '../../world/difficulty';
import { bulwarSector, kuroganeSector } from '../../world/sectors';
import { Fighter } from './fighter';
import { fighterKits, kitMeta, type GearKit } from './kit';
import {
  fighterSkills,
  fighterStyles,
  type PathId,
  type SkillId,
} from './profile';
import { readRoom, type FighterView } from './view';

export interface FightConfig {
  path: PathId;
  skill: SkillId;
  level: number;
  threat: number;
  sector: string;
  difficulty: DifficultyId;
  seed: string;
  /** Założony ekwipunek; brak pola = bez przedmiotów. */
  gear?: GearKit;
  /** Gracz stoi bez ruchu; run kończy się po pierwszym pokoju walki. */
  idle?: boolean;
  /** Jedyna mapa walk zwykłych i elitarnych (pomiar jednej mapy). */
  room?: string;
  /** Jedyna arena bossa. */
  boss?: string;
}
export interface IdleReport {
  def: string;
  state: string;
  seconds: number;
  x: number;
  y: number;
  z: number;
  distance: number;
}
export interface RoomResult {
  room: string;
  type: string;
  layer: number;
  outcome: 'cleared' | 'death' | 'timeout';
  timeS: number;
  waves: number[];
  hpStart: number;
  hpEnd: number;
  maxHp: number;
  damage: number;
  /** Największe obrażenia w oknie 1 s i pojedynczy cios. */
  burst: number;
  maxHit: number;
  /** Najkrótszy czas od ≥ 90% zdrowia do śmierci; brak = gracz przeżył. */
  fallS?: number;
  enemies: number;
  aliveMax: number;
  aliveMean: number;
  /** Czas walki bez widocznego wroga i najdłuższa taka przerwa. */
  lonelyS: number;
  lonelyMaxS: number;
  hits: number;
  /** Trafienia spoza kadru bez wcześniejszej zapowiedzi na ekranie ani znaczniku. */
  blind: Record<string, number>;
  damageBy: Record<string, number>;
  /** Ataki wrogów wg typu: rozpoczęte zapowiedzi, wykonane ciosy lub serie i trafienia. */
  attacks: Record<string, [number, number, number]>;
  /** Obrażenia zadane przez gracza wg spella, broni albo ostrza. */
  dealt: Record<string, number>;
  /** Suma sekund od pierwszego trafienia do śmierci i liczba zabitych, wg wroga. */
  kills: Record<string, [number, number]>;
  spells: Record<string, number>;
  parries: number;
  idle: IdleReport[];
  stepMs: number;
  stepMaxMs: number;
}
export interface FightResult extends FightConfig {
  outcome: 'victory' | 'death' | 'timeout' | 'error';
  error?: string;
  layer: number;
  timeS: number;
  cause?: string;
  rooms: RoomResult[];
}

const ROOM_LIMIT_S = 420;
const IDLE_MIN_S = 6;
const VIEW_HALF_DEG = 50;
function eventValue(choice: EventChoice, hurt: boolean): number {
  let total = 0,
    value = 0;
  for (const { weight, effects } of choice.outcomes) {
    total += weight;
    for (const effect of effects) {
      switch (effect.kind) {
        case 'health':
          if (hurt && effect.fraction > 0) value += weight * 100;
          break;
        case 'nextFight':
          if (hurt && (effect.budgetMult ?? 1) < 1) value += weight * 40;
          break;
        case 'implant':
          value += weight * (2 + RARITIES.indexOf(effect.rarity));
          break;
        case 'upgradeImplant':
          value += weight * 3;
          break;
        case 'boon':
          value +=
            weight *
            (runBoons.find((b) => b.id === effect.id)?.tone === 'bad' ? -3 : 3);
          break;
        case 'credits':
          value += (weight * effect.amount) / 100;
          break;
      }
    }
  }
  return value / total;
}

const FIGHT = new Set(['combat', 'elite', 'boss']);

class BotScreens implements RunScreens {
  view!: RunScreenView;
  actions!: RunScreenActions;
  show(view: RunScreenView, actions: RunScreenActions): void {
    this.view = view;
    this.actions = actions;
  }
  hide(): void {}
  dispose(): void {}
}
class BotSave implements RunSavePort {
  private state: RunState | null = null;
  loadRun(): Promise<RunState | null> {
    return Promise.resolve(this.state);
  }
  saveRun(state: RunState): Promise<void> {
    this.state = structuredClone(state);
    return Promise.resolve();
  }
  clearRun(): Promise<void> {
    this.state = null;
    return Promise.resolve();
  }
}

/** Zbiera miary jednego pokoju; czyta zdarzenia i stan, niczego nie zmienia. */
class RoomMeter {
  readonly result: RoomResult;
  private aliveSum = 0;
  private steps = 0;
  private stepSum = 0;
  private lonely = 0;
  private waveAt = 0;
  private readonly firstHit = new Map<number, number>();
  private readonly kinds = new Map<number, string>();
  private readonly signalled = new Map<number, number>();
  private readonly telegraphs = new Map<
    number,
    { kind: string; durationS: number }
  >();
  private readonly recent: { at: number; amount: number }[] = [];
  private readonly rest = new Map<
    number,
    { x: number; z: number; since: number; best: number }
  >();
  private fullAt = 0;
  private timeS = 0;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly room: RoomScene,
    bus: EventBus,
    node: { type: string; layer: number },
    private readonly fighter: Fighter,
  ) {
    const health = room['health'];
    this.result = {
      room: room['layout'].id,
      type: node.type,
      layer: node.layer,
      outcome: 'timeout',
      timeS: 0,
      waves: [],
      hpStart: health.current,
      hpEnd: health.current,
      maxHp: health.max,
      damage: 0,
      burst: 0,
      maxHit: 0,
      enemies: 0,
      aliveMax: 0,
      aliveMean: 0,
      lonelyS: 0,
      lonelyMaxS: 0,
      hits: 0,
      blind: {},
      damageBy: {},
      attacks: {},
      dealt: {},
      kills: {},
      spells: {},
      parries: 0,
      idle: [],
      stepMs: 0,
      stepMaxMs: 0,
    };
    const r = this.result;
    const player = room['playerId'];
    const count = (record: Record<string, number>, key: string, n = 1) =>
      (record[key] = (record[key] ?? 0) + n);
    const attack = (kind: string) => (r.attacks[kind] ??= [0, 0, 0]);
    this.off.push(
      bus.on('enemy_telegraph', ({ id, kind, durationS }) => {
        this.telegraphs.set(id, { kind, durationS });
        this.fighter.telegraph(id, kind, durationS);
      }),
      bus.on('wave_cleared', () => {
        r.waves.push(this.timeS - this.waveAt);
        this.waveAt = this.timeS;
      }),
      bus.on('power_used', ({ power, user }) => {
        if (user === player) count(r.spells, power);
      }),
      bus.on('parry_success', ({ defender }) => {
        if (defender === player) r.parries++;
      }),
      bus.on('damage_dealt', (event) => {
        const { source, target, amount, killed, dir } = event;
        if (target !== player) {
          if (!this.kinds.has(target)) return;
          if (source === player)
            count(
              r.dealt,
              event.powerId ??
                event.weaponId ??
                (event.tags.includes('#melee')
                  ? 'ostrze'
                  : (event.tags[0] ?? 'inne')),
              Math.min(amount, room['damage'].health(target)?.max ?? amount),
            );
          if (!this.firstHit.has(target)) this.firstHit.set(target, this.timeS);
          if (killed) {
            const entry = (r.kills[this.kinds.get(target)!] ??= [0, 0]);
            entry[0] += this.timeS - this.firstHit.get(target)!;
            entry[1]++;
          }
          return;
        }
        if (!(amount > 0)) return;
        const kind =
          source === null ? 'świat' : (this.kinds.get(source) ?? 'inne');
        r.damage += amount;
        r.hits++;
        r.maxHit = Math.max(r.maxHit, amount);
        count(r.damageBy, kind, amount);
        attack(kind)[2]++;
        this.recent.push({ at: this.timeS, amount });
        if (killed) r.fallS = this.timeS - this.fullAt;
        if (dir && Math.hypot(dir.x, dir.z) > 0.1) {
          const { yaw } = room['player'].getState();
          const front = dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw);
          const cos = front / Math.hypot(dir.x, dir.z);
          const seen = source === null ? undefined : this.signalled.get(source);
          if (
            cos < Math.cos((VIEW_HALF_DEG * Math.PI) / 180) &&
            (seen === undefined || this.timeS - seen > 2.5)
          )
            count(r.blind, kind);
        }
      }),
    );
  }

  step(ms: number): void {
    const { room, result: r } = this;
    this.timeS += SIM_DT;
    this.steps++;
    this.stepSum += ms;
    r.stepMaxMs = Math.max(r.stepMaxMs, ms);
    const player = room['player'].getState();
    const { origin } = room['aim']();
    const health = room['health'];
    if (health.current >= health.max * 0.9) this.fullAt = this.timeS;
    while (this.recent[0] && this.timeS - this.recent[0].at > 1)
      this.recent.shift();
    r.burst = Math.max(
      r.burst,
      this.recent.reduce((sum, hit) => sum + hit.amount, 0),
    );
    let alive = 0,
      visible = 0;
    const sources: Parameters<typeof selectThreatIndicators>[0][number][] = [];
    room['manager'].forEach((enemy) => {
      const s = enemy.current;
      if (!this.kinds.has(enemy.id)) {
        this.kinds.set(enemy.id, enemy.definition.id);
        r.enemies++;
      }
      if (enemy.removed || s.state === 'dead') return;
      alive++;
      const before = this.states.get(enemy.id);
      if (before !== s.state) {
        this.states.set(enemy.id, s.state);
        const phase =
          s.state === 'telegraph' || (s.state === 'aim' && before !== 'burst')
            ? 0
            : s.state === 'swing' || s.state === 'burst'
              ? 1
              : -1;
        if (phase >= 0)
          (r.attacks[enemy.definition.id] ??= [0, 0, 0])[phase as 0 | 1]++;
      }
      sources.push(enemy);
      const p = s.position;
      const y = p.y + (enemy.definition.body?.centerY ?? 0);
      const dx = p.x - origin.x,
        dy = y - origin.y,
        dz = p.z - origin.z;
      const d = Math.max(0.01, Math.hypot(dx, dy, dz));
      // Linia wzroku co 6 kroków: wystarcza do pomiaru, a nie zjada czasu.
      const key = enemy.id;
      let sight = this.sights.get(key) ?? false;
      if ((this.steps + key) % 6 === 0) {
        sight =
          room['castWall'](origin, { x: dx / d, y: dy / d, z: dz / d }, d) ===
          null;
        this.sights.set(key, sight);
      }
      if (sight) {
        visible++;
        const cos =
          (-dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw)) /
          Math.max(0.01, Math.hypot(dx, dz));
        if (cos > Math.cos((VIEW_HALF_DEG * Math.PI) / 180))
          this.signalled.set(enemy.id, this.timeS);
      }
      const rest = this.rest.get(key);
      // Rozstawiana wieżyczka technika stoi z założenia, więc nie liczy się do postojów.
      const acting =
        sight ||
        enemy.definition.stationary === true ||
        s.state === 'telegraph' ||
        s.state === 'burst';
      if (!rest || acting || Math.hypot(p.x - rest.x, p.z - rest.z) > 0.8)
        this.rest.set(key, {
          x: p.x,
          z: p.z,
          since: this.timeS,
          best: rest?.best ?? 0,
        });
      else {
        const span = this.timeS - rest.since;
        if (span > IDLE_MIN_S && span > rest.best) {
          const found = r.idle.find((i) => i.x === rest.x && i.z === rest.z);
          if (found) found.seconds = span;
          else
            r.idle.push({
              def: enemy.definition.id,
              state: s.state,
              seconds: span,
              x: rest.x,
              y: p.y,
              z: rest.z,
              distance: d,
            });
          rest.best = 0;
        }
      }
    });
    for (const indicator of selectThreatIndicators(
      sources,
      this.telegraphs,
      player.position,
      player.yaw,
      {
        radiusM: tuning.vfx.threatRadiusM,
        halfAngleDeg: tuning.vfx.threatHalfAngleDeg,
        maxIndicators: tuning.vfx.threatMaxIndicators,
      },
    ))
      this.signalled.set(indicator.id, this.timeS);
    r.aliveMax = Math.max(r.aliveMax, alive);
    this.aliveSum += alive;
    if (visible) this.lonely = 0;
    else {
      this.lonely += SIM_DT;
      r.lonelyS += SIM_DT;
      r.lonelyMaxS = Math.max(r.lonelyMaxS, this.lonely);
    }
  }
  private readonly sights = new Map<number, boolean>();
  private readonly states = new Map<number, string>();

  finish(outcome: RoomResult['outcome']): RoomResult {
    for (const off of this.off.splice(0)) off();
    const r = this.result;
    r.outcome = outcome;
    r.timeS = this.timeS;
    r.hpEnd = this.room['health']?.current ?? 0;
    r.aliveMean = this.steps ? this.aliveSum / this.steps : 0;
    r.stepMs = this.steps ? this.stepSum / this.steps : 0;
    return r;
  }
}

/** Jeden pełny run bota: mapa sektora, pokoje, nagrody, sklep, odpoczynek i boss. */
export async function runFight(
  config: FightConfig,
  onStep?: (
    room: RoomScene,
    fighter: Fighter,
    view: FighterView,
    timeS: number,
  ) => void,
): Promise<FightResult> {
  setDifficultyOverride(config.difficulty);
  const base = config.sector === 'bulwar' ? bulwarSector : kuroganeSector;
  const sector = {
    ...base,
    roomPools: {
      ...base.roomPools,
      ...(config.room && { combat: [config.room], elite: [config.room] }),
      ...(config.boss && { boss: [config.boss] }),
    },
  };
  const store = createMemorySaveStore();
  await saveMetaManager(
    store,
    new MetaManager(
      kitMeta(config.path, config.level, config.threat, config.gear),
    ),
  );
  const bus = new EventBus();
  const screens = new BotScreens();
  const commands = new CommandRegistry();
  const rng = new Rng(config.seed);
  let cause: string | undefined;
  let entered: RoomScene | undefined;
  const scene = new RunScene({
    params: new URLSearchParams({
      scene: 'run',
      seed: config.seed,
      loadout: 'meta',
      sector: config.sector,
    }),
    ...((config.room || config.boss) && { sector }),
    screens,
    save: new BotSave(),
    metaStore: store,
    navigate: () => {},
    createRoom: (layout, run, waves) =>
      (entered = new RoomScene(layout, run, waves, {
        loadModels: false,
        hostedDeath: true,
      })),
  });
  const fighter = new Fighter(
    fighterSkills[config.skill],
    fighterStyles[config.path],
    config.path,
    new Rng(config.seed).fork(`bot:${config.path}:${config.skill}`),
    tuning.player.lookSensitivity,
  );
  const result: FightResult = {
    ...config,
    outcome: 'timeout',
    layer: 0,
    timeS: 0,
    rooms: [],
  };
  let input: Parameters<RunScene['step']>[1] = {
    held: new Set(),
    pressed: new Set(),
    released: new Set(),
    lookDelta: { x: 0, y: 0 },
  };
  let stepMs = 0;
  const loop = new GameLoop({
    step: (dt) => {
      const started = performance.now();
      scene.step(dt, input);
      stepMs = performance.now() - started;
    },
    render: () => {},
  });
  const feel = new FeelSystem(bus, loop, tuning);
  const offDeath = bus.on('player_died', (event) => (cause = event.cause));
  const state = () => scene.query('runState') as RunState;
  const nodeOf = () => {
    const run = state();
    return run.map.layers.flat().find((n) => n.id === run.currentNodeId)!;
  };
  const maxHp = (): number => scene['economy'].maxHealth();
  try {
    await scene.init(
      { bus, commands, rng, loop, tuning, debug: true, feel, resume() {} },
      new Scene(),
    );
    for (let guard = 0; guard < 200; guard++) {
      await scene.whenReady();
      const error = scene.query('runError');
      if (error) throw new Error(String(error));
      const screen = scene.query('screen');
      if (screen === 'summary') {
        result.outcome = screens.view.summary?.outcome ?? 'death';
        break;
      }
      if (screen === 'map') {
        const nodes = screens.view.nodes;
        const hurt = state().hp / maxHp() < 0.55;
        const value = (type: string): number =>
          type === 'rest'
            ? hurt
              ? 0
              : 3
            : type === 'shop'
              ? hurt
                ? 1
                : 4
              : type === 'event'
                ? 1.5
                : type === 'elite'
                  ? config.skill === 'good' && config.level >= 10 && !hurt
                    ? 1
                    : 4
                  : 2;
        const next = [...nodes].sort(
          (a, b) => value(a.type) - value(b.type) || (a.id < b.id ? -1 : 1),
        )[0];
        if (!next) throw new Error('Mapa bez węzłów.');
        screens.actions.selectNode(next.id);
        continue;
      }
      if (screen === 'event') {
        const { definition, maxHp, result } = screens.view.event!;
        if (result) screens.actions.next();
        else {
          const run = state();
          const hurt = run.hp < maxHp * 0.55;
          const choices = definition.choices.filter(
            (c) => choiceStatus(c, run, maxHp).available,
          );
          choices.sort((a, b) => eventValue(b, hurt) - eventValue(a, hurt));
          screens.actions.chooseEvent!(choices[0]!.id);
        }
        continue;
      }
      if (screen === 'reward') {
        const offers = screens.view.offers ?? [];
        const wanted = fighterKits.paths[config.path].tags;
        if (
          screens.view.canReroll &&
          screens.actions.reroll &&
          offers[0] &&
          !offers.some(({ id }) =>
            implantDefinitions
              .get(id)
              ?.tags.some((tag) => wanted.includes(tag)),
          )
        ) {
          screens.actions.reroll(offers[0].id);
          continue;
        }
        screens.actions.chooseReward!(pickImplant(config.path, offers));
        if (scene.query('screen') === 'reward') screens.actions.next();
        continue;
      }
      if (screen === 'shop') {
        const run = state();
        if (
          run.hp < maxHp() * 0.75 &&
          run.credits >= (screens.view.healPrice ?? Infinity)
        )
          screens.actions.buy!('heal');
        const affordable = (screens.view.offers ?? []).filter(
          (o) => (o.price ?? Infinity) <= state().credits,
        );
        const id = pickImplant(config.path, affordable);
        if (id) screens.actions.buy!(id);
        screens.actions.next();
        continue;
      }
      if (screen === 'rest') {
        const run = state();
        const upgrade = screens.view.offers?.[0]?.id;
        if (run.hp < maxHp() * 0.7 || !upgrade) screens.actions.rest!('heal');
        else screens.actions.rest!('upgrade', upgrade);
        if (scene.query('screen') === 'rest') screens.actions.next();
        continue;
      }
      // Pokój.
      const node = nodeOf();
      result.layer = Math.max(result.layer, node.layer);
      const room = entered!;
      const fight = FIGHT.has(node.type);
      fighter.enterRoom();
      const meter = fight ? new RoomMeter(room, bus, node, fighter) : null;
      let outcome: RoomResult['outcome'] = 'timeout';
      let seconds = 0;
      while (seconds < ROOM_LIMIT_S) {
        const view = readRoom(room);
        if (scene.query('continueReady')) {
          input = {
            held: new Set(['power2']),
            pressed: new Set(['power2']),
            released: new Set(),
            lookDelta: { x: 0, y: 0 },
          };
        } else if (!config.idle) input = fighter.next(view, SIM_DT);
        onStep?.(room, fighter, view, seconds);
        feel.update(SIM_DT);
        loop.advance(SIM_DT * 1000 + 1e-7);
        seconds += SIM_DT;
        if (meter && !room['cleared'] && room['state'] !== 'dead')
          meter.step(stepMs);
        if (room['state'] === 'dead') outcome = 'death';
        else if (room['cleared']) outcome = 'cleared';
        if (outcome !== 'timeout' && meter && !meterDone.has(meter)) {
          meterDone.add(meter);
          result.rooms.push(meter.finish(outcome));
        }
        await Promise.resolve();
        if (scene.query('screen') !== 'room') break;
      }
      result.timeS += seconds;
      if (config.idle && meter) {
        result.outcome = outcome === 'death' ? 'death' : 'timeout';
        break;
      }
      if (outcome === 'timeout' && scene.query('screen') === 'room') {
        if (meter) result.rooms.push(meter.finish('timeout'));
        result.error = `Pokój ${room['layout'].id} trwa ponad ${ROOM_LIMIT_S} s.`;
        break;
      }
    }
  } catch (error) {
    result.outcome = 'error';
    result.error =
      error instanceof Error ? (error.stack ?? error.message) : String(error);
  } finally {
    offDeath();
    feel.dispose();
    try {
      scene.dispose();
    } catch (error) {
      // Po panice Rapiera świat jest nie do sprzątnięcia; ważny jest pierwszy błąd.
      result.outcome = 'error';
      result.error ??= String(error);
    }
    setDifficultyOverride(null);
  }
  if (cause !== undefined) result.cause = cause;
  return result;
}
const meterDone = new WeakSet<RoomMeter>();

/** Implant pasujący do ścieżki, a wśród pasujących najrzadszy. */
function pickImplant(
  path: PathId,
  offers: readonly { id: string }[],
): string | undefined {
  const wanted = fighterKits.paths[path].tags;
  const rank = ['common', 'rare', 'epic'];
  const score = (id: string): number => {
    const def = implantDefinitions.get(id);
    if (!def) return -1;
    return (
      (def.tags.some((tag) => wanted.includes(tag)) ? 10 : 0) +
      rank.indexOf(def.rarity) -
      (def.tags.includes('#cursed') ? 6 : 0)
    );
  };
  return [...offers].sort((a, b) => score(b.id) - score(a.id))[0]?.id;
}
