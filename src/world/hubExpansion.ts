import { z } from 'zod';
import expansionData from '../data/hub/expansion.json';
import expansionTextData from '../data/hub/expansion.pl.json';
import { ambienceSourceSchema } from '../audio/ambienceSchema';
import type { AmbienceSource } from '../audio/ambienceSchema';
import { format } from '../core/i18n';
import { vec3Schema } from './roomSchema';
import {
  HIDEOUT_MAX_LEVEL,
  hideoutLevel,
  hideoutTier,
  hideoutUpgrades,
} from '../progression/hideout';
import type { HideoutState } from '../progression/hideout';
import { movementHeadcount } from './hubMovement';
import { HUB_RIFLES, hubLayoutSchema } from './hubSchema';
import type { HubLayout } from './hubSchema';
import { npcTextsSchema } from './hubNpcs';
import type { NpcTexts } from './hubNpcs';

/** Rodzaje żywych ekranów skrzydła (`src/scenes/hubExpansionView.ts`). */
export const HUB_SCREEN_MODES = [
  'code',
  'ledger',
  'breach',
  'network',
  'wave',
  'mine',
  'radar',
  'cargo',
  'secret',
  'counter',
  'stock',
] as const;

const finite = z.number().finite();
const positive = finite.positive();
export const hubScreenSchema = z
  .object({
    mode: z.enum(HUB_SCREEN_MODES),
    position: vec3Schema,
    size: z.object({ w: positive, h: positive }).strict(),
    /** Płaszczyzna patrzy w +Z przy yaw = 0. */
    yaw: finite,
    tint: z.enum(['#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff', '#fff1d6']),
    /** Przesunięcie treści, żeby ekrany obok siebie nie pokazywały tego samego. */
    seed: z.number().int().optional(),
  })
  .strict();
export type HubScreenDef = z.infer<typeof hubScreenSchema>;

/** Dron krążący nad salą. */
export const hubFlyerSchema = z
  .object({
    center: vec3Schema,
    radius: positive,
    /** Prędkość kątowa (rad/s). */
    speed: positive,
    phase: finite,
  })
  .strict();
export type HubFlyerDef = z.infer<typeof hubFlyerSchema>;

const layout = hubLayoutSchema.shape;
const pieceSchema = z
  .object({
    /** Wszystkie podane warunki naraz; pusty = zawsze. */
    when: z
      .object({
        facility: z.string().optional(),
        /** Zakres kupionych stopni `facility`. */
        min: z.number().int().positive().optional(),
        max: z.number().int().nonnegative().optional(),
        /** Najmniejszy poziom kryjówki. */
        level: z.number().int().min(1).max(10).optional(),
        /** Najmniejsza liczba wszystkich zakupów. */
        bought: z.number().int().positive().optional(),
        /** Najmniejszy stan osobowy ruchu (`src/world/hubMovement.ts`). */
        strength: z.number().int().positive().optional(),
        /** Znika, gdy ruch dojdzie do tylu ludzi (przygotowane miejsca pierwszych tygodni). */
        strengthBelow: z.number().int().positive().optional(),
      })
      .strict(),
    blocks: layout.blocks.optional(),
    decor: layout.decor,
    lights: layout.lights,
    panels: layout.panels,
    decals: layout.decals,
    neonTexts: layout.neonTexts,
    ambientFx: layout.ambientFx,
    npcs: layout.npcs,
    zones: layout.zones,
    rooms: layout.rooms,
    screens: z.array(hubScreenSchema).optional(),
    flyers: z.array(hubFlyerSchema).optional(),
    sounds: z.array(ambienceSourceSchema).optional(),
    /** Nowa broń straży (id NPC → model); późniejszy kawałek zastępuje wcześniejszy. */
    gear: z.record(z.string().min(1), z.enum(HUB_RIFLES)).optional(),
  })
  .strict();
type Piece = z.infer<typeof pieceSchema>;

