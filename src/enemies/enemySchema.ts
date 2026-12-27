import { z } from 'zod';
import bossText from '../data/ui/bossTest.pl.json';

const bossNames = new Map(Object.entries(bossText.names));

const positive = z.number().finite().positive();
const nonnegative = z.number().finite().nonnegative();
const size = z.object({ x: positive, y: positive, z: positive });
const patternFields = {
  telegraphS: positive,
  recoveryS: nonnegative,
  cooldownS: nonnegative,
  damage: nonnegative,
  /** Odległość celu, przy której wzorzec wchodzi do losowania. */
  minRangeM: nonnegative.optional(),
  maxRangeM: positive.optional(),
};
/** Ciężki pocisk: większa bryła, własne tagi i wybuch obszarowy (rani też sługi bossa). */
const heavyShotFields = {
  visualScale: positive.optional(),
  projectileTags: z.array(z.string().startsWith('#')).min(1).optional(),
  explode: z.object({ radiusM: positive, damage: nonnegative }).optional(),
  /** Pocisk niczyj: trafia i podpala także żołnierzy po stronie bossa. */
  friendlyFire: z.boolean().optional(),
  statuses: z
    .array(z.object({ id: z.string().min(1), durationS: positive }))
    .min(1)
    .optional(),
};
/** Boss4: ogień na podłodze; podpala stojących w nim, skok go omija. */
const poolSchema = z.object({
  radiusM: positive,
  durationS: positive,
  damage: positive,
});
/** Przewrócenie trafionego gracza (`player_knocked`); trafieni sojusznicy bossa dostają sam odrzut. */
const knockFields = {
  knockback: positive,
  liftMps: nonnegative,
  downS: nonnegative,
  /** Boss4: cios ognisty (`#fire`) podpala na tyle sekund. */
  burnS: positive.optional(),
  /** Boss4: ślad ognia po szarży albo kałuża w miejscu lądowania. */
  pool: poolSchema.optional(),
};
const summonFields = {
  ...patternFields,
  enemyId: z.string().min(1),
  count: z.number().int().positive(),
  maxMinions: z.number().int().positive(),
  /** `spawnPoints` — punkty spawnu pokoju (bez nich: pierścień); `around` — pierścień wokół bossa. */
  placement: z.enum(['spawnPoints', 'around']),
  radiusM: positive,
  /** Wysokość pojawienia się nad stopami bossa (np. drony z luku na plecach). */
  heightM: nonnegative.optional(),
};
export const bossPatternSchema = z.discriminatedUnion('kind', [
  z.object({
    ...patternFields,
    kind: z.literal('push'),
    rangeM: positive,
    coneDeg: positive.max(180),
    knockback: positive,
    wallDamage: positive,
    wallWindowS: positive,
    spreadDeg: nonnegative,
  }),
  z.object({
    ...patternFields,
    kind: z.literal('barrier'),
    frontDeg: positive.max(180),
    durationS: positive,
    durability: positive.int(),
    stunS: positive,
    vulnerableS: positive,
    vulnerableMult: positive.min(1),
    breakKnockback: positive,
  }),
  z.object({
    ...patternFields,
    kind: z.literal('grab'),
    holdS: positive,
    liftM: positive,
    slamDamage: positive,
    interruptDamage: positive,
    debrisRadiusM: positive,
    projectileSpeed: positive,
    projectileLifetimeS: positive,
    spreadDeg: nonnegative,
    dashLateralMin: positive.max(1),
  }),
  z.object({
    ...patternFields,
    kind: z.literal('laser'),
    heightM: positive,
    halfLengthM: positive,
    radiusM: positive,
  }),
  z.object({
    ...patternFields,
    kind: z.literal('gridHack'),
    radiusM: positive,
    damage: positive,
    jamS: positive,
  }),
  z.object({ ...patternFields, kind: z.literal('slam'), radiusM: positive }),
  /** Boss3: zamaszysty cios w stożku przed sobą. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('swipe'),
    reachM: positive,
    arcDeg: positive.max(360),
  }),
  /** Boss3: szarża po prostej; uderzenie w ścianę lub filar ogłusza bossa i otwiera okno obrażeń. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('charge'),
    speedMps: positive,
    distanceM: positive,
    reachM: positive,
    /** Ostatnia część zapowiedzi, w której kierunek jest już zablokowany. */
    lockS: nonnegative,
    wallStunS: positive,
    vulnerableMult: positive.min(1),
  }),
  /** Boss3: skok w miejsce, gdzie stał cel; fala uderzeniowa przy lądowaniu. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('leap'),
    airS: positive,
    heightM: positive,
    radiusM: positive,
  }),
  /** Boss3: pierścień Rezonansu biegnący po podłodze; kto jest w powietrzu, unika. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('wave'),
    radiusM: positive,
    speedMps: positive,
    /** Stopy wyżej nad podłogą bossa = unik. */
    clearM: positive,
  }),
  /** Boss4: strumień ognia obracany przez `arcDeg` wokół bossa; osłona zatrzymuje płomień. */
  z.object({
    ...patternFields,
    kind: z.literal('sweep'),
    rangeM: positive,
    arcDeg: positive.max(360),
    durationS: positive,
    halfWidthM: positive,
    tickS: positive,
    /** Boss4: podpalenie; bez niego (boss5) strumień tylko rani. */
    burnS: positive.optional(),
    /** Boss5: błyskawica Rezonansu zamiast płomienia (inny widok i tag `#power`). */
    style: z.enum(['fire', 'lightning']).optional(),
  }),
  /** Boss5: seria cięć w łuku przed bossem; każde z wypadem do przodu (`atS` od początku serii). */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('combo'),
    reachM: positive,
    arcDeg: positive.max(360),
    durationS: positive,
    lungeS: positive,
    hits: z
      .array(
        z.object({
          atS: nonnegative,
          lungeM: nonnegative,
          /** Ostatnie cięcie: nie da się go sparować i przewraca (`downS`). */
          heavy: z.boolean().optional(),
        }),
      )
      .min(1),
  }),
  /** Boss5: seria doskoków zygzakiem do celu; każdy tnie po drodze, boss jest wtedy nietykalny. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('dash'),
    count: z.number().int().positive(),
    speedMps: positive,
    distanceM: positive,
    /** Odchylenie kolejnych doskoków od kierunku do celu (na przemian w lewo i w prawo). */
    sideDeg: nonnegative.max(90),
    gapS: nonnegative,
    reachM: positive,
    /** Doskok kończy się tyle przed celem. */
    stopM: nonnegative,
  }),
  /** Boss5: boss znika, pojawia się za celem i po `strikeS` tnie w łuku. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('blink'),
    vanishS: positive,
    behindM: positive,
    strikeS: positive,
    reachM: positive,
    arcDeg: positive.max(360),
  }),
  /** Boss6: wir z dwoma ostrzami; boss sunie do celu i co `tickS` tnie wokół siebie w `radiusM`. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('spin'),
    durationS: positive,
    speedMps: nonnegative,
    radiusM: positive,
    tickS: positive,
  }),
  /** Boss6: rzut ostrzem jak bumerangiem: leci do `rangeM` (albo ściany) i wraca do bossa. */
  z.object({
    ...patternFields,
    kind: z.literal('throw'),
    count: z.number().int().positive(),
    spreadDeg: nonnegative.max(180),
    rangeM: positive,
    projectileSpeed: positive,
    visualScale: positive.optional(),
  }),
  /**
   * Boss6: rozszczepienie — obok bossa pojawia się jego połowa (`enemyId`, boss z `echo`).
   * Niezabita po `echoS` wraca do bossa i leczy go o `mergeHeal` swojego zdrowia.
   */
  z.object({
    ...patternFields,
    kind: z.literal('split'),
    enemyId: z.string().min(1),
    sideM: positive,
    echoS: positive,
    mergeHeal: nonnegative.max(1),
  }),
  /** Boss6: zamiana miejsc z połową; po `strikeS` boss tnie w łuku w nowym miejscu. */
  z.object({
    ...patternFields,
    ...knockFields,
    kind: z.literal('swap'),
    vanishS: positive,
    strikeS: positive,
    reachM: positive,
    arcDeg: positive.max(360),
  }),
  /** Boss5: deszcz kolców Rezonansu; każdy spada tam, gdzie stał cel `warnS` wcześniej. */
  z.object({
    ...patternFields,
    kind: z.literal('rain'),
    count: z.number().int().positive(),
    intervalS: positive,
    warnS: positive,
    radiusM: positive,
    /** Rozrzut punktów wokół celu; pierwszy kolec zawsze w celu. */
    scatterM: nonnegative,
    knockback: nonnegative,
  }),
  z.object({
    ...patternFields,
    kind: z.literal('fan'),
    projectileCount: z.number().int().positive(),
    spreadDeg: nonnegative.max(180),
    projectileSpeed: positive,
    projectileLifetimeS: positive,
    ...heavyShotFields,
  }),
  /** F3-17: wezwanie sług; `maxMinions` to limit żywych sług bossa danego `enemyId` naraz. */
  z.object({ ...summonFields, kind: z.literal('summon') }),
  /** Boss2: wypuszczenie roju dronów kamikaze (jak `summon`, osobna zapowiedź i animacja). */
  z.object({ ...summonFields, kind: z.literal('swarm') }),
  /**
   * Boss2: awaria modułu sterującego — boss strzela ciężkimi pociskami w swoich sług
   * (bez sług: w losowych kierunkach), potem zacina się na `stallS` z mnożnikiem obrażeń.
   */
  z.object({
    ...patternFields,
    kind: z.literal('malfunction'),
    shotCount: z.number().int().positive(),
    projectileSpeed: positive,
    projectileLifetimeS: positive,
    ...heavyShotFields,
    stallS: positive,
    vulnerableMult: z.number().finite().min(1),
  }),
  /** F3-17: tarcza łamana; obrażenia bez #power i odbitych pocisków są zerowane. */
  z.object({
    ...patternFields,
    kind: z.literal('shield'),
    durability: positive,
    /** Po tym czasie niezłamana tarcza opada. */
    durationS: positive,
    stunS: positive,
    /** Okno zwiększonych obrażeń liczone od złamania tarczy. */
    vulnerableS: positive,
    vulnerableMult: z.number().finite().min(1),
  }),
]);
export type BossPattern = z.infer<typeof bossPatternSchema>;
export type SummonPattern = Extract<BossPattern, { kind: 'summon' | 'swarm' }>;
export type MalfunctionPattern = Extract<BossPattern, { kind: 'malfunction' }>;
export type FanPattern = Extract<BossPattern, { kind: 'fan' }>;
export type KnockPattern = Extract<
  BossPattern,
  {
    kind:
      | 'swipe'
      | 'charge'
      | 'leap'
      | 'wave'
      | 'combo'
      | 'dash'
      | 'blink'
      | 'spin'
      | 'swap';
  }
