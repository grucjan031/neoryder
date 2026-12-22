import { expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import npcData from '../../src/data/hub/npcs.pl.json';
import boundsData from '../../src/data/render/mapModelBounds.json';
import { tuning } from '../../src/core/tuning';
import { HubArrival } from '../../src/world/hubArrival';
import {
  applyCampaignTexts,
  applyHubCampaign,
} from '../../src/world/hubCampaign';
import { HubChatter } from '../../src/world/hubChatter';
import {
  loadNpcTexts,
  NpcDialogue,
  npcHeight,
  npcRootPosition,
  NpcRuntime,
} from '../../src/world/hubNpcs';
import { hubLayoutSchema, loadHubLayout } from '../../src/world/hubSchema';
import {
  applyHubShift,
  applyShiftTexts,
  HUB_SHIFTS,
  hubShiftFor,
  hubShifts,
  hubShiftTexts,
} from '../../src/world/hubShift';
import { missionDefinitions } from '../../src/world/missions';

const layout = loadHubLayout(hideoutData);
const missions = [...missionDefinitions.keys()].filter((id) =>
  /^m\d\d-/.test(id),
);
const stages = [0, 1, 2, 4, 6, 8, 10, 13, 14, 15, 17, 19, 20].map(
  (n) => new Set(missions.slice(0, n)),
);
const at = (shift: (typeof HUB_SHIFTS)[number], stage = stages[0]!) =>
  applyHubShift(applyHubCampaign(layout, stage), shift);

it('pora idzie z liczbą powrotów i drzemek, pierwsza wizyta to wieczór', () => {
  const turn = (runs: number, naps = 0) =>
    hubShiftFor({ stats: { runs } } as never, naps);
  expect([0, 1, 2, 3].map((n) => turn(n))).toEqual([
    'evening',
    'night',
    'dawn',
    'evening',
  ]);
  expect(turn(1, 1)).toBe('dawn');
  expect(turn(-4, -2)).toBe('evening');
});

it('wieczór to układ bazowy, a inne mapy nie znają pór', () => {
  const evening = at('evening');
  // Wieczorem tylko Jarek i Ewa przesiadają się pod scenę na koncert.
  const seated = ({ id }: { id: string }) => id !== 'jarek' && id !== 'ewa';
  expect(evening.npcs!.filter(seated)).toEqual(
    applyHubCampaign(layout, stages[0]!).npcs!.filter(seated),
  );
  expect(evening.lights).toEqual(applyHubCampaign(layout, stages[0]!).lights);
  const other = { ...layout, id: 'inna' };
  expect(applyHubShift(other, 'night')).toBe(other);
});

it.each(HUB_SHIFTS)(
  'pora %s: układ jest poprawny na każdym etapie kampanii',
  (shift) => {
    for (const stage of stages) {
      // Pacjentka na łóżku zabiegowym nie stoi na podłodze, jak każdy gość spoza układu.
      const now = at(shift, stage);
      now.npcs = now.npcs!.filter((npc) => !npc.bedRest);
      const result = hubLayoutSchema.safeParse(now);
      expect(
        result.success ? [] : result.error.issues.map((i) => i.message),
        `${shift}, ukończone: ${stage.size}`,
      ).toEqual([]);
    }
  },
);

it.each(HUB_SHIFTS)('pora %s: nikt nie zajmuje cudzego miejsca', (shift) => {
  for (const stage of stages) {
    const still = at(shift, stage).npcs!.filter((npc) => !npc.route);
    for (const [i, a] of still.entries())
      for (const b of still.slice(i + 1)) {
        const level =
          Math.abs((a.position.y ?? 0) - (b.position.y ?? 0)) >=
          Math.min(npcHeight(a), npcHeight(b));
        const apart = Math.hypot(
          a.position.x - b.position.x,
          a.position.z - b.position.z,
        );
        expect(
          level || apart >= 0.7,
          `${shift}/${stage.size}: ${a.id} i ${b.id} (${apart.toFixed(2)} m)`,
        ).toBe(true);
      }
  }
});

it('leżący mają pod sobą posłanie, siedzący siedzisko', () => {
  const bounds = boundsData as unknown as Record<
    string,
    { min: number[]; max: number[] }
  >;
  for (const shift of HUB_SHIFTS)
    for (const npc of at(shift).npcs!) {
      const { x, z } = npc.position;
      const y = npc.position.y ?? 0;
      // Posłania to modele z łóżkami; materac leży poniżej szczytu ramy.
      const bed = layout.decor!.some((d) => {
        const b = /bunk|cot|bed/.test(d.model) ? bounds[d.model] : undefined;
        if (!b) return false;
        const turned = Math.abs(Math.sin(d.yaw ?? 0)) > 0.7;
        const [hx, hz] = turned
          ? [b.max[2]!, b.max[0]!]
          : [b.max[0]!, b.max[2]!];
        return (
          Math.abs(d.position.x - x) < hx &&
          Math.abs(d.position.z - z) < hz &&
          d.position.y < y &&
          d.position.y + b.max[1]! > y - 0.05
        );
      });
      if (npc.lying) expect(bed, `${shift}: ${npc.id} w powietrzu`).toBe(true);
      if (npc.seat)
        expect(
          layout.blocks.some(
            (b) =>
              Math.abs(b.position.x - x) < b.size.x / 2 &&
              Math.abs(b.position.z - z) < b.size.z / 2 &&
              Math.abs(b.position.y + b.size.y / 2 - y - npc.seat!.heightM) <
                0.02,
          ),
          `${shift}: ${npc.id} siedzi w powietrzu`,
        ).toBe(true);
    }
});

it('teksty pór: każda postać istnieje i ma kwestię na każdą porę poza wieczorem', () => {
  const texts = loadNpcTexts(npcData, layout.npcs!);
  const ids = texts.npcs.map(({ id }) => id).sort();
  for (const shift of ['night', 'dawn'] as const) {
    const own = hubShiftTexts.get(shift)!;
    expect(own.npcs.map(({ id }) => id).sort()).toEqual(ids);
    for (const id of Object.keys(hubShifts.get(shift)!.npcs))
      expect(ids).toContain(id);
    for (const { npcs, lines } of own.conversations)
      for (const { npc } of lines) expect(npcs).toContain(npc);
  }
});

it.each(HUB_SHIFTS)(
  'pora %s: rozmowy budują się na każdym etapie, a śpiący w nich nie biorą udziału',
  (shift) => {
    for (const stage of stages) {
      const now = at(shift, stage);
      const texts = applyShiftTexts(
        applyCampaignTexts(loadNpcTexts(npcData, layout.npcs!), stage),
        now,
        shift,
      );
      const positions = new Map(
        now.npcs!.map((npc) => [
          npc.id,
          { ...npc.position, y: npc.position.y ?? 0 },
        ]),
      );
      for (const [voice, host] of Object.entries(texts.radioVoices ?? {}))
        if (positions.has(host)) positions.set(voice, positions.get(host)!);
      expect(
        () => new HubChatter(texts.conversations!, positions, tuning.hub),
      ).not.toThrow();
      const sleepers = now.npcs!.filter((n) => n.asleep).map((n) => n.id);
      for (const conversation of texts.conversations!)
        for (const id of conversation.npcs) expect(sleepers).not.toContain(id);
      // Audycja musi istnieć o każdej porze: włącza ją rekwizyt radia.
      expect(
        texts.conversations!.filter((c) => c.id === 'lena_radio_broadcast'),
      ).toHaveLength(1);
    }
  },
);

it('rozmowa zaczyna się od kwestii pory, a śpiący mówi tylko przez sen', () => {
  const now = at('night');
  const texts = applyShiftTexts(
    loadNpcTexts(npcData, layout.npcs!),
    now,
    'night',
  );
  const own = hubShiftTexts.get('night')!;
  const lines = (id: string) => own.npcs.find((n) => n.id === id)!.lines;
  const dialogue = new NpcDialogue(texts.npcs, (_id, count) => count - 1);
  expect(lines('kaja')).toContain(dialogue.talk('kaja')!.line);
  const sleeper = texts.npcs.find((n) => n.id === 'hela')!;
  expect(sleeper.lines).toEqual(lines('hela'));
  expect(sleeper.reactions?.victory).toBeUndefined();
});

it('śpiący zleceniodawca opowiada o skończonym zleceniu, ale nie wita sam', () => {
  const now = at('night');
  const texts = applyShiftTexts(
    loadNpcTexts(npcData, layout.npcs!),
    now,
    'night',
  );
  const bajt = now.npcs!.find(({ id }) => id === 'bajt')!;
  expect(bajt.asleep).toBe(true);
  const arrival = new HubArrival(
    { kind: 'victory', key: 'z04', missionId: 'z04-druga-kopia' },
    texts.npcs,
    [bajt],
    { x: 0, y: 0, z: 0 },
  );
  expect(arrival.greet()).toBeNull();
  const own = texts.npcs.find(({ id }) => id === 'bajt')!;
  expect(own.reactions!.afterMission!['z04-druga-kopia']).toContain(
    arrival.react('bajt')!.line,
  );
});

it('leżący spoczywa na materacu i nie reaguje na gracza', () => {
  const def = at('night').npcs!.find((n) => n.id === 'hela')!;
  expect(def.lying).toBe(true);
  const root = npcRootPosition(def, 0);
  // Stopy w kierunku +Z od środka posłania, plecy tuż nad materacem.
  expect(root.z).toBeCloseTo(def.position.z + 0.9);
  expect(root.y).toBeGreaterThan(def.position.y!);
  const runtime = new NpcRuntime(def, tuning.hub);
  const before = { ...runtime.look };
  for (let i = 0; i < 120; i++)
    runtime.step(1 / 60, { x: def.position.x, y: 5.5, z: -9 }, true);
  expect(runtime.look).toEqual(before);
  expect(runtime.animation(true)).toBe('Idle_Loop');
});
