import { z } from 'zod';
import shiftData from '../data/hub/shifts.json';
import shiftTextData from '../data/hub/shifts.pl.json';
import type { MetaState } from '../core/metaTypes';
import { hubLayoutSchema, hubNpcSchema } from './hubSchema';
import type { HubLayout, HubNpcDef } from './hubSchema';
import { npcTextsSchema } from './hubNpcs';
import type { NpcTexts } from './hubNpcs';

/** Pory stacji w kolejności, w jakiej następują. Wieczór to układ bazowy z `hideout.json`. */
export const HUB_SHIFTS = ['evening', 'night', 'dawn'] as const;
export type HubShift = (typeof HUB_SHIFTS)[number];

const color = z.string().regex(/^#[0-9a-f]{6}$/);
const factor = z.number().finite().nonnegative();
const npcShape = hubNpcSchema.shape;

/** Miejsce i zajęcie mieszkańca o danej porze; reszta definicji zostaje z układu bazowego. */
const shiftNpcSchema = z
  .object({
    position: npcShape.position,
    rotationDeg: npcShape.rotationDeg,
    animation: npcShape.animation,
    route: npcShape.route,
    seat: npcShape.seat,
    lying: npcShape.lying,
    asleep: npcShape.asleep,
    /** Obejmuje wartę o tej porze (np. zmienniczka, która wieczorem śpi). */
    rifle: npcShape.rifle,
  })
  .strict();

const shiftSchema = z
  .object({
    id: z.enum(HUB_SHIFTS),
    /** Mnożnik mocy lamp wg barwy; brak barwy = 1. */
    lights: z.record(color, factor),
    /** Mnożnik światła otoczenia i smug spod krat. */
    hemi: factor,
    shafts: factor,
    /** Mnożnik szerokości smug (brak = 1). */
    shaftWidth: factor.optional(),
    /** Barwa smug spod krat (brak = z układu). */
    shaftColor: z.enum(['#fff1d6', '#3d7bff', '#b4c2f0']).optional(),
    /** Barwy otoczenia zamiast tych z motywu. */
    render: z
      .object({ hemiSky: color, hemiGround: color, fogColor: color })
      .partial()
      .strict()
      .optional(),
    /** Podmiany modeli na wersję z tej pory, np. jaśniejsze niebo nad kratą. */
    models: z.record(z.string().min(1), z.string().min(1)).optional(),
    /** Mnożnik głośności źródeł dźwięku wg rodzaju. */
    sounds: z.record(z.string().min(1), factor),
    /** Zgaszone lampy: światła i świecące modele w promieniu `r` od punktu. */
    off: z.array(
      z
        .object({
          x: z.number(),
          y: z.number(),
          z: z.number(),
          r: z.number().positive(),
        })
        .strict(),
    ),
    npcs: z.record(z.string().min(1), shiftNpcSchema),
    decor: hubLayoutSchema.shape.decor.unwrap().optional(),
    extraLights: hubLayoutSchema.shape.lights.unwrap().optional(),
  })
  .strict();
export type HubShiftDef = z.infer<typeof shiftSchema>;

const shiftTextSchema = z
  .object({
    id: z.enum(HUB_SHIFTS),
    label: z.string().min(1),
    clock: z.string().regex(/^\d{1,2}:\d{2}$/),
    caption: z.string().min(1),
    board: z.array(z.string().min(1)).min(1).optional(),
    /** Kwestie pory: przed stałymi, a u śpiących zamiast nich. */
    npcs: z.array(
      z.object({
        id: z.string().min(1),
        lines: z.array(z.string().min(1)).min(1),
      }),
    ),
    /** Rozmowy pory; `id` już istniejące w tekstach stałych zastępuje tamtą rozmowę. */
    conversations: npcTextsSchema.shape.conversations.unwrap(),
  })
  .strict();
export type HubShiftText = z.infer<typeof shiftTextSchema>;

const byId = <T extends { id: HubShift }>(list: readonly T[], what: string) => {
  const map = new Map(list.map((item) => [item.id, item]));
  for (const id of HUB_SHIFTS)
    if (!map.has(id)) throw new Error(`Brak pory ${id} w ${what}.`);
  return map as ReadonlyMap<HubShift, T>;
};

export const hubShifts = byId(
  z.array(shiftSchema).parse(shiftData.shifts),
  'shifts.json',
);
export const hubShiftTexts = byId(
  z.array(shiftTextSchema).parse(shiftTextData.shifts),
  'shifts.pl.json',
);

export const isHubShift = (id: string): id is HubShift =>
  (HUB_SHIFTS as readonly string[]).includes(id);

/** Każdy powrót z wyprawy i każda drzemka przesuwa zegar stacji o jedną porę. */
export function hubShiftFor(
  meta: Pick<MetaState, 'stats'>,
  naps: number,
): HubShift {
  const turn = Math.max(0, meta.stats.runs) + Math.max(0, naps);
  return HUB_SHIFTS[turn % HUB_SHIFTS.length]!;
}

/** Świecące modele, które mają zgaszony odpowiednik. */
const UNLIT: readonly (readonly [RegExp, string])[] = [
  [/^kz_tube_(?!off$)/, 'kz_tube_off'],
  [/^kz_lantern_(?!off$)/, 'kz_lantern_off'],
  [/^kz_window_(?!dark$)/, 'kz_window_dark'],
  [/^kz_lamp_(?!off$)/, 'kz_lamp_off'],
];
const unlit = (model: string): string | null =>
  UNLIT.find(([lit]) => lit.test(model))?.[1] ?? null;

function shiftNpc(npc: HubNpcDef, def: HubShiftDef): HubNpcDef {
  const change = def.npcs[npc.id];
  // Gość kampanii w łóżku zabiegowym ma swoje miejsce niezależnie od pory.
  if (!change || npc.bedRest) return npc;
  const next: HubNpcDef = {
    id: npc.id,
    accent: npc.accent,
    position: change.position,
    rotationDeg: change.rotationDeg,
  };
  if (npc.scale !== undefined) next.scale = npc.scale;
  if (npc.look !== undefined) next.look = npc.look;
  if (npc.until !== undefined) next.until = npc.until;
  if (change.animation !== undefined) next.animation = change.animation;
  if (change.route !== undefined) next.route = change.route;
  if (change.seat !== undefined) next.seat = change.seat;
  if (change.lying) next.lying = true;
  if (change.asleep) next.asleep = true;
  // Zmiana miejsca nie odkłada broni; robi to dopiero krzesło albo prycza.
  const rifle = change.rifle ?? npc.rifle;
  if (rifle && !change.seat && !change.lying) next.rifle = rifle;
  return next;
}

/** Układ o danej porze. Wywoływać po `applyHubCampaign`. */
export function applyHubShift(layout: HubLayout, shift: HubShift): HubLayout {
  if (layout.id !== 'hideout') return layout;
  const def = hubShifts.get(shift)!;
  const dark = (p: { x: number; y: number; z: number }): boolean =>
    def.off.some((o) => Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) <= o.r);
  const result: HubLayout = { ...layout };
  if (layout.lights)
    result.lights = [
      ...layout.lights
        .filter((light) => !dark(light.position))
        .map((light) => {
          const gain = def.lights[light.color] ?? 1;
          return gain === 1
            ? light
            : { ...light, intensity: light.intensity * gain };
        }),
      ...(def.extraLights ?? []),
    ];
  if (layout.decor)
    result.decor = [
      ...layout.decor.map((item) => {
        const model = dark(item.position)
          ? unlit(item.model)
          : def.models?.[item.model];
        return model ? { ...item, model } : item;
      }),
      ...(def.decor ?? []),
    ];
  if (layout.panels)
    result.panels = layout.panels.filter(
      (panel) => panel.kind !== 'glow' || !dark(panel.position),
    );
  const board = hubShiftTexts.get(shift)!.board;
  if (layout.setPieces)
    result.setPieces = layout.setPieces.map((piece) =>
      piece.kind === 'lightShaft'
        ? {
            ...piece,
            color: def.shaftColor ?? piece.color,
            size: {
              x: piece.size.x * (def.shaftWidth ?? 1),
              y: piece.size.y,
              z: piece.size.z * (def.shaftWidth ?? 1),
            },
            intensity: piece.intensity * def.shafts,
          }
        : piece.kind === 'departureBoard' && board
          ? { ...piece, rows: board }
          : piece,
    );
  if (layout.npcs) result.npcs = layout.npcs.map((npc) => shiftNpc(npc, def));
  return result;
}

