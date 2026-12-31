import copy from '../data/ui/saveWarnings.pl.json';
import { z } from 'zod';
import {
  missionCheckpointSchema,
  type MissionCheckpoint,
} from '../world/missionCheckpoint';
import { modeIdSchema } from '../world/modeSchema';
import {
  actionSchema,
  defaultGamepadSettings,
  isBindingCode,
  isGamepadButton,
} from './input';
import type { GamepadBindingOverrides } from './input';
import type { GamepadSettings } from './input/gamepad';
import { loadoutDefinitions } from '../progression/loadout';
import { runAchievementProgressSchema } from '../progression/achievementsSchema';
import { gearLost } from '../progression/gearSchema';
import { repairMetaState } from '../progression/metaRepair';
import { metaStateSchema } from '../progression/metaStateSchema';
import { seedAchievementsFromMeta } from '../progression/achievements';
import { createStarterMetaState } from '../progression/progressionSchema';
import { runStateSchema } from '../world/runSchema';
import type { MetaState } from './metaTypes';
import type { RunState, RunSummary } from './runTypes';
import { tuning } from './tuning';
import {
  difficultyIdSchema,
  registerDifficultySetting,
  type DifficultyId,
} from '../world/difficulty';

import {
  challengePort,
  decodeChallenge,
  type ChallengeRecord,
  type ChallengeSavePort,
} from './challengeSave';
import {
  decodeEndless,
  insertEndless,
  type EndlessEntry,
  type ProfileId,
  type BoardResult,
  type EndlessScore,
} from './endlessSave';
import {
  decodeGhost,
  ghostKey,
  isFutureGhost,
  type GhostRun,
  type GhostSavePort,
} from './ghostSave';

export type {
  ChallengeHistory,
  ChallengeResult,
  ChallengeSavePort,
} from './challengeSave';

export const SAVE_VERSION = 16;
export interface MissionSave extends MissionCheckpoint {
  saveVersion: number;
}
export const missionSaveSchema = missionCheckpointSchema.extend({
  saveVersion: z.literal(SAVE_VERSION),
});
export interface MetaSave {
  saveVersion: number;
  createdAt: number;
  updatedAt: number;
  meta: MetaState;
}
function boardOrWarn(
  decoded: ReturnType<typeof decodeEndless>,
  profile: ProfileId,
) {
  if (decoded.status !== 'ok')
    console.warn(
      decoded.status === 'future'
        ? 'Rekord endless pochodzi z nowszej wersji gry; pomijam.'
        : 'Rekord endless jest uszkodzony; pomijam.',
    );
  return decoded.boards[profile] ?? [];
}

function bestScore(board: EndlessEntry[]): EndlessScore | null {
  const best = board[0];
  return best ? { wave: best.wave, elapsedS: best.elapsedS } : null;
}

export interface EndlessSavePort {
  loadBest(profile?: ProfileId): Promise<EndlessScore | null>;
  loadBoard(profile: ProfileId): Promise<EndlessEntry[]>;
  finish(
    score: EndlessScore | EndlessEntry,
    updateMeta?: (saved: MetaSave | null) => MetaSave | null,
    profile?: ProfileId,
  ): Promise<BoardResult>;
}
/**
 * Zakończony, jeszcze nierozliczony run (ADR 0007 pkt 2): wynik i podsumowanie dla `applyRun`.
 * Zapis runu z tym polem znika dopiero po udanym zapisie meta.
 */
export interface RunEnded {
  runId: string;
  summary: RunSummary;
}
export interface RunSave {
  saveVersion: number;
  seed: string;
  startedAt: number;
  run: RunState;
  /** Opcjonalne i zgodne wstecz: brak pola = run w toku (zapisy sprzed tej zmiany). */
  ended?: RunEnded;
}
export type Migration = (
  data: Record<string, unknown>,
) => Record<string, unknown>;

export function migrate(
  data: Record<string, unknown>,
  migrations: readonly Migration[],
  target: number,
): Record<string, unknown> {
  let result = structuredClone(data);
  let version = result.saveVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0)
    throw new Error('Nieprawidłowa wersja zapisu.');
  if (version > target) throw new Error('Zapis pochodzi z nowszej wersji gry.');
  while (version < target) {
    const migration = migrations[version];
    if (!migration) throw new Error(`Brak migracji wersji ${version}.`);
    result = { ...migration(result), saveVersion: ++version };
  }
  return result;
}

