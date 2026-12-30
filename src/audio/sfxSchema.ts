import { z } from 'zod';
import { MECHANISM_CUES } from '../world/mechanismSchema';
import { SURFACES } from './surfaces';

/** Zdarzenia, które moduł audio umie obsłużyć (podzbiór GameEvents). */
export const SFX_EVENTS = [
  'elevatorArrived',
  'radio_line',
  'elevatorDeparted',
  'metroApproaching',
  'metroArrived',
  'metroDoorsClosing',
  'metroDeparted',
  'mechanism_cue',
  'hub_prop_used',
  'hub_fauna_sound',
  'hub_night_train',
  'hub_ferry',
  'hub_drill',
  'hub_toy',
  'hub_favor',
  'hub_concert',
  'execute_performed',
  'explosion',
  'damage_dealt',
  'melee_swing',
  'melee_blocked',
  'parry_success',
  'melee_parried',
  'weapon_link',
  'weapon_echo',
  'weapon_draw',
  'weapon_fired',
  'projectile_spawned',
  'heat_changed',
  'health_changed',
  'currency_changed',
  'implant_acquired',
  'meta_rewards',
  'power_used',
  'power_denied',
  'power_effect',
  'player_landed',
  'dash_used',
  'perk_triggered',
  'enemy_telegraph',
  'enemy_footstep',
  'enemy_drive',
  'wave_started',
  'wave_cleared',
  'player_footstep',
  'player_jumped',
  'player_died',
  'slide_started',
  'blade_thrown',
  'blade_returned',
  'held_item_changed',
  'weapon_switched',
  'enemy_alerted',
  'enemy_shield_hit',
  'enemy_shield_down',
  'alarm_raised',
  'prop_destroyed',
  'world_hit',
  'level_up',
  'boss_spawned',
  'boss_phase',
  'boss_blink',
  'boss_split',
  'boss_merge',
  'boss_deflect',
  'boss_landed',
  'boss_wall_impact',
] as const;
export type SfxEvent = (typeof SFX_EVENTS)[number];

const filter = z.object({
  type: z.enum(['lowpass', 'highpass', 'bandpass']),
  freq: z.number().positive(),
  /** Przemiatanie częstotliwości filtra do tej wartości w czasie warstwy. */
  freqEnd: z.number().positive().optional(),
  q: z.number().positive().optional(),
});

/** Jedna warstwa syntezy: oscylator albo szum, z obwiednią i opcjonalnym filtrem. */
export const layerSchema = z.object({
  wave: z.enum(['sine', 'square', 'sawtooth', 'triangle', 'noise']),
  /** Częstotliwość startowa (Hz); dla szumu ignorowana. */
  freq: z.number().positive().optional(),
  /** Przemiatanie (wykładnicze) do tej częstotliwości. */
  freqEnd: z.number().positive().optional(),
  durationS: z.number().positive().max(3),
  attackS: z.number().nonnegative().max(1).optional(),
  gain: z.number().min(0).max(2),
  delayS: z.number().nonnegative().max(2).optional(),
  filter: filter.optional(),
});
export type SfxLayer = z.infer<typeof layerSchema>;

export const soundSchema = z.object({
  /** Warianty — przy odtworzeniu losowany jeden (kosmetyczny Rng). */
  variants: z.array(z.array(layerSchema).min(1)).min(1),
  volume: z.number().min(0).max(2),
  /** Zakres mnożnika wysokości [min, max]. */
  pitch: z.tuple([z.number().positive(), z.number().positive()]),
  /** Panorama i tłumienie z odległości od słuchacza (wymaga punktu zdarzenia). */
  spatial: z.boolean().optional(),
  /** Dolna granica tłumienia z odległości (0..1) — ważne sygnały słychać też z daleka. */
  minAttenuation: z.number().min(0).max(1).optional(),
  /** Minimalny odstęp między odtworzeniami tego dźwięku (s) — przeciw spamowi. */
  cooldownS: z.number().nonnegative().optional(),
  /**
   * Nagrane próbki (pliki w public/assets/sfx/) — losowana jedna. Gdy żadna nie jest
   * jeszcze wczytana (albo brak Web Audio), gra syntezę z `variants`.
   */
  samples: z
    .array(z.string().regex(/^[\w-]+\.(mp3|ogg|wav)$/))
    .min(1)
    .optional(),
  /** Wyrównanie głośności nagrań: plik z `samples` → mnożnik (brak = 1). */
  sampleGains: z.record(z.string(), z.number().positive()).optional(),
  /** Gdzie nagrania wczytują się z góry; w innych scenach dopiero przy pierwszym użyciu. */
  scope: z.enum(['hub', 'mission']).optional(),
});
export type SfxSound = z.infer<typeof soundSchema>;