>;
export type RainPattern = Extract<BossPattern, { kind: 'rain' }>;
export type SpinPattern = Extract<BossPattern, { kind: 'spin' }>;
export type ThrowPattern = Extract<BossPattern, { kind: 'throw' }>;
export type SplitPattern = Extract<BossPattern, { kind: 'split' }>;
export type SwapPattern = Extract<BossPattern, { kind: 'swap' }>;
export type ShieldPattern = Extract<BossPattern, { kind: 'shield' }>;
const clipNames = [
  'Idle_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sword_Idle',
  'Sword_Attack',
  'Hit_Chest',
  'Hit_Head',
] as const;
const motionNames = [
  'Boss_Slam',
  'Boss_Fan',
  'Boss_Laser',
  'Boss_Hack',
  'Boss_Summon',
  'Boss_Shield',
  'Cast_Push',
  'Cast_Summon',
  'Cast_Grab',
  'Cast_Barrier',
  'Rifle_Order',
  'Rifle_Hack',
  'Rifle_Fan',
  'Rifle_Laser',
  'Paragon_Fan',
  'Paragon_Slam',
] as const;
export const bossAttackAnimationSchema = z
  .object({
    clip: z.enum([...clipNames, ...motionNames]),
    impact: z.number().finite().min(0).max(1).optional(),
    end: z.number().finite().min(0).max(1).optional(),
  })
  .refine(
    (a) =>
      motionNames.some((name) => name === a.clip) ||
      (a.end !== undefined && a.impact !== undefined && a.end >= a.impact),
    'Niepoprawne granice starego klipu.',
  );
export type BossAttackAnimation = z.infer<typeof bossAttackAnimationSchema>;
export const bossSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .transform((name) => bossNames.get(name) ?? name),
    counterOnReflect: z.boolean().optional(),
    /** `collapse` — Lind (zawalenie areny); `vanish` — boss5 wyparowuje zamiast padać. */
    deathStyle: z.enum(['collapse', 'vanish']).optional(),
    /**
     * Boss5: odbijanie pocisków gracza ostrzem. Szansa wg fazy (ostatnia wartość dla dalszych faz);
     * działa z przodu (`frontDeg`) i nie w trakcie ciosu, ogłuszenia ani przejścia fazy.
     */
    deflect: z
      .object({
        chance: z.array(z.number().finite().min(0).max(1)).min(1),
        frontDeg: positive.max(360),
        speedMult: positive,
        damageMult: nonnegative,
        spreadDeg: nonnegative,
      })
      .optional(),
    /** Boss5: odskok w bok w pościgu (nietykalny); przerwa losowana z `cooldownS`. */
    evade: z
      .object({
        cooldownS: z.tuple([positive, positive]).refine(([a, b]) => a <= b),
        speedMps: positive,
        distanceM: positive,
      })
      .optional(),
    /** Boss5: klucz kwestii w `src/data/ui/bossLines.pl.json` (napisy i głos w walce). */
    lines: z.string().min(1).optional(),
    /** Własny widok bossa zamiast modelu GLB (`scrapMech` — boss2, `mutant` — boss3, `infernex` — boss4). */
    view: z
      .enum(['scrapMech', 'mutant', 'infernex', 'kane', 'twin'])
      .optional(),
    /**
     * Boss6: połowa rozszczepionego bossa — bez paska bossa i kwestii; `linkDamage` jej
     * obrażeń przechodzi na bossa, który ją stworzył.
     */
    echo: z.object({ linkDamage: nonnegative.max(1) }).optional(),
    /**
     * Między wzorcami boss biegnie do celu: do `rangeM` albo najwyżej `maxS`. Cel ponad `highM`
     * jest poza zasięgiem ciosów: boss odchodzi na `retreatM` i tylko strzela albo wzywa wsparcie.
     */
    approach: z
      .object({
        rangeM: positive,
        maxS: positive,
        highM: positive,
        retreatM: positive,
      })
      .optional(),
    /** Obstawa obecna od początku walki (punkty spawnu pokoju). */
    escort: z
      .object({ enemyId: z.string().min(1), count: positive.int() })
      .optional(),
    modelScale: positive,
    /** Animacja ataku wg rodzaju wzorca; bez wpisu obowiązuje klip domyślny. */
    attackAnimations: z
      .object({
        push: bossAttackAnimationSchema.optional(),
        grab: bossAttackAnimationSchema.optional(),
        barrier: bossAttackAnimationSchema.optional(),
        slam: bossAttackAnimationSchema.optional(),
        fan: bossAttackAnimationSchema.optional(),
        summon: bossAttackAnimationSchema.optional(),
        shield: bossAttackAnimationSchema.optional(),
        laser: bossAttackAnimationSchema.optional(),
        gridHack: bossAttackAnimationSchema.optional(),
        swarm: bossAttackAnimationSchema.optional(),
        malfunction: bossAttackAnimationSchema.optional(),
      })
      .optional(),
    muzzle: z.object({ x: z.number().finite(), y: positive, z: positive }),
    /** Dwie lufy (prawa i lewa ręka): kolejne strzały na zmianę z `muzzle.x` i `-muzzle.x`. */
    alternateMuzzle: z.boolean().optional(),
    phases: z
      .array(
        z.object({
          hpThreshold: positive.max(1),
          staggerAfterPatterns: positive.int().optional(),
          staggerS: z
            .tuple([positive, positive])
            .refine(([a, b]) => a <= b)
            .optional(),
          staggerDamageMult: positive.min(1).optional(),
          patterns: z.array(bossPatternSchema).min(1),
        }),
      )
      .min(1),
  })
  .superRefine((boss, ctx) => {
    boss.phases.forEach((phase, index) => {
      const discord = [
        phase.staggerAfterPatterns,
        phase.staggerS,
        phase.staggerDamageMult,
      ];
      if (
        discord.some((v) => v !== undefined) &&
        discord.some((v) => v === undefined)
      )
        ctx.addIssue({
          code: 'custom',
          path: ['phases', index],
          message:
            'Rozstrojenie wymaga liczby wzorców, czasu i mnożnika obrażeń.',
        });
      if (
        !phase.patterns.some((p) =>
          [
            'slam',
            'fan',
            'laser',
            'push',
            'grab',
            'malfunction',
            'swipe',
            'charge',
            'leap',
            'wave',
            'sweep',
            'combo',
            'dash',
            'blink',
            'rain',
          ].includes(p.kind),
        )
      )
        ctx.addIssue({
          code: 'custom',
          path: ['phases', index, 'patterns'],
          message:
            'Faza wymaga co najmniej jednego wzorca zadającego obrażenia.',
        });
      phase.patterns.forEach((pattern, p) => {
        if (
          (pattern.kind === 'shield' || pattern.kind === 'barrier') &&
          pattern.vulnerableS < pattern.stunS
        )
          ctx.addIssue({
            code: 'custom',
            path: ['phases', index, 'patterns', p, 'vulnerableS'],
            message: 'Okno obrażeń nie może być krótsze niż ogłuszenie.',
          });
      });
      if (
        (index === 0 && phase.hpThreshold !== 1) ||
        (index > 0 && phase.hpThreshold >= boss.phases[index - 1]!.hpThreshold)
      )
        ctx.addIssue({
          code: 'custom',
          path: ['phases', index, 'hpThreshold'],
          message: 'Progi HP muszą maleć, zaczynając od 1.',
        });
    });
  });