type ReplayKey = 'replays' | 'replayImports';
export interface ReplayEntry {
  name: string;
  json: string;
}
export const replayByteLimit = 8 * 1024 * 1024;
function retainReplay(entries: ReplayEntry[], entry: ReplayEntry) {
  if (new TextEncoder().encode(entry.json).length > replayByteLimit)
    throw new Error('Zbyt duży plik przebiegu.');
  return [entry, ...entries.filter((other) => other.name !== entry.name)].slice(
    0,
    3,
  );
}
export interface SaveStore {
  replays?: {
    list(key?: ReplayKey): Promise<ReplayEntry[]>;
    put(entry: ReplayEntry, key?: ReplayKey): Promise<void>;
  };
  loadMeta(): Promise<MetaSave | null>;
  /**
   * Odczyt meta odróżniający brak zapisu (null) od zapisu nieczytelnego (uszkodzony, nowszej
   * wersji, błąd bazy: wyjątek). Używany przy rozliczaniu nagród, żeby nie nadpisać meta stanem
   * startowym. Opcjonalny: bez niego `loadMetaManagerStrict` korzysta z `loadMeta`.
   */
  loadMetaStrict?(): Promise<MetaSave | null>;
  /**
   * `check` dostaje zapis obecny w bazie (null = brak albo nieczytelny) w tej samej transakcji
   * co zapis; wyjątek przerywa zapis i zostawia bazę bez zmian.
   */
  saveMeta(
    data: MetaSave,
    check?: (saved: MetaSave | null) => void,
  ): Promise<void>;
  /** Odczyt i opcjonalny zapis meta w jednej transakcji. Zwrócenie null pomija zapis. */
  updateMeta?(
    change: (saved: MetaSave | null) => MetaSave | null,
  ): Promise<boolean>;
  loadRun(): Promise<RunSave | null>;
  /** `check` widzi run obecny w bazie w tej samej transakcji; wyjątek przerywa zapis lub kasowanie. */
  saveRun(
    data: RunSave,
    check?: (saved: RunSave | null) => void,
  ): Promise<void>;
  clearRun(check?: (saved: RunSave | null) => void): Promise<void>;
  loadMission?(): Promise<MissionSave | null>;
  /** `check` jak w `saveRun`. */
  saveMission?(
    data: MissionSave,
    check?: (saved: MissionSave | null) => void,
  ): Promise<void>;
  clearMission?(check?: (saved: MissionSave | null) => void): Promise<void>;
  /** Historia wyzwania dnia: osobny rekord `challenge` z własną wersją. */
  challenge?: ChallengeSavePort;
  endless?: EndlessSavePort;
  /** Duch najlepszej próby „Na czas”: osobny rekord na misję. */
  ghost?: GhostSavePort;
}

export const metaSchema: z.ZodType<MetaSave> = z.object({
  saveVersion: z.literal(SAVE_VERSION),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
  meta: metaStateSchema,
});
const count = z.number().int().nonnegative();
const runEndedSchema: z.ZodType<RunEnded> = z.object({
  runId: z.string().min(1),
  summary: z.object({
    allies: z
      .array(z.object({ id: z.string().min(1), kills: count }))
      .optional(),
    modeId: modeIdSchema.optional(),
    missionId: z.string().min(1).optional(),
    missionCompleted: z.boolean().optional(),
    outcome: z.enum(['victory', 'death']),
    seed: z.string(),
    loadoutId: z.string().min(1),
    elapsedS: z.number().finite().nonnegative(),
    kills: count,
    headshotKills: count.default(0),
    roomsCleared: count,
    elitesCleared: count,
    threatLevel: count,
    layerReached: count,
    implants: z.array(z.string()),
    damage: z.object({
      melee: z.number().finite(),
      power: z.number().finite(),
      gun: z.number().finite(),
      other: z.number().finite(),
    }),
    achievements: runAchievementProgressSchema.optional(),
  }),
});
export const runSchema: z.ZodType<RunSave> = z.object({
  saveVersion: z.literal(SAVE_VERSION),
  seed: z.string(),
  startedAt: z.number().finite(),
  run: runStateSchema,
  ended: runEndedSchema.optional(),
});
const legacyRunV1Schema = z.object({
  saveVersion: z.literal(1),
  seed: z.string(),
  startedAt: z.number().finite(),
});
const recordSchema = z.record(z.string(), z.unknown());
const identity: Migration = (data) => ({ ...data });

/** Kurs, po którym v11 zamienia wycofane Rdzenie na NOX; równy kursowi przeliczenia cen w warsztacie. */
const NOX_PER_CORE = 25;
/** Cena dawnego drugiego slotu mocy w warsztacie; v12 daje go każdemu i zwraca NOX. */
const POWER_SLOT_REFUND = 200;

/** Dolicza dawne `cores` do `data` i usuwa pole. */
function coresToNox(wallet: Record<string, unknown>): Record<string, unknown> {
  const { cores, ...rest } = wallet;
  const amount = count.catch(0);
  return {
    ...rest,
    data: amount.parse(rest.data) + amount.parse(cores) * NOX_PER_CORE,
  };
}

/**
 * Meta 2→3: gracz z F3 nie miał meta-progresu, więc zaczyna od stanu startowego z danych.
 * Meta 4→5: dodaje puste `achievements` (naszywki Iskry); reszta zapisu nietknięta.
 * Meta 5→6: bez zmian meta; v6 dodaje osobny rekord misji liniowej (punkt kontrolny).
 */
