import trophyData from '../../src/data/hub/trophies.json';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import npcTextData from '../../src/data/hub/npcs.pl.json';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { HubArrival, hubArrivalContext } from '../../src/world/hubArrival';
import {
  applyCampaignTexts,
  applyHubCampaign,
  assertCampaignMissions,
  campaignVisible,
  collectCampaignMissionIds,
} from '../../src/world/hubCampaign';
import { loadNpcTexts, NpcDialogue } from '../../src/world/hubNpcs';
import { hubLayoutSchema, loadHubLayout } from '../../src/world/hubSchema';
import { favorToken, hubFavorTexts } from '../../src/world/hubFavors';
import { missionDefinitions } from '../../src/world/missions';
import { auditMap } from '../../src/world/mapAudit';
import { lifeLayout, lifeTexts } from '../fixtures/hubLife';

const M1 = 'm01-maszty';
const M3 = 'm03-list-przewozowy';
const M6 = 'm06-odlewnia';
const M14 = 'm14-palacz';
const M16 = 'm16-sala-monitorow';
const M18 = 'm18-strojenie';
const layout = loadHubLayout(hideoutData);
const texts = loadNpcTexts(npcTextData, layout.npcs);

it('zleceniodawcy są dostępni po kampanii, a każde zlecenie dodaje rekwizyt i reakcję', () => {
  const all = [...missionDefinitions.values()];
  const campaign = new Set(all.filter((m) => !m.kind).map((m) => m.id));
  const before = applyHubCampaign(layout, campaign);
  for (const mission of all.filter((m) => m.kind === 'side')) {
    const contact = mission.contract!.contact;
    expect(before.npcs?.some((npc) => npc.id === contact)).toBe(true);
    const after = new Set([...campaign, mission.id]);
    const furniture = applyHubCampaign(layout, after).campaignFurniture ?? [];
    expect(furniture.filter((item) => item.after === mission.id)).toHaveLength(
      1,
    );
    expect(
      before.campaignFurniture?.some((item) => item.after === mission.id),
    ).toBe(false);
    const npc = applyCampaignTexts(texts, after).npcs.find(
      (n) => n.id === contact,
    );
    const reaction = npc?.reactions?.afterMission?.[mission.id]?.[0];
    expect(reaction).toBeTruthy();
    expect(npc?.lines).toContain(reaction);
  }
});

it('przywraca ogień i światło Tomasza, wyłącza awaryjną lampę, pokazuje epilog obecnych NPC', () => {
  const all = [...missionDefinitions.values()].sort(
    (a, b) => a.number - b.number,
  );
  for (let i = 0; i <= all.length; i++) {
    const progress = new Set(all.slice(0, i).map((m) => m.id)),
      hub = applyHubCampaign(layout, progress),
      dialogue = applyCampaignTexts(texts, progress);
    const finished = progress.has('m20-cisza');
    for (const c of dialogue.conversations ?? [])
      for (const line of c.lines)
        expect(
          hub.npcs!.some(
            (n) => n.id === (dialogue.radioVoices?.[line.npc] ?? line.npc),
          ),
        ).toBe(true);
    const barrel = hub.lights!.filter(
      (l) =>
        l.position.x === -8.2 && l.position.z === -17.6 && l.position.y === 1.9,
    );
    expect(barrel).toHaveLength(1);
    expect(barrel[0]).toMatchObject(
      finished
        ? { color: '#ffae1a', intensity: 14, range: 7 }
        : {
            color: '#ffae1a',
            intensity: 14,
            range: 7,
            flicker: { pattern: 'fail', strength: 0.25, periodS: 1.3 },
          },
    );
    expect(hub.fires!.some((f) => f.after === 'm20-cisza')).toBe(finished);
    expect(hub.lights!.some((l) => l.after === 'm20-cisza')).toBe(finished);
    expect(hub.neonTexts!.some((s) => s.text === 'TABLICA PUSTA')).toBe(
      finished,
    );
    if (finished) {
      expect(hub.decor!.some((d) => d.until === 'm20-cisza')).toBe(false);
      expect(hub.npcs!.find((n) => n.id === 'ida')!.position.z).toBe(-18.95);
      for (const name of ['bajt', 'wolan', 'szron', 'mira'])
        expect(dialogue.npcs.find((n) => n.id === name)!.lines).toContain(
          missionDefinitions
            .get('m20-cisza')!
            .debrief.find((l) => l.speaker === name)!.text,
        );
    }
  }
});