export const gunnerFields = z.object({
  preferredRange: positive,
  rangeTolerance: positive,
  /** Najdalszy dystans, z którego strzela, gdy widzi cel; domyślnie górna granica pasma. */
  maxRange: positive.optional(),
  aimTelegraphS: positive,
  burstCount: z.number().int().positive(),
  burstIntervalS: positive,
  projectileSpeed: positive,
  projectileDamage: nonnegative,
  projectileLifetimeS: positive,
  spreadDeg: nonnegative.max(90),
  losRequired: z.boolean(),
  strafeScale: nonnegative.max(1),
  muzzle: z.object({ x: z.number().finite(), y: positive, z: positive }),
  /** Druga lufa: kolejne strzały idą na zmianę z `muzzle` i stąd. */
  muzzleLeft: z
    .object({ x: z.number().finite(), y: positive, z: positive })
    .optional(),
  /** F2-13: ostatnie sekundy telegrafu z zablokowanym celem (unik przed strzałem). */
  aimLockS: nonnegative.optional(),
  /** F2-13: widoczna linia lasera od lufy do celu podczas celowania (render). */
  laserSight: z.boolean().optional(),
  /** Tagi pocisku; domyślnie ['#gun']. '#heavy' przebija blok ostrzem. */
  projectileTags: z.array(z.string().startsWith('#')).min(1).optional(),
});
/** F2-13: lot drona — kinematyka 3D bez character controllera. */
export const droneFields = z.object({
  antenna: z.boolean().optional(),
  massKg: positive,
  locomotionScale: positive.optional(),
  /** Wysokość środka drona nad punktem spawnu (stopami). */
  hoverHeightM: positive,
  /** Prędkość kątowa krążenia wokół celu. */
  orbitSpeedDegS: positive,
  /** Promień kuli ciała i hurtboxa. */
  radiusM: positive,
  /** Mnożnik obrażeń hurtboxa. */
  hurtboxMultiplier: positive,
  knockbackDamping: positive,
  /** Odstęp od ścian przy castShape. */
  skinM: positive,
  cornerEscape: z
    .object({
      stuckWindowS: positive,
      stuckDistanceM: positive,
      maxOrbitReversals: z.number().int().nonnegative(),
      orbitReverseLockS: positive,
      sampleCount: z.number().int().positive(),
    })
    .optional(),
  /** Render: obroty wirników na sekundę, przechył ogłuszenia (rad), pulsowanie oka przy celowaniu. */
  rotorSpinHz: positive,
  stunTiltRad: z.number().finite(),
  pulseHz: positive,
  pulseScale: z.number().finite().nonnegative(),
  /** Wygląd bryły zastępczej (bez modelu GLB): domyślny dron, robot złomiarz, dron kamikaze. */
  look: z
    .enum(['scrapBot', 'kamikaze', 'bomb', 'screen', 'swarm', 'spore'])
    .optional(),
  /**
   * Dron kamikaze: leci prosto na cel i wybucha w odległości `triggerM` (obrażenia
   * `projectileDamage` w `blastRadiusM`), po `fuseS` od pojawienia się wybucha sam. Nie strzela.
   */
  kamikaze: z
    .object({
      triggerM: positive,
      blastRadiusM: positive,
      fuseS: positive,
      /** Odchylenie toru (rad/s amplitudy) — rój nie leci jedną linią. */
      weaveRadS: nonnegative,
      /** Boss4: wybuch zarodnika podpala na tyle sekund. */
      burnS: positive.optional(),
    })
    .optional(),
});
/**
 * Mechaniki specjalne Szturmowca (B-Z11): każda to opcjonalny blok danych, wspólny dla wariantów.
 * Wybuch: od `armRangeM` zapowiedź `fuseS`, potem obrażenia obszarowe (z malejącym `falloff`).
 */
export const explodeFields = z.object({
  armRangeM: positive,
  fuseS: positive,
  radiusM: positive,
  damage: nonnegative,
  /** 0 = pełne obrażenia na całym promieniu, 1 = zero na brzegu. */
  falloff: z.number().finite().min(0).max(1),
  hurtsEnemies: z.boolean(),
});
/** Doskok: kucnięcie, skok łukiem w punkt z chwili wybicia, cios przy lądowaniu i bezbronność. */
export const leapFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  windupS: positive,
  airS: positive,
  apexM: nonnegative,
  hitRadiusM: positive,
  damage: nonnegative,
  landRecoverS: nonnegative,
  cooldownS: nonnegative,
});
/**
 * Wypad zwykłego ciosu: zapowiedź zaczyna się już z `rangeM`, w jej trakcie wróg podchodzi krokiem
 * (`approachScale` × prędkość) i skręca za celem do `lockS` przed ciosem, a w wymachu skraca dystans
 * z prędkością `speedMS`. Po zablokowaniu kierunku krok w bok, zryw albo parowanie zawsze wystarcza.
 */
export const lungeFields = z.object({
  rangeM: positive,
  speedMS: positive,
  approachScale: nonnegative,
  trackDegS: nonnegative,
  lockS: nonnegative,
});
/** Szarża: zapowiedź z linią na ziemi, bieg w linii prostej bez skręcania, ogłuszenie na ścianie. */
export const chargeFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  windupS: positive,
  speedMS: positive,
  maxDistanceM: positive,
  damage: nonnegative,
  knockback: nonnegative,
  /** Czas (s), przez który trafiony gracz jest odpychany z prędkością `knockback`. */
  knockbackS: positive.default(0.25),
  wallStunS: positive,
  cooldownS: nonnegative,
});
/**
 * Ukrycie (B-Z17). Kamuflaż (Cień): w ruchu widoczność spada do `hiddenAlpha`; wróg odsłania się
 * `revealS` przed ciosem, a po trafieniu na `hitRevealS`. Kroki (`enemy_footstep`) co `stepM` drogi.
 */
export const cloakFields = z.object({
  hiddenAlpha: z.number().finite().min(0).max(1),
  revealS: positive,
  hitRevealS: positive,
  fadeInS: positive,
  fadeOutS: positive,
  stepM: positive,
});
/**
 * Teleport za plecy (Mignięcie): co `cooldownS`, gdy gracz patrzy na wroga (stożek `gazeDot` = cos
 * połowy kąta) albo jest dalej niż `minRangeM`, zapowiedź `windupS`, zniknięcie na `goneS` i pojawienie
 * się `behindM` za plecami gracza; zaraz potem cios ze zwykłą zapowiedzią `telegraphS`.
 */