const expansionSchema = z
  .object({
    layoutId: z.string().min(1),
    /** Zmiany układu bazowego po pierwszym zakupie: brama się otwiera, gracz wchodzi z drugiej strony skrzydła. */
    open: z
      .object({
        remove: z
          .object({ blocks: z.array(vec3Schema), decor: z.array(vec3Schema) })
          .strict(),
        /**
         * Co odjeżdża razem z bramą na koniec skrzydła: id rekwizytu, punktu sprawy (`favors.spots`)
         * albo sprawy ze śladem (`favors.traces`) → przesunięcie.
         */
        shift: z.record(z.string().min(1), vec3Schema),
        playerSpawn: vec3Schema,
        playerSpawnYawDeg: finite,
      })
      .strict(),
    /** Miejsce, z którego gracz ogląda świeżo zbudowaną salę. */
    reveal: z.record(
      z.string(),
      z.object({ x: finite, z: finite, yawDeg: finite }).strict(),
    ),
    pieces: z.array(pieceSchema),
  })
  .strict()
  .superRefine(({ reveal, pieces }, ctx) => {
    const tiers = new Map(
      hideoutUpgrades.facilities.map((f) => [f.id, f.tiers.length]),
    );
    const issue = (message: string): void =>
      ctx.addIssue({ code: 'custom', path: ['pieces'], message });
    for (const { when } of pieces)
      if (when.facility !== undefined && !tiers.has(when.facility))
        issue(`Nieznana placówka: ${when.facility}.`);
    for (const [id, count] of tiers) {
      if (!reveal[id]) issue(`Placówka ${id} nie ma punktu widokowego.`);
      // Każdy zakup musi coś zmienić w kryjówce.
      for (let tier = 1; tier <= count; tier++)
        if (!pieces.some(({ when: w }) => w.facility === id && w.min === tier))
          issue(`Stopień ${tier} placówki ${id} nic nie zmienia w kryjówce.`);
    }
    // Poziom 2 to pierwszy zakup, czyli samo otwarcie skrzydła.
    for (let level = 3; level <= HIDEOUT_MAX_LEVEL; level++)
      if (!pieces.some(({ when }) => when.level === level))
        issue(`Poziom ${level} nic nie zmienia w kryjówce.`);
  });

export const hubExpansion = expansionSchema.parse(expansionData);

const textsSchema = z
  .object({
    npcs: npcTextsSchema.shape.npcs,
    conversations: npcTextsSchema.shape.conversations.unwrap(),
    /** Kwestie stałych mieszkańców o rozbudowie: obowiązuje wpis z najwyższym osiągniętym poziomem. */
    levelLines: z.array(
      z
        .object({
          npc: z.string().min(1),
          level: z.number().int().min(2).max(HIDEOUT_MAX_LEVEL),
          lines: z.array(z.string().min(1)).min(1),
        })
        .strict(),
    ),
  })
  .strict();
const expansionTexts = textsSchema.parse(expansionTextData);
export const expansionNpcIds: ReadonlySet<string> = new Set(
  expansionTexts.npcs.map(({ id }) => id),
);

/** Układ z rozbudową; `screens` i `flyers` czyta `HubExpansionView`, `sounds` — `hubAmbienceSources`. */
export type ExpandedHubLayout = HubLayout & {
  screens?: HubScreenDef[];
  flyers?: HubFlyerDef[];
  sounds?: AmbienceSource[];
};

const LISTS = [
  'blocks',
  'decor',
  'lights',
  'panels',
  'decals',
  'neonTexts',
  'ambientFx',
  'npcs',
  'zones',
] as const;

const samePlace = (
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): boolean => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.01;

function without<
  T extends { position: { x: number; y: number; z: number }; model?: string },
>(list: readonly T[], removed: readonly T['position'][], what: string): T[] {
  for (const place of removed)
    if (!list.some(({ position }) => samePlace(position, place)))
      throw new Error(
        `Rozbudowa kryjówki: brak elementu ${what} ${JSON.stringify(place)}. Uruchom tools/hub/kamienna/build.mjs.`,
      );
  return list.filter(
    ({ position }) => !removed.some((place) => samePlace(position, place)),
  );
}

type Shift = z.infer<typeof expansionSchema>['open']['shift'];

/** Rekwizyty i miejsca spraw przy dawnej bramie, przeniesione do nowej. */
function moved(base: HubLayout, shift: Shift): Partial<HubLayout> {
  const used = new Set<string>();
  const by = <T extends { x: number; y: number; z: number }>(
    id: string,
    p: T,
  ): T => {
    const d = shift[id];
    if (!d) return p;
    used.add(id);
    return { ...p, x: p.x + d.x, y: p.y + d.y, z: p.z + d.z };
  };
  const props = base.props?.map((prop) =>
    shift[prop.id]
      ? {
          ...prop,
          focus: {
            ...prop.focus,
            position: by(prop.id, prop.focus.position),
          },
        }
      : prop,
  );
  const favors = base.favors && {
    spots: base.favors.spots.map((spot) => ({
      ...spot,
      focus: { ...spot.focus, position: by(spot.id, spot.focus.position) },
      ...(spot.item && {
        item: { ...spot.item, position: by(spot.id, spot.item.position) },
      }),
    })),
    traces: base.favors.traces.map((trace) => ({
      ...trace,
      position: by(trace.favor, trace.position),
      ...(trace.focus && {
        focus: {
          ...trace.focus,
          position: by(trace.favor, trace.focus.position),
        },
      }),
    })),
  };
  for (const id of Object.keys(shift))
    if (!used.has(id))
      throw new Error(
        `Rozbudowa kryjówki: brak rekwizytu ${id}. Uruchom tools/hub/kamienna/build.mjs.`,
      );
  return { ...(props && { props }), ...(favors && { favors }) };
}

