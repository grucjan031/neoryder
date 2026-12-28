import { z } from 'zod';
import { tuning } from '../core/tuning';
import { FaunaGround } from './hubFaunaGround';
import { npcHeight, npcRadius } from './hubNpcs';
import { hubSignLookFields } from './hubSignSchema';
import { HUB_STATION_IDS } from '../core/metaTypes';
import {
  BLOCK_MATERIALS,
  cityLightSchema,
  decorSchema,
  dressingFields,
  flickerSchema,
  setPieceSchema,
} from './dressingSchema';
import {
  distanceToBlockXZ,
  FLOOR_EPSILON_M,
  roomBlockSchema,
  roomSpawnPointSchema,
  validateLayout,
  vec3Schema,
} from './roomSchema';

const finite = z.number().finite();
const positive = z.number().finite().positive();
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const textureId = z.string().regex(/^[a-z0-9_]+$/);
const size2 = z.object({ w: positive, h: positive });
const missionId = z.string().regex(/^[a-z0-9_-]+$/);

/** Warunek kampanii: element widoczny po ukończeniu `after` i do ukończenia `until` (id misji). */
export const campaignGateFields = {
  after: missionId.optional(),
  until: missionId.optional(),
};

/** Materiały bloków kryjówki: materiały pokoju plus dodatkowe powierzchnie miejskie i świecące paski neonowe. */
export const HUB_BLOCK_MATERIALS = [
  ...BLOCK_MATERIALS,
  'wood',
  'fabric',
  'machine',
  'paint',
  'lacquer',
  'plastic',
  'rubber',
  'neon_amber',
  'neon_green',
  'neon_violet',
  'neon_blue',
  'neon_white',
] as const;

/**
 * Blok kryjówki: blok pokoju, opcjonalnie jasny obiekt interaktywny (materiał `interactive`, ADR 0006 pkt 2).
 * `yaw` (radiany, wielokrotność 90°) obraca model `city_*` wokół środka; `size` jest już w osiach świata.
 */
export const hubBlockSchema = roomBlockSchema.extend({
  material: z.enum(HUB_BLOCK_MATERIALS).optional(),
  interactive: z.boolean().optional(),
  yaw: finite.optional(),
  shape: z.literal('barrel').optional(),
});

/** Szyld stacji (tekst z `label`): obrys `size` wokół `position`, przód patrzy w +Z przy yaw = 0. */
export const hubStationSignSchema = z.object({
  position: vec3Schema,
  size: size2,
  yaw: finite,
  color: hexColor.optional(),
  flicker: flickerSchema.optional(),
  ...hubSignLookFields,
});

/** Kosmetyczny napis układu, niezależny od stacji; wyłącznie paleta Neon Noir. */
export const hubNeonTextSchema = hubStationSignSchema.extend({
  ...campaignGateFields,
  /** Zamiast napisu rysuje dwa ukośne pasy (X) na całej powierzchni; `text` zostaje nazwą elementu. */
  cross: z.boolean().optional(),
  text: z.string().trim().min(1),
  color: z.enum(['#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff', '#fff1d6']),
});
export type HubNeonTextDef = z.infer<typeof hubNeonTextSchema>;

export const hubFocusSchema = z.object({
  position: vec3Schema,
  size: z.object({ x: positive, y: positive, z: positive }),
});
export const hubPropSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    kind: z.enum([
      'jukebox',
      'noodles',
      'radio',
      'bag',
      'seat',
      'klaser',
      'bed',
      'look',
      'billiard',
      'boats',
      'guitar',
      'knives',
      'chronicle',
      'puppets',
      'ride',
      'arcade',
    ]),
    label: z.string().trim().min(1),
    focus: hubFocusSchema,
    /** Punkt oka i kierunek patrzenia po usiądnięciu (tylko `seat` i `arcade`). */
    sit: z
      .object({
        position: vec3Schema,
        yawDeg: finite,
        /** Uniesienie wzroku przy siadaniu (stopnie, dodatnie = w górę). */
        pitchDeg: finite.min(-80).max(80).optional(),
      })
      .optional(),
    /** Gdzie gracz staje po drzemce (stopy) i dokąd patrzy; tylko `bed`, brak = zwykły start. */
    wake: z
      .object({ position: vec3Schema, yawDeg: finite })
      .strict()
      .optional(),
  })
  .superRefine((prop, ctx) => {
    const seated = prop.kind === 'seat' || prop.kind === 'arcade';
    if (seated !== (prop.sit !== undefined))
      ctx.addIssue({
        code: 'custom',
        path: ['sit'],
        message:
          'Pole sit jest wymagane dla seat i arcade, niedozwolone dla reszty.',
      });
    if (prop.wake && prop.kind !== 'bed')
      ctx.addIssue({
        code: 'custom',
        path: ['wake'],
        message: 'Pole wake dotyczy tylko bed.',
      });
  });