export const blinkFields = z.object({
  cooldownS: positive,
  windupS: positive,
  goneS: nonnegative,
  behindM: positive,
  minRangeM: positive,
  maxRangeM: positive,
  gazeDot: z.number().finite().min(-1).max(1),
});
/**
 * Mechaniki partii 6 (B-Z19). Hak (Łańcuchowiec): zapowiedź `windupS`, hak leci `hookSpeedMS`, trafiony
 * gracz jest przyciągany do `pullToM` od wroga w `pullS`; obrażenia ≥ `interruptFrac` maxHP w zapowiedzi
 * przerywają rzut.
 */
export const pullFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  windupS: positive,
  hookSpeedMS: positive,
  hookRadiusM: positive,
  hookDamage: nonnegative,
  pullToM: positive,
  pullS: positive,
  interruptFrac: z.number().finite().positive().max(1),
  cooldownS: nonnegative,
});
/**
 * Unik (Mnich): gdy celownik gracza leży w stożku `aimConeDeg` przez `aimHoldS` (albo przy pierwszym
 * strzale w stożku `shotConeDeg`), zryw w bok o `distanceM` w `dodgeS`, potem `cooldownS` bez uników.
 */
export const dodgeFields = z.object({
  minRangeM: nonnegative,
  maxRangeM: positive,
  aimConeDeg: positive.max(90),
  aimHoldS: nonnegative,
  shotConeDeg: positive.max(90),
  distanceM: positive,
  dodgeS: positive,
  cooldownS: nonnegative,
});
/**
 * Właz (Szczur tunelowy): wychodzi w punkcie `minRangeM`–`maxRangeM` od gracza po zapowiedzi `warnS`
 * (krąg, iskry, dźwięk); po `hideAfterS` bez kontaktu (gracz dalej niż `contactRangeM`, brak trafień) nurkuje
 * w `diveS` i wychodzi gdzie indziej (`emergeS` wynurzania; `retryS` przy braku poprawnego punktu).
 */
export const burrowFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  warnS: positive,
  diveS: positive,
  emergeS: positive,
  hideAfterS: positive,
  contactRangeM: positive,
  retryS: positive,
});
/** Fala uderzeniowa (Miażdżyciel): pierścień rośnie `waveSpeedMS` do `radiusM`; gracz w powietrzu (> `heightM`) ją przeskakuje. */
export const shockwaveFields = z.object({
  minRangeM: nonnegative,
  maxRangeM: positive,
  windupS: positive,
  waveSpeedMS: positive,
  radiusM: positive,
  bandM: positive,
  heightM: positive,
  damage: nonnegative,
  slowS: positive,
  slowScale: z.number().finite().positive().max(1),
  cooldownS: nonnegative,
});
/** Stożek ognia (Miotacz): tik z serii strzelca (burstCount × burstIntervalS) rani w stożku i podpala na `burnS`. */
export const coneFields = z.object({
  rangeM: positive,
  angleDeg: positive.max(180),
  damagePerTick: nonnegative,
  burnS: positive,
});
/** Sieć (Łapacz): pocisk po łuku (`apexM`), trafiony gracz traci ruch na `rootS`; cios wręcz przecina sieć. */
export const netFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  speedMS: positive,
  apexM: nonnegative,
  hitRadiusM: positive,
  overshootM: nonnegative,
  rootS: positive,
});
/**
 * Kopie-hologramy (Iluzjonista): przy pierwszym kontakcie i co `intervalS` do `maxCopies` kopii
 * (`decoyId`, po `count` naraz) na okręgu `radiusM`; trzy miejsca (prawdziwy + kopie) tasuje `Rng`.
 */
export const decoysFields = z.object({
  decoyId: z.string().min(1),
  count: z.number().int().positive(),
  maxCopies: z.number().int().positive(),
  intervalS: positive,
  radiusM: positive,
  /** Pierwszy kontakt: cel w tym zasięgu i w linii wzroku. */
  contactRangeM: positive,
});
/**
 * Ładunki strzelców (B-Z14): granat, moździerz, rakieta, mina. Wspólny wybuch obszarowy
 * (promień = krąg zapowiedzi na ziemi) i punkty wytrzymałości ładunków, które gracz może zestrzelić.
 */
const blastFields = {
  radiusM: positive,
  damage: nonnegative,
  /** 0 = pełne obrażenia na całym promieniu, 1 = zero na brzegu. */
  falloff: z.number().finite().min(0).max(1),
  hurtsEnemies: z.boolean(),
};
/** Granat: rzut po łuku w pobliże gracza, leży `fuseS` na ziemi z kręgiem, potem wybuch. */
export const grenadeFields = z.object({
  ...blastFields,
  minRangeM: nonnegative,
  maxRangeM: positive,
  /** Prędkość pozioma lotu, m/s (czas lotu = dystans / prędkość). */
  speedMS: positive,
  apexM: nonnegative,
  fuseS: positive,
  /** Promień rozrzutu punktu lądowania (losowanie przez Rng wroga). */
  scatterM: nonnegative,
  /** Jaką część czasu lotu wyprzedza ruch gracza (0 = bez wyprzedzenia). */
  leadFactor: z.number().finite().min(0).max(1),
  hp: positive,
  hitRadiusM: positive,
  /** Mnożnik przerwy między rzutami, gdy gracz jest za osłoną (celuje częściej). */
  noLosCooldownScale: z.number().finite().positive().max(1),
});
/** Moździerz: znacznik na ziemi narasta `markS`, pocisk spada z wysokiego łuku; tylko z dystansu. */
export const mortarFields = z.object({
  ...blastFields,
  minRangeM: positive,
  maxRangeM: positive,
  markS: positive,
  apexM: positive,
});
/** Rakieta: wolna, lekko skręca za graczem, ma punkty wytrzymałości i hurtbox. */
export const rocketFields = z.object({
  ...blastFields,
  speedMS: positive,
  turnRateDegS: positive,
  lifetimeS: positive,
  hp: positive,
  hitRadiusM: positive,
  /** Odległość od celu, przy której rakieta detonuje. */
  triggerM: positive,
  minRangeM: nonnegative,
});
/** Miny: co `intervalS` stawia minę przed sobą (max `maxMines`), uzbraja po `armS`, odpala w `triggerM`. */
export const minesFields = z.object({
  ...blastFields,
  intervalS: positive,
  maxMines: z.number().int().positive(),
  armS: positive,
  triggerM: positive,
  /** Piknięcie między wejściem gracza w `triggerM` a wybuchem. */
  beepS: positive,
  /** Po śmierci Minerki miny znikają po tylu sekundach (bez wybuchu). */
  despawnS: positive,
  placeAheadM: nonnegative,
  hp: positive,
  hitRadiusM: positive,
});
/**
 * Wsparcie (B-Z15). `bubble` (Osłaniacz): tarcza energetyczna na sojuszniku w `rangeM`, pochłania `shieldHp`
 * obrażeń od gracza, znika ze śmiercią źródła. `screen` (Dron-tarcza): dron wisi `standoffM` przed
 * przypisanym sojusznikiem między nim a graczem; jego własne HP i hurtbox zasłaniają linię strzału.
 */