/** Teksty o danej porze: kwestie mieszkańców i rozmowy tych, którzy nie śpią. */
export function applyShiftTexts(
  texts: NpcTexts,
  layout: HubLayout,
  shift: HubShift,
): NpcTexts {
  if (layout.id !== 'hideout') return texts;
  const own = hubShiftTexts.get(shift)!;
  const lines = new Map(own.npcs.map((npc) => [npc.id, npc.lines]));
  const asleep = new Set(
    (layout.npcs ?? []).filter((npc) => npc.asleep).map(({ id }) => id),
  );
  const present = new Set((layout.npcs ?? []).map(({ id }) => id));
  const replaced = new Set(own.conversations.map(({ id }) => id));
  const voices = texts.radioVoices ?? {};
  return {
    ...texts,
    npcs: texts.npcs.map((npc) => {
      const extra = lines.get(npc.id);
      if (!asleep.has(npc.id))
        return extra
          ? { ...npc, lines: [...extra, ...npc.lines], fresh: extra.length }
          : npc;
      const sleeper = { ...npc, lines: extra ?? npc.lines };
      // Ogólne powitania przesypia, ale o skończonej misji opowie wyrwany ze snu.
      const afterMission = npc.reactions?.afterMission;
      if (afterMission) sleeper.reactions = { afterMission };
      else delete sleeper.reactions;
      return sleeper;
    }),
    conversations: [
      ...(texts.conversations ?? []).filter(({ id }) => !replaced.has(id)),
      ...own.conversations,
    ].filter(({ npcs }) =>
      npcs.every((id) => {
        const host = voices[id] ?? id;
        return present.has(host) && !asleep.has(host);
      }),
    ),
  };
}