it('po Pionie rozmowy prowadzą tylko obecni NPC, a Ida siedzi na peronie', () => {
  const progress = new Set([M18, 'm19-pion']);
  const active = applyHubCampaign(layout, progress).npcs!;
  const dialogue = applyCampaignTexts(texts, progress);
  for (const id of ['ida', 'mira', 'tymon', 'wolan', 'bajt']) {
    expect(active.some((n) => n.id === id)).toBe(true);
    expect(
      dialogue.npcs
        .find((n) => n.id === id)
        ?.campaignLines?.some((l) => l.after === 'm19-pion'),
    ).toBe(true);
  }
  for (const c of dialogue.conversations ?? [])
    for (const line of c.lines)
      expect(
        active.some(
          (n) => n.id === (dialogue.radioVoices?.[line.npc] ?? line.npc),
        ),
      ).toBe(true);
  expect(active.find((n) => n.id === 'ida')?.animation).toBe(
    'Sitting_Idle_Loop',
  );
  expect(
    applyHubCampaign(layout, new Set([M18])).npcs?.some((n) => n.id === 'ida'),
  ).toBe(false);
});

it('po zalaniu zostają woda, wyłamane drzwi i ognisko na peronie', () => {
  const before = applyHubCampaign(layout, new Set([M14]));
  const after = applyHubCampaign(layout, new Set([M14, 'm15-kamienna']));
  expect(after.fires).toEqual(
    before.fires!.filter((f) => f.position.z !== -17.6),
  );
  expect(
    after.setPieces!.filter((p) => p.kind === 'waterSurface'),
  ).toHaveLength(1);
  expect(
    before.setPieces!.filter((p) => p.kind === 'waterSurface'),
  ).toHaveLength(1);
  expect(
    after.decor!.filter((d) => d.after === 'm15-kamienna').map((d) => d.model),
  ).toEqual(expect.arrayContaining(['kz_home_door', 'kz_lantern_glass_c']));
  const m15 = 'm15-kamienna';
  expect(before.fires!.some((f) => f.until === m15)).toBe(true);
  expect(after.fires!.some((f) => f.until === m15)).toBe(false);
  expect(before.decor!.some((d) => d.after === m15)).toBe(false);
  const water = (hub: typeof layout) =>
    hub.setPieces!.find((p) => p.after === m15 && p.kind === 'waterSurface');
  expect(water(before)).toBeUndefined();
  // Tafla wyraźnie pod krawędzią peronu (0) i nad szynami (−1,3).
  expect(water(after)!.position.y).toBeLessThan(-0.4);
  expect(water(after)!.position.y).toBeGreaterThan(-1.3);
  const line =
    'Mam jego kłódkę. Wolałabym mieć klucz i słyszeć, jak z drugiej strony narzeka na zamek.';
  const mira = (completed: string[]) =>
    applyCampaignTexts(texts, new Set(completed)).npcs.find(
      (n) => n.id === 'mira',
    )!.lines;
  expect(mira([M14])).not.toContain(line);
  expect(mira([M14, m15])).toContain(line);
});

it('campaignVisible respektuje after i until', () => {
  const none = new Set<string>();
  const done = new Set([M1]);
  expect(campaignVisible({}, none)).toBe(true);
  expect(campaignVisible({ after: M1 }, none)).toBe(false);
  expect(campaignVisible({ after: M1 }, done)).toBe(true);
  expect(campaignVisible({ until: M1 }, none)).toBe(true);
  expect(campaignVisible({ until: M1 }, done)).toBe(false);
  expect(campaignVisible({ after: M1, until: M3 }, new Set([M1, M3]))).toBe(
    false,
  );
});

it('id misji w polach kampanii istnieją w danych misji', () => {
  const ids = collectCampaignMissionIds(layout, texts);
  expect(ids.length).toBeGreaterThan(0);
  expect(() =>
    assertCampaignMissions(
      layout,
      texts,
      new Set([
        ...missionDefinitions.keys(),
        ...hubFavorTexts.favors.map(({ id }) => favorToken(id)),
      ]),
    ),
  ).not.toThrow();
  expect(() => assertCampaignMissions(layout, texts, new Set())).toThrow(
    /Nieznana misja/,
  );
});

