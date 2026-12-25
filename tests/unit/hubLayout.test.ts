import npcTexts from '../../src/data/hub/npcs.pl.json';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import { HUB_STATION_IDS } from '../../src/core/metaTypes';
import { themeDefinitions } from '../../src/render/themes';
import {
  hubNpcSchema,
  loadHubInteractions,
  loadHubLayout,
} from '../../src/world/hubSchema';
import interactionsData from '../../src/data/hub/interactions.json';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { missionDefinitions } from '../../src/world/missions';
// Warianty after/until się wykluczają: limit świateł dotyczy układu na każdym etapie kampanii.
const campaignStages = () => {
  const all = [...missionDefinitions.values()].sort(
    (a, b) => a.number - b.number,
  );
  return Array.from(
    { length: all.length + 1 },
    (_, i) => new Set(all.slice(0, i).map((m) => m.id)),
  );
};
const maxActiveLights = (l: Parameters<typeof applyHubCampaign>[0]) =>
  Math.max(
    ...campaignStages().map(
      (s) => (applyHubCampaign(l, s).lights ?? []).length,
    ),
  );

const layout = loadHubLayout(hideoutData);
const publicFile = (path: string): string =>
  resolve(__dirname, '../../public/assets', path);
const issues = (data: unknown): { path: string; message: string }[] => {
  try {
    loadHubLayout(data);
  } catch (error) {
    const zodIssues = (
      error as { issues: { path: PropertyKey[]; message: string }[] }
    ).issues;
    return zodIssues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  }
  return [];
};
type Data = typeof hideoutData;
const mutate = (change: (copy: Data) => void): unknown => {
  const copy = structuredClone(hideoutData);
  change(copy);
  return copy;
};
const missionTable = (() => {
  const { x, z } = layout.stations.find((s) => s.id === 'missions')!.focus
    .position;
  return { x, z };
})();
const paths = (data: unknown): string[] =>
  issues(data).map((issue) => issue.path);

it('tablica odjazdów i napis MISJE wiszą nad stołem Szrona między łukami sklepienia', () => {
  const board = layout.setPieces!.find((p) => p.kind === 'departureBoard')!;
  if (board.kind !== 'departureBoard') throw new Error('brak tablicy');
  const missions = layout.stations.find((s) => s.id === 'missions')!;
  const ribs = layout.blocks.filter((b) => b.model === 'kz_diaphragm');
  expect(ribs.length).toBeGreaterThanOrEqual(6);
  const sign = missions.sign!;
  for (const [x, w] of [
    [board.position.x, board.size.w],
    [sign.position.x, sign.size.w],
  ] as const)
    for (const rib of ribs)
      expect(Math.abs(rib.position.x - x)).toBeGreaterThanOrEqual(
        rib.size.x / 2 + w / 2,
      );
  expect(sign.position.y - sign.size.h / 2).toBeGreaterThan(
    board.position.y + board.size.h / 2,
  );
  expect(Math.abs(board.position.x - missions.focus.position.x)).toBeLessThan(
    0.5,
  );
});

it('kryjówka ma po jednej stacji każdego rodzaju, a spawn leży na poziomie 0', () => {
  expect(layout.stations.map((station) => station.id).sort()).toEqual(
    [...HUB_STATION_IDS].sort(),
  );
  expect(layout.playerSpawn.y).toBe(0);
});