const metaMigrations: readonly Migration[] = [
  identity,
  identity,
  (data) =>
    data.meta === undefined
      ? { ...data, meta: createStarterMetaState() }
      : { ...data },
  (data) => ({
    ...data,
    meta: {
      ...recordSchema.parse(data.meta),
      campaign: { completed: [], pendingDebrief: null },
    },
  }),
  (data) => {
    const meta = recordSchema.parse(data.meta);
    if (meta.achievements !== undefined) return { ...data, meta };
    const stats = z
      .object({ runs: count, victories: count })
      .catch({ runs: 0, victories: 0 })
      .parse(meta.stats);
    const unlocks = z.array(z.string()).catch([]).parse(meta.unlocks);
    const xp = count.catch(0).parse(meta.xp);
    return {
      ...data,
      meta: {
        ...meta,
        achievements: seedAchievementsFromMeta({ xp, unlocks, stats }),
      },
    };
  },
  identity,
  (data) => ({
    ...data,
    meta: { ...recordSchema.parse(data.meta), pendingExtractions: [] },
  }),
  // Meta 7→8: wyposażenie drona sojusznika (starsze zapisy: brak drona).
  (data) => ({
    ...data,
    meta: { ...recordSchema.parse(data.meta), drone: null },
  }),
  // Meta 8→9: nagroda po runie czeka w `pendingRewardChoice` (starsze zapisy: nic nie czeka).
  (data) => ({
    ...data,
    meta: { ...recordSchema.parse(data.meta), pendingRewardChoice: null },
  }),
  // Meta 9→10: Klaser legend (starsze zapisy: żaden fragment nie zebrany, litość od zera).
  (data) => ({
    ...data,
    meta: {
      ...recordSchema.parse(data.meta),
      legendFragments: {},
      legendPity: 0,
    },
  }),
  // Meta 10→11: Rdzenie znikają, saldo i historia nagród przechodzą na NOX.
  (data) => {
    const meta = coresToNox(recordSchema.parse(data.meta));
    return {
      ...data,
      meta: {
        ...meta,
        lastRuns: z
          .array(recordSchema)
          .catch([])
          .parse(meta.lastRuns)
          .map((run) => ({
            ...run,
            rewards: coresToNox(recordSchema.catch({}).parse(run.rewards)),
          })),
      },
    };
  },
  // Meta 11→12: poziomy spelli (posiadane moce zostają na 1), drugi slot mocy bez zakupu.
  (data) => {
    const meta = recordSchema.parse(data.meta);
    const unlocks = z.array(z.string()).catch([]).parse(meta.unlocks);
    const refund = unlocks.includes('slot:power2') ? POWER_SLOT_REFUND : 0;
    return {
      ...data,
      meta: {
        ...meta,
        data: count.catch(0).parse(meta.data) + refund,
        unlocks: unlocks.filter((id) => id !== 'slot:power2'),
        powerLevels: {},
      },
    };
  },
  (data) => ({ ...data, meta: dropTalents(data.meta) }),
  identity, // 13→14: brak gear oznacza pusty ekwipunek.
  (data) => ({ ...data, meta: grantExtractions(data.meta) }),
  identity, // 15→16: implanty runu i punktu kontrolnego misji.
];

/** 14→15: wydobycie modułu w warsztacie znika. Każda czekająca oferta daje od razu pierwszy brakujący moduł. */
const grantExtractions = (value: unknown): unknown => {
  const state = recordSchema.safeParse(value);
  if (!state.success) return value;
  const { pendingExtractions, ...meta } = state.data;
  const unlocks = z.array(z.string()).catch([]).parse(meta.unlocks);
  const offers = z
    .array(z.object({ moduleIds: z.array(z.string()) }))
    .catch([])
    .parse(pendingExtractions);
  for (const { moduleIds } of offers) {
    const id = moduleIds
      .map((module) => `module:${module}`)
      .find((unlock) => !unlocks.includes(unlock));
    if (id) unlocks.push(id);
  }
  return { ...meta, unlocks };
};

/** 12→13: nowe talenty w trzech zakładkach. Stare id znikają, a punkty wynikają z poziomu, więc wracają do puli. */
const dropTalents = (value: unknown): unknown => {
  const state = recordSchema.safeParse(value);
  return state.success ? { ...state.data, talents: [] } : value;
};

/** Run 2→3: dopisuje ekwipunek z presetu `loadoutId`, talenty i Poziom zagrożenia; nieznany preset = zapis nieczytelny. */
const runMigrations: readonly Migration[] = [
  identity,
  (data) =>
    data.run === undefined && legacyRunV1Schema.safeParse(data).success
      ? { ...data, run: null }
      : { ...data },
  (data) => {
    const state = recordSchema.safeParse(data.run);
    if (!state.success || state.data.loadout !== undefined) return { ...data };
    const preset = loadoutDefinitions.get(String(state.data.loadoutId));
    if (!preset)
      throw new Error(
        `Nieznany ekwipunek w zapisie runu: ${String(state.data.loadoutId)}`,
      );
    return {
      ...data,
      run: {
        ...state.data,
        loadout: structuredClone(preset),
        talents: [],
        threatLevel: 0,
      },
    };
  },
  identity,
  identity,
  identity,
  identity,
  identity,
  identity,
  identity,
  identity,
  identity,
  (data) => ({ ...data, run: dropTalents(data.run) }),
  identity, // 13→14: brak gear oznacza pusty ekwipunek.
  identity, // 14→15: moduły znalezione w runie znikają (schemat je pomija).
  (data) => {
    if (data.run === null) return data;
    const run = recordSchema.parse(data.run);
    const migrated = {
      ...data,
      run: {
        ...run,
        implants: migrateImplants(run.implants),
        implantDice: tuning.run.implantDice,
      },
    };
    if (!data.ended) return migrated;
    const ended = recordSchema.parse(data.ended);
    const summary = recordSchema.parse(ended.summary);
    return {
      ...migrated,
      ended: {
        ...ended,
        summary: { ...summary, implants: migrateImplants(summary.implants) },
      },
    };
  },
];