it('każda ukończona misja daje widoczny ślad i jedną aktualną rozmowę drużyny', () => {
  const missions = [...missionDefinitions.values()]
    .filter((m) => m.kind !== 'side')
    .sort((a, b) => a.number - b.number);
  const completed = new Set<string>();
  for (const [i, mission] of missions.entries()) {
    completed.add(mission.id);
    const hub = applyHubCampaign(layout, completed);
    const spatial = [
      hub.campaignFurniture,
      hub.decor,
      hub.neonTexts,
      hub.panels,
      hub.lights,
      hub.setPieces,
      hub.fires,
    ];
    expect(
      spatial.some((list) => list?.some((item) => item.after === mission.id)),
      mission.id,
    ).toBe(true);
    const team = applyCampaignTexts(texts, completed).conversations!.filter(
      (c) => c.id.startsWith('druzyna_'),
    );
    expect(team, mission.id).toHaveLength(1);
    expect(team[0]!.after).toBe(mission.id);
    expect(team[0]!.until).toBe(missions[i + 1]?.id);
    expect(team[0]!.lines.length).toBeGreaterThanOrEqual(3);
    expect(team[0]!.lines.length).toBeLessThanOrEqual(6);
    expect(team[0]!.npcs.includes('Nadia (radio)')).toBe(mission.number >= 2);
  }
});

it('układ przechodzi schemat na każdym etapie kampanii: goście stoją na podłodze i nikomu nie wchodzą w drogę', () => {
  const all = [...missionDefinitions.values()].sort(
    (a, b) => a.number - b.number,
  );
  for (let i = 0; i <= all.length; i++) {
    const done = new Set(all.slice(0, i).map((m) => m.id));
    const result = hubLayoutSchema.safeParse(applyHubCampaign(layout, done));
    // Mebli kampanii (`campaignFurniture`) ta reguła schematu nie widzi.
    const issues = (result.error?.issues ?? []).filter(
      (issue) => !issue.message.includes('bloku walkable'),
    );
    expect(issues, `po ${all[i - 1]?.id ?? 'starcie'}`).toEqual([]);
  }
});

it('audytuje wyposażenie M13 razem z koliderami stacji i usuwa je po ewakuacji', () => {
  const progress = new Set(['m04-ladunek-klasy-k', 'm13-kamerton']);
  const active = applyHubCampaign(layout, progress);
  const furniture = active.campaignFurniture!;
  expect(
    furniture.filter((item) => item.model === 'kz_field_cot'),
  ).toHaveLength(2);
  // W lecznicy leżą wtedy pacjenci na wszystkich trzech pryczach.
  expect(
    active.decor!.filter((item) => item.model === 'kz_clinic_patient'),
  ).toHaveLength(3);
  const findings = auditMap(
    { ...hideoutData, blocks: [...hideoutData.blocks, ...furniture] },
    { full: true },
  );
  expect(findings.filter((f) => f.severity === 'error')).toEqual([]);
  progress.add('m15-kamienna');
  // Zostaje tylko łódka na podniesionej wodzie.
  expect(
    applyHubCampaign(layout, progress).campaignFurniture!.map((b) => b.model),
  ).toEqual(['kz_rowboat']);
});

it('mieszkańcy reagują na powrót z misji dema', () => {
  const react = (mission: string): number =>
    texts.npcs.filter((npc) => npc.reactions?.afterMission?.[mission]).length;
  expect(react(M1)).toBeGreaterThanOrEqual(4);
  expect(react(M3)).toBeGreaterThanOrEqual(3);
  expect(react(M6)).toBeGreaterThanOrEqual(5);
});

it('goście zmieniają miejsce, a nieciągły postęp debug nie powiela postaci', () => {
  const progress = new Set([
    'm04-ladunek-klasy-k',
    'm08-kwarantanna',
    'm09-brat',
  ]);
  const guests = (id: string) =>
    applyHubCampaign(layout, progress).npcs!.filter((npc) => npc.id === id);
  expect(guests('ida')).toHaveLength(1);
  expect(guests('tymon')).toHaveLength(1);
  progress.add('m13-kamerton');
  expect(guests('ocalala')).toHaveLength(1);
  progress.add('m15-kamienna');
  expect(guests('tymon')).toHaveLength(0);
  expect(guests('ocalala')).toHaveLength(0);
  progress.delete('m15-kamienna');
  progress.add(M18);
  expect(guests('tymon')).toHaveLength(1);
  expect(guests('tymon')[0]?.animation).toBe('Sitting_Idle_Loop');
  expect(
    applyCampaignTexts(texts, progress).npcs.filter((n) => n.id === 'tymon'),
  ).toHaveLength(1);
});