/** Warunki reguły; wszystkie podane muszą być spełnione. */
const whenSchema = z
  .object({
    kind: z
      .enum([
        'jukebox',
        'noodles',
        'radio',
        'bag',
        'joint',
        'stop',
        'pole',
        'dock',
        'winch',
        'crate',
        'jab',
        'cross',
        'cue',
        'throw',
        'stick',
        'clang',
        'crank',
        'puppet',
        'puppetFall',
        'clap',
        'rideLever',
        'rideJoint',
        'rideBrake',
        'rideChime',
        'arcadeStart',
        'arcadeMove',
        'arcadeNut',
        'arcadeHelmet',
        'arcadeHit',
        'arcadeOver',
        'turnstile',
        'click',
        'cushion',
        'pocket',
        'boat',
        'guitar',
        'bell',
        'roll',
        'brake',
      ])
      .optional(),
    channel: z.enum(['radio', 'squad', 'local']).optional(),
    phase: z
      .enum(['open', 'close', 'start', 'step', 'done', 'end', 'in', 'out'])
      .optional(),
    /** player_footstep: podłoże z bloków pokoju. */
    surface: z.enum(SURFACES).optional(),
    /** held_item_changed, weapon_switched: przedmiot w ręku naprawdę się zmienił. */
    switched: z.boolean().optional(),
    faunaKind: z.enum(['meow', 'rat']).optional(),
    cue: z.enum(MECHANISM_CUES).optional(),
    tagsAny: z.array(z.string()).optional(),
    tagsNone: z.array(z.string()).optional(),
    killed: z.boolean().optional(),
    targetIsPlayer: z.boolean().optional(),
    sourceIsPlayer: z.boolean().optional(),
    /** Właściciel / użytkownik / atakujący to gracz (weapon_fired, power_used, melee_swing, dash_used). */
    actorIsPlayer: z.boolean().optional(),
    team: z.enum(['player', 'enemy', 'neutral']).optional(),
    minSpeed: z.number().optional(),
    /** heat_changed: tylko przejście przegrzania false → true. */
    overheatRising: z.boolean().optional(),
    heatWarningRising: z.boolean().optional(),
    lowHealthRising: z.boolean().optional(),
    telegraphKind: z.string().optional(),
    /** weapon_fired: id broni. */
    weapon: z.string().optional(),
    /** power_used, power_effect: id mocy. */
    power: z.string().optional(),
    /** power_effect: chwila działania mocy. */
    effect: z.string().optional(),
    positiveDelta: z.boolean().optional(),
  })
  .strict();
export type SfxWhen = z.infer<typeof whenSchema>;

export const sfxSchema = z
  .object({
    alerts: z
      .object({
        heatThreshold: z.number().min(0).max(1),
        heatReset: z.number().min(0).max(1),
        healthThreshold: z.number().min(0).max(1),
        healthReset: z.number().min(0).max(1),
      })
      .refine(
        (a) =>
          a.heatReset < a.heatThreshold && a.healthReset > a.healthThreshold,
        'Progi resetu muszą zapewniać histerezę',
      )
      .optional(),
    sounds: z.record(z.string(), soundSchema),
    /** Reguły sprawdzane po kolei; dla zdarzenia gra pierwsza pasująca. */
    rules: z.array(
      z
        .object({
          event: z.enum(SFX_EVENTS),
          when: whenSchema.optional(),
          sound: z.string().min(1),
        })
        .strict(),
    ),
  })
  .superRefine((data, ctx) => {
    data.rules.forEach((rule, i) => {
      if (!(rule.sound in data.sounds))
        ctx.addIssue({
          code: 'custom',
          message: `Reguła ${i} wskazuje nieznany dźwięk: ${rule.sound}`,
          path: ['rules', i, 'sound'],
        });
    });
    for (const [name, sound] of Object.entries(data.sounds))
      if (sound.pitch[0] > sound.pitch[1])
        ctx.addIssue({
          code: 'custom',
          message: `Dźwięk ${name}: pitch min > max`,
          path: ['sounds', name, 'pitch'],
        });
  });
export type SfxDefinition = z.infer<typeof sfxSchema>;

export function loadSfx(data: unknown): SfxDefinition {
  const result = sfxSchema.safeParse(data);
  if (!result.success)
    throw new Error(`Nieprawidłowe dane dźwięków: ${result.error.message}`);
  return result.data;
}