it('układ obejmuje Kuźnię, halę z dwoma peronami i kanałem, antresolę z kładką i sklepienie', () => {
  const floors = layout.blocks.filter(
    (block) => block.position.y + block.size.y / 2 === 0,
  );
  const zone = (id: string) => layout.zones!.find((z) => z.id === id)!.rect;
  const forge = zone('forge');
  const hall = zone('hall');
  expect(forge.x1).toBeLessThan(hall.x0);
  const { x, z } = layout.playerSpawn;
  expect(x > forge.x0 && x < forge.x1 && z > forge.z0 && z < forge.z1).toBe(
    true,
  );
  // Gracz startuje przodem do bramy na tory (+X).
  expect(layout.playerSpawnYawDeg).toBe(-90);
  // Cztery stanowiska rozwoju postaci stoją w jednym pokoju.
  for (const id of ['workshop', 'equipment', 'talents', 'upgrades']) {
    const at = layout.stations.find((s) => s.id === id)!.position;
    expect(at.x > forge.x0 && at.x < forge.x1, id).toBe(true);
  }
  const length = hall.x1 - hall.x0;
  const platforms = floors.filter((b) => b.size.x >= length && b.size.z >= 6);
  expect(platforms.map((b) => Math.sign(b.position.z)).sort()).toEqual([-1, 1]);
  expect(
    layout.blocks.some(
      (b) =>
        Math.abs(b.position.y + b.size.y / 2 + 1.6) < 1e-6 &&
        b.size.x >= length,
    ),
  ).toBe(true);
  const ceilings = layout.blocks.filter((b) => b.ceiling);
  expect(ceilings.length).toBeGreaterThan(20);
  expect(ceilings.some((b) => b.model === 'kz_vault')).toBe(true);
  // Antresola, kładka i zejście na 5,5 m; dwa biegi schodów to rampy z obrotem.
  expect(
    layout.blocks.filter(
      (b) =>
        b.walkable &&
        !b.rotation &&
        Math.abs(b.position.y + b.size.y / 2 - 5.5) < 1e-6,
    ).length,
  ).toBeGreaterThanOrEqual(3);
  expect(
    layout.blocks.filter((b) => b.rotation?.x || b.rotation?.z).length,
  ).toBeGreaterThanOrEqual(2);
});

it('perony mają ciągłą podłogę na całej długości, także przy krawędzi nad niecką', () => {
  const floors = layout.blocks.filter(
    ({ position, size }) => position.y + size.y / 2 === 0,
  );
  const rows = [-12.5, -11.5, -10.5, -9.5, -8.5, -7.5, -6.5];
  for (let x = -27.5; x < 28; x++)
    for (const z of [...rows, ...rows.map((r) => -r)]) {
      const supports = floors.filter(
        ({ position, size }) =>
          Math.abs(position.x - x) < size.x / 2 &&
          Math.abs(position.z - z) < size.z / 2,
      );
      expect(supports, `podłoga (${x}, ${z})`).toHaveLength(1);
    }
});

it('motyw hideout istnieje i nie ma deszczu ani burzy', () => {
  expect(layout.theme).toBe('hideout');
  const theme = themeDefinitions.get('hideout')!;
  expect(theme.rain.enabled).toBe(false);
  expect(theme.rain.storm).toBeFalsy();
});

it('tekstury i modele z danych istnieją w public/assets', () => {
  const exists = (path: string): boolean => existsSync(publicFile(path));
  for (const sign of layout.signs ?? [])
    expect(
      exists(
        `textures/${sign.kind === 'holo' ? 'holo' : 'signs'}/${sign.texture}.webp`,
      ),
    ).toBe(true);
  for (const decal of layout.decals ?? [])
    expect(exists(`textures/decals/${decal.texture}.webp`)).toBe(true);
  for (const panel of layout.panels ?? []) {
    // Poświata `glow` to gradient z kodu (kształt w `texture`), bez pliku.
    if (panel.kind === 'glow') continue;
    expect(
      exists(
        `textures/${{ tiles: 'surfaces', screen: 'screens', poster: 'posters' }[panel.kind]}/${panel.texture}.webp`,
      ),
    ).toBe(true);
  }
  for (const decor of layout.decor ?? [])
    expect(exists(`models/city/${decor.model}.glb`)).toBe(true);
  for (const block of layout.blocks)
    if (block.model)
      expect(exists(`models/city/${block.model}.glb`)).toBe(true);
  expect(layout.panels?.some((panel) => panel.texture === 'tiles_wall')).toBe(
    false,
  );
  // Nawierzchnie stacji metra (etap C) są materiałami bloków.
  for (const material of [
    'kz_platform_paver',
    'kz_wet_floor',
    'met_ballast',
    'met_wall_tile_green',
    'kz_clinic_tile',
    // Każda sala ma własną posadzkę.
    'kz_forge_floor',
    'kz_bar_floor',
    'kz_clinic_floor',
    'kz_pump_floor',
    'kz_memorial_floor',
    'scaffold_planks',
  ])
    expect(layout.blocks.some((b) => b.material === material)).toBe(true);
});