export const shieldAllyFields = z.discriminatedUnion('variant', [
  z.object({
    variant: z.literal('bubble'),
    rangeM: positive,
    shieldHp: positive,
    cooldownS: nonnegative,
    /** `nearest` — najbliższy sojusznik, `strongest` — o największym maxHP. */
    target: z.enum(['nearest', 'strongest']),
  }),
  z.object({
    variant: z.literal('screen'),
    /** Do jakiej odległości od drona szuka sojusznika do osłony. */
    rangeM: positive,
    standoffM: positive,
    /** Co ile sekund może zmienić przypisanego sojusznika, gdy ten zginie albo oddali się. */
    reassignS: positive,
    /** Wysokość, na którą opada wyłączony (EMP) dron nad podłożem. */
    offHeightM: positive,
  }),
]);
/** Aura Sygnalisty: wrogowie w `radiusM` dostają przez `Stats` mnożnik ruchu i skrócone odnowienie. */
export const auraFields = z.object({
  radiusM: positive,
  moveSpeedMult: z.number().finite().positive(),
  /** Mnożnik odnowienia (0,85 = o 15% krótsze); realizowany jako `attackSpeed` = 1 / wartość. */
  cooldownMult: z.number().finite().positive().max(1),
  /** Histereza wyjścia z aury, żeby wróg na granicy nie migał. */
  exitMarginM: nonnegative,
});
/** Wzywacz: co `intervalS` zapowiedź `telegraphS`, potem `count` wrogów `enemyId`, najwyżej `maxAlive` żywych. */
export const summonAlliesFields = z.object({
  intervalS: positive,
  firstDelayS: nonnegative,
  telegraphS: positive,
  count: z.number().int().positive(),
  maxAlive: z.number().int().positive(),
  enemyId: z.string().min(1),
  radiusM: positive,
  heightM: nonnegative,
});
/** Inżynier: z `minRangeM`–`maxRangeM` od gracza rozkłada wieżyczkę `deployS`; obrażenia ≥ `interruptDamageFrac` HP zerują postęp. */
export const deployTurretFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  deployS: positive,
  interruptDamageFrac: z.number().finite().positive().max(1),
  /** Pauza po przerwaniu (ogłuszenie z uderzenia), potem próba od zera. */
  interruptStunS: positive,
  maxTurrets: z.number().int().positive(),
  turretId: z.string().min(1),
  placeAheadM: nonnegative,
  /** Po ilu sekundach od zniszczenia wieżyczki może postawić następną. */
  cooldownS: nonnegative,
  /** Ile sekund szuka drogi do osłony, zanim rozłoży wieżyczkę tam, gdzie stoi. */
  coverTimeoutS: positive,
});
/**
 * Maszyny (B-Z18). Rój: `swarmNest` to jeden wpis w puli i fali, który po pojawieniu się tworzy `count`
 * wrogów `memberId` (każdy osobny w symulacji); naraz atakuje najwyżej `maxAttackers` z grupy.
 */
export const swarmFields = z.object({
  memberId: z.string().min(1),
  count: z.number().int().positive(),
  /** Górna granica losowania liczby kul (przez Rng); bez niej grupa ma zawsze `count`. */
  countMax: z.number().int().positive().optional(),
  /** Promień pierścienia, na którym kule pojawiają się wokół punktu spawnu. */
  radiusM: positive,
  maxAttackers: z.number().int().positive(),
});
/** Kula roju: po zakłóceniu (EMP, status `jammed`) opada na `fallToM` nad podłoże i nie atakuje. */
export const swarmMemberFields = z.object({
  fallToM: positive,
  fallSpeedMS: positive,
});
/**
 * Skok między osłonami (Pająk): co `intervalS` (pierwszy po `firstDelayS`) z `minRangeM`–`maxRangeM`
 * wybija się po `windupS`, leci łukiem `airS` o szczycie `apexM` i po lądowaniu `recoverS` jest bezbronny.
 */
export const hopFields = z.object({
  minRangeM: positive,
  maxRangeM: positive,
  windupS: positive,
  airS: positive,
  apexM: nonnegative,
  recoverS: nonnegative,
  intervalS: positive,
  firstDelayS: nonnegative,
});
/** Salwa wielu rakiet naprowadzanych (Mech-strażnik): zapowiedź `telegraphS`, `count` rakiet co `spacingS`, salwa co `everyS`. */
export const salvoFields = rocketFields.extend({
  count: z.number().int().min(2),
  spacingS: positive,
  everyS: positive,
  firstDelayS: nonnegative,
  telegraphS: positive,
  /** Boczne rozstawienie wylotów i rozejście początkowych kierunków (stopnie). */
  spreadM: nonnegative,
  fanDeg: nonnegative,
  /** Wylot wyrzutni w układzie wroga (x w prawo, y w górę, z do przodu); osobny od lufy karabinu. */
  muzzle: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
  }),
});
/**
 * Chłodnice na plecach (Mech-strażnik): dwie kule trafień w układzie wroga (x w prawo, y w górę, z do
 * przodu; z ujemne = plecy). Trafienie w żywą chłodnicę mnoży obrażenia przez `multiplier` i odejmuje
 * jej `hp`. Po zniszczeniu obu wróg przegrzewa się: `overheatS` ogłuszenia i `overheatDamageMult` obrażeń.
 */
export const radiatorsFields = z.object({
  hp: positive,
  multiplier: z.number().finite().min(1).max(10),
  radiusM: positive,
  points: z
    .array(
      z.object({
        x: z.number().finite(),
        y: z.number().finite(),
        z: z.number().finite(),
      }),
    )
    .min(1),
  overheatS: positive,
  overheatDamageMult: z.number().finite().min(1).max(10),
});
/**
 * Wiązka ciągła (Wieżyczka laserowa): kopuła obraca się najwyżej `sweepDegS` w stronę punktu celowania
 * spóźnionego o `aimLagS`; zapowiedź `telegraphS` (cienka linia), potem wiązka na wysokości `heightM`
 * i grubości `radiusM` rani gracza `damage` na tik co `tickS`, najdłużej `onS`; potem `cooldownS`
 * przegrzania (z danych wroga). Kucnięcie albo ślizg pod wiązką (kapsuła niższa niż `heightM`) omija obrażenia.
 */
export const beamFields = z.object({
  sweepDegS: positive,
  aimLagS: nonnegative,
  heightM: positive,
  radiusM: positive,
  rangeM: positive,
  onS: positive,
  tickS: positive,
  /** Z jakiej wysokości soczewki (nad stopami) wychodzi wiązka (render). */
  lensY: positive,
});
/**
 * Mechaniki partii 7 (B-Z20). Rzut (Kolos): zapowiedź `windupS` (unosi bryłę), potem ładunek `ordnance`
 * (granat bez zwłoki: wybucha po `fuseS` od lądowania) o boku `crateM`; przerwa `cooldownS`.
 */
export const throwFields = grenadeFields.extend({
  windupS: positive,
  cooldownS: nonnegative,
  crateM: positive,
});
/**
 * Bariera (Bastion): łukowa ściana `widthM` × `heightM` w odległości `standoffM` przed wrogiem (końce cofnięte
 * o `sagM`), z `segments` kolidera. Blokuje pociski gracza z wycinka `frontDeg` (pozostałe kąty i wrogie
 * pociski przechodzą). Emiter na plecach (kula w układzie wroga) ma własne HP; zniszczony wyłącza barierę
 * na `downS`. `guardAllyM`: Bastion staje tyle metrów przed najbliższym strzelcem (w zasięgu `allyRangeM`).
 */
export const barrierFields = z.object({
  widthM: positive,
  heightM: positive,
  standoffM: positive,
  sagM: nonnegative,
  segments: z.number().int().min(2),
  thicknessM: positive,
  frontDeg: positive.max(360),
  downS: positive,
  guardAllyM: positive,
  allyRangeM: positive,
  emitter: z.object({
    hp: positive,
    radiusM: positive,
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
  }),
});
/**
 * Oznaczenie (Znacznik): z `minRangeM`–`maxRangeM`, w linii wzroku, świeci laserem; po `lockS` ciągłego kontaktu
 * gracz dostaje status `statusId` na `markS` (obrażenia otrzymywane ×(1 + `damageTakenPerStack`) ze statusu).
 */
export const markFields = z.object({
  minRangeM: nonnegative,
  maxRangeM: positive,
  lockS: positive,
  markS: positive,
  statusId: z.string().min(1),
  /** Wysokość lasera nad stopami (render, przy lufie desygnatora). */
  originY: positive,
});
/** Strefa bez mocy (Zagłuszacz): w promieniu `radiusM` gracz dostaje `jammed` (odświeżane co `refreshS`). */
export const nullZoneFields = z.object({
  radiusM: positive,
  refreshS: positive,
  /** Wysokość kopuły i punktu odniesienia (render). */
  heightM: positive,
});
/**
 * Pochłanianie (Pochłaniacz): trafienia pocisków gracza (`absorbTags`) ładują zbiornik o `chargeCap`; po pełnym
 * naładowaniu albo `idleReleaseS` bez trafień zapowiedź `releaseWindupS` i wybuch w `radiusM` (obrażenia
 * `damagePerCharge` × ładunek, nie więcej niż `maxDamage`). Trafienie ostrzem rozładowuje zbiornik bez wybuchu.
 */