it('otoczenie: elementy pojawiają się dopiero po misji', () => {
  const texts0 = (l: typeof layout) => l.neonTexts?.map((n) => n.text) ?? [];
  const base = applyHubCampaign(layout, new Set());
  expect(texts0(base)).not.toContain('HUTY PRZEKREŚLONE');
  expect(texts0(base)).not.toContain('NIECKA: MASZTY CISZA');
  expect(base.decor?.some((d) => d.after === M3)).toBe(false);
  const after6 = applyHubCampaign(layout, new Set([M6]));
  expect(texts0(after6)).toContain('HUTY PRZEKREŚLONE');
  expect(texts0(after6)).not.toContain('NIECKA: MASZTY CISZA');
  const after3 = applyHubCampaign(layout, new Set([M3]));
  expect(base.campaignFurniture?.some((b) => b.after === M3)).toBe(false);
  expect(
    after3.campaignFurniture?.filter((b) => b.model === 'kz_loot_crates')
      .length,
  ).toBe(1);
});

it('Szron po M06 stoi przy tablicy, a układ nadal przechodzi walidację', () => {
  const before = applyHubCampaign(layout, new Set()).npcs!.find(
    (n) => n.id === 'szron',
  )!;
  const after = applyHubCampaign(layout, new Set([M6])).npcs!.find(
    (n) => n.id === 'szron',
  )!;
  expect(after.position).not.toEqual(before.position);
  expect(after.rotationDeg).toBe(20);
  expect(() =>
    hubLayoutSchema.parse(applyHubCampaign(layout, new Set([M1, M3, M6]))),
  ).not.toThrow();
});

it('campaignNpc: ostatni pasujący wariant wygrywa', () => {
  const base = lifeLayout();
  const npc = {
    ...base.npcs![1]!,
    campaignPositions: [
      { after: 'a', position: { x: 1, z: 1 }, rotationDeg: 10 },
      { after: 'b', position: { x: 2, z: 2 } },
    ],
  };
  const l = { ...base, npcs: [npc] };
  expect(applyHubCampaign(l, new Set()).npcs![0]!.position).toEqual(
    npc.position,
  );
  const a = applyHubCampaign(l, new Set(['a'])).npcs![0]!;
  expect(a.position).toEqual({ x: 1, z: 1 });
  expect(a.rotationDeg).toBe(10);
  const b = applyHubCampaign(l, new Set(['a', 'b'])).npcs![0]!;
  expect(b.position).toEqual({ x: 2, z: 2 });
  expect(b.rotationDeg).toBe(npc.rotationDeg);
});

it('campaignLines dochodzą do puli po misji, rozmowy filtrują after/until', () => {
  const base = lifeTexts();
  base.npcs[0]!.campaignLines = [
    { after: 'a', lines: ['Nowa 1', 'Nowa 2'] },
    { after: 'b', lines: ['Nowa 3'] },
  ];
  base.conversations!.push(
    {
      id: 'late',
      npcs: ['kid'],
      after: 'a',
      lines: [{ npc: 'kid', text: 'Po a' }],
    },
    {
      id: 'early',
      npcs: ['kid'],
      until: 'a',
      lines: [{ npc: 'kid', text: 'Do a' }],
    },
  );
  const ids = (t: typeof base) => t.conversations!.map((c) => c.id);
  const none = applyCampaignTexts(base, new Set());
  expect(none.npcs[0]!.lines).toEqual(['Cześć!', 'Do zobaczenia!']);
  expect(ids(none)).toEqual(['hello', 'early']);
  const a = applyCampaignTexts(base, new Set(['a']));
  expect(a.npcs[0]!.lines).toEqual([
    'Cześć!',
    'Do zobaczenia!',
    'Nowa 1',
    'Nowa 2',
  ]);
  expect(ids(a)).toEqual(['hello', 'late']);
  const ab = applyCampaignTexts(base, new Set(['b', 'a']));
  expect(ab.npcs[0]!.lines.at(-1)).toBe('Nowa 3');
});

it('hubArrivalContext dodaje missionId tylko dla zwycięstwa z ukończonej misji', () => {
  const meta = createStarterMetaState();
  meta.stats.runs = 1;
  meta.lastRuns = [
    {
      runId: 'r:1',
      outcome: 'victory',
      elapsedS: 1,
      layerReached: 1,
      threatLevel: 0,
      rewards: { xp: 0, data: 0 },
    },
  ];
  expect(hubArrivalContext(meta, null)?.missionId).toBeUndefined();
  meta.campaign.pendingDebrief = M1;
  expect(hubArrivalContext(meta, null)?.missionId).toBeUndefined();
  meta.campaign.completed = [M1];
  expect(hubArrivalContext(meta, null)).toEqual({
    kind: 'victory',
    key: 'r:1',
    missionId: M1,
  });
  meta.lastRuns[0]!.outcome = 'death';
  expect(hubArrivalContext(meta, null)?.missionId).toBeUndefined();
});