it('oprawa: definicje świateł (renderer włącza 8 najbliższych) i paleta Neon Noir bez czerwieni, cyanu i magenty', () => {
  // Aktywnych świateł nadal najwyżej `tuning.city.maxLights`; `visibleFrom` ogranicza kandydatów w danym miejscu.
  // Światła Dolnej liczą się wyłącznie dla oka w Dolnej, więc stacja zachowuje dawny limit 76.
  const station = layout.lights!.filter(({ position: p }) => p.y >= 0);
  expect(maxActiveLights({ ...layout, lights: station })).toBeLessThanOrEqual(
    80,
  );
  expect(maxActiveLights(layout)).toBeLessThanOrEqual(100);
  for (const light of layout.lights ?? [])
    expect(light.visibleFrom).toBeDefined();
  for (const [x, z] of [
    [-42, 0],
    [-31, 0],
    [0, -9],
    [0, 9],
    [-5, -18],
    [5, 18],
    [22, 18],
    [-21, 16],
    [-22, -18],
    [14, -18],
    [-28.4, 17],
    [-47.2, 12],
    [-47.2, 30],
    [-47.2, 55],
    [-27, 44],
  ] as const)
    expect(
      maxActiveLights({
        ...layout,
        lights: layout.lights!.filter(
          ({ visibleFrom: v }) =>
            x > v!.x0 && x < v!.x1 && z > v!.z0 && z < v!.z1,
        ),
      }),
      `${x}, ${z}`,
    ).toBeLessThanOrEqual(36);
  const allowed = new Set([
    '#ffae1a',
    '#6dff4a',
    '#8a5cff',
    '#3d7bff',
    '#fff1d6',
  ]);
  const colors = [
    ...(layout.lights ?? []).map((light) => light.color),
    ...(layout.signs ?? []).flatMap((sign) => (sign.tint ? [sign.tint] : [])),
    ...layout.stations.flatMap((station) =>
      station.sign?.color ? [station.sign.color] : [],
    ),
  ];
  for (const color of colors)
    expect(allowed.has(color.toLowerCase())).toBe(true);
  for (const light of layout.lights ?? []) {
    expect(light.intensity).toBeGreaterThanOrEqual(1.3);
    // Jedno mocne światło na stanowisko zamiast ogólnego oświetlenia; pod sklepieniem Dolnej lampy wiszą 8 m nad ludźmi.
    expect(light.intensity).toBeLessThanOrEqual(light.range > 10 ? 125 : 30);
  }
});

it('neonTexts są opcjonalne i dopuszczają wyłącznie kolory palety Neon Noir', () => {
  expect(
    layout.neonTexts?.filter((t) => !t.after).map(({ text }) => text),
  ).toEqual(
    expect.arrayContaining([
      'KAMIENNA',
      'NA ANTENIE',
      'OSTATNI KURS',
      'WRÓĆCIE DO NAS',
    ]),
  );
  expect(
    loadHubLayout({ ...hideoutData, neonTexts: undefined }).neonTexts,
  ).toBeUndefined();
  const text = layout.neonTexts![0]!;
  for (const color of ['#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff', '#fff1d6'])
    expect(() =>
      loadHubLayout({ ...hideoutData, neonTexts: [{ ...text, color }] }),
    ).not.toThrow();
  for (const color of ['#e0262b', '#00e5ff', '#ff2bd6', '#ffffff', 'amber'])
    expect(
      paths({ ...hideoutData, neonTexts: [{ ...text, color }] }),
    ).toContain('neonTexts.0.color');
  expect(
    paths({ ...hideoutData, neonTexts: [{ ...text, text: ' ' }] }),
  ).toContain('neonTexts.0.text');
});

it('stacje: strefy się nie nachodzą i mają jasne obiekty interaktywne', () => {
  for (const a of layout.stations)
    for (const b of layout.stations) {
      if (a === b) continue;
      expect(
        Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z),
      ).toBeGreaterThanOrEqual(a.radius + b.radius);
    }
  expect(
    layout.blocks.filter((block) => block.interactive).length,
  ).toBeGreaterThanOrEqual(4);
});