export const absorbFields = z.object({
  chargeCap: positive,
  idleReleaseS: positive,
  releaseWindupS: positive,
  radiusM: positive,
  damagePerCharge: nonnegative,
  maxDamage: nonnegative,
  falloff: z.number().finite().min(0).max(1),
  absorbTags: z.array(z.string().startsWith('#')).min(1),
  bladeTags: z.array(z.string().startsWith('#')).min(1),
});
/** Rozpad po śmierci (Matka roju): `count` jednostek `enemyId` w łuku `arcDeg` na promieniu `radiusM` (tyłem do zabójcy). */
export const splitOnDeathFields = z.object({
  enemyId: z.string().min(1),
  count: z.number().int().positive(),
  arcDeg: positive.max(360),
  radiusM: nonnegative,
});
/**
 * Podwozie wieżyczki jezdnej (src/enemies/wheelDrive.ts). Prędkość to `moveSpeed`; `standoffM` pasmo odległości
 * od celu, `relocateM` długość przejazdu między seriami, `minTargetM` bliżej odjeżdża, `settleS` postój przed
 * zapowiedzią strzału, `maxStepM` i `maxSlopeDeg` najtrudniejszy teren. `mountModel` to model stanowiska
 * stałego (bez podwozia) dla spotkań z polem `mounted`.
 */
export const driveFields = z
  .object({
    accelMps2: positive,
    brakeMps2: positive,
    turnDegS: positive,
    trackM: positive,
    wheelRadiusM: positive,
    minTargetM: nonnegative,
    standoffM: z.tuple([positive, positive]),
    relocateM: z.tuple([positive, positive]),
    settleS: nonnegative,
    maxStepM: positive,
    maxSlopeDeg: positive.max(45),
    mountModel: z.string().min(1).optional(),
  })
  .refine(
    (d) => d.standoffM[0] < d.standoffM[1] && d.relocateM[0] < d.relocateM[1],
    'Pasma podwozia wymagają dolnej granicy mniejszej od górnej.',
  );
