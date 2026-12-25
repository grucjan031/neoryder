import { z } from 'zod';
import texts from '../data/ui/mechanisms.pl.json';
import { blockMaterialSchema } from './dressingSchema';
import type { SetPieceDefinition } from './dressingSchema';

/**
 * Elementy interaktywne pokoju: wyzwalacz (przełącznik albo cel do trafienia) → lista efektów.
 * Opis: docs/systems/mechanisms.md. Liczby wspólne: `tuning.mechanisms`.
 */
const finite = z.number().finite();
const positive = finite.positive();
const nonnegative = finite.nonnegative();
const vec3 = z.object({ x: finite, y: finite, z: finite });
const size3 = z.object({ x: positive, y: positive, z: positive });
const modelId = z.string().regex(/^[a-z0-9_]+$/);

const promptSchema = z
  .string()
  .refine(
    (key) => key in texts.prompts,
    'Brak podpowiedzi w mechanisms.pl.json.',
  );
const messageSchema = z
  .string()
  .refine(
    (key) => key in texts.messages,
    'Brak wiadomości w mechanisms.pl.json.',
  );

export const TRIGGER_LOOKS = [
  'lever',
  'button',
  'valve',
  'breaker',
  'none',
] as const;

export const mechanismTriggerSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('switch'),
      /** Środek uchwytu na ścianie lub słupku; `yaw` 0 = przodem do +Z. */
      position: vec3,
      yaw: finite,
      /** `none` = wygląd zapewnia dekoracja mapy. */
      look: z.enum(TRIGGER_LOOKS),
      /** Bryła celowania; brak = `tuning.mechanisms.focusSizeM`. */
      size: size3.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('target'),
      /** Środek bryły, którą trzeba trafić (pocisk, ostrze, wybuch). */
      position: vec3,
      size: size3,
      health: positive.optional(),
      /** Model z `/assets/models/city`; brak = wygląd zapewnia dekoracja mapy. */
      model: modelId.optional(),
      yaw: finite.optional(),
    })
    .strict(),
]);

export const ZONE_ELEMENTS = ['steam', 'electric', 'fire', 'frost'] as const;
export const MECHANISM_CUES = [
  'lever',
  'button',
  'valve',
  'breaker',
  'warn',
  'move',
  'stop',
  'impact',
  'steam',
  'electric',
  'fire',
  'frost',
  'lights',
  'jukebox',
  'supply',
  'bell',
] as const;
export type MechanismCue = (typeof MECHANISM_CUES)[number];