it('schemat odrzuca stację poza podłogą, w bloku i nad obniżoną podłogą', () => {
  expect(
    paths(
      mutate((copy) => {
        copy.stations[0]!.position = { x: 80, z: 0 };
      }),
    ),
  ).toContain('stations.0.position');
  expect(
    paths(
      mutate((copy) => {
        // Środek stołu operacyjnego Szrona: wewnątrz bloku.
        copy.stations[1]!.position = { ...missionTable };
      }),
    ),
  ).toContain('stations.1.position');
  expect(
    paths(
      mutate((copy) => {
        // Peron 1 obniżony o metr: stacja nad nim nie leży już na poziomie spawnu.
        const slab = copy.blocks.find(
          ({ position, size }) => position.z === -10 && size.x === 56,
        )!;
        slab.position.y -= 1;
        copy.stations[2]!.position = { x: 0, z: -10 };
      }),
    ),
  ).toContain('stations.2.position');
});

it('schemat odrzuca powtórzoną stację i nachodzące strefy', () => {
  expect(
    issues(
      mutate((copy) => {
        copy.stations[3]!.id = 'workshop';
      }),
    ).some((issue) => issue.message.includes('Powtórzona stacja')),
  ).toBe(true);
  expect(
    issues(
      mutate((copy) => {
        copy.stations[1]!.position = { ...copy.stations[0]!.position };
      }),
    ).some((issue) => issue.message.includes('nachodzą')),
  ).toBe(true);
});

it('stacja odgrodzona od playerSpawn jest odrzucona jako nieosiągalna', () => {
  const walled = mutate((copy) => {
    // Zamknięta zagroda wokół spawnu na peronie 2 odcina wszystkie stacje.
    const { x: px, z: pz } = copy.playerSpawn;
    for (const [x, z, sx, sz] of [
      [px, pz - 1.4, 4.4, 0.4],
      [px, pz + 1.4, 4.4, 0.4],
      [px - 2, pz, 0.4, 3.2],
      [px + 2, pz, 0.4, 3.2],
    ] as const)
      copy.blocks.push({
        size: { x: sx, y: 3, z: sz },
        position: { x, y: 1.5, z },
        material: 'concrete',
      } as Data['blocks'][number]);
  });
  expect(
    issues(walled).some((issue) => issue.message.includes('nieosiągalny')),
  ).toBe(true);
});

it('układ ma 53 NPC (co najmniej 2 na antresoli 5,5 m), pięć kluczowych postaci zachowuje unikalne akcenty', () => {
  const npcs = layout.npcs ?? [];
  expect(npcs).toHaveLength(53);
  const keyIds = ['bajt', 'mira', 'szron', 'tomasz', 'wolan'];
  const keyNpcs = npcs.filter((npc) => keyIds.includes(npc.id));
  expect(keyNpcs).toHaveLength(5);
  expect(new Set(keyNpcs.map((npc) => npc.accent)).size).toBe(5);
  // Strój roli kluczowych postaci bierze się z kodu; dane niosą tylko sylwetkę i kolory.
  expect(
    keyNpcs.every(({ look }) => !look?.torso && !look?.prop && look?.physique),
  ).toBe(true);
  const residents = npcs.filter((npc) => !keyIds.includes(npc.id));
  expect(residents.every((npc) => npc.look?.shade !== undefined)).toBe(true);
  const counts = ['amber', 'green', 'violet', 'blue', 'white'].map(
    (accent) => residents.filter((npc) => npc.accent === accent).length,
  );
  expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  // Śpiący leżą na materacach, reszta stoi na antresoli, na peronach albo w Kamiennej Dolnej.
  for (const npc of npcs)
    if (!npc.lying)
      expect([0, 5.5, -4.8, -4.4, -4.3]).toContain(npc.position.y ?? 0);
  expect(
    npcs.filter((npc) => npc.position.y === 5.5).length,
  ).toBeGreaterThanOrEqual(2);
});

it.each([
  { shade: -1 },
  { shade: 10 },
  { shade: 1.5 },
  { shade: NaN },
  { headwear: 'helmet' },
  { torso: 'armor' },
  { prop: 'rifle' },
])('look odrzuca niedozwoloną wartość %j', (look) => {
  expect(hubNpcSchema.safeParse({ ...layout.npcs![0], look }).success).toBe(
    false,
  );
});

