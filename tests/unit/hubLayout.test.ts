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
const paths = (data: unknown): string[] =>
  issues(data).map((issue) => issue.path);

it('tablica odjazdów i napis MISJE nad stołem Szrona mieszczą się między pilastrami, pod galerią', () => {
  const board = layout.setPieces!.find((p) => p.kind === 'departureBoard')!;
  expect(board.kind).toBe('departureBoard');
  if (board.kind !== 'departureBoard') return;
  const missions = layout.stations.find((s) => s.id === 'missions')!;
  // Pilastry ściany północnej (z = −13…−12,5) i spód pomostu galerii (5,2 m).
  const pilasters = layout.blocks.filter(
    ({ position, size }) =>
      Math.abs(position.z + 12.75) < 1e-6 &&
      Math.abs(size.z - 0.5) < 1e-6 &&
      position.y - size.y / 2 === 0,
  );
  expect(pilasters.length).toBeGreaterThanOrEqual(9);
  const gallery = layout.blocks.find(
    ({ walkable, position, size }) =>
      walkable && position.y + size.y / 2 === 5.5 && position.z < -10,
  )!;
  const galleryBottom = gallery.position.y - gallery.size.y / 2;
  const sign = missions.sign!;
  for (const rect of [
    {
      x: board.position.x,
      y: board.position.y,
      w: board.size.w,
      h: board.size.h,
    },
    { x: sign.position.x, y: sign.position.y, w: sign.size.w, h: sign.size.h },
  ]) {
    expect(rect.y + rect.h / 2).toBeLessThan(galleryBottom);
    for (const p of pilasters)
      expect(
        Math.abs(p.position.x - rect.x),
        `pilaster x = ${p.position.x}`,
      ).toBeGreaterThanOrEqual(p.size.x / 2 + rect.w / 2);
  }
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

it('układ obejmuje halę z dwoma peronami, niecki torów, skrzydła N i S, galerie i sklepienie', () => {
  const floors = layout.blocks.filter(
    (block) => block.position.y + block.size.y / 2 === 0,
  );
  expect(Math.min(...floors.map((b) => b.position.x - b.size.x / 2))).toBe(-40);
  expect(Math.max(...floors.map((b) => b.position.x + b.size.x / 2))).toBe(40);
  expect(Math.min(...floors.map((b) => b.position.z - b.size.z / 2))).toBe(-32);
  expect(Math.max(...floors.map((b) => b.position.z + b.size.z / 2))).toBe(34);
  // Dwa perony (80 m) po obu stronach niecek z dnem na −1,6 m (podłoga wagonu = poziom peronu).
  const platforms = floors.filter((b) => b.size.x >= 80 && b.size.z >= 6);
  expect(platforms.map((b) => Math.sign(b.position.z)).sort()).toEqual([-1, 1]);
  const pit = layout.blocks.find(
    (b) => b.position.y + b.size.y / 2 === -1.6 && b.size.x >= 80,
  );
  expect(pit).toBeDefined();
  // Sklepienie i stropy znikają w widoku z góry (`ceiling: true`).
  const ceilings = layout.blocks.filter((b) => b.ceiling);
  expect(ceilings.length).toBeGreaterThan(20);
  expect(ceilings.some((b) => b.model === 'met_vault_coffer_bay')).toBe(true);
  // Galerie i kładka na 5,5 m, podest szybu schodów ruchomych wyżej, rampy z obrotem.
  const decks = layout.blocks.filter(
    (b) => b.walkable && !b.rotation && b.position.y + b.size.y / 2 === 5.5,
  );
  expect(decks.length).toBeGreaterThanOrEqual(3);
  expect(
    layout.blocks.some((b) => b.walkable && b.position.y + b.size.y / 2 > 7),
  ).toBe(true);
  expect(
    layout.blocks.filter((b) => b.rotation?.x || b.rotation?.z).length,
  ).toBeGreaterThanOrEqual(6);
});

it('perony mają ciągłą podłogę na całej długości, także przy krawędzi nad niecką', () => {
  const floors = layout.blocks.filter(
    ({ position, size }) => position.y + size.y / 2 === 0,
  );
  const rows = [-12.5, -11.5, -10.5, -9.5, -8.5, -7.5, -6.5];
  for (let x = -39.5; x < 40; x++)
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
  expect(
    layout.panels?.some((panel) => panel.texture === 'concrete_raw_cast'),
  ).toBe(true);
  // Nawierzchnie stacji metra (etap C) są materiałami bloków.
  for (const material of ['met_terrazzo', 'met_wall_tile_green', 'met_ballast'])
    expect(layout.blocks.some((b) => b.material === material)).toBe(true);
});

it('oprawa: definicje świateł (renderer włącza 8 najbliższych) i paleta Neon Noir bez czerwieni, cyanu i magenty', () => {
  // Hala ma ok. 3× powierzchni dawnej kryjówki; aktywnych świateł nadal najwyżej `tuning.city.maxLights`.
  expect(maxActiveLights(layout)).toBeLessThanOrEqual(36);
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
    expect(light.intensity).toBeLessThanOrEqual(2.4);
  }
});

it('neonTexts są opcjonalne i dopuszczają wyłącznie kolory palety Neon Noir', () => {
  expect(
    layout.neonTexts?.filter((t) => !t.after).map(({ text }) => text),
  ).toEqual(
    expect.arrayContaining([
      'KAMIENNA',
      'PERON 1',
      'PERON 2',
      'NA ANTENIE',
      'JADŁODAJNIA',
      'RADIO ISKRA',
      'TARG',
      'OSTATNI KURS',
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
        copy.stations[0]!.position = { x: 50, z: 0 };
      }),
    ),
  ).toContain('stations.0.position');
  expect(
    paths(
      mutate((copy) => {
        // Środek stołu operacyjnego Szrona: wewnątrz bloku.
        copy.stations[1]!.position = { x: -4, z: -10.9 };
      }),
    ),
  ).toContain('stations.1.position');
  expect(
    paths(
      mutate((copy) => {
        // Peron 1 obniżony o metr: stacja nad nim nie leży już na poziomie spawnu.
        const slab = copy.blocks.find(
          ({ position, size }) => position.z === -10 && size.x === 80,
        )!;
        slab.position.y -= 1;
        copy.stations[2]!.position = { x: 20, z: -10 };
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

it('układ ma 30 NPC (co najmniej 2 na galeriach 5,5 m), pięć kluczowych postaci zachowuje unikalne akcenty', () => {
  const npcs = layout.npcs ?? [];
  expect(npcs).toHaveLength(30);
  const keyIds = ['bajt', 'mira', 'szron', 'tomasz', 'wolan'];
  const keyNpcs = npcs.filter((npc) => keyIds.includes(npc.id));
  expect(keyNpcs).toHaveLength(5);
  expect(new Set(keyNpcs.map((npc) => npc.accent)).size).toBe(5);
  expect(keyNpcs.every((npc) => !npc.look)).toBe(true);
  const residents = npcs.filter((npc) => !keyIds.includes(npc.id));
  expect(residents.every((npc) => npc.look?.shade !== undefined)).toBe(true);
  const counts = ['amber', 'green', 'violet', 'blue', 'white'].map(
    (accent) => residents.filter((npc) => npc.accent === accent).length,
  );
  expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  for (const npc of npcs) expect([0, 5.5]).toContain(npc.position.y ?? 0);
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
        copy.npcs[0]!.position = { x: -4, z: -10.9 };
      }),
    ),
  ).toContain('npcs.0.position');
  expect(
    paths(
      mutate((copy) => {
        standing(copy);
        // Dno niecki toru T2 (y −1,6): poza podłogą poziomu spawnu.
        copy.npcs[0]!.position = { x: 30, z: 3 };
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

it('animacje NPC istnieją w npc_anims.glb, a kolidery NPC nie blokują drzwi wagonów, łuków hali i drzwi korytarza', () => {
  const glb = readFileSync(publicFile('models/npc_anims.glb'));
  const json = JSON.parse(
    glb.subarray(20, 20 + glb.readUInt32LE(12)).toString(),
  ) as { animations: { name: string }[] };
  const clips = new Set(json.animations.map((clip) => clip.name));
  for (const npc of layout.npcs ?? [])
    expect(clips.has(npc.animation ?? 'Idle_Loop')).toBe(true);
  // Wejścia: drzwi wagonów 2 i 3 (z = −5,9), łuki ścian hali (z = ±13,5) i drzwi z korytarza C-N (z = −17,2).
  const doors = [
    { x: -9, z: -5.9 },
    { x: 5.25, z: -5.9 },
    ...[-20, 4, 20].map((x) => ({ x, z: -13.5 })),
    ...[-20, -4, 12, 28].map((x) => ({ x, z: 13.5 })),
    ...[-26, -10, -1, 9, 21].map((x) => ({ x, z: -17.2 })),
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
          ['metal', 'plastic'].includes(block.material ?? ''),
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

// Miejsca mieszkańców na poziomie peronu (docs/maps/hideout.md §4); wartownik stoi na galerii.
const futurePlaces = [
  { role: 'kucharka', x: -26, z: -28.3 },
  { role: 'jedzący A', x: -30.6, z: -25.85, yaw: 0, seat: true },
  { role: 'jedzący B', x: -29.4, z: -23.35, yaw: 180, seat: true },
  { role: 'jedzący C', x: -24, z: -21.05, yaw: 0, seat: true },
  { role: 'jedzący D', x: -24.8, z: -18.55, yaw: 180, seat: true },
  { role: 'radiowa', x: 4.9, z: -25.2, yaw: 180, seat: true },
  { role: 'sanitariuszka', x: -0.7, z: -27 },
  { role: 'mieszkaniec', x: -3.9, z: -21.2, yaw: 180, seat: true },
  { role: 'elektryczka', x: 16, z: -25.4 },
  { role: 'handlarz', x: -24, z: 24.5 },
  { role: 'barman', x: 2.5, z: 19.5 },
  { role: 'tancerka', x: -7.5, z: 18.5 },
  { role: 'bokser', x: 33, z: -10.1 },
];
const walkingRoutes = [
  [
    [-20, 22],
    [-20, 9.2],
    [-33.6, 9.2],
    [-33.6, -9.2],
    [-22, -9.2],
  ],
  [
    [-24, -11.7],
    [-6, -11.7],
    [-6, 11.7],
    [22, 11.7],
  ],
  [
    [-29, 11.6],
    [-29, 8.4],
    [-12, 8.4],
    [-12, 11.2],
    [-29, 11.6],
  ],
];
/** Trasy po posadzce (Paweł patroluje galerie i kładkę na 5,5 m — sprawdza je schemat). */
const groundRoutes = [walkingRoutes[0]!, walkingRoutes[2]!];

it('mieszkańcy korzystają z trzech wyznaczonych tras, dzieci biegną w tym samym kierunku z przeciwnych punktów', () => {
  const npc = (id: string) => layout.npcs!.find((npc) => npc.id === id)!;
  for (const id of ['kuba', 'pawel', 'ola', 'stas'])
    expect(npc(id).route!.pauseAnimation).toBe('Idle_Loop');
  const points = (id: string) =>
    npc(id).route!.points.map(({ x, z }) => [x, z]);
  expect(points('kuba')).toEqual(walkingRoutes[0]);
  expect(npc('kuba').route).toMatchObject({
    mode: 'pingpong',
    pauseS: 0,
    moveAnimation: 'Walk_Loop',
  });
  expect(points('pawel')).toEqual(walkingRoutes[1]);
  expect(npc('pawel').position.y).toBe(5.5);
  expect(npc('pawel').route).toMatchObject({
    mode: 'pingpong',
    pauseS: 1.5,
    moveAnimation: 'Walk_Loop',
  });
  const children = walkingRoutes[2]!.slice(0, -1);
  expect(points('ola')).toEqual(children);
  expect(points('stas')).toEqual([
    ...children.slice(2),
    ...children.slice(0, 2),
  ]);
  for (const [id, scale] of [
    ['ola', 0.68],
    ['stas', 0.6],
  ] as const) {
    expect(npc(id).scale).toBe(scale);
    expect(npc(id).route).toMatchObject({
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

it('rezerwacje stojące są osiągalne od spawnu na siatce 1 m', () => {
  expect(() =>
    loadHubLayout({
      ...hideoutData,
      npcs: [
        ...hideoutData.npcs,
        ...futurePlaces
          .filter((place) => !place.seat)
          .map((place, index) => ({
            id: `reserved_${index}`,
            position: { x: place.x, z: place.z },
            rotationDeg: 0,
            accent: 'white',
          })),
      ],
    }),
  ).not.toThrow();
});

it('trasy po peronach zachowują przejście 2 m i margines 0,9 m od rezerwacji oraz NPC tego poziomu', () => {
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
            expect(onFloor(x + dx, z + dz), at).toBe(true);
        for (const b of bodyBlocks)
          expect(
            distanceToBlock(x, z, b),
            `${at}: ${JSON.stringify(b.position)}`,
          ).toBeGreaterThanOrEqual(1 - 1e-6);
        for (const npc of [
          ...futurePlaces,
          ...(layout.npcs ?? [])
            .filter((n) => !n.route && (n.position.y ?? 0) === 0)
            .map((n) => n.position),
        ])
          expect(Math.hypot(x - npc.x, z - npc.z), at).toBeGreaterThanOrEqual(
            0.9,
          );
      }
    }
});

it('nowe siedziska mają wierzch 0,48 m, podparcie miednicy i wolną przestrzeń na nogi', () => {
  for (const place of futurePlaces) {
    expect(onFloor(place.x, place.z), place.role).toBe(true);
    if (!place.seat) {
      for (const b of bodyBlocks)
        expect(
          distanceToBlock(place.x, place.z, b),
          place.role,
        ).toBeGreaterThan(0);
      continue;
    }
    expect(
      layout.blocks.some(
        (b) =>
          Math.abs(b.position.y + b.size.y / 2 - 0.48) < 1e-6 &&
          Math.abs(place.x - b.position.x) < b.size.x / 2 &&
          Math.abs(place.z - b.position.z) < b.size.z / 2,
      ),
      place.role,
    ).toBe(true);
    const yaw = (place.yaw! * Math.PI) / 180;
    for (const forward of [0.5, 0.75, 1])
      for (const side of [-0.2, 0, 0.2]) {
        const x = place.x + Math.sin(yaw) * forward + Math.cos(yaw) * side;
        const z = place.z + Math.cos(yaw) * forward - Math.sin(yaw) * side;
        expect(onFloor(x, z), place.role).toBe(true);
        for (const b of layout.blocks.filter(
          (b) =>
            b.position.y + b.size.y / 2 > 0.02 &&
            b.position.y - b.size.y / 2 < 0.7,
        ))
          expect(distanceToBlock(x, z, b), place.role).toBeGreaterThan(0);
      }
  }
});

it('miejsca aktywności mają pełne wolne kwadraty: taniec i boks 2 m, sanitariuszka i elektryczka 1 m', () => {
  for (const [x, z, width] of [
    [-7.5, 18.5, 2],
    [33, -10.1, 2],
    [-0.7, -27, 1],
    [16, -25.4, 1],
  ]) {
    for (const dx of [-width! / 2, 0, width! / 2])
      for (const dz of [-width! / 2, 0, width! / 2]) {
        expect(onFloor(x! + dx, z! + dz)).toBe(true);
        for (const b of bodyBlocks)
          expect(distanceToBlock(x! + dx, z! + dz, b)).toBeGreaterThan(0);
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