export const mechanismEffectSchema = z.discriminatedUnion('kind', [
  /** Ruchoma bryła: drzwi, roleta, platforma, spadający ładunek. */
  z
    .object({
      kind: z.literal('mover'),
      /** Środek bryły w spoczynku i po zadziałaniu. */
      from: vec3,
      to: vec3,
      size: size3,
      /** Obrót tylko o ćwiartki (kolizja jest osiowa). */
      yaw: finite.optional(),
      model: modelId.optional(),
      material: blockMaterialSchema.optional(),
      visible: z.boolean().optional(),
      /** `drop` spada z przyspieszeniem i miażdży; brak = `slide`. */
      motion: z.enum(['slide', 'drop']).optional(),
      moveS: positive.optional(),
      /** Ładunek: zasięg fali wokół bryły; brak = `tuning.mechanisms.dropMarginM`. */
      shockM: positive.optional(),
      /** Wysokość zaczepu liny nad ładunkiem (tylko widok). */
      ropeTopY: finite.optional(),
    })
    .strict(),
  /** Czasowa strefa działająca na wszystkich: `position` to środek, `size` pełne wymiary. */
  z
    .object({
      kind: z.literal('zone'),
      element: z.enum(ZONE_ELEMENTS),
      position: vec3,
      size: size3,
      durationS: positive.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('blast'),
      position: vec3,
      radiusM: positive.optional(),
      damage: positive.optional(),
    })
    .strict(),
  /** Gasi lampy w prostokącie; wrogowie w środku na chwilę tracą orientację. */
  z
    .object({
      kind: z.literal('lights'),
      area: z
        .object({ x0: finite, x1: finite, z0: finite, z1: finite })
        .strict()
        .refine((r) => r.x0 < r.x1 && r.z0 < r.z1, 'Pusty prostokąt area.'),
      y0: finite.optional(),
      y1: finite.optional(),
      stun: z.boolean().optional(),
    })
    .strict(),
  /** Steruje zagrożeniami pokoju: wyłącza, włącza (do tego czasu są nieczynne) albo detonuje beczki. */
  z
    .object({
      kind: z.literal('hazards'),
      ids: z.array(z.string().min(1)).min(1),
      action: z.enum(['off', 'on', 'detonate']),
    })
    .strict(),
  /** Zatrzymuje linie ruchomych elementów (`drive` w `setPieces`), dopóki mechanizm jest włączony. */
  z
    .object({
      kind: z.literal('line'),
      ids: z.array(z.string().min(1)).min(1),
    })
    .strict(),
  /** Jednorazowy zapas: zdrowie i energia. */
  z
    .object({
      kind: z.literal('supply'),
      heal: z.boolean().optional(),
      energy: z.boolean().optional(),
    })
    .strict()
    .refine((e) => e.heal || e.energy, 'Zapas wymaga heal albo energy.'),
  z.object({ kind: z.literal('message'), text: messageSchema }).strict(),
  /** Dźwięk w miejscu; `loop` powtarza go, dopóki mechanizm jest włączony. */
  z
    .object({
      kind: z.literal('cue'),
      cue: z.enum(MECHANISM_CUES),
      position: vec3,
      loop: z.boolean().optional(),
    })
    .strict(),
]);

export const mechanismSchema = z
  .object({
    id: z.string().min(1),
    prompt: promptSchema,
    /** Podpowiedź włączonego przełącznika `toggle`. */
    promptOn: promptSchema.optional(),
    /** once = raz na pokój; toggle = włącz/wyłącz; repeat = działa, wraca i odnawia się. */
    mode: z.enum(['once', 'toggle', 'repeat']),
    /** repeat: czas działania ruchomych części i świateł, potem powrót. */
    holdS: positive.optional(),
    cooldownS: nonnegative.optional(),
    /** Zapowiedź przed efektem (podświetlenie strefy). */
    delayS: nonnegative.optional(),
    triggers: z.array(mechanismTriggerSchema).min(1),
    effects: z.array(mechanismEffectSchema).min(1),
  })
  .strict();

export type MechanismDefinition = z.infer<typeof mechanismSchema>;
export type MechanismTrigger = MechanismDefinition['triggers'][number];
export type MechanismEffect = MechanismDefinition['effects'][number];
export type MoverEffect = Extract<MechanismEffect, { kind: 'mover' }>;
export type ZoneEffect = Extract<MechanismEffect, { kind: 'zone' }>;
export type LightsEffect = Extract<MechanismEffect, { kind: 'lights' }>;

/** Połowy wymiarów bryły po obrocie o ćwiartkę. */
export function moverHalf(effect: Pick<MoverEffect, 'size' | 'yaw'>) {
  const turned = Math.abs(Math.sin(effect.yaw ?? 0)) > 0.5;
  return {
    x: (turned ? effect.size.z : effect.size.x) / 2,
    y: effect.size.y / 2,
    z: (turned ? effect.size.x : effect.size.z) / 2,
  };
}

/** Platforma wożąca gracza: ruch tylko w pionie, bez miażdżenia. */
export function isCarrier(effect: MoverEffect): boolean {
  return (
    effect.motion !== 'drop' &&
    effect.from.x === effect.to.x &&
    effect.from.z === effect.to.z
  );
}

/**
 * Bryły ruchomych części jako zwykłe bloki (spoczynek i pozycja końcowa) dla nawigacji:
 * wrogowie omijają oba miejsca, więc zadziałanie mechanizmu nigdy nie zamyka im trasy.
 */