// Rekord punktu kontrolnego istnieje od v6, jego zawartość w v7 i v8 jest taka sama.
const missionMigrations: Migration[] = [];
missionMigrations[6] = identity;
missionMigrations[7] = identity;
missionMigrations[8] = identity;
missionMigrations[9] = identity;
missionMigrations[10] = identity;
missionMigrations[11] = identity;
missionMigrations[12] = (data) => ({ ...data, talents: [] });
missionMigrations[13] = identity;
missionMigrations[14] = identity;
missionMigrations[15] = (data) => ({
  ...data,
  implants: migrateImplants(data.implants),
});

/** Przy zbiegu dawnych rang zachowaj bazę i przydziel inną kartę za każdą kolejną rangę. */
function migrateImplants(value: unknown): string[] {
  const ids = z.array(z.string()).parse(value);
  if (new Set(ids).size !== ids.length) return ids;
  const pool = [
    'servoTendons',
    'subdermalWeave',
    'cortexCapacitor',
    'cryoVents',
    'corePrimer',
    'stormSynapse',
    'mirrorCoil',
    'recoilCapacitor',
    'helixDetonator',
    'squadLink',
    'emberEdge',
    'nanoBloodstream',
    'overclock',
    'orbisArmor',
    'reactorBoiler',
    'choirMetronome',
    'resonanceLoop',
    'sparkCoil',
    'phaseShell',
    'fracture',
    'parrySpark',
    'reactiveArmor',
    'thermalFuse',
    'glassCore',
    'overdriveHeart',
    'nightfall',
    'crossfire',
    'bladeStorm',
    'aftershock',
    'firingLine',
  ];
  const owned = new Set(ids);
  return ids
    .map((id) => {
      const base = id.replace(/(Rare|Epic|Plus|Apex)$/, '');
      if (id === base || !pool.includes(base)) return id;
      const next = !owned.has(base)
        ? base
        : pool.find((card) => !owned.has(card));
      if (next) owned.add(next);
      return next;
    })
    .filter((id): id is string => !!id);
}

function isFuture(data: unknown): boolean {
  const record = recordSchema.safeParse(data);
  return (
    record.success &&
    typeof record.data.saveVersion === 'number' &&
    record.data.saveVersion > SAVE_VERSION
  );
}

/** Odmowa zapisu, o której gracz dostał już dokładny komunikat. */
export class SaveRefusedError extends Error {}

export function dismissSaveWarning(): void {
  if (typeof document === 'undefined') return;
  document.getElementById('save-warning')?.remove();
}

export function showSaveWarning(message: string): void {
  if (typeof document === 'undefined') return;
  let notice = document.getElementById('save-warning');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'save-warning';
    notice.setAttribute('role', 'alert');
    notice.setAttribute('popover', 'manual');
    notice.className = 'ui-panel';
    // Na dole ekranu, żeby nie zasłaniało celownika ani okien na środku.
    notice.setAttribute(
      'style',
      'position: fixed; inset: auto 0 6vh; margin: 0 auto; border: 0; max-width: min(56rem, 92vw); padding: var(--sp-4); display: flex; align-items: center; gap: var(--sp-4)',
    );
    document.body.append(notice);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ui-button ui-interactive';
  close.textContent = copy.dismiss;
  close.addEventListener('click', () => notice.remove());
  notice.replaceChildren(document.createTextNode(message), close);
  notice.showPopover?.();
}

function decode<T>(
  raw: unknown,
  schema: z.ZodType<T>,
  migrations: readonly Migration[],
): T | null {
  if (raw == null) return null;
  if (isFuture(raw)) {
    showSaveWarning(copy.future);
    console.warn(
      'Zapis pochodzi z nowszej wersji gry; pozostaje nienaruszony.',
    );
    return null;
  }
  try {
    const record = recordSchema.parse(raw);
    const migrated = migrate(record, migrations, SAVE_VERSION);
    if (
      schema === runSchema &&
      record.run === undefined &&
      migrated.run === null
    )
      return null;
    return schema.parse(migrated);
  } catch (error) {
    showSaveWarning(copy.invalid);
    console.warn('Nie można odczytać zapisu.', error);
    return null;
  }
}

function decodeMeta(raw: unknown): MetaSave | null {
  const repaired = repairMeta(raw);
  if (!repaired) return decode(raw, metaSchema, metaMigrations);
  showSaveWarning(copy.repaired);
  console.warn('Naprawiono uszkodzone pola zapisu; oryginał ma kopię.');
  return repaired;
}

/** Zapis z pojedynczymi uszkodzeniami po naprawie; null, gdy jest zdrowy albo nie do odzyskania. */
function repairMeta(raw: unknown): MetaSave | null {
  if (raw == null || isFuture(raw)) return null;
  try {
    decodeMetaStrict(raw);
    return null;
  } catch {
    try {
      const record = recordSchema.parse(raw);
      recordSchema.parse(record.meta);
      const version = record.saveVersion;
      // Nieczytelny numer wersji przy zdrowym stanie: zapis zrobiła ta wersja gry.
      const current =
        !(Number.isInteger(version) && Number(version) >= 0) &&
        metaStateSchema.safeParse(record.meta).success;
      const data = current
        ? record
        : migrate(record, metaMigrations, SAVE_VERSION);
      const meta = repairMetaState(data.meta);
      const stamp = z.number().finite().catch(0);
      return (
        meta && {
          saveVersion: SAVE_VERSION,
          createdAt: stamp.parse(data.createdAt),
          updatedAt: stamp.parse(data.updatedAt),
          meta,
        }
      );
    } catch {
      return null;
    }
  }
}