it('look jest opcjonalny i dopuszcza częściowy opis oraz skrajne odcienie', () => {
  for (const look of [
    undefined,
    {},
    { shade: 0 },
    { shade: 9 },
    { headwear: 'none', torso: 'none', prop: 'none' },
  ])
    expect(hubNpcSchema.safeParse({ ...layout.npcs![0], look }).success).toBe(
      true,
    );
});

it('schemat odrzuca NPC w bloku, poza podłogą i z powtórzonym id; siedzący stoi na bloku', () => {
  const standing = (copy: Data): void => {
    copy.npcs[0]!.animation = 'Idle_Loop';
  };
  expect(
    paths(
      mutate((copy) => {
        standing(copy);
        // Środek stołu operacyjnego Szrona: wewnątrz bloku.
        copy.npcs[0]!.position = { ...missionTable };
      }),
    ),
  ).toContain('npcs.0.position');
  expect(
    paths(
      mutate((copy) => {
        standing(copy);
        // Dno kanału (y −1,6): poza podłogą poziomu spawnu.
        copy.npcs[0]!.position = { x: 0, z: 0 };
      }),
    ),
  ).toContain('npcs.0.position');
  expect(
    issues(
      mutate((copy) => {
        copy.npcs[1]!.id = copy.npcs[0]!.id;
      }),
    ).some((issue) => issue.message.includes('Powtórzony NPC')),
  ).toBe(true);
  // Siedzący (stołek to blok) nie podlega walidacji bloków.
  expect(layout.npcs?.some((npc) => npc.animation?.startsWith('Sitting'))).toBe(
    true,
  );
});

it('schemat odrzuca nieznany akcent i klip animacji NPC', () => {
  expect(
    issues(
      mutate((copy) => {
        (copy.npcs[0] as { accent: string }).accent = 'red';
      }),
    ).length,
  ).toBeGreaterThan(0);
  expect(
    issues(
      mutate((copy) => {
        (copy.npcs[0] as { animation: string }).animation = 'Idle_Gun';
      }),
    ).length,
  ).toBeGreaterThan(0);
});

it('animacje NPC istnieją w npc_anims.glb, a kolidery NPC nie blokują bramy, śluzy i wejść do sal', () => {
  const glb = readFileSync(publicFile('models/npc_anims.glb'));
  const json = JSON.parse(
    glb.subarray(20, 20 + glb.readUInt32LE(12)).toString(),
  ) as { animations: { name: string }[] };
  const clips = new Set(json.animations.map((clip) => clip.name));
  for (const npc of layout.npcs ?? [])
    expect(clips.has(npc.animation ?? 'Idle_Loop')).toBe(true);
  const doors = [
    { x: -34, z: 0 },
    { x: -28, z: 0 },
    { x: -8, z: -13.5 },
    { x: -26.55, z: -13.5 },
    { x: 18.2, z: -13.5 },
    ...[-21, -5.5, 2.5, 23].map((x) => ({ x, z: 13.5 })),
  ];
  for (const door of doors)
    for (const npc of layout.npcs ?? [])
      expect(
        Math.hypot(npc.position.x - door.x, npc.position.z - door.z),
      ).toBeGreaterThan(1.2);
});

it('naklejki ścienne i okładziny w całości mieszczą się na licu ściany, bez zasłaniania drzwi', () => {
  const planes = [
    ...(layout.decals ?? []).filter((decal) => decal.surface === 'wall'),
    ...(layout.panels ?? [])
      .filter((panel) => panel.kind === 'tiles')
      .map((panel) => ({ ...panel, surface: 'wall' as const })),
  ];
  for (const plane of planes)
    expect(
      layout.blocks.some((block) => wallDecalFitsBlock(plane, block, 0.04)),
      `${plane.texture} ${JSON.stringify(plane.position)}`,
    ).toBe(true);
});