/** Dokłada do układu bazowego sale kupione w stacji ROZBUDOWA. Wywoływać przed `applyHubCampaign`. */
export function applyHubExpansion(
  base: HubLayout,
  state: HideoutState | undefined,
  headcount = movementHeadcount({
    playerLevel: 1,
    hideoutLevel: hideoutLevel(state),
    missions: 0,
  }),
): ExpandedHubLayout {
  if (base.id !== hubExpansion.layoutId) return base;
  const { facilities } = hideoutUpgrades;
  const owned = new Map(facilities.map((f) => [f.id, hideoutTier(state, f)]));
  const bought = [...owned.values()].reduce((sum, n) => sum + n, 0);
  const level = hideoutLevel(state);
  const shown = ({ when }: Piece): boolean => {
    const tier = when.facility ? owned.get(when.facility)! : 0;
    return (
      tier >= (when.min ?? 0) &&
      tier <= (when.max ?? Infinity) &&
      level >= (when.level ?? 1) &&
      bought >= (when.bought ?? 0) &&
      headcount >= (when.strength ?? 0) &&
      headcount < (when.strengthBelow ?? Infinity) &&
      // Sale stoją dopiero za otwartą bramą.
      (when.facility === undefined || bought > 0)
    );
  };
  const result: ExpandedHubLayout = { ...base };
  if (bought > 0) {
    const { remove, shift, playerSpawn, playerSpawnYawDeg } = hubExpansion.open;
    Object.assign(result, moved(base, shift));
    result.playerSpawn = playerSpawn;
    result.playerSpawnYawDeg = playerSpawnYawDeg;
    result.blocks = without(base.blocks, remove.blocks, 'bloku');
    result.decor = without(base.decor ?? [], remove.decor, 'dekoracji');
  }
  for (const piece of hubExpansion.pieces.filter(shown)) {
    for (const key of LISTS) {
      const extra = piece[key];
      if (extra)
        Object.assign(result, { [key]: [...(result[key] ?? []), ...extra] });
    }
    // Skrzydło przed Kuźnią: jego prostokąt zachodzi na prostokąt sąsiada.
    if (piece.rooms) result.rooms = [...piece.rooms, ...(result.rooms ?? [])];
    if (piece.screens)
      result.screens = [...(result.screens ?? []), ...piece.screens];
    if (piece.flyers)
      result.flyers = [...(result.flyers ?? []), ...piece.flyers];
    if (piece.sounds)
      result.sounds = [...(result.sounds ?? []), ...piece.sounds];
    const { gear } = piece;
    if (gear)
      result.npcs = result.npcs?.map((npc) => {
        const rifle = npc.rifle && gear[npc.id];
        return rifle ? { ...npc, rifle } : npc;
      });
  }
  result.neonTexts = result.neonTexts?.map((neon) =>
    /\{(level|people)\}/.test(neon.text)
      ? { ...neon, text: format(neon.text, { level, people: headcount }) }
      : neon,
  );
  return result;
}

/** Zapasy w magazynie na danym poziomie kryjówki: zapełnienie 0–1 i na ile dni starczą. Kosmetyka. */
export function hubStock(level: number): {
  water: number;
  food: number;
  ammo: number;
  parts: number;
  days: number;
} {
  const k =
    (Math.max(1, Math.min(HIDEOUT_MAX_LEVEL, level)) - 1) /
    (HIDEOUT_MAX_LEVEL - 1);
  const fill = (start: number): number => start + (1 - start) * k;
  return {
    water: fill(0.42),
    food: fill(0.3),
    ammo: fill(0.24),
    parts: fill(0.16),
    days: Math.round(6 + 84 * k * k),
  };
}

/**
 * Teksty mieszkańców skrzydła obecnych w układzie (rozmowa wymaga kompletu uczestników) i kwestie
 * pozostałych o rozbudowie, dołożone na początek ich puli.
 */
export function applyExpansionTexts(
  texts: NpcTexts,
  layout: HubLayout,
  level = 1,
): NpcTexts {
  if (layout.id !== hubExpansion.layoutId) return texts;
  const present = new Set((layout.npcs ?? []).map(({ id }) => id));
  const npcs = expansionTexts.npcs.filter(({ id }) => present.has(id));
  const news = new Map<string, { level: number; lines: string[] }>();
  for (const entry of expansionTexts.levelLines)
    if (entry.level <= level && entry.level > (news.get(entry.npc)?.level ?? 0))
      news.set(entry.npc, entry);
  if (npcs.length === 0 && news.size === 0) return texts;
  return {
    ...texts,
    npcs: [...texts.npcs, ...npcs].map((npc) => {
      const extra = news.get(npc.id)?.lines;
      return extra ? { ...npc, lines: [...extra, ...npc.lines] } : npc;
    }),
    conversations: [
      ...(texts.conversations ?? []),
      ...expansionTexts.conversations.filter(({ npcs: ids }) =>
        ids.every((id) => present.has(id)),
      ),
    ],
  };
}