/** Archetypy strzelające jak Strzelec (pola gunnerFields wymagane). */
export const RANGED_KINDS: readonly string[] = [
  'gunner',
  'sniper',
  'drone',
  'turret',
  'hacker',
];
export const enemySchema = z
  .object({
    ...gunnerFields.partial().shape,
    id: z.string().min(1),
    kind: z.string().min(1),
    tags: z.array(z.string().startsWith('#')).optional(),
    /** F3: koszt wroga w budżecie zagrożenia pokoju (dodatni). */
    threatCost: positive.optional(),
    grabbable: z.boolean().optional(),
    elite: z.boolean().optional(),
    temperament: z
      .enum(['disciplined', 'aggressive', 'cowardly', 'machine'])
      .optional(),
    /** Tropiciel: nie gubi gracza przy polowaniu (src/enemies/hunt.ts). */
    tracker: z.boolean().optional(),
    /** Szansa flankowania Szturmowca; bez pola — z profilu trudności. */
    flankChance: nonnegative.max(1).optional(),
    /** Skala modelu (render); boss ma własną w `boss.modelScale`. */
    modelScale: positive.optional(),
    /** Wróg tylko do misji fabularnych — nie musi występować w falach areny. */
    missionOnly: z.boolean().optional(),
    /** Najwyżej tylu takich wrogów w jednej fali planowanej z budżetu zagrożenia (elita: 1). */
    maxPerWave: z.number().int().positive().optional(),
    /** Losowany do fali dopiero, gdy jest w niej już inny wróg (np. Sanitariusz). */
    requiresCompany: z.boolean().optional(),
    /** Sługa bossa (pojawia się tylko z jego wzorca): poza falami areny i bramką TTK. */
    bossMinion: z.boolean().optional(),
    chimera: z
      .object({
        stalkMinS: positive,
        stalkExtraS: nonnegative,
        sprintS: positive,
        sprintSpeed: positive,
        lostChance: nonnegative.max(1),
        lostS: positive,
        turncoatChance: nonnegative.max(1),
        preyRangeM: positive,
        preyIds: z.array(z.string()).min(1),
      })
      .optional(),
    stationary: z.boolean().optional(),
    drive: driveFields.optional(),
    damageTakenScale: z
      .object({
        ranged: positive.optional(),
        melee: positive.optional(),
        power: positive.optional(),
      })
      .optional(),
    medic: z
      .object({
        throwCooldownS: positive,
        fogRadiusM: positive,
        fogDurationS: positive,
        lingerS: positive,
        panicRangeM: positive,
        arcHeightM: positive,
      })
      .optional(),
    /** Sanitariusz leczy wiązką innych wrogów; bez bloku `medic` rzuca truciznę. */
    heal: z
      .object({
        rangeM: positive,
        hpPerS: positive,
        minMissingFrac: z.number().finite().min(0).max(1),
        maxChannelS: positive,
        cooldownS: z.number().finite().min(0),
        requiresLos: z.boolean(),
        selfHeal: z.boolean(),
        /** Próg przerwania: obrażenia zebrane w trakcie wiązki jako ułamek maxHP leczącego. */
        interruptDamageFrac: z
          .number()
          .finite()
          .positive()
          .max(1)
          .default(0.15),
        /** Do jakiej odległości szuka rannych sojuszników (domyślnie 2 × rangeM). */
        seekRangeM: positive.optional(),
      })
      .optional(),
    hack: z
      .object({
        hackCooldownS: positive,
        hackTelegraphS: positive,
        durationS: positive,
      })
      .optional(),
    /** Nazwa modelu GLB w public/assets/models (bez rozszerzenia); brak = domyślny dla archetypu. */
    model: z.string().min(1).optional(),
    maxHealth: positive,
    moveSpeed: positive,
    /** Dobieg z daleka: mnożnik prędkości; brak = `tuning.enemies.hurry.scale`. */
    hurryScale: z.number().min(1).optional(),
    turnRateDegS: positive,
    attackRange: positive,
    telegraphS: positive,
    swingActiveS: positive,
    recoveryS: nonnegative,
    cooldownS: nonnegative,
    damage: nonnegative,
    knockbackResist: z.number().min(0).max(1),
    stunOnHeavyS: positive,
    repathJitter: nonnegative,
    /** F2-12: promień krążenia Szturmowca bez tokenu ataku (większy niż attackRange). */
    flankDistanceM: positive.optional(),
    attackTags: z.array(z.string().startsWith('#')).min(1).optional(),
    shield: z
      .object({
        arcDeg: positive.max(360),
        downS: positive,
        blocksTags: z.array(z.string().startsWith('#')).min(1),
      })
      .optional(),
    parry: z.object({ cooldownS: positive }).optional(),
    /** Słaby punkt (np. plecak Pancernika): trafienie od tyłu w pasmie wysokości mnoży obrażenia. */
    weakPoint: z
      .object({
        region: z.literal('back'),
        multiplier: z.number().finite().min(1).max(10),
        arcDeg: positive.max(360),
        minHeightM: nonnegative,
        maxHeightM: positive,
      })
      .optional(),
    /** B-Z18: własny widok z prymitywów (bez modelu GLB i bez hurtboxów z szkieletu). */
    view: z.enum(['spider', 'sentinelMech', 'laserTurret']).optional(),
    swarm: swarmFields.optional(),
    swarmMember: swarmMemberFields.optional(),
    hop: hopFields.optional(),
    salvo: salvoFields.optional(),
    radiators: radiatorsFields.optional(),
    beam: beamFields.optional(),
    explode: explodeFields.optional(),
    leap: leapFields.optional(),
    lunge: lungeFields.optional(),
    charge: chargeFields.optional(),
    /** B-Z17: ukrycie (kamuflaż, teleport za plecy, kopie-hologramy). */
    cloak: cloakFields.optional(),
    blink: blinkFields.optional(),
    /** B-Z19: przyciąganie, unik, właz, fala, stożek ognia, sieć. */
    pull: pullFields.optional(),
    dodge: dodgeFields.optional(),
    burrow: burrowFields.optional(),
    shockwave: shockwaveFields.optional(),
    cone: coneFields.optional(),
    net: netFields.optional(),
    /** B-Z20: rzut, bariera, oznaczenie, strefa bez mocy, pochłanianie, rozpad. */
    throw: throwFields.optional(),
    barrier: barrierFields.optional(),
    mark: markFields.optional(),
    nullZone: nullZoneFields.optional(),
    absorb: absorbFields.optional(),
    splitOnDeath: splitOnDeathFields.optional(),
    decoys: decoysFields.optional(),
    /** Kopia-hologram Iluzjonisty: 1 HP, pociski bez obrażeń, bez zdarzenia zabójstwa. */
    decoy: z.boolean().optional(),
    grenade: grenadeFields.optional(),
    mortar: mortarFields.optional(),
    rocket: rocketFields.optional(),
    mines: minesFields.optional(),
    /** B-Z15: wrogowie wsparcia (archetyp `support`) i dron-tarcza. */
    support: z.object({ panicRangeM: positive, followM: positive }).optional(),
    shieldAlly: shieldAllyFields.optional(),
    aura: auraFields.optional(),
    summonAllies: summonAlliesFields.optional(),
    deployTurret: deployTurretFields.optional(),
    drone: droneFields.optional(),
    boss: bossSchema.optional(),
    body: z
      .object({
        height: positive,
        halfHeight: positive,
        radius: positive,
        /** Promień kolizji ruchu, gdy węższy od trafianego korpusu (podwozia w przejściach); domyślnie `radius`. */
        moveRadius: positive.optional(),
        centerY: positive,
        headY: positive,
        headRadius: positive,
        headMultiplier: positive,
        /** B-Z18: mnożnik obrażeń korpusu (Pająk: nogi ×0,6); domyślnie 1. */
        torsoMultiplier: positive.optional(),
        controllerOffset: positive,
        locomotionScale: positive.optional(),
        knockbackDamping: positive,
        attackHalfWidth: positive,
        attackHalfHeight: positive,
      })
      .refine(
        (body) => body.height >= body.radius * 2,
        'Wysokość kapsuły musi obejmować średnicę.',
      )
      .optional(),
    animation: z
      .object({
        strideM: positive,
        walkAngle: nonnegative,
        telegraphAngle: z.number().finite(),
        swingAngle: z.number().finite(),
        elbowAngle: z.number().finite(),
        stunAngle: nonnegative,
        pulseHz: positive,
        pulseScale: nonnegative,
        shieldSizeM: size.optional(),
        /** Tarcza trzymana w ręce: kość oraz pozycja i obrót (m, stopnie) w układzie wroga w pozie Idle_Loop. */
        shieldHold: z
          .object({
            bone: z.string().min(1),
            position: z.object({
              x: z.number().finite(),
              y: z.number().finite(),
              z: z.number().finite(),
            }),
            rotationDeg: z.object({
              x: z.number().finite(),
              y: z.number().finite(),
              z: z.number().finite(),
            }),
            /** Jaka część obrotu kości przenosi się na tarczę (1 = sztywne przypięcie). */
            rotationFollow: z.number().finite().min(0).max(1),
          })
          .optional(),
        /** Droga stóp (m świata) na cykl klipu chodu i biegu; bez wpisu ruch używa `strideM`. */
        clipStrideM: z
          .object({
            Walk_Loop: positive.optional(),
            Jog_Fwd_Loop: positive.optional(),
          })
          .optional(),
        /** Pełne cykle biegu na sekundę; małe postacie drobią. Bez wpisu `directionalGait.runCadenceHz`. */
        runCadenceHz: positive.optional(),
        /** Ułamek moveSpeed, powyżej którego ruch używa biegu zamiast chodu (domyślnie 0,5). */
        jogFromSpeedFrac: positive.optional(),
        bladeSizeM: size.optional(),
        aimAngle: z.number().finite().optional(),
        recoilM: nonnegative.optional(),
        recoilS: positive.optional(),
        /** F2-13: grubość linii lasera i jej mnożnik w czasie blokady celu. */
        laserRadiusM: positive.optional(),
        laserLockScale: positive.optional(),
      })
      .optional(),
  })
  .superRefine((definition, ctx) => {
    if (
      definition.kind === 'turret' &&
      (!!definition.stationary === !!definition.drive ||
        definition.grabbable !== false ||
        definition.knockbackResist !== 1)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['stationary'],
        message:
          'Wieżyczka wymaga stationary albo drive, grabbable false i knockbackResist 1.',
      });
    if (
      definition.drive &&
      definition.kind !== 'turret' &&
      definition.kind !== 'beamTurret'
    )
      ctx.addIssue({
        code: 'custom',
        path: ['drive'],
        message: 'Podwozie jest dostępne tylko dla wieżyczek.',
      });
    if (
      definition.kind === 'medic' &&
      (!definition.medic ||
        !definition.body ||
        !definition.muzzle ||
        !definition.projectileSpeed ||
        !definition.preferredRange ||
        !definition.rangeTolerance ||
        definition.preferredRange <= definition.rangeTolerance ||
        definition.medic.panicRangeM >
          definition.preferredRange - definition.rangeTolerance)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['medic'],
        message: 'Sanitariusz wymaga parametrów rzutu.',
      });
    if (definition.heal && definition.kind !== 'medic')
      ctx.addIssue({
        code: 'custom',
        path: ['heal'],
        message: 'Leczenie wiązką jest dostępne tylko dla archetypu medic.',
      });
    if (
      definition.kind === 'support' &&
      (!definition.support ||
        !definition.body ||
        !definition.muzzle ||
        !definition.preferredRange ||
        !definition.rangeTolerance ||
        definition.preferredRange <= definition.rangeTolerance ||
        definition.support.panicRangeM >
          definition.preferredRange - definition.rangeTolerance ||
        ![
          definition.shieldAlly,
          definition.aura,
          definition.summonAllies,
          definition.deployTurret,
        ].some(Boolean) ||
        definition.shieldAlly?.variant === 'screen')
    )
      ctx.addIssue({
        code: 'custom',
        path: ['support'],
        message:
          'Wsparcie wymaga support, body, pasma dystansu i jednej z umiejętności (tarcza bubble, aura, przyzwanie, wieżyczka).',
      });
    if (
      (definition.aura || definition.summonAllies || definition.deployTurret) &&
      definition.kind !== 'support'
    )
      ctx.addIssue({
        code: 'custom',
        path: ['aura'],
        message:
          'Aura, przyzwanie i wieżyczka są dostępne tylko dla archetypu support.',
      });
    if (
      definition.shieldAlly?.variant === 'bubble' &&
      definition.kind !== 'support'
    )
      ctx.addIssue({
        code: 'custom',
        path: ['shieldAlly'],
        message: 'Wariant bubble jest dostępny tylko dla archetypu support.',
      });
    if (
      definition.shieldAlly?.variant === 'screen' &&
      (definition.kind !== 'drone' || !definition.drone)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['shieldAlly'],
        message: 'Wariant screen jest dostępny tylko dla archetypu drone.',
      });
    if (
      definition.deployTurret &&
      definition.deployTurret.minRangeM >= definition.deployTurret.maxRangeM
    )
      ctx.addIssue({
        code: 'custom',
        path: ['deployTurret'],
        message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
      });
    if (definition.kind === 'hacker' && !definition.hack)
      ctx.addIssue({
        code: 'custom',
        path: ['hack'],
        message: 'Haker wymaga danych hack.',
      });
    if (definition.kind === 'boss' && (!definition.boss || !definition.body))
      ctx.addIssue({
        code: 'custom',
        path: ['boss'],
        message: 'Boss wymaga danych boss i body.',
      });
    if (
      definition.flankDistanceM !== undefined &&
      definition.flankDistanceM <= definition.attackRange
    )
      ctx.addIssue({
        code: 'custom',
        path: ['flankDistanceM'],
        message: 'Promień krążenia musi być większy niż zasięg ataku.',
      });
    if (
      definition.lunge &&
      (definition.lunge.rangeM <= definition.attackRange ||
        !['assaulter', 'executor', 'shielder'].includes(definition.kind))
    )
      ctx.addIssue({
        code: 'custom',
        path: ['lunge'],
        message:
          'Wypad dotyczy wrogów wręcz i musi sięgać dalej niż zwykły cios.',
      });
    if (
      definition.kind === 'chimera' &&
      (!definition.chimera || !definition.body)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['chimera'],
        message: 'Chimera wymaga danych zachowania i ciała.',
      });
    if (
      (definition.explode || definition.leap || definition.charge) &&
      (definition.kind !== 'assaulter' || !definition.body)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['explode'],
        message: 'Wybuch, doskok i szarża wymagają archetypu assaulter z body.',
      });
    if (
      [definition.explode, definition.leap, definition.charge].filter(Boolean)
        .length > 1
    )
      ctx.addIssue({
        code: 'custom',
        path: ['explode'],
        message: 'Wróg ma najwyżej jedną mechanikę specjalną.',
      });
    if (
      (definition.cloak || definition.blink) &&
      (definition.kind !== 'assaulter' || !definition.body)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['cloak'],
        message: 'Kamuflaż i teleport wymagają archetypu assaulter z body.',
      });
    if (
      definition.blink &&
      (definition.explode ||
        definition.leap ||
        definition.charge ||
        definition.blink.minRangeM >= definition.blink.maxRangeM)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['blink'],
        message:
          'Teleport wyklucza wybuch, doskok i szarżę, a zasięg minimalny musi być mniejszy od maksymalnego.',
      });
    if (
      (definition.decoys || definition.decoy) &&
      (definition.kind !== 'gunner' ||
        !definition.body ||
        definition.grenade ||
        definition.mortar ||
        definition.rocket ||
        definition.mines)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['decoys'],
        message: 'Kopie wymagają archetypu gunner z body i bez ładunków.',
      });
    const ordnance = [
      definition.grenade,
      definition.mortar,
      definition.rocket,
      definition.mines,
    ].filter(Boolean).length;
    if (
      ordnance > 0 &&
      (definition.kind !== 'gunner' ||
        !definition.body ||
        ordnance > 1 ||
        definition.explode ||
        definition.leap ||
        definition.charge)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['grenade'],
        message:
          'Granat, moździerz, rakieta i miny wymagają archetypu gunner z body i wykluczają się wzajemnie.',
      });
    for (const block of [definition.grenade, definition.mortar])
      if (block && block.minRangeM >= block.maxRangeM)
        ctx.addIssue({
          code: 'custom',
          path: ['grenade'],
          message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
        });
    for (const block of [definition.leap, definition.charge])
      if (block && block.minRangeM >= block.maxRangeM)
        ctx.addIssue({
          code: 'custom',
          path: ['leap'],
          message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
        });
    const melee19 = [
      definition.pull,
      definition.dodge,
      definition.burrow,
      definition.shockwave,
      definition.throw,
    ].filter(Boolean).length;
    if (
      melee19 > 0 &&
      (definition.kind !== 'assaulter' ||
        !definition.body ||
        melee19 > 1 ||
        definition.explode ||
        definition.leap ||
        definition.charge ||
        definition.blink)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['pull'],
        message:
          'Hak, unik, właz i fala wymagają archetypu assaulter z body i wykluczają się wzajemnie oraz z wybuchem, doskokiem, szarżą i teleportem.',
      });
    for (const block of [
      definition.pull,
      definition.dodge,
      definition.burrow,
      definition.throw,
    ])
      if (block && block.minRangeM >= block.maxRangeM)
        ctx.addIssue({
          code: 'custom',
          path: ['pull'],
          message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
        });
    if (
      definition.shockwave &&
      definition.shockwave.minRangeM >= definition.shockwave.maxRangeM
    )
      ctx.addIssue({
        code: 'custom',
        path: ['shockwave'],
        message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
      });
    if (
      (definition.cone || definition.net) &&
      (definition.kind !== 'gunner' ||
        !definition.body ||
        (definition.cone && definition.net) ||
        definition.grenade ||
        definition.mortar ||
        definition.rocket ||
        definition.mines ||
        definition.decoys ||
        definition.hop ||
        definition.salvo ||
        definition.radiators)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['cone'],
        message:
          'Stożek ognia i sieć wymagają archetypu gunner z body, bez ładunków, skoku i salwy, i wykluczają się wzajemnie.',
      });
    if (definition.net && definition.net.minRangeM >= definition.net.maxRangeM)
      ctx.addIssue({
        code: 'custom',
        path: ['net'],
        message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
      });
    if (
      (definition.nullZone || definition.absorb || definition.splitOnDeath) &&
      (definition.kind !== 'assaulter' || !definition.body)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['nullZone'],
        message:
          'Strefa bez mocy, pochłanianie i rozpad wymagają archetypu assaulter z body.',
      });
    if (
      (definition.barrier || definition.mark) &&
      (definition.kind !== 'gunner' ||
        !definition.body ||
        (definition.barrier && definition.mark) ||
        definition.cone ||
        definition.net ||
        definition.grenade ||
        definition.mortar ||
        definition.rocket ||
        definition.mines ||
        definition.decoys ||
        definition.hop ||
        definition.salvo ||
        definition.radiators)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['barrier'],
        message:
          'Bariera i oznaczenie wymagają archetypu gunner z body, bez ładunków, stożka, sieci, skoku i salwy, i wykluczają się wzajemnie.',
      });
    if (
      definition.mark &&
      definition.mark.minRangeM >= definition.mark.maxRangeM
    )
      ctx.addIssue({
        code: 'custom',
        path: ['mark'],
        message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
      });
    if (definition.kind === 'swarmNest' && !definition.swarm)
      ctx.addIssue({
        code: 'custom',
        path: ['swarm'],
        message: 'Gniazdo roju wymaga bloku swarm.',
      });
    if (definition.swarm && definition.kind !== 'swarmNest')
      ctx.addIssue({
        code: 'custom',
        path: ['swarm'],
        message: 'Blok swarm jest dostępny tylko dla archetypu swarmNest.',
      });
    if (definition.swarmMember && definition.kind !== 'drone')
      ctx.addIssue({
        code: 'custom',
        path: ['swarmMember'],
        message: 'Blok swarmMember jest dostępny tylko dla archetypu drone.',
      });
    if (
      (definition.hop || definition.salvo || definition.radiators) &&
      (definition.kind !== 'gunner' ||
        !definition.body ||
        definition.grenade ||
        definition.mortar ||
        definition.rocket ||
        definition.mines ||
        definition.decoys)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['hop'],
        message:
          'Skok, salwa i chłodnice wymagają archetypu gunner z body i bez ładunków.',
      });
    if (definition.hop && definition.hop.minRangeM >= definition.hop.maxRangeM)
      ctx.addIssue({
        code: 'custom',
        path: ['hop'],
        message: 'Zasięg minimalny musi być mniejszy od maksymalnego.',
      });
    if (definition.radiators && !definition.salvo)
      ctx.addIssue({
        code: 'custom',
        path: ['radiators'],
        message: 'Chłodnice są opisane razem z salwą (Mech-strażnik).',
      });
    if (
      definition.kind === 'beamTurret' &&
      (!definition.beam ||
        !definition.body ||
        !!definition.stationary === !!definition.drive ||
        definition.grabbable !== false ||
        definition.knockbackResist !== 1)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['beam'],
        message:
          'Wieżyczka laserowa wymaga beam, body, stationary albo drive, grabbable false i knockbackResist 1.',
      });
    if (definition.beam && definition.kind !== 'beamTurret')
      ctx.addIssue({
        code: 'custom',
        path: ['beam'],
        message: 'Blok beam jest dostępny tylko dla archetypu beamTurret.',
      });
    if (!RANGED_KINDS.includes(definition.kind)) return;
    const result = gunnerFields.safeParse(definition);
    if (!result.success)
      for (const issue of result.error.issues)
        ctx.addIssue({
          code: 'custom',
          path: issue.path,
          message: issue.message,
        });
    if (definition.kind === 'drone' || definition.kind === 'hacker') {
      if (!definition.drone)
        ctx.addIssue({
          code: 'custom',
          path: ['drone'],
          message: 'Dron wymaga danych drone.',
        });
    } else if (!definition.body)
      ctx.addIssue({
        code: 'custom',
        path: ['body'],
        message: 'Strzelec wymaga body.',
      });
    if (
      definition.aimLockS !== undefined &&
      definition.aimTelegraphS !== undefined &&
      definition.aimLockS >= definition.aimTelegraphS
    )
      ctx.addIssue({
        code: 'custom',
        path: ['aimLockS'],
        message: 'Blokada celu musi być krótsza niż telegraf.',
      });
    if (
      definition.rangeTolerance !== undefined &&
      definition.preferredRange !== undefined &&
      definition.rangeTolerance >= definition.preferredRange
    )
      ctx.addIssue({
        code: 'custom',
        path: ['rangeTolerance'],
        message: 'Pasmo musi mieć dodatnią dolną granicę.',
      });
  });
export type EnemyDefinition = z.infer<typeof enemySchema>;