/** Jak `decodeMeta`, ale zapis nie do odzyskania rzuca zamiast udawać brak zapisu. */
const readMeta = (raw: unknown): MetaSave | null =>
  repairMeta(raw) ?? decodeMetaStrict(raw);

/** Zapis obecny w bazie dla `check` z `saveMeta`; nieczytelny liczy się jak brak. */
function savedMeta(raw: unknown): MetaSave | null {
  try {
    return readMeta(raw);
  } catch {
    return null;
  }
}

/** Run w postaci, jaką daje odczyt z bazy (także dla `check`); nieczytelny liczy się jak brak. */
export function savedRun(raw: unknown): RunSave | null {
  if (raw == null) return null;
  try {
    const record = recordSchema.parse(raw);
    return runSchema.parse(migrate(record, runMigrations, SAVE_VERSION));
  } catch {
    return null;
  }
}

export function savedMission(raw: unknown): MissionSave | null {
  if (raw == null) return null;
  try {
    const record = recordSchema.parse(raw);
    return missionSaveSchema.parse(
      migrate(record, missionMigrations, SAVE_VERSION),
    );
  } catch {
    return null;
  }
}

/** Zapis bez żadnej naprawy; uszkodzenie rzuca (po tym poznaje się potrzebę kopii). */
function decodeMetaStrict(raw: unknown): MetaSave | null {
  if (raw == null) return null;
  if (isFuture(raw)) throw new Error('Zapis pochodzi z nowszej wersji gry.');
  const record = recordSchema.parse(raw);
  const migrated = migrate(record, metaMigrations, SAVE_VERSION);
  const save = metaSchema.parse(migrated);
  if (gearLost(recordSchema.parse(migrated.meta).gear, save.meta.gear))
    throw new Error('Zapis ma uszkodzone przedmioty ekwipunku.');
  return save;
}

function assertWritable(raw: unknown): void {
  if (isFuture(raw)) {
    console.warn('Odmowa nadpisania zapisu z nowszej wersji gry.');
    showSaveWarning(copy.future);
    throw new SaveRefusedError('Zapis pochodzi z nowszej wersji gry.');
  }
}

let corruptCounter = 0;

function corruptSuffix(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : String(++corruptCounter);
}

function backupCorrupt(store: IDBObjectStore, key: string, raw: unknown): void {
  if (raw == null || isFuture(raw)) return;
  try {
    const record = recordSchema.parse(raw);
    if (key === 'meta') decodeMetaStrict(raw);
    else if (key === 'mission')
      missionSaveSchema.parse(migrate(record, missionMigrations, SAVE_VERSION));
    else {
      const migrated = migrate(record, runMigrations, SAVE_VERSION);
      if (record.run === undefined && migrated.run === null) return;
      runSchema.parse(migrated);
    }
  } catch {
    store.put(raw, ['corrupt', key, Date.now(), corruptSuffix()]);
  }
}

export function createMemorySaveStore(): SaveStore {
  let meta: unknown = null;
  let run: unknown = null;
  let mission: unknown = null;
  const entries: Record<ReplayKey, ReplayEntry[]> = {
    replays: [],
    replayImports: [],
  };
  let challenge: unknown = null;
  let endless: unknown = null;
  const ghosts = new Map<string, GhostRun>();
  return {
    ghost: {
      load: async (missionId) =>
        decodeGhost(structuredClone(ghosts.get(missionId)), missionId),
      save: async (run) => {
        ghosts.set(run.missionId, structuredClone(run));
      },
    },
    replays: {
      list: async (key = 'replays') => structuredClone(entries[key]),
      put: async (entry, key = 'replays') => {
        entries[key] = retainReplay(entries[key], entry);
      },
    },
    endless: {
      loadBoard: async (profile) =>
        boardOrWarn(decodeEndless(endless), profile),
      async loadBest(profile = 'endless') {
        return bestScore(await this.loadBoard(profile));
      },
      finish: async (score, updateMeta, profile = 'endless') => {
        const current = decodeEndless(endless);
        if (current.status === 'future')
          throw new Error('Zapis pochodzi z nowszej wersji gry.');
        const next = insertEndless(current.boards, profile, score);
        const nextMeta = updateMeta?.(readMeta(meta));
        if (nextMeta) meta = metaSchema.parse(nextMeta);
        endless = next.record;
        return structuredClone(next.result);
      },
    },
    challenge: challengePort(
      async () => challenge,
      async (change) => {
        const decoded = decodeChallenge(challenge);
        if (decoded.status === 'future')
          throw new Error('Zapis pochodzi z nowszej wersji gry.');
        const next = change(decoded);
        if (next === null) return false;
        challenge = structuredClone(next);
        return true;
      },
    ),
    loadMission: async () =>
      mission == null
        ? null
        : missionSaveSchema.parse(structuredClone(mission)),
    saveMission: async (data, check) => {
      assertWritable(mission);
      check?.(savedMission(mission));
      mission = structuredClone(missionSaveSchema.parse(data));
    },
    clearMission: async (check) => {
      assertWritable(mission);
      check?.(savedMission(mission));
      mission = null;
    },
    loadMeta: async () => decodeMeta(meta),
    loadMetaStrict: async () => readMeta(meta),
    updateMeta: async (change) => {
      const next = change(readMeta(meta));
      if (next === null) return false;
      meta = metaSchema.parse(next);
      return true;
    },
    saveMeta: async (data, check) => {
      assertWritable(meta);
      check?.(savedMeta(meta));
      meta = structuredClone(metaSchema.parse(data));
    },
    loadRun: async () => decode(run, runSchema, runMigrations),
    saveRun: async (data, check) => {
      assertWritable(run);
      check?.(savedRun(run));
      run = structuredClone(runSchema.parse(data));
    },
    clearRun: async (check) => {
      assertWritable(run);
      check?.(savedRun(run));
      run = null;
    },
  };
}