it('reakcja po misji zastępuje victory tylko u NPC z wpisem', () => {
  const l = lifeLayout();
  const t = lifeTexts().npcs;
  t[0]!.reactions = {
    victory: ['Ogólna'],
    afterMission: { a: ['Po misji a'] },
  };
  t[1]!.reactions = { victory: ['Friend ogólna'] };
  const arrival = (missionId?: string) =>
    new HubArrival(
      { kind: 'victory', key: 'k:1', missionId },
      t,
      l.npcs!,
      l.playerSpawn,
    );
  const withMission = arrival('a');
  expect(withMission.react('kid')!.line).toBe('Po misji a');
  expect(withMission.react('friend')!.line).toBe('Friend ogólna');
  expect(arrival('inna').react('kid')!.line).toBe('Ogólna');
  expect(arrival().react('kid')!.line).toBe('Ogólna');
  const g = arrival('a').greet()!;
  expect(g.line).toBe(g.id === 'kid' ? 'Po misji a' : 'Friend ogólna');
});

it('afterMission bez victory też kwalifikuje NPC do reakcji', () => {
  const l = lifeLayout();
  const t = lifeTexts().npcs;
  t[0]!.reactions = { afterMission: { a: ['Tylko po a'] } };
  const a = new HubArrival(
    { kind: 'victory', key: 'k', missionId: 'a' },
    t,
    l.npcs!,
    l.playerSpawn,
  );
  expect(a.isPending('kid')).toBe(true);
  const plain = new HubArrival(
    { kind: 'victory', key: 'k' },
    t,
    l.npcs!,
    l.playerSpawn,
  );
  expect(plain.isPending('kid')).toBe(false);
});

it('pokazuje plany, odliczanie i kwestie Bajta oraz Wolan po powrocie z Sali', () => {
  for (const cleared of [false, true]) {
    const completed = new Set(['m15-kamienna', ...(cleared ? [M16] : [])]);
    const hub = applyHubCampaign(layout, completed);
    expect(hub.neonTexts?.some((n) => n.text === 'CHÓR: 3 DNI')).toBe(cleared);
    expect(
      hub.campaignFurniture?.some(
        (b) => b.after === M16 && b.model === 'kz_holo_table',
      ),
    ).toBe(cleared);
    for (const id of ['bajt', 'wolan']) {
      const lines = texts.npcs
        .find((n) => n.id === id)!
        .campaignLines!.find((c) => c.after === M16)!.lines;
      const available = applyCampaignTexts(texts, completed).npcs.find(
        (n) => n.id === id,
      )!.lines;
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.every((line) => available.includes(line))).toBe(cleared);
    }
  }
});

it('po każdym etapie kampanii rozmowy prowadzą tylko obecni NPC', () => {
  const ids = [...missionDefinitions.keys()];
  for (let n = 0; n <= ids.length; n++) {
    const completed = new Set(ids.slice(0, n));
    const present = new Set(
      (applyHubCampaign(layout, completed).npcs ?? []).map((npc) => npc.id),
    );
    for (const conversation of applyCampaignTexts(texts, completed)
      .conversations ?? [])
      for (const id of conversation.npcs)
        expect(
          present.has(texts.radioVoices?.[id] ?? id),
          `${conversation.id}: ${id} po ${ids[n - 1] ?? 'starcie'}`,
        ).toBe(true);
  }
});

it('powrót ze Strojenia dodaje stół z kubkami przy stole Miry i jej kwestię ze scenariusza', () => {
  const completed = new Set(['m17-przerwa-w-dostawie']);
  const table = () =>
    applyHubCampaign(layout, completed).campaignFurniture?.find(
      (d) => d.model === 'kz_mira_table' && d.after === M18,
    );
  const miraLines = () =>
    applyCampaignTexts(texts, completed).npcs.find((npc) => npc.id === 'mira')!
      .lines;
  const line = 'Pij powoli. Ręce przestaną się trząść za dziesięć minut.';
  expect(table()).toBeUndefined();
  expect(miraLines()).not.toContain(line);
  completed.add(M18);
  const workshop = layout.stations.find((s) => s.id === 'workshop')!;
  expect(table()).toBeDefined();
  const glb = readFileSync(`public/assets/models/city/${table()!.model}.glb`);
  const json = JSON.parse(
    glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)),
  ) as { nodes: { name: string }[] };
  expect(json.nodes.some((n) => n.name === 'cup')).toBe(true);
  const { x, z } = table()!.position;
  expect(
    Math.hypot(x - workshop.position.x, z - workshop.position.z),
  ).toBeLessThan(5);
  expect(miraLines()).toContain(line);
});