it('stacje mają ciemne korpusy z jasnym akcentem wewnątrz zachowanego focusu', () => {
  for (const station of layout.stations) {
    const { position, size } = station.focus;
    const overlaps = layout.blocks.filter((block) =>
      (['x', 'y', 'z'] as const).every(
        (axis) =>
          Math.abs(block.position[axis] - position[axis]) <=
          (block.size[axis] + size[axis]) / 2,
      ),
    );
    expect(
      overlaps.some(
        (block) =>
          !block.interactive &&
          ['metal', 'plastic', 'machine'].includes(block.material ?? ''),
      ),
      station.id,
    ).toBe(true);
    const accents = overlaps.filter((block) => block.interactive);
    expect(accents.length, station.id).toBeGreaterThan(0);
    const volume = (s: { x: number; y: number; z: number }): number =>
      s.x * s.y * s.z;
    expect(
      accents.reduce((sum, block) => sum + volume(block.size), 0),
      station.id,
    ).toBeLessThan(volume(size) / 4);
  }
  for (const fire of layout.fires ?? [])
    expect(
      layout.blocks.some(
        (block) =>
          block.shape === 'barrel' &&
          block.position.x === fire.position.x &&
          block.position.z === fire.position.z &&
          Math.abs(block.position.y + block.size.y / 2 - fire.position.y) <
            0.001,
      ),
    ).toBe(true);
});

const npcById = (id: string) => layout.npcs!.find((npc) => npc.id === id)!;
/** Trasy po posadzce (Paweł patroluje antresolę i kładkę; sprawdza je schemat). */
const groundRoutes = ['kuba', 'ola'].map((id) => {
  const { points, mode } = npcById(id).route!;
  const line = points.map(({ x, z }) => [x, z]);
  return mode === 'loop' ? [...line, line[0]!] : line;
});

it('Kuba, Paweł i dzieci mają trasy; dzieci biegną w tym samym kierunku z przeciwnych punktów', () => {
  for (const id of ['kuba', 'pawel', 'ola', 'stas'])
    expect(npcById(id).route!.pauseAnimation).toBe('Idle_Loop');
  expect(npcById('kuba').route).toMatchObject({
    mode: 'pingpong',
    pauseS: 0,
    moveAnimation: 'Walk_Loop',
  });
  expect(npcById('pawel').position.y).toBe(5.5);
  expect(npcById('pawel').route).toMatchObject({
    mode: 'pingpong',
    moveAnimation: 'Walk_Loop',
  });
  // Paweł zatrzymuje się w połowie kładki i patrzy w wodę.
  expect(
    npcById('pawel').route!.points.find((p) => p.x === 6 && p.z === 0)?.stop,
  ).toMatchObject({ animation: 'Idle_Loop' });
  const children = npcById('ola').route!.points;
  expect(npcById('stas').route!.points).toEqual([
    ...children.slice(2),
    ...children.slice(0, 2),
  ]);
  for (const [id, scale] of [
    ['ola', 0.68],
    ['stas', 0.6],
  ] as const) {
    expect(npcById(id).scale).toBe(scale);
    expect(npcById(id).route).toMatchObject({
      mode: 'loop',
      speedMS: 2.2,
      moveAnimation: 'Jog_Fwd_Loop',
    });
  }
});
const floorBlocks = layout.blocks.filter(
  (b) => b.position.y + b.size.y / 2 === 0,
);
const bodyBlocks = layout.blocks.filter(
  (b) =>
    b.position.y + b.size.y / 2 > 0.35 && b.position.y - b.size.y / 2 < 1.8,
);
const onFloor = (x: number, z: number): boolean =>
  floorBlocks.some(
    (b) =>
      Math.abs(x - b.position.x) <= b.size.x / 2 + 1e-6 &&
      Math.abs(z - b.position.z) <= b.size.z / 2 + 1e-6,
  );
const distanceToBlock = (
  x: number,
  z: number,
  b: (typeof bodyBlocks)[number],
): number =>
  Math.hypot(
    Math.max(0, Math.abs(x - b.position.x) - b.size.x / 2),
    Math.max(0, Math.abs(z - b.position.z) - b.size.z / 2),
  );

/** Za progiem magazynu Kuba niesie skrzynie między regałami: tam wystarcza szerokość drzwi. */
const inStore = (z: number): boolean => z < -12;