let playbackStore: SaveStore | undefined;
export function usePlaybackStore(store: SaveStore, settings: Settings) {
  playbackStore = store;
  sharedSettings = settingsSchema.parse(settings);
}
export function createIndexedDbSaveStore(dbName = 'neoryder'): SaveStore {
  if (playbackStore && dbName === 'neoryder') return playbackStore;
  // Krótkie połączenia nie blokują przyszłych aktualizacji schematu bazy.
  const open = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('saves');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () =>
        reject(new Error('Baza zapisu jest zablokowana.'));
    });

  /** Odczyt bez kopii zapasowej; kopię rekordu challenge robi updateChallenge. */
  async function readRaw(key: string): Promise<unknown> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readonly');
      const request = tx.objectStore('saves').get(key);
      tx.oncomplete = () => {
        db.close();
        resolve(request.result as unknown);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  async function read(key: string): Promise<unknown> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      const request = tx.objectStore('saves').get(key);
      request.onsuccess = () => {
        // Kopia i odczyt należą do jednej transakcji; oryginał zostaje nietknięty.
        backupCorrupt(tx.objectStore('saves'), key, request.result);
      };
      tx.oncomplete = () => {
        db.close();
        resolve(request.result as unknown);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
      tx.onerror = () => {
        /* onabort obsługuje błąd transakcji. */
      };
    });
  }

  async function write(
    key: string,
    value?:
      | MetaSave
      | RunSave
      | MissionSave
      | ((
          raw: unknown,
        ) =>
          | MetaSave
          | RunSave
          | MissionSave
          | ReplayEntry[]
          | GhostRun
          | null
          | undefined),
  ): Promise<void> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      const store = tx.objectStore('saves');
      const request = store.get(key);
      let failure: unknown;
      request.onsuccess = () => {
        try {
          if (
            key !== 'replays' &&
            key !== 'replayImports' &&
            !key.startsWith('ghost:')
          ) {
            assertWritable(request.result);
            backupCorrupt(store, key, request.result);
          }
          const next =
            typeof value === 'function' ? value(request.result) : value;
          if (next === undefined) store.delete(key);
          else if (next !== null) store.put(next, key);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        reject(failure ?? tx.error);
      };
      tx.onerror = () => {
        /* onabort obsługuje błąd transakcji. */
      };
    });
  }

  async function updateChallenge(
    change: (
      decoded: ReturnType<typeof decodeChallenge>,
    ) => ChallengeRecord | null,
  ): Promise<boolean> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      const store = tx.objectStore('saves');
      const request = store.get('challenge');
      let failure: unknown;
      let changed = false;
      request.onsuccess = () => {
        try {
          const decoded = decodeChallenge(request.result);
          if (decoded.status === 'future')
            throw new Error('Zapis pochodzi z nowszej wersji gry.');
          if (decoded.status === 'corrupt')
            store.put(request.result, [
              'corrupt',
              'challenge',
              Date.now(),
              corruptSuffix(),
            ]);
          const next = change(decoded);
          if (next !== null) {
            store.put(next, 'challenge');
            changed = true;
          }
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(changed);
      };
      tx.onabort = () => {
        db.close();
        reject(failure ?? tx.error);
      };
      tx.onerror = () => {
        /* onabort obsługuje błąd transakcji. */
      };
    });
  }

  return {
    ghost: {
      load: async (missionId) =>
        decodeGhost(await readRaw(ghostKey(missionId)), missionId),
      save: (run) =>
        write(ghostKey(run.missionId), (raw) =>
          isFutureGhost(raw) ? null : run,
        ),
    },
    endless: {
      loadBoard: async (profile) =>
        boardOrWarn(decodeEndless(await readRaw('endless')), profile),
      async loadBest(profile = 'endless') {
        return bestScore(await this.loadBoard(profile));
      },
      async finish(score, updateMeta, profile = 'endless') {
        const db = await open();
        return new Promise((resolve, reject) => {
          const tx = db.transaction('saves', 'readwrite');
          const store = tx.objectStore('saves');
          const meta = updateMeta && store.get('meta');
          const request = store.get('endless');
          let result: BoardResult;
          let failure: unknown;
          request.onsuccess = () => {
            try {
              const current = decodeEndless(request.result);
              if (current.status === 'future')
                throw new Error('Zapis pochodzi z nowszej wersji gry.');
              const next = insertEndless(current.boards, profile, score);
              const nextMeta = meta && updateMeta(readMeta(meta.result));
              if (nextMeta) {
                backupCorrupt(store, 'meta', meta!.result);
                store.put(metaSchema.parse(nextMeta), 'meta');
              }
              if (current.status === 'corrupt')
                store.put(request.result, [
                  'corrupt',
                  'endless',
                  Date.now(),
                  corruptSuffix(),
                ]);
              store.put(next.record, 'endless');
              result = next.result;
            } catch (error) {
              failure = error;
              tx.abort();
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve(result);
          };
          tx.onabort = () => {
            db.close();
            reject(failure ?? tx.error);
          };
        });
      },
    },
    replays: {
      list: async (key = 'replays') =>
        ((await readRaw(key)) as ReplayEntry[] | undefined) ?? [],
      put: (entry, key = 'replays') =>
        write(key, (raw) =>
          retainReplay((raw as ReplayEntry[] | undefined) ?? [], entry),
        ),
    },
    challenge: challengePort(() => readRaw('challenge'), updateChallenge),
    loadMission: async () => {
      const raw = await read('mission');
      return decode(raw, missionSaveSchema, missionMigrations);
    },
    saveMission: async (data, check) => {
      const parsed = missionSaveSchema.parse(data);
      await write('mission', (raw) => {
        check?.(savedMission(raw));
        return parsed;
      });
    },
    clearMission: (check) =>
      write('mission', (raw) => {
        check?.(savedMission(raw));
        return undefined;
      }),
    loadMeta: async () => decodeMeta(await read('meta')),
    loadMetaStrict: async () => readMeta(await read('meta')),
    updateMeta: async (change) => {
      let changed = false;
      await write('meta', (raw) => {
        const next = change(readMeta(raw));
        if (next === null) return null;
        changed = true;
        return metaSchema.parse(next);
      });
      return changed;
    },
    saveMeta: async (data, check) => {
      const parsed = metaSchema.parse(data);
      await write('meta', (raw) => {
        check?.(savedMeta(raw));
        return parsed;
      });
    },
    loadRun: async () => decode(await read('run'), runSchema, runMigrations),
    saveRun: async (data, check) => {
      const parsed = runSchema.parse(data);
      await write('run', (raw) => {
        check?.(savedRun(raw));
        return parsed;
      });
    },
    clearRun: (check) =>
      write('run', (raw) => {
        check?.(savedRun(raw));
        return undefined;
      }),
  };
}

