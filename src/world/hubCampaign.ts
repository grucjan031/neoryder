import { z } from 'zod';
import sideFurniture from '../data/hub/sideFurniture.json';
import npcData from '../data/hub/npcs.pl.json';
import {
  hubLayoutSchema,
  hubNpcSchema,
  type HubLayout,
  type HubNpcDef,
} from './hubSchema';
import {
  npcTextsSchema,
  type NpcConversation,
  type NpcText,
  type NpcTexts,
} from './hubNpcs';

const contractFurniture = hubLayoutSchema.shape.campaignFurniture
  .unwrap()
  .parse(sideFurniture);

const guests = z
  .array(
    z
      .object({
        after: z.string().min(1),
        until: z.string().min(1).optional(),
        host: z.string().min(1),
        npc: hubNpcSchema,
        text: npcTextsSchema.shape.npcs.element,
      })
      .refine(
        (g) => g.npc.id === g.text.id,
        'Id postaci i jej dialogu muszą się zgadzać.',
      ),
  )
  .parse(npcData.campaignGuests);

/** Czy element z warunkiem kampanii jest widoczny przy danym postępie (`after` ukończone, `until` jeszcze nie). */
export function campaignVisible(
  gate: { after?: string; until?: string },
  completed: ReadonlySet<string>,
): boolean {
  if (gate.after !== undefined && !completed.has(gate.after)) return false;
  if (gate.until !== undefined && completed.has(gate.until)) return false;
  return true;
}

function presentGuests(
  residents: readonly { id: string; after?: string; until?: string }[],
  completed: ReadonlySet<string>,
) {
  const ids = new Set(
    residents.filter((n) => campaignVisible(n, completed)).map((n) => n.id),
  );
  // Komenda debug przyjmuje również nieciągły postęp. Wtedy wybieramy najpóźniejszy pobyt gościa.
  const present = new Map<string, (typeof guests)[number]>();
  for (const guest of guests)
    if (
      campaignVisible(guest, completed) &&
      campaignVisible(guest.npc, completed) &&
      ids.has(guest.host) &&
      !ids.has(guest.npc.id)
    )
      present.set(guest.npc.id, guest);
  return [...present.values()];
}

/** Pozycja NPC wg postępu: ostatni pasujący wariant `campaignPositions` wygrywa. */
export function campaignNpc(
  npc: HubNpcDef,
  completed: ReadonlySet<string>,
): HubNpcDef {
  const variants = (npc.campaignPositions ?? []).filter(({ after }) =>
    completed.has(after),
  );
  const last = variants[variants.length - 1];
  if (!last) return npc;
  const next: HubNpcDef = { ...npc, position: last.position };
  if (last.rotationDeg !== undefined) next.rotationDeg = last.rotationDeg;
  return next;
}

/** Układ po filtrze kampanii: widoczne panele, napisy i dekoracje oraz pozycje NPC. */
export function applyHubCampaign(
  layout: HubLayout,
  completed: ReadonlySet<string>,
): HubLayout {
  const visible = <T extends { after?: string; until?: string }>(
    list: T[] | undefined,
  ): T[] | undefined =>
    list?.filter((item) => campaignVisible(item, completed));
  const result: HubLayout = { ...layout };
  if (layout.campaignFurniture)
    result.campaignFurniture = visible(layout.campaignFurniture);
  if (layout.id === 'hideout')
    result.campaignFurniture = [
      ...(result.campaignFurniture ?? []),
      ...contractFurniture.filter((item) => campaignVisible(item, completed)),
    ];
  if (layout.lights)
    result.lights = visible(layout.lights)?.map((light) => {
      if (!light.until) return light;
      const active = { ...light };
      delete active.until;
      return active;
    });
  if (layout.fires) result.fires = visible(layout.fires);
  if (layout.setPieces) result.setPieces = visible(layout.setPieces);
  if (layout.panels) result.panels = visible(layout.panels);
  if (layout.neonTexts) result.neonTexts = visible(layout.neonTexts);
  if (layout.decor) result.decor = visible(layout.decor);
  if (layout.npcs)
    result.npcs = layout.npcs
      .filter((npc) => campaignVisible(npc, completed))
      .map((npc) => campaignNpc(npc, completed));
  if (result.npcs)
    for (const guest of presentGuests(result.npcs, completed))
      result.npcs.push(campaignNpc(guest.npc, completed));
  return result;
}

/** Teksty po filtrze kampanii: rozmowy `after`/`until` oraz stałe `campaignLines` dopisane do `lines`. */
export function applyCampaignTexts(
  texts: NpcTexts,
  completed: ReadonlySet<string>,
): NpcTexts {
  const npcs: NpcText[] = [
    ...texts.npcs,
    ...presentGuests(texts.residents ?? texts.npcs, completed).map(
      (guest) => guest.text,
    ),
  ].map((npc) => {
    const extra = (npc.campaignLines ?? [])
      .filter(({ after }) => completed.has(after))
      .flatMap(({ lines }) => lines);
    return extra.length > 0 ? { ...npc, lines: [...npc.lines, ...extra] } : npc;
  });
  const result: NpcTexts = { ...texts, npcs };
  if (texts.conversations)
    result.conversations = texts.conversations.filter(
      (conversation: NpcConversation) =>
        campaignVisible(conversation, completed),
    );
  return result;
}

/** Wszystkie id misji użyte w polach kampanii układu i tekstów. */
export function collectCampaignMissionIds(
  layout: HubLayout,
  texts: NpcTexts,
): string[] {
  const ids: string[] = [];
  const gate = (item: { after?: string; until?: string }): void => {
    if (item.after !== undefined) ids.push(item.after);
    if (item.until !== undefined) ids.push(item.until);
  };
  layout.campaignFurniture?.forEach(gate);
  if (layout.id === 'hideout') contractFurniture.forEach(gate);
  layout.lights?.forEach(gate);
  layout.fires?.forEach(gate);
  layout.setPieces?.forEach(gate);
  layout.panels?.forEach(gate);
  layout.neonTexts?.forEach(gate);
  layout.decor?.forEach(gate);
  if (layout.id === 'hideout')
    for (const guest of guests) {
      gate(guest);
      gate(guest.npc);
      for (const p of guest.npc.campaignPositions ?? []) ids.push(p.after);
    }
  for (const npc of layout.npcs ?? []) {
    gate(npc);
    for (const { after } of npc.campaignPositions ?? []) ids.push(after);
  }
  texts.conversations?.forEach(gate);
  for (const npc of texts.npcs) {
    for (const { after } of npc.campaignLines ?? []) ids.push(after);
    ids.push(...Object.keys(npc.reactions?.afterMission ?? {}));
  }
  return ids;
}

/** Rzuca błąd dla id misji, której nie ma w danych (`known`). */
export function assertCampaignMissions(
  layout: HubLayout,
  texts: NpcTexts,
  known: ReadonlySet<string>,
): void {
  for (const id of collectCampaignMissionIds(layout, texts))
    if (!known.has(id))
      throw new Error(`Nieznana misja w kampanii kryjówki: ${id}.`);
}