it('trasy po peronach zachowują przejście 2 m i margines 0,9 m od NPC tego poziomu', () => {
  for (const route of groundRoutes)
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1]!;
      const [bx, bz] = route[i]!;
      const steps = Math.ceil(Math.hypot(bx! - ax!, bz! - az!) * 10);
      for (let step = 0; step <= steps; step++) {
        const x = ax! + ((bx! - ax!) * step) / steps;
        const z = az! + ((bz! - az!) * step) / steps;
        const at = `${x.toFixed(2)}, ${z.toFixed(2)}`;
        for (const dx of [-1, 0, 1])
          for (const dz of [-1, 0, 1])
            if (!inStore(z)) expect(onFloor(x + dx, z + dz), at).toBe(true);
        for (const b of bodyBlocks)
          expect(
            distanceToBlock(x, z, b),
            `${at}: ${JSON.stringify(b.position)}`,
          ).toBeGreaterThanOrEqual(inStore(z) ? 0.5 : 1 - 1e-6);
        for (const npc of (layout.npcs ?? [])
          .filter((n) => !n.route && (n.position.y ?? 0) === 0)
          .map((n) => n.position))
          expect(Math.hypot(x - npc.x, z - npc.z), at).toBeGreaterThanOrEqual(
            0.9,
          );
      }
    }
});

it('siedzący mają siedzisko ok. 0,48 m, podparcie miednicy i wolną przestrzeń na nogi', () => {
  // Goście kampanii siadają w tej samej kryjówce, także po przesiadce (`campaignPositions`).
  const guests = npcTexts.campaignGuests.flatMap(({ npc }) => [
    npc,
    ...('campaignPositions' in npc
      ? npc.campaignPositions!.map((p) => ({ ...npc, ...p }))
      : []),
  ]);
  const seated = [...layout.npcs!, ...guests].filter((n) =>
    n.animation?.startsWith('Sitting'),
  );
  expect(seated.length).toBeGreaterThanOrEqual(12);
  for (const { id, position, rotationDeg } of seated) {
    const support = layout.blocks.find(
      (b) =>
        Math.abs(b.position.y + b.size.y / 2 - 0.48) < 0.006 &&
        Math.abs(position.x - b.position.x) < b.size.x / 2 &&
        Math.abs(position.z - b.position.z) < b.size.z / 2,
    );
    expect(support, id).toBeDefined();
    const yaw = (rotationDeg * Math.PI) / 180;
    for (const forward of [0.5, 0.65])
      for (const side of [-0.2, 0, 0.2]) {
        const x = position.x + Math.sin(yaw) * forward + Math.cos(yaw) * side;
        const z = position.z + Math.cos(yaw) * forward - Math.sin(yaw) * side;
        expect(onFloor(x, z), id).toBe(true);
        for (const b of layout.blocks.filter(
          (b) =>
            // Głęboki fotel sięga pod kolana siedzącego.
            b !== support &&
            b.position.y + b.size.y / 2 > 0.06 &&
            b.position.y - b.size.y / 2 < 0.6,
        ))
          expect(distanceToBlock(x, z, b), id).toBeGreaterThan(0);
      }
  }
});

it('miejsca aktywności mają wolne kwadraty: taniec i boks 1,6 m, pozostali stojący 0,7 m', () => {
  for (const npc of layout.npcs ?? []) {
    if (npc.route || npc.position.y || npc.animation?.startsWith('Sitting'))
      continue;
    const width = ['nina', 'witek'].includes(npc.id) ? 1.6 : 0.7;
    for (const dx of [-width / 2, 0, width / 2])
      for (const dz of [-width / 2, 0, width / 2]) {
        const [x, z] = [npc.position.x + dx, npc.position.z + dz];
        expect(onFloor(x, z), npc.id).toBe(true);
        for (const b of bodyBlocks)
          expect(distanceToBlock(x, z, b), npc.id).toBeGreaterThan(0);
      }
  }
});

it('interactions.json przechodzi schemat, a nieznane pole, zły kolor i liczba „feel” w danych są odrzucane', () => {
  expect(() => loadHubInteractions(interactionsData)).not.toThrow();
  type Copy = {
    soup: Record<string, unknown>;
    catPet: Record<string, unknown>;
  };
  const bad = (change: (copy: Copy) => void) => () => {
    const copy = structuredClone(interactionsData) as Copy;
    change(copy);
    loadHubInteractions(copy);
  };
  expect(bad((c) => (c.soup.slideM = 0.5))).toThrow();
  expect(bad((c) => (c.catPet.durationS = 1))).toThrow();
  expect(bad((c) => (c.soup.bowlColor = 'zielony'))).toThrow();
  expect(bad((c) => (c.soup.bowlRadiusM = 0))).toThrow();
});