const accessibilitySchema = z.object({
  soundCaptions: z.boolean().catch(false),
  captionSize: z.enum(['100', '125', '150']).catch('100'),
  captionBackground: z.enum(['none', 'dim', 'solid']).catch('dim'),
  toggleSprint: z.boolean().catch(false),
  toggleBlock: z.boolean().catch(false),
});
const defaultAccessibility = () => accessibilitySchema.parse({});

export const minimapSettingsSchema = z.object({
  enabled: z.boolean().catch(true),
  size: z.enum(['small', 'medium', 'large']).catch('medium'),
  /** true = góra tarczy to kierunek patrzenia, false = stała północ. */
  rotate: z.boolean().catch(true),
});
export type MinimapSettings = z.infer<typeof minimapSettingsSchema>;
export const defaultMinimap = (): MinimapSettings => ({
  enabled: true,
  size: 'medium',
  rotate: true,
});

export interface Settings {
  accessibility: z.infer<typeof accessibilitySchema>;
  /** Brak w starym zapisie = normal. */
  difficulty?: DifficultyId;
  mouseSensitivity: number;
  fov: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  /** Głośność dźwięków interfejsu (mnożona przez główną). */
  uiVolume: number;
  /** Skala interfejsu 0.8–1.4 (krok 0.1), mnoży rozmiar bazowy rem. */
  uiScale: number;
  /** Wyłącza przesunięcia i ruch ozdobny w interfejsie. */
  reduceMotion: boolean;
  invertY: boolean;
  screenShake: number;
  flashes: boolean;
  /** Przechyły kamery i kick FOV (ruch boczny, ślizg, dash); false = wyłączone (dostępność). */
  cameraTilt: boolean;
  autoReplay?: boolean;
  missionHints: boolean;
  /** Hologram najlepszej próby w trybie „Na czas”. */
  speedrunGhost: boolean;
  minimap: MinimapSettings;
  seenMissionHints: Record<string, string[]>;
  quality: 'low' | 'medium' | 'high';
  /** Mniej pikseli obrazu 3D, gdy gra nie trzyma 60 kl./s; interfejs zostaje w pełnej rozdzielczości. */
  autoResolution?: boolean;
  /**
   * Wygładzanie krawędzi FXAA na końcu kompozycji, domyślnie włączone. Nazwa inna niż w dawnych zapisach
   * (`fxaa`), bo tam zapisana wartość `false` była tylko starym ustawieniem domyślnym.
   */
  smoothEdges?: boolean;
  bindings: import('./input').BindingOverrides;
  gamepad: GamepadSettings;
}
export const SETTINGS_RANGES = {
  mouseSensitivity: { min: 0.1, max: 5 },
  fov: { min: 60, max: 110 },
  padSensitivity: { min: 0.1, max: 5 },
  padDeadzone: { min: 0, max: 0.5 },
  uiScale: { min: 0.8, max: 1.4 },
} as const;