export function mechanismObstacles(
  mechanisms: readonly MechanismDefinition[] | undefined,
) {
  return (mechanisms ?? []).flatMap((m) =>
    m.effects.flatMap((effect) => {
      if (effect.kind !== 'mover') return [];
      const h = moverHalf(effect);
      const size = { x: 2 * h.x, y: 2 * h.y, z: 2 * h.z };
      return [effect.from, effect.to].map((position) => ({
        position: { ...position },
        size: { ...size },
        visible: false,
      }));
    }),
  );
}

interface MechanismRoom {
  mechanisms?: MechanismDefinition[];
  hazards?: { id: string; kind: string }[];
  setPieces?: SetPieceDefinition[];
  playerSpawn: { x: number; y: number; z: number };
  spawnPoints: { x: number; y?: number; z: number }[];
}

/** Kontrola danych zależna od reszty pokoju: id, zagrożenia, punkty startu. */
export function validateMechanisms(
  room: MechanismRoom,
  issue: (path: (string | number)[], message: string) => void,
): void {
  const ids = new Set<string>();
  const spawns = [room.playerSpawn, ...room.spawnPoints];
  for (const [index, m] of (room.mechanisms ?? []).entries()) {
    const path = ['mechanisms', index];
    if (ids.has(m.id)) issue(path, `Powtórzone id mechanizmu: ${m.id}.`);
    ids.add(m.id);
    if (m.mode !== 'toggle' && m.promptOn)
      issue(path, 'promptOn dotyczy tylko mechanizmu toggle.');
    if (m.mode !== 'once' && m.triggers.some((t) => t.kind === 'target'))
      issue(path, 'Cel do zniszczenia działa raz (once).');
    if (m.mode !== 'repeat' && (m.holdS || m.cooldownS))
      issue(path, 'holdS i cooldownS dotyczą tylko mechanizmu repeat.');
    for (const effect of m.effects) {
      if (
        m.mode !== 'once' &&
        (effect.kind === 'supply' ||
          (effect.kind === 'hazards' && effect.action === 'detonate') ||
          (effect.kind === 'mover' && effect.motion === 'drop'))
      )
        issue(
          path,
          'Zapas, detonacja i spadający ładunek działają raz (once).',
        );
      if (effect.kind === 'line')
        for (const id of effect.ids)
          if (!room.setPieces?.some((p) => 'drive' in p && p.drive === id))
            issue(path, `Nieznana linia: ${id}.`);
      if (effect.kind === 'hazards')
        for (const id of effect.ids) {
          const hazard = room.hazards?.find((h) => h.id === id);
          if (!hazard) issue(path, `Nieznane zagrożenie: ${id}.`);
          else if (
            (hazard.kind === 'explosive_barrel') !==
            (effect.action === 'detonate')
          )
            issue(path, `Akcja ${effect.action} nie pasuje do ${id}.`);
        }
      if (effect.kind !== 'mover') continue;
      if (effect.motion === 'drop' && effect.to.y >= effect.from.y)
        issue(path, 'Ładunek musi spadać w dół.');
      if (effect.motion !== 'drop' && effect.shockM)
        issue(path, 'shockM dotyczy tylko spadającego ładunku.');
      if (Math.abs(Math.sin(2 * (effect.yaw ?? 0))) > 1e-3)
        issue(path, 'Ruchoma bryła obraca się tylko o ćwiartki.');
      const h = moverHalf(effect);
      for (const at of [effect.from, effect.to])
        for (const p of spawns) {
          const feet = p.y ?? room.playerSpawn.y;
          if (
            Math.abs(p.x - at.x) < h.x + 0.6 &&
            Math.abs(p.z - at.z) < h.z + 0.6 &&
            at.y - h.y < feet + 1.8 &&
            at.y + h.y > feet + 0.05
          )
            issue(path, 'Ruchoma bryła nachodzi na punkt startu.');
        }
    }
  }
}