it('po M18 Tymon siada obok Miry i można z nim porozmawiać', () => {
  const completed = new Set(['m17-przerwa-w-dostawie']);
  const resident = () =>
    applyHubCampaign(layout, completed).npcs!.find((npc) => npc.id === 'tymon');
  const dialogue = () =>
    new NpcDialogue(applyCampaignTexts(texts, completed).npcs);
  expect(resident()).toBeUndefined();
  expect(dialogue().has('tymon')).toBe(false);
  completed.add(M18);
  const tymon = resident()!;
  expect(tymon.animation).toBe('Sitting_Idle_Loop');
  const mira = layout.npcs!.find((npc) => npc.id === 'mira')!;
  expect(
    Math.hypot(
      tymon.position.x - mira.position.x,
      tymon.position.z - mira.position.z,
    ),
  ).toBeLessThan(3);
  const talk = dialogue();
  expect(talk.talk('tymon')).toMatchObject({
    name: 'Tymon',
    role: 'Brat Miry',
  });
  expect(talk.talk('tymon')?.line).toContain('Kody zmiany szybów');
  expect(() =>
    hubLayoutSchema.parse(applyHubCampaign(layout, completed)),
  ).not.toThrow();
  const hostChanges = structuredClone(layout);
  hostChanges.npcs!.find((n) => n.id === 'mira')!.until = 'koniec';
  const plainTexts = structuredClone(npcTextData);
  plainTexts.npcs.find((n) => n.id === 'mira')!.campaignLines = [];
  const hostTexts = loadNpcTexts(plainTexts, hostChanges.npcs);
  for (const progress of [new Set([M18]), new Set([M18, 'koniec'])]) {
    const present = applyHubCampaign(hostChanges, progress).npcs!.some(
      (n) => n.id === 'tymon',
    );
    expect(present).toBe(!progress.has('koniec'));
    expect(
      applyCampaignTexts(hostTexts, progress).npcs.some(
        (n) => n.id === 'tymon',
      ),
    ).toBe(present);
  }
  const stage = applyHubCampaign(lifeLayout(), completed);
  expect(stage.npcs!.some((npc) => npc.id === 'tymon')).toBe(false);
  expect(
    applyCampaignTexts(lifeTexts(), completed).npcs.some(
      (npc) => npc.id === 'tymon',
    ),
  ).toBe(false);
});

it('po M17 włącza szyld, akumulator i kwestie dyżurne Miry i Bajta', () => {
  const id = 'm17-przerwa-w-dostawie';
  for (const cleared of [false, true]) {
    const completed = new Set(cleared ? [M16, id] : [M16]);
    const hub = applyHubCampaign(layout, completed);
    expect(hub.neonTexts?.some((n) => n.text === 'BULWAR — ZACIEMNIENIE')).toBe(
      cleared,
    );
    expect(
      hub.campaignFurniture?.some(
        (b) => b.after === id && b.model === 'kz_capacitor_bank',
      ),
    ).toBe(cleared);
    for (const name of ['mira', 'bajt']) {
      const line = texts.npcs
        .find((n) => n.id === name)!
        .campaignLines!.find((c) => c.after === id)!.lines[0]!;
      expect(
        applyCampaignTexts(texts, completed)
          .npcs.find((n) => n.id === name)!
          .lines.includes(line),
      ).toBe(cleared);
    }
  }
});

it('gabloty: pamiątka pojawia się po tym samym dokonaniu co w panelu trofeów', () => {
  const shown = (completed: string[]) =>
    applyHubCampaign(layout, new Set(completed)).decor!.filter(
      (d) => d.model.startsWith('kz_trophy_') && d.model !== 'kz_trophy_case',
    );
  expect(shown([])).toHaveLength(0);
  const earned = trophyData.trophies.filter(
    ({ unlock }) => unlock.type !== 'speedrunMedal',
  );
  for (const { id, unlock } of earned)
    expect(shown([unlock.id]), id).toHaveLength(1);
  expect(shown(earned.map(({ unlock }) => unlock.id))).toHaveLength(
    earned.length,
  );
});