function clampedSetting(range: { min: number; max: number }, fallback: number) {
  return z
    .number()
    .finite()
    .transform((value) => Math.min(range.max, Math.max(range.min, value)))
    .catch(fallback);
}

const gamepadSettingsSchema = z
  .object({
    sensitivityX: clampedSetting(SETTINGS_RANGES.padSensitivity, 1),
    sensitivityY: clampedSetting(SETTINGS_RANGES.padSensitivity, 1),
    invertY: z.boolean().catch(false),
    deadzone: clampedSetting(
      SETTINGS_RANGES.padDeadzone,
      tuning.gamepad.innerDeadzone,
    )
      .optional()
      .catch(undefined),
    aimAssist: z.boolean().catch(true),
    vibration: z.boolean().catch(true),
    vibrationStrength: clampedSetting({ min: 0, max: 1 }, 1),
    bindings: z
      .record(z.string(), z.unknown())
      .catch({})
      .transform((value) => {
        const result: GamepadBindingOverrides = {};
        for (const [name, button] of Object.entries(value)) {
          const action = actionSchema.safeParse(name);
          if (action.success && (button === null || isGamepadButton(button)))
            result[action.data] = button;
        }
        return result;
      }),
  })
  .catch(defaultGamepadSettings);

export const settingsSchema = z.object({
  accessibility: accessibilitySchema.catch(defaultAccessibility),
  autoReplay: z.boolean().catch(true),
  difficulty: difficultyIdSchema.optional().catch(undefined),
  mouseSensitivity: clampedSetting(SETTINGS_RANGES.mouseSensitivity, 1),
  fov: clampedSetting(SETTINGS_RANGES.fov, 90),
  masterVolume: z.number().min(0).max(1).catch(1),
  sfxVolume: z.number().min(0).max(1).catch(1),
  musicVolume: z.number().min(0).max(1).catch(0.7),
  uiVolume: z.number().min(0).max(1).catch(0.7),
  uiScale: clampedSetting(SETTINGS_RANGES.uiScale, 1).transform(
    (value) => Math.round(value * 10) / 10,
  ),
  reduceMotion: z.boolean().catch(false),
  invertY: z.boolean().catch(false),
  screenShake: z.number().min(0).max(1).catch(1),
  flashes: z.boolean().catch(true),
  cameraTilt: z.boolean().catch(true),
  missionHints: z.boolean().catch(true),
  speedrunGhost: z.boolean().catch(true),
  minimap: minimapSettingsSchema.catch(defaultMinimap),
  seenMissionHints: z.record(z.string(), z.array(z.string())).catch({}),
  quality: z.enum(['low', 'medium', 'high']).catch('high'),
  autoResolution: z.boolean().catch(true),
  smoothEdges: z.boolean().catch(true),
  gamepad: gamepadSettingsSchema,
  bindings: z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((value) => {
      const result: import('./input').BindingOverrides = {};
      for (const [name, code] of Object.entries(value)) {
        const action = actionSchema.safeParse(name);
        if (action.success && typeof code === 'string' && isBindingCode(code))
          result[action.data] = code;
      }
      return result;
    }),
});
const settingsKey = 'neoryder.settings';
export const defaultSettings = (): Settings => ({
  accessibility: defaultAccessibility(),
  mouseSensitivity: 1,
  fov: tuning.camera.fov,
  masterVolume: 1,
  sfxVolume: 1,
  musicVolume: 0.7,
  uiVolume: 0.7,
  uiScale: 1,
  reduceMotion: false,
  invertY: false,
  screenShake: 1,
  flashes: true,
  cameraTilt: true,
  autoReplay: true,
  missionHints: true,
  speedrunGhost: true,
  minimap: defaultMinimap(),
  seenMissionHints: {},
  quality: 'medium',
  autoResolution: true,
  smoothEdges: true,
  bindings: {},
  gamepad: defaultGamepadSettings(),
});

let sharedSettings: Settings | undefined;

export function loadSettings(storage?: Storage): Settings {
  if (!storage && typeof window !== 'undefined' && sharedSettings)
    return sharedSettings;
  let result = defaultSettings();
  try {
    const raw = (storage ?? localStorage).getItem(settingsKey);
    result = raw
      ? settingsSchema.parse({
          ...defaultSettings(),
          quality: 'high',
          ...recordSchema.parse(JSON.parse(raw)),
        })
      : defaultSettings();
  } catch {
    // Brak dostępu do localStorage nie blokuje zmiany ustawień w bieżącej sesji.
  }
  if (!storage && typeof window !== 'undefined') sharedSettings = result;
  return result;
}

export function saveSettings(s: Settings, storage?: Storage): void {
  try {
    const parsed = settingsSchema.parse(s);
    if (storage || !playbackStore)
      (storage ?? localStorage).setItem(settingsKey, JSON.stringify(parsed));
    if (!storage && typeof window !== 'undefined') {
      if (sharedSettings) Object.assign(sharedSettings, parsed);
      else sharedSettings = parsed;
    }
  } catch (error) {
    console.warn('Nie można zapisać ustawień.', error);
  }
}

registerDifficultySetting(() => loadSettings().difficulty);