export type HubPropDef = z.infer<typeof hubPropSchema>;

const floorRect = {
  x0: finite,
  x1: finite,
  z0: finite,
  z1: finite,
};
export const hubRoomSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    /** Pomieszczenie, do którego prowadzą drzwi; brak = hala. */
    parent: z
      .string()
      .regex(/^[a-z0-9_]+$/)
      .optional(),
    rect: z.object(floorRect).strict(),
    door: z.object({ ...floorRect, y1: finite }).strict(),
    /** Prześwity w obrysie `door`, gdy to kilka otworów (brama i okna); widać tylko to, co mieści się w którymś. */
    openings: z
      .array(z.object({ ...floorRect, y0: finite, y1: finite }).strict())
      .min(1)
      .optional(),
    /** Drugi próg za drzwiami (koniec śluzy): co widać w głębi, musi zmieścić się w obu otworach. */
    inner: z.object(floorRect).strict().optional(),
    /** Dodatkowe przejścia do innych pomieszczeń, gdy drzwi jest więcej niż jedne. */
    links: z
      .array(
        z
          .object({
            room: z.string().regex(/^[a-z0-9_]+$/),
            door: z.object({ ...floorRect, y1: finite }).strict(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()
  .refine(
    ({ rect: r, door: d }) =>
      r.x0 < r.x1 && r.z0 < r.z1 && d.x0 < d.x1 && d.z0 < d.z1,
    'Pomieszczenie i drzwi muszą mieć dodatnie wymiary.',
  );

const favorModel = {
  model: z.string().regex(/^kz_[a-z0-9_]+$/),
  position: vec3Schema,
  yaw: finite.optional(),
  scale: positive.optional(),
};
/** Miejsca drobnych spraw (`src/world/hubFavors.ts`): przedmioty kroków i ślady po załatwieniu. */
export const hubFavorPlacesSchema = z
  .object({
    spots: z.array(
      z
        .object({
          id: z.string().regex(/^[a-z0-9_]+$/),
          focus: hubFocusSchema,
          /** Widoczny, dopóki sprawa stoi na tym punkcie. */
          item: z
            .object({
              ...favorModel,
              /** Unosi się na wodzie: `position.y` liczy się od jej tafli. */
              floats: z.literal(true).optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
    ),
    traces: z.array(
      z
        .object({
          ...favorModel,
          favor: z.string().regex(/^[a-z0-9_]+$/),
          /** Ślad pojawia się po tylu krokach; bez pola po całej sprawie. */
          step: z.number().int().positive().optional(),
          /** Wisi na worku treningowym; `position` względem jego środka. */
          attach: z.literal('bag').optional(),
          /** Pole wskazania: E pokazuje kwestie śladu z `favors.pl.json`. */
          focus: hubFocusSchema.optional(),
        })
        .strict(),
    ),
  })
  .strict();
export type HubFavorPlaces = z.infer<typeof hubFavorPlacesSchema>;

export const hubStationSchema = z.object({
  id: z.enum(HUB_STATION_IDS),
  /** Środek strefy na podłodze. */
  position: roomSpawnPointSchema,
  radius: positive,
  focus: hubFocusSchema,
  label: z.string().min(1),
  sign: hubStationSignSchema.optional(),
});
export type HubStationDef = z.infer<typeof hubStationSchema>;

/**
 * Płaszczyzna okładziny: `tiles` — okładzina ściany (`/assets/textures/surfaces/<texture>.webp`,
 * powtarzane co `tileM` metrów), `screen` — świecący ekran (`/assets/textures/screens/<texture>.webp`),
 * `poster` — nieprzezroczysty plakat, baner albo mural (`/assets/textures/posters/<texture>.webp`).
 * Płaszczyzna patrzy w +Z przy yaw = 0. Kosmetyka bez collidera.
 */
/** Kształty poświaty `glow`: plama, łuna w górę / w dół od krawędzi (kinkiet, świetlówka), miękki prostokąt (okno). */
export const HUB_GLOW_SHAPES = ['radial', 'up', 'down', 'soft'] as const;
/** Paleta poświat otoczenia (ADR 0006): bez czerwieni, cyanu i magenty. */
const GLOW_COLORS = ['#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff', '#fff1d6'];

/**
 * `glow` — poświata bez źródła światła: addytywny quad z gradientem (`texture` = kształt z `HUB_GLOW_SHAPES`,
 * `tint` z palety ADR 0006, `glow` = jasność 0..1). Przy `poster` pole `glow` to podświetlenie (kaseton).
 */
export const hubPanelSchema = z
  .object({
    kind: z.enum(['tiles', 'screen', 'poster', 'glow']),
    texture: textureId,
    position: vec3Schema,
    size: size2,
    yaw: finite,
    tileM: positive.optional(),
    roughness: z.number().min(0).max(1).optional(),
    tint: hexColor.optional(),
    glow: z.number().min(0).max(1).optional(),
    ...campaignGateFields,
  })
  .superRefine((panel, ctx) => {
    if (
      panel.glow !== undefined &&
      panel.kind !== 'glow' &&
      panel.kind !== 'poster'
    )
      ctx.addIssue({
        code: 'custom',
        path: ['glow'],
        message: 'Pole glow tylko dla poświaty i plakatu.',
      });
    if (panel.kind !== 'glow') return;
    if (!(HUB_GLOW_SHAPES as readonly string[]).includes(panel.texture))
      ctx.addIssue({
        code: 'custom',
        path: ['texture'],
        message: `Kształt poświaty: ${HUB_GLOW_SHAPES.join(', ')}.`,
      });
    if (!panel.tint || !GLOW_COLORS.includes(panel.tint.toLowerCase()))
      ctx.addIssue({
        code: 'custom',
        path: ['tint'],
        message: 'Poświata wymaga barwy z palety ADR 0006.',
      });
  });
export type HubPanelDef = z.infer<typeof hubPanelSchema>;

/** Akcent NPC (paleta neonów z ADR 0006): słaba poświata krawędzi sylwetki. */
export const NPC_ACCENTS = [
  'amber',
  'green',
  'violet',
  'blue',
  'white',
] as const;
export type NpcAccent = (typeof NPC_ACCENTS)[number];
/** Klipy animacji NPC z `public/assets/models/npc_anims.glb` (Quaternius UAL, CC0). */
export const NPC_ANIMATIONS = [
  'Idle_Loop',
  'Idle_Talking_Loop',
  'Idle_Torch_Loop',
  'Sitting_Idle_Loop',
  'Sitting_Talking_Loop',
  'Fixing_Kneeling',
  'Crouch_Idle_Loop',
  'Interact',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Dance_Loop',
  'PickUp_Table',
  'Punch_Jab',
  'Punch_Cross',
  'Sword_Idle',
  'Spell_Simple_Idle_Loop',
  'Push_Loop',
] as const;
export type NpcAnimation = (typeof NPC_ANIMATIONS)[number];

/** Postój w punkcie trasy: NPC odwraca się i wykonuje swoją czynność. */
export const npcRouteStopSchema = z
  .object({
    pauseS: positive,
    animation: z.enum(NPC_ANIMATIONS).optional(),
    /** Kierunek patrzenia w czasie postoju (jak `rotationDeg`); brak = kierunek dojścia. */
    yawDeg: finite.optional(),
  })
  .strict();
export const npcRoutePointSchema = roomSpawnPointSchema.extend({
  stop: npcRouteStopSchema.optional(),
});

export const npcRouteSchema = z
  .object({
    points: z.array(npcRoutePointSchema).min(2),
    mode: z.enum(['loop', 'pingpong']).optional(),
    speedMS: positive.optional(),
    pauseS: finite.nonnegative().optional(),
    moveAnimation: z.enum(NPC_ANIMATIONS).optional(),
    pauseAnimation: z.enum(NPC_ANIMATIONS).optional(),
  })
  .superRefine((route, ctx) => {
    for (const key of ['moveAnimation', 'pauseAnimation'] as const)
      if (route[key]?.startsWith('Sitting'))
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Trasa nie może używać animacji siedzącej.',
        });
    route.points.forEach((point, index) => {
      if (point.stop?.animation?.startsWith('Sitting'))
        ctx.addIssue({
          code: 'custom',
          path: ['points', index, 'stop', 'animation'],
          message: 'Postój na trasie nie może używać animacji siedzącej.',
        });
    });
  });
export type NpcRoute = z.infer<typeof npcRouteSchema>;

/**
 * Postać niezależna kryjówki. `rotationDeg` to kierunek patrzenia na płaszczyźnie podłogi:
 * 0 = +Z (w stronę pasażu), 90 = +X, 180 = −Z. Teksty rozmów: `src/data/hub/npcs.pl.json` (to samo `id`).
 */
/** Karabiny straży: modele broni z `public/assets/models/`. */
export const HUB_RIFLES = [
  'rifle_ak94',
  'rifle_ar19',
  'rifle_famasf3',
  'rifle_scarx',
  'rifle_m260',
  'rifle_svd30',
] as const;

export const hubNpcSchema = z
  .object({
    until: campaignGateFields.until,
    id: z.string().regex(/^[a-z0-9_]+$/),
    position: z.object({ x: finite, y: finite.optional(), z: finite }),
    rotationDeg: finite,
    /** Pacjent na odchylonym oparciu łóżka zabiegowego. */
    bedRest: z.boolean().optional(),
    /** Leży na wznak: `position` to środek posłania (y = wierzch materaca), `rotationDeg` pokazuje na stopy. */
    lying: z.boolean().optional(),
    /** Śpi: zamknięte oczy, nie reaguje na gracza ani nie rozmawia. */
    asleep: z.boolean().optional(),
    scale: finite.min(0.55).max(1.15).optional(),
    look: z
      .object({
        shade: z.number().int().min(0).max(9).optional(),
        headwear: z
          .enum([
            'none',
            'cap',
            'cap_stripe',
            'beanie',
            'goggles',
            'glasses',
            'headphones',
            'bandana',
            'hood',
          ])
          .optional(),
        /** Głowa z `npc_residents.glb` (id mieszkańca), gdy postać nie ma własnej. */
        face: z
          .string()
          .regex(/^[a-z0-9_]+$/)
          .optional(),
        /** Szerokość sylwetki (1 = manekin); głowa zachowuje proporcje. */
        girth: finite.min(0.85).max(1.25).optional(),
        /** Proporcje ciała względem manekina; `belly` i `bust` to wypukłość w metrach. */
        physique: z
          .object({
            shoulders: finite.min(0.75).max(1.15).optional(),
            arms: finite.min(0.65).max(1.2).optional(),
            chest: finite.min(0.8).max(1.2).optional(),
            waist: finite.min(0.75).max(1.35).optional(),
            hips: finite.min(0.85).max(1.3).optional(),
            legs: finite.min(0.75).max(1.2).optional(),
            belly: finite.min(0).max(0.1).optional(),
            bust: finite.min(0).max(0.05).optional(),
          })
          .strict()
          .optional(),
        /** Własne kolory stroju; brak bierze odcień `shade` i paletę z tuning.ts. */
        colors: z
          .object({
            outer: hexColor.optional(),
            shirt: hexColor.optional(),
            pants: hexColor.optional(),
          })
          .strict()
          .optional(),
        torso: z
          .enum(['vest', 'apron', 'coat', 'jacket', 'hoodie', 'none'])
          .optional(),
        prop: z
          .enum([
            'none',
            'pouches',
            'backpack',
            'wrench',
            'satchel',
            'toolbelt',
          ])
          .optional(),
      })
      .optional(),
    route: npcRouteSchema.optional(),
    animation: z.enum(NPC_ANIMATIONS).optional(),
    accent: z.enum(NPC_ACCENTS),
    /** Wariant pozycji po misji: ostatni pasujący (ukończona `after`) wygrywa; brak `rotationDeg` zostawia bazowy. */
    campaignPositions: z
      .array(
        z.object({
          after: missionId,
          position: z.object({ x: finite, y: finite.optional(), z: finite }),
          rotationDeg: finite.optional(),
        }),
      )
      .optional(),
    /** Wysokość blatu siedziska nad position.y i lokalny offset korzenia od jego środka (metry). */
    seat: z.object({ heightM: positive, offset: vec3Schema }).optional(),
    /** Siedzi przy klawiaturze: ręce piszą (kosmetyka w `HubNpcs`). */
    typing: z.literal(true).optional(),
    /** Trzyma karabin oburącz (straż): poza rąk w `HubRifle`, bez wstawek bezczynności. */
    rifle: z.enum(HUB_RIFLES).optional(),
  })
  .superRefine((npc, ctx) => {
    if (npc.rifle && (npc.seat || npc.lying || npc.bedRest || npc.typing))
      ctx.addIssue({
        code: 'custom',
        path: ['rifle'],
        message: 'Karabin w dłoniach trzyma tylko stojący albo idący NPC.',
      });
    if (npc.route && (npc.lying || npc.asleep))
      ctx.addIssue({
        code: 'custom',
        path: ['route'],
        message: 'Śpiący albo leżący NPC nie chodzi.',
      });
    if (npc.route) {
      if (npc.seat || npc.animation?.startsWith('Sitting'))
        ctx.addIssue({
          code: 'custom',
          path: ['route'],
          message: 'NPC z trasą nie może siedzieć.',
        });
      const start = npc.route.points[0]!;
      if (start && (npc.position.x !== start.x || npc.position.z !== start.z))
        ctx.addIssue({
          code: 'custom',
          path: ['route', 'points', 0],
          message: 'Początek trasy musi być równy position NPC.',
        });
    }
    if (npc.animation?.startsWith('Sitting') && !npc.seat)
      ctx.addIssue({
        code: 'custom',
        path: ['seat'],
        message: 'Siedzący NPC wymaga wysokości siedziska i offsetu korzenia.',
      });
  });
export type HubNpcDef = z.infer<typeof hubNpcSchema>;

/** Płomień w beczce: skrzyżowane płaszczyzny z poświatą (czysto kosmetyczne). */
export const hubFireSchema = z.object({
  ...campaignGateFields,
  position: vec3Schema,
  size: positive.optional(),
});
export type HubFireDef = z.infer<typeof hubFireSchema>;

const timeRange = z
  .tuple([positive, positive])
  .refine(([min, max]) => min <= max, 'Minimum czasu przekracza maksimum.');
export const hubFaunaSchema = z
  .object({
    cat: z
      .object({
        route: z.array(z.object({ x: finite, z: finite }).strict()).min(3),
        restS: timeRange,
        speedMS: positive.optional(),
      })
      .strict()
      .optional(),
    rats: z
      .object({
        lanes: z
          .array(
            z
              .object({ from: vec3Schema, to: vec3Schema })
              .strict()
              .refine(
                ({ from, to }) =>
                  from.y === to.y &&
                  Math.hypot(to.x - from.x, to.z - from.z) > 0,
                'Pas szczurów wymaga różnych końców na tym samym poziomie.',
              ),
          )
          .min(1),
        intervalS: timeRange,
      })
      .strict()
      .optional(),
  })
  .strict();
export type HubFaunaDef = z.infer<typeof hubFaunaSchema>;

/** Kolory stref planu stacji: wyłącznie paleta neonów (bez zarezerwowanych cyan, czerwieni i magenty). */
export const HUB_ZONE_COLORS = [
  'amber',
  'green',
  'violet',
  'blue',
  'white',
] as const;
export type HubZoneColor = (typeof HUB_ZONE_COLORS)[number];

/** Strefa planu stacji: prostokąt w osiach świata (x0 < x1, z0 < z1). */
export const hubZoneSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  label: z.string().trim().min(1),
  rect: z
    .object({ x0: finite, z0: finite, x1: finite, z1: finite })
    .refine(
      ({ x0, z0, x1, z1 }) => x0 < x1 && z0 < z1,
      'Prostokąt strefy wymaga x0 < x1 i z0 < z1.',
    ),
  color: z.enum(HUB_ZONE_COLORS).optional(),
});
export type HubZoneDef = z.infer<typeof hubZoneSchema>;

/** Dekoracja kryjówki z opcjonalnym warunkiem kampanii. */
export const hubDecorSchema = decorSchema.extend(campaignGateFields);
export type HubDecorDef = z.infer<typeof hubDecorSchema>;

/** Układ kryjówki: format pokoju (bez drzwi, spawnów wrogów i walki) plus stacje. */
export const hubLayoutSchema = z
  .object({
    ...dressingFields,
    lights: z.array(cityLightSchema.extend(campaignGateFields)).optional(),
    setPieces: z
      .array(
        z
          .object({ ...campaignGateFields })
          .passthrough()
          .transform(({ after, until, ...piece }, ctx) => {
            const parsed = setPieceSchema.safeParse(piece);
            if (!parsed.success) {
              for (const issue of parsed.error.issues)
                ctx.addIssue({
                  code: 'custom',
                  path: issue.path,
                  message: issue.message,
                });
              return z.NEVER;
            }
            return {
              ...parsed.data,
              ...(after && { after }),
              ...(until && { until }),
            };
          }),
      )
      .optional(),
    id: z.string().min(1),
    name: z.string().min(1),
    playerSpawn: vec3Schema,
    /** Kierunek patrzenia na starcie (stopnie, 0 = −Z, −90 = +X). */
    playerSpawnYawDeg: finite.optional(),
    blocks: z.array(hubBlockSchema),
    /** Ruchome wyposażenie pobytu. M15 współdzieli ze stacją stałą geometrię blocks. */
    campaignFurniture: z
      .array(hubBlockSchema.extend(campaignGateFields))
      .optional(),
    stations: z.array(hubStationSchema).min(1),
    panels: z.array(hubPanelSchema).optional(),
    neonTexts: z.array(hubNeonTextSchema).optional(),
    npcs: z.array(hubNpcSchema).optional(),
    fires: z.array(hubFireSchema).optional(),
    props: z.array(hubPropSchema).optional(),
    decor: z.array(hubDecorSchema).optional(),
    fauna: hubFaunaSchema.optional(),
    favors: hubFavorPlacesSchema.optional(),
    zones: z.array(hubZoneSchema).optional(),
    /** Pomieszczenia z jednymi drzwiami do hali: wnętrza nie są rysowane, gdy drzwi nie widać. */
    rooms: z.array(hubRoomSchema).optional(),
    /** Świadome wyjątki `map:qa` (`tools/hub/kamienna/_audit.mjs`); gra ich nie czyta. */
    auditIgnore: z
      .array(
        z.object({
          rule: z.string().min(1),
          path: z.string().min(1),
          reason: z.string().min(1),
        }),
      )
      .optional(),
  })
  .superRefine((layout, ctx) => {
    const zoneIds = new Set<string>();
    const minX = Math.min(
      ...layout.blocks.map((b) => b.position.x - b.size.x / 2),
    );
    const maxX = Math.max(
      ...layout.blocks.map((b) => b.position.x + b.size.x / 2),
    );
    const minZ = Math.min(
      ...layout.blocks.map((b) => b.position.z - b.size.z / 2),
    );
    const maxZ = Math.max(
      ...layout.blocks.map((b) => b.position.z + b.size.z / 2),
    );
    (layout.zones ?? []).forEach((zone, index) => {
      if (zoneIds.has(zone.id))
        ctx.addIssue({
          code: 'custom',
          path: ['zones', index, 'id'],
          message: `Powtórzona strefa: ${zone.id}.`,
        });
      zoneIds.add(zone.id);
      const { x0, z0, x1, z1 } = zone.rect;
      if (x0 < minX || x1 > maxX || z0 < minZ || z1 > maxZ)
        ctx.addIssue({
          code: 'custom',
          path: ['zones', index, 'rect'],
          message: 'Strefa wykracza poza obrys układu.',
        });
    });
    const ids = new Set<string>();
    layout.stations.forEach((station, index) => {
      if (
        station.position.y !== undefined &&
        station.position.y !== layout.playerSpawn.y
      )
        ctx.addIssue({
          code: 'custom',
          path: ['stations', index, 'position', 'y'],
          message: 'Stacja musi leżeć na poziomie playerSpawn.y.',
        });
      if (ids.has(station.id))
        ctx.addIssue({
          code: 'custom',
          path: ['stations', index, 'id'],
          message: `Powtórzona stacja: ${station.id}.`,
        });
      ids.add(station.id);
    });
    for (let a = 0; a < layout.stations.length; a++)
      for (let b = a + 1; b < layout.stations.length; b++) {
        const first = layout.stations[a]!;
        const second = layout.stations[b]!;
        const distance = Math.hypot(
          first.position.x - second.position.x,
          first.position.z - second.position.z,
        );
        if (distance < first.radius + second.radius)
          ctx.addIssue({
            code: 'custom',
            path: ['stations', b, 'position'],
            message: `Strefy ${first.id} i ${second.id} nachodzą na siebie.`,
          });
      }
    const propIds = new Set<string>();
    (layout.props ?? []).forEach((prop, index) => {
      if (propIds.has(prop.id))
        ctx.addIssue({
          code: 'custom',
          path: ['props', index, 'id'],
          message: `Duplicate prop: ${prop.id}`,
        });
      propIds.add(prop.id);
    });
    const npcIds = new Set<string>();
    (layout.npcs ?? []).forEach((npc, index) => {
      if (npcIds.has(npc.id))
        ctx.addIssue({
          code: 'custom',
          path: ['npcs', index, 'id'],
          message: `Powtórzony NPC: ${npc.id}.`,
        });
      npcIds.add(npc.id);
    });
    // Środki stref (i NPC stojących) przechodzą tę samą walidację co punkty spawnu pokoju: w podłodze, poza blokami, osiągalne od playerSpawn.
    validateNpcRoutes(layout, ctx);
    const catRoute = layout.fauna?.cat?.route;
    if (catRoute) {
      const ground = new FaunaGround(layout, tuning.hub, layout.playerSpawn.y);
      catRoute.forEach((from, index) => {
        const to = catRoute[(index + 1) % catRoute.length]!;
        if (!ground.segment(from.x, from.z, to.x, to.z))
          ctx.addIssue({
            code: 'custom',
            path: ['fauna', 'cat', 'route', index],
            message:
              'Trasa kota poza podłogą, przez blok albo bliżej niż 0,6 m od NPC.',
          });
      });
    }
    layout.fauna?.rats?.lanes.forEach((lane, index) => {
      const samples = Math.max(
        1,
        Math.ceil(
          Math.hypot(lane.to.x - lane.from.x, lane.to.z - lane.from.z) /
            tuning.hub.faunaSampleM,
        ),
      );
      for (let i = 0; i <= samples; i++) {
        const x = lane.from.x + ((lane.to.x - lane.from.x) * i) / samples;
        const z = lane.from.z + ((lane.to.z - lane.from.z) * i) / samples;
        if (
          !layout.blocks.some(
            (b) =>
              Math.abs(b.position.y + b.size.y / 2 - lane.from.y) <
                Number.EPSILON * 8 &&
              Math.abs(x - b.position.x) <= b.size.x / 2 &&
              Math.abs(z - b.position.z) <= b.size.z / 2,
          )
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['fauna', 'rats', 'lanes', index],
            message: 'Pas szczurów poza podłogą.',
          });
          break;
        }
      }
    });
    validateLayout(
      {
        playerSpawn: layout.playerSpawn,
        blocks: layout.blocks,
        spawnPoints: [
          ...layout.stations.map((station) => station.position),
          ...standingNpcs(layout).map(({ npc }) => npc.position),
        ],
      },
      {
        addIssue: (issue: { path?: PropertyKey[]; message?: string }) => {
          const [head, index, ...rest] = issue.path ?? [];
          ctx.addIssue({
            code: 'custom',
            message: issue.message ?? 'Nieprawidłowy układ.',
            path:
              head === 'spawnPoints' && typeof index === 'number'
                ? index < layout.stations.length
                  ? ['stations', index, 'position', ...rest]
                  : [
                      'npcs',
                      standingNpcs(layout)[index - layout.stations.length]!
                        .index,
                      'position',
                      ...rest,
                    ]
                : (issue.path ?? []),
          });
        },
      } as unknown as z.RefinementCtx,
    );
  });

/** NPC stojące podlegają walidacji podłogi i osiągalności; siedzący i leżący są na meblu. */
function standingNpcs(layout: {
  npcs?: HubNpcDef[] | undefined;
}): { npc: HubNpcDef; index: number }[] {
  return (layout.npcs ?? [])
    .map((npc, index) => ({ npc, index }))
    .filter(({ npc }) => !npc.lying && !npc.animation?.startsWith('Sitting'));
}

export type HubLayout = z.infer<typeof hubLayoutSchema>;

/** Geometria, pozycje dłoni i kolory interakcji (zupa Heli, głaskanie kota); liczby „feel” są w `tuning.hub`. */
export const hubInteractionsSchema = z
  .object({
    soup: z
      .object({
        npc: z.string().min(1),
        clip: z.string().min(1),
        bowlOffset: vec3Schema,
        bowlRadiusM: positive,
        bowlHeightM: positive,
        bowlColor: hexColor,
        rimColor: hexColor,
        noodleColor: hexColor,
        eggColor: hexColor,
        noriColor: hexColor,
        onionColor: hexColor,
        woodColor: hexColor,
        chinPosition: vec3Schema,
        handOffset: vec3Schema,
        handRotation: vec3Schema,
        brothColor: hexColor,
      })
      .strict(),
    catPet: z
      .object({
        headTiltRad: finite,
      })
      .strict(),
  })
  .strict();
export type HubInteractions = z.infer<typeof hubInteractionsSchema>;

export function loadHubInteractions(data: unknown): HubInteractions {
  return hubInteractionsSchema.parse(data);
}

export function loadHubLayout(data: unknown): HubLayout {
  return hubLayoutSchema.parse(data);
}

type PointXZ = { x: number; z: number };
type HubBlock = HubLayout['blocks'][number];

/** Odejmij prostokąt podpory od wypukłego wielokąta. Reszta może mieć kilka części. */
function subtractFloor(polygon: PointXZ[], floor: HubBlock): PointXZ[][] {
  const yaw = floor.rotation?.y ?? 0;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const outside: PointXZ[][] = [];
  let inside = polygon;
  for (const [nx, nz, half] of [
    [c, -s, floor.size.x / 2],
    [-c, s, floor.size.x / 2],
    [s, c, floor.size.z / 2],
    [-s, -c, floor.size.z / 2],
  ] as const) {
    const distance = (p: PointXZ) =>
      nx * (p.x - floor.position.x) +
      nz * (p.z - floor.position.z) -
      half -
      FLOOR_EPSILON_M;
    const keep: PointXZ[] = [],
      discard: PointXZ[] = [];
    let prev = inside[inside.length - 1]!;
    let dp = distance(prev);
    for (const cur of inside) {
      const dc = distance(cur);
      if (dp > 0 !== dc > 0) {
        const t = dp / (dp - dc);
        const cross = {
          x: prev.x + t * (cur.x - prev.x),
          z: prev.z + t * (cur.z - prev.z),
        };
        keep.push(cross);
        discard.push(cross);
      }
      (dc > 0 ? discard : keep).push(cur);
      prev = cur;
      dp = dc;
    }
    if (!keep.length) return [polygon];
    if (discard.length) outside.push(discard);
    inside = keep;
  }
  return outside;
}

/** Suma podpór ma pokrywać cały odcinek z dotychczasowym kwadratowym zapasem promienia. */
function routeSupported(
  from: PointXZ,
  to: PointXZ,
  radius: number,
  floors: HubBlock[],
): boolean {
  const rx = to.x >= from.x ? radius : -radius;
  const rz = to.z >= from.z ? radius : -radius;
  let uncovered = [
    [
      { x: from.x - rx, z: from.z - rz },
      { x: from.x + rx, z: from.z - rz },
      { x: to.x + rx, z: to.z - rz },
      { x: to.x + rx, z: to.z + rz },
      { x: to.x - rx, z: to.z + rz },
      { x: from.x - rx, z: from.z + rz },
    ],
  ];
  for (const floor of floors) {
    uncovered = uncovered.flatMap((polygon) => subtractFloor(polygon, floor));
    if (!uncovered.length) return true;
  }
  return false;
}

function validateNpcRoutes(layout: HubLayout, ctx: z.RefinementCtx): void {
  (layout.npcs ?? []).forEach((npc, index) => {
    if (!npc.route) return;
    const issue = (message: string) =>
      ctx.addIssue({
        code: 'custom',
        path: ['npcs', index, 'route'],
        message,
      });
    const ground = npc.position.y ?? 0;
    const points = npc.route.points;
    if (points.some((p) => p.y !== undefined && p.y !== ground)) {
      issue('Wszystkie punkty trasy muszą leżeć na poziomie NPC.');
      return;
    }
    const floors = layout.blocks.filter(
      (b) =>
        !b.rotation?.x &&
        !b.rotation?.z &&
        (ground === layout.playerSpawn.y || b.walkable) &&
        Math.abs(b.position.y + b.size.y / 2 - ground) <= FLOOR_EPSILON_M,
    );
    const segments =
      npc.route.mode === 'pingpong' ? points.length - 1 : points.length;
    const radius = npcRadius(npc);
    const obstacles = layout.blocks.filter(
      (block) =>
        block.position.y - block.size.y / 2 < ground + npcHeight(npc) &&
        block.position.y + block.size.y / 2 > ground + FLOOR_EPSILON_M,
    );
    for (let segment = 0; segment < segments; segment++) {
      const from = points[segment]!,
        to = points[(segment + 1) % points.length]!;
      if (!routeSupported(from, to, radius, floors)) {
        issue('Trasa NPC poza podłogą lub bez zapasu promienia kolidera.');
        return;
      }
      const samples = Math.ceil(
        Math.hypot(to.x - from.x, to.z - from.z) / tuning.hub.npcRouteSampleM,
      );
      for (let sample = 0; sample <= samples; sample++) {
        const t = samples === 0 ? 0 : sample / samples;
        const x = from.x + (to.x - from.x) * t,
          z = from.z + (to.z - from.z) * t;
        if (obstacles.some((b) => distanceToBlockXZ(b, x, z) < radius)) {
          issue('Trasa NPC przechodzi przez blok lub zapas kolidera.');
          return;
        }
        if (
          (layout.npcs ?? []).some(
            (other) =>
              !other.route &&
              (other.position.y ?? 0) < ground + npcHeight(npc) &&
              (other.position.y ?? 0) + npcHeight(other) > ground &&
              Math.hypot(x - other.position.x, z - other.position.z) <
                tuning.hub.npcRouteStaticClearanceM,
          )
        ) {
          issue(
            'Trasa NPC przechodzi zbyt blisko statycznego NPC (minimum 0,9 m).',
          );
          return;
        }
      }
    }
  });
}
