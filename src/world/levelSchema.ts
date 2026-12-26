import { z } from 'zod';
import { tuning } from '../core/tuning';
import { ambienceSourceSchema } from '../audio/ambienceSchema';
import { cityLightSchema, decorSchema, signSchema } from './dressingSchema';
import {
  roomSchema,
  roomBlockSchema,
  vec3Schema,
  positiveVec3Schema,
} from './roomSchema';
import type { MissionDefinition } from './missionSchema';
import { wavesSchema, type WavesDefinition } from './waves';
import { allyDefinitions } from '../allies/allySchema';
import { insideLevelZone } from './levelRuntime';
import { hubNpcSchema } from './hubSchema';

const hubLook = hubNpcSchema.shape.look.unwrap();
const objectiveLook = hubLook.extend({
  headwear: z
    .union([hubLook.shape.headwear.unwrap(), z.literal('hair_bob')])
    .optional(),
});
export type ObjectiveNpcLook = z.infer<typeof objectiveLook>;

const id = z.string().min(1);
export const levelZoneSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('box'),
    position: vec3Schema,
    size: positiveVec3Schema,
  }),
  z.object({
    kind: z.literal('sphere'),
    position: vec3Schema,
    radiusM: z.number().finite().positive(),
  }),
]);
/** `roll` nawija się pod nadproże, `sink` chowa w podłodze, `lift` jedzie w górę, `slide` w bok o `travelM`. */
export const levelGateLookSchema = z.object({
  models: z.array(decorSchema).min(1),
  open: z.enum(['roll', 'sink', 'lift', 'slide']),
  /** Oś `slide`; brak = `x`. */
  axis: z.enum(['x', 'z']).optional(),
  /** Droga otwarcia (m), ze znakiem dla `slide`; brak = wysokość modeli. */
  travelM: z.number().finite().optional(),
});
export type LevelGateLook = z.infer<typeof levelGateLookSchema>;

const dependency = z.object({
  kind: z.enum(['objective', 'encounter', 'alarm']),
  id,
  anyOf: z.array(id).nonempty().optional(),
});
/**
 * Sojusznik na poziomie: `id` z `src/data/allies`, `spawn` to stopy. Bez `joinAfter` dołącza
 * na starcie; z nim dopiero po ukończeniu celu albo spotkania.
 */
export const levelAllySchema = z.object({
  id,
  spawn: vec3Schema,
  joinAfter: dependency
    .extend({ kind: z.enum(['objective', 'encounter']) })
    .optional(),
});
export type LevelAlly = z.infer<typeof levelAllySchema>;

// Pola i geometria pochodzą z pokoju; poziom nie ma semantyki drzwi entry/exit.
export const levelSchema = z
  .object(roomSchema.shape)
  .omit({ doors: true, bossEnemy: true, puzzle: true })
  .extend({
    decor: z
      .array(
        decorSchema.extend({
          grid: z.literal(true).optional(),
          tint: z
            .string()
            .regex(/^#[0-9a-f]{6}$/i)
            .optional(),
        }),
      )
      .optional(),
    signs: z
      .array(signSchema.extend({ grid: z.literal(false).optional() }))
      .optional(),
    lights: z
      .array(
        cityLightSchema.extend({
          grid: z.boolean().optional(),
          band: z.number().int().min(0).max(2).optional(),
        }),
      )
      .optional(),
    ambience: z.array(ambienceSourceSchema).optional(),
    blackoutOn: id.optional(),
    blackoutAtStart: z.literal(true).optional(),
    exitRadioTiming: z.enum(['cisza']).optional(),
    chorusCore: z
      .object({
        position: vec3Schema,
        service: vec3Schema,
        monitor: vec3Schema,
        screensFromX: z.number(),
        rainUntilX: z.number(),
        panelRangeM: z.number().positive(),
        connect: id,
        transfer: id,
        destroy: id,
        turrets: id,
        office: levelZoneSchema,
        arcs: z.array(id).length(6),
      })
      .optional(),
    chorusRelay: z
      .object({
        position: vec3Schema,
        emitter: vec3Schema,
        objective: id,
        capture: id,
        amplifiers: z.array(id).length(3),
      })
      .optional(),
    sightScreenBlocks: z.array(z.number().int().nonnegative()).optional(),
    windZones: z
      .array(
        z.object({
          zone: levelZoneSchema,
          dir: vec3Schema,
          strength: z.number().nonnegative().optional(),
          gustPeriodS: z.number().positive().optional(),
        }),
      )
      .optional(),
    staticBatching: z.literal(true).optional(),
    floodFinale: z
      .object({
        objective: id,
        surfaceY: z.number().finite(),
        position: vec3Schema,
        size: z.object({ x: z.number().positive(), z: z.number().positive() }),
      })
      .refine((b) => b.surfaceY > b.position.y, 'Tafla musi leżeć powyżej dna')
      .optional(),
    objectiveOrder: z.array(id).min(1),
    escort: z
      .object({
        id,
        label: id,
        start: vec3Schema,
        hideSpots: z.array(vec3Schema),
        station: vec3Schema,
        gateExits: z.tuple([vec3Schema, vec3Schema]).optional(),
        stationScreen: z
          .object({ position: vec3Schema, yaw: z.number() })
          .optional(),
        startAfter: dependency.optional(),
      })
      .optional(),
    waitForExitRadio: z.literal(true).optional(),
    brakeBed: vec3Schema.optional(),
    displayPanels: z
      .array(
        z.object({
          position: vec3Schema,
          size: positiveVec3Schema,
          grid: z.boolean().optional(),
          band: z.number().int().min(0).max(2).optional(),
          label: z.string().min(1).optional(),
          gain: z.number().positive().optional(),
          beaconHz: z.number().positive().optional(),
          yaw: z.number().finite(),
          color: z.string().regex(/^#[0-9a-f]{6}$/i),
        }),
      )
      .optional(),
    objectivePositions: z.record(id, vec3Schema),
    debrisAnchors: z.array(vec3Schema).optional(),
    continuousLasers: z.array(id).optional(),
    radioZones: z.array(z.object({ id, zone: levelZoneSchema })).optional(),
    terminalMessage: z
      .object({
        position: vec3Schema,
        text: id,
        color: z
          .string()
          .regex(/^#[0-9a-f]{6}$/i)
          .optional(),
        yawDeg: z.number().finite().optional(),
      })
      .optional(),
    /** Dodatkowy warunek celu, np. osłona musi zginąć przed zabraniem karty. */
    objectiveAfter: z
      .record(id, z.object({ kind: z.literal('encounter'), id }))
      .optional(),
    /** Neutralna postać przy celu: bez AI walki, hurtboxa i slotu drużyny. */
    objectiveNpcs: z
      .array(
        z.object({
          objective: id,
          look: objectiveLook.optional(),
          seated: z
            .object({
              id,
              shade: z.number().int().min(0).max(9),
              heightM: z.number().positive(),
              offset: vec3Schema,
            })
            .optional(),
          spawn: vec3Schema,
          yawDeg: z.number().finite(),
        }),
      )
      .optional(),
    payload: z
      .object({
        objective: id,
        route: z.array(vec3Schema).min(2),
        stops: z.array(
          z.object({
            id,
            name: id,
            atM: z.number().finite().positive(),
            unlockAfter: id,
          }),
        ),
      })
      .optional(),
    sections: z
      .array(
        z.object({ id, name: id, zone: levelZoneSchema, radio: id.optional() }),
      )
      .min(1),
    encounters: z.array(
      z.object({
        id,
        zone: levelZoneSchema,
        wave: id,
        chorus: z
          .object({
            periodS: z.number().positive().optional(),
            windowS: z.number().positive().optional(),
            members: z.array(id).optional(),
            periodSIfBonus: z.number().positive().optional(),
          })
          .refine(
            (c) =>
              (c.windowS ?? tuning.missions.chorus.windowS) <=
              Math.min(
                c.periodS ?? tuning.missions.chorus.periodS,
                c.periodSIfBonus ?? Infinity,
              ),
            'Okno ataku nie może przekraczać okresu Chóru.',
          )
          .optional(),
        stealth: z
          .object({
            alarmGroup: id.optional(),
            visibleCone: z.boolean().optional(),
            visionRangeM: z.number().finite().positive().optional(),
            visionAngleDeg: z.number().positive().max(360).optional(),
            patrols: z
              .array(
                z.object({
                  enemy: id.optional(),
                  points: z.array(vec3Schema).nonempty(),
                  mode: z.enum(['loop', 'pingpong']),
                  waitS: z.number().finite().nonnegative().optional(),
                }),
              )
              .optional(),
          })
          .optional(),
        saboteurs: z.number().int().nonnegative().optional(),
        spawnPoints: wavesSchema.shape.spawnPoints,
        spawnHeightM: z.number().finite().optional(),
        deployment: z.record(id, z.array(vec3Schema).nonempty()).optional(),
        /** Wieżyczki na stałych stanowiskach z `deployment`: nie jeżdżą, a przed walką stoją uśpione. */
        mounted: z.array(id).nonempty().optional(),
        after: dependency.optional(),
        reinforcementFor: id.optional(),
        repeatUntil: id.optional(),
        untilObjective: id.optional(),
        liftSpawn: z
          .object({
            id,
            percent: z.number().int().min(1).max(100),
            side: z.union([z.literal(1), z.literal(-1)]),
          })
          .optional(),
        hackerTarget: id.optional(),
        /** Spotkanie z bossem: jego ukończenie kończy wskazany cel `killBoss`. */
        bossFor: id.optional(),
      }),
    ),
    checkpoints: z
      .array(
        z.object({
          id,
          position: vec3Schema,
          yawDeg: z.number().finite(),
          payloadDistanceM: z.number().finite().nonnegative().optional(),
          onSignal: id.optional(),
          uplinkCheckpoint: z
            .object({ objective: id, progress: z.number().gt(0).lt(1) })
            .optional(),
          zone: levelZoneSchema,
          after: dependency.optional(),
        }),
      )
      .min(1),
    gates: z.array(
      z.object({
        id,
        block: roomBlockSchema,
        after: dependency,
        /** Modele zamiast jednolitej bryły `block`; `block` zostaje kolizją. */
        look: levelGateLookSchema.optional(),
        /** Brama zamyka się ponownie na czas aktywnego spotkania (arena bossa). */
        closedDuring: id.optional(),
        closedDuringAlso: id.optional(),
      }),
    ),
    allies: z.array(levelAllySchema).optional(),
  })
  .superRefine((level, ctx) => {
    const checkUnique = (ids: string[], path: string) => {
      if (new Set(ids).size !== ids.length)
        ctx.addIssue({
          code: 'custom',
          path: [path],
          message: 'Powtórzone id.',
        });
    };
    checkUnique(level.objectiveOrder, 'objectiveOrder');
    for (const encounter of level.encounters)
      for (const enemy of encounter.mounted ?? [])
        if (!encounter.deployment?.[enemy])
          ctx.addIssue({
            code: 'custom',
            path: ['encounters', encounter.id, 'mounted'],
            message: `Stałe stanowisko wymaga deployment.${enemy}.`,
          });
    for (const encounter of level.encounters) {
      const spawn = encounter.liftSpawn;
      if (spawn && !level.elevators?.some((c) => c.open && c.id === spawn.id))
        ctx.addIssue({
          code: 'custom',
          message: 'Mijanka wymaga otwartej platformy: ' + spawn.id,
        });
    }
    for (const wind of level.windZones ?? [])
      if (
        wind.dir.y !== 0 ||
        Math.abs(Math.hypot(wind.dir.x, wind.dir.z) - 1) > 1e-6
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Wiatr wymaga poziomego jednostkowego kierunku.',
        });
    checkUnique(
      (level.radioZones ?? []).map((z) => z.id),
      'radioZones',
    );
    for (const key of [
      'sections',
      'encounters',
      'checkpoints',
      'gates',
    ] as const)
      checkUnique(
        level[key].map((entry) => entry.id),
        key,
      );
    const knownId = (entry: z.infer<typeof dependency>) =>
      entry.kind === 'objective'
        ? level.objectiveOrder.includes(entry.id)
        : entry.kind === 'alarm'
          ? level.encounters.some(
              (e) => e.stealth && (e.stealth.alarmGroup ?? e.id) === entry.id,
            )
          : level.encounters.some((encounter) => encounter.id === entry.id);
    const known = (entry: z.infer<typeof dependency>) =>
      knownId(entry) &&
      (!entry.anyOf ||
        (entry.kind === 'alarm' &&
          entry.anyOf.every((id) => knownId({ kind: 'alarm', id }))));
    for (const entry of [
      { after: level.escort?.startAfter },
      ...level.encounters,
      ...level.checkpoints,
      ...level.gates,
    ])
      if (entry.after && !known(entry.after))
        ctx.addIssue({
          code: 'custom',
          message: `Nieznana zależność: ${entry.after.id}`,
        });
    checkUnique(
      (level.allies ?? []).map((ally) => ally.id),
      'allies',
    );
    for (const ally of level.allies ?? [])
      if (ally.joinAfter && !known(ally.joinAfter))
        ctx.addIssue({
          code: 'custom',
          path: ['allies'],
          message: `Nieznana zależność sojusznika: ${ally.joinAfter.id}`,
        });
    for (const [objective, after] of Object.entries(level.objectiveAfter ?? {}))
      if (!level.objectiveOrder.includes(objective) || !known(after))
        ctx.addIssue({
          code: 'custom',
          message: `Nieznana zależność celu: ${objective}`,
        });
    for (const npc of level.objectiveNpcs ?? [])
      if (!level.objectiveOrder.includes(npc.objective))
        ctx.addIssue({
          code: 'custom',
          message: `Nieznany cel postaci: ${npc.objective}`,
        });
    for (const gate of level.gates)
      for (const encounter of [gate.closedDuring, gate.closedDuringAlso])
        if (encounter && !level.encounters.some((e) => e.id === encounter))
          ctx.addIssue({
            code: 'custom',
            message: `Nieznane spotkanie bramy: ${encounter}`,
          });
    for (const objective of level.objectiveOrder)
      if (!level.objectivePositions[objective])
        ctx.addIssue({
          code: 'custom',
          path: ['objectivePositions'],
          message: `Brak pozycji celu: ${objective}`,
        });
    if (
      level.floodFinale &&
      !level.objectiveOrder.includes(level.floodFinale.objective)
    )
      ctx.addIssue({ code: 'custom', message: 'Nieznany cel zalania.' });
    for (const encounter of level.encounters) {
      for (const target of [
        encounter.repeatUntil,
        encounter.untilObjective,
        encounter.hackerTarget,
      ])
        if (target && !level.objectiveOrder.includes(target))
          ctx.addIssue({
            code: 'custom',
            message: 'Nieznany cel spotkania: ' + target,
          });
      for (const patrol of encounter.stealth?.patrols ?? [])
        if (
          patrol.points.some((point) => !insideLevelZone(point, encounter.zone))
        )
          ctx.addIssue({
            code: 'custom',
            path: ['encounters', encounter.id, 'stealth', 'patrols'],
            message: 'Punkt patrolu poza strefą spotkania.',
          });
      if (
        encounter.reinforcementFor &&
        // Klucz posiłków: id celu sabotage albo `<id celu defend>:<indeks fali>`.
        !level.objectiveOrder.includes(
          encounter.reinforcementFor.split(':')[0]!,
        )
      )
        ctx.addIssue({
          code: 'custom',
          message: `Nieznany cel posiłków: ${encounter.reinforcementFor}`,
        });
      if (
        encounter.bossFor &&
        !level.objectiveOrder.includes(encounter.bossFor)
      )
        ctx.addIssue({
          code: 'custom',
          message: `Nieznany cel bossa: ${encounter.bossFor}`,
        });
      const seen = new Set([encounter.id]);
      let after = encounter.after;
      while (after?.kind === 'encounter') {
        if (seen.has(after.id)) {
          ctx.addIssue({ code: 'custom', message: 'Cykl zależności spotkań.' });
          break;
        }
        seen.add(after.id);
        after = level.encounters.find((item) => item.id === after!.id)?.after;
      }
    }
  });

export type LevelDefinition = z.infer<typeof levelSchema>;
export type LevelZone = z.infer<typeof levelZoneSchema>;
export type LevelDependency = z.infer<typeof dependency>;

export function loadLevel(
  data: unknown,
  mission: MissionDefinition,
  waves: ReadonlyMap<string, WavesDefinition>,
): LevelDefinition {
  const level = levelSchema.parse(data);
  if (
    mission.countdown?.onExpiry &&
    mission.countdown.onExpiry.resetTo !== level.checkpoints[0]?.id
  )
    throw new Error('Reset zegara musi wskazywać początkowy checkpoint.');
  const hazards = new Map(level.hazards?.map((h) => [h.id, h.kind]));
  for (const id of level.continuousLasers ?? [])
    if (hazards.get(id) !== 'laser_gate')
      throw new Error('Nieznany laser ciągły: ' + id);
  for (const o of mission.objectives)
    if (o.kind === 'interact')
      for (const id of o.disablesHazards ?? [])
        if (!['laser_gate', 'electric_field'].includes(hazards.get(id) ?? ''))
          throw new Error('Nieznane odcięcie: ' + id);
  for (const b of mission.bonuses ?? [])
    if (b.kind === 'noHazardContact')
      for (const id of b.hazards)
        if (hazards.get(id) !== 'flood')
          throw new Error('Nieznana niecka: ' + id);
  for (const point of level.checkpoints) {
    const threshold = point.uplinkCheckpoint;
    if (!threshold) continue;
    const o = mission.objectives.find((o) => o.id === threshold.objective);
    if (o?.kind !== 'uplink' || !o.checkpoints?.includes(threshold.progress))
      throw new Error('Nieznany próg punktu kontrolnego transmisji.');
  }
  if (level.payload) {
    const payload = level.payload;
    if (
      mission.objectives.find((o) => o.id === payload.objective)?.kind !==
      'escortPayload'
    )
      throw new Error('Wagon wymaga celu escortPayload.');
    let length = 0;
    for (let i = 1; i < payload.route.length; i++) {
      const a = payload.route[i - 1]!,
        b = payload.route[i]!;
      const span = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (span <= 0) throw new Error('Powtórzony punkt trasy wagonu.');
      length += span;
    }
    let previous = 0;
    const seen = new Set<string>();
    for (const stop of payload.stops) {
      if (
        seen.has(stop.id) ||
        stop.atM <= previous ||
        stop.atM >= length ||
        !level.objectiveOrder.includes(stop.unlockAfter) ||
        level.objectiveOrder.indexOf(stop.unlockAfter) >=
          level.objectiveOrder.indexOf(payload.objective)
      )
        throw new Error('Nieprawidłowy postój wagonu.');
      seen.add(stop.id);
      previous = stop.atM;
    }
    for (const point of level.checkpoints)
      if (
        point.payloadDistanceM === undefined ||
        point.payloadDistanceM > length
      )
        throw new Error('Checkpoint wymaga dystansu na trasie wagonu.');
  } else if (mission.objectives.some((o) => o.kind === 'escortPayload')) {
    throw new Error('Cel escortPayload wymaga wagonu poziomu.');
  }
  const groups = new Set(
    level.encounters.flatMap((e) =>
      e.stealth ? [e.stealth.alarmGroup ?? e.id] : [],
    ),
  );
  for (const group of [
    ...(mission.contract?.failOnAlarm
      ? [mission.contract.failOnAlarm.group]
      : []),
    ...(mission.bonuses ?? []).flatMap((b) =>
      b.kind === 'noAlarm' ? b.alarmGroup : [],
    ),
    ...mission.objectives.flatMap((o) =>
      o.kind === 'defend' && o.raiseAlarm ? [o.raiseAlarm.group] : [],
    ),
  ])
    if (!groups.has(group))
      throw new Error(`Nieznana grupa alarmowa: ${group}`);
  for (const cabin of level.elevators ?? []) {
    const link = cabin.objectives;
    if (
      link &&
      (!cabin.open ||
        !mission.objectives.some(
          (o) => o.id === link.code && o.kind === 'interact',
        ) ||
        !mission.objectives.some(
          (o) =>
            o.id === link.ride &&
            o.kind === 'reach' &&
            level.objectiveOrder.indexOf(link.ride) >
              level.objectiveOrder.indexOf(link.code),
        ))
    )
      throw Error('Nieprawidłowe cele platformy ' + cabin.id);
  }
  for (const b of mission.bonuses ?? []) {
    if (
      b.kind === 'liftIntegrity' &&
      b.lifts.some(
        (id) => !level.elevators?.some((c) => c.id === id && c.objectives),
      )
    )
      throw Error('Nieznana platforma premii ' + b.id);
    if (
      (b.kind === 'towerSnipers' || b.kind === 'encounterBefore') &&
      (!level.encounters.some((e) => e.id === b.encounter) ||
        !level.objectiveOrder.includes(b.until))
    )
      throw Error('Nieznane spotkanie lub cel premii ' + b.id);
  }
  if (mission.level !== level.id)
    throw new Error('Poziom nie odpowiada misji.');
  if (
    !level.escort &&
    mission.objectives.some((o) => 'withEscort' in o && o.withEscort)
  )
    throw new Error('Cel wymaga eskorty poziomu.');
  if (
    level.objectiveOrder.length !== mission.objectives.length ||
    mission.objectives.some(
      (objective) => !level.objectiveOrder.includes(objective.id),
    )
  )
    throw new Error('Poziom musi zawierać wszystkie cele misji.');
  for (const index of level.sightScreenBlocks ?? []) {
    const block = level.blocks[index];
    if (!block || block.visible === false || block.rotation)
      throw Error('Przegroda widoku wymaga widocznej płyty bez obrotu.');
  }
  const core = level.chorusCore;
  if (core) {
    const goal = (id: string) => mission.objectives.find((o) => o.id === id);
    if (
      goal(core.connect)?.kind !== 'interact' ||
      goal(core.transfer)?.kind !== 'defend' ||
      goal(core.destroy)?.kind !== 'killBoss' ||
      !level.encounters.some((e) => e.id === core.turrets) ||
      new Set(core.arcs).size !== 6 ||
      core.arcs.some((id) => hazards.get(id) !== 'electric_field')
    )
      throw Error(
        'Węzeł wymaga portu, transferu, rdzenia, wieżyczek i sześciu pól.',
      );
  }
  const relay = level.chorusRelay;
  if (relay) {
    const capture = mission.objectives.find((o) => o.id === relay.capture);
    if (
      !level.escort ||
      capture?.kind !== 'subdue' ||
      capture.neutralizeWith !== relay.objective
    )
      throw new Error('Przekaźnik wymaga eskorty i powiązanego celu pojmania.');
    if (
      new Set(relay.amplifiers).size !== relay.amplifiers.length ||
      relay.amplifiers.some(
        (id) =>
          !mission.objectives.some(
            (o) => o.id === id && o.kind === 'interact' && o.optional,
          ),
      )
    )
      throw new Error(
        'Wzmacniacze wymagają trzech różnych opcjonalnych interakcji.',
      );
  }
  for (const bonus of mission.bonuses ?? [])
    if (
      bonus.kind === 'allObjectives' &&
      (!level.sections.some((s) => s.id === bonus.beforeSection) ||
        bonus.objectives.some((id) => !level.objectiveOrder.includes(id)))
    )
      throw new Error('Nieznana sekcja lub cel premii grupowej.');
  for (const ally of level.allies ?? [])
    if (!allyDefinitions.has(ally.id))
      throw new Error(`Nieznany sojusznik: ${ally.id}`);
  for (const objective of mission.objectives)
    if (
      objective.kind === 'subdue' &&
      level.encounters.filter((entry) => entry.bossFor === objective.id)
        .length !== 1
    )
      throw new Error('Subdue wymaga dokładnie jednego spotkania bossFor.');
  for (const encounter of level.encounters) {
    if (!waves.has(encounter.wave))
      throw new Error(`Nieznana fala: ${encounter.wave}`);
    if (
      encounter.saboteurs &&
      ((!level.payload &&
        !mission.objectives.some(
          (o) =>
            o.kind === 'uplink' ||
            (o.kind === 'shutdown' &&
              encounter.reinforcementFor?.startsWith(o.id + ':')),
        )) ||
        waves
          .get(encounter.wave)!
          .waves.some(
            ({ groups }) =>
              groups.reduce((total, group) => total + group.count, 0) <
              encounter.saboteurs!,
          ))
    )
      throw new Error(`Nieprawidłowa liczba sabotażystów: ${encounter.id}`);
    if (encounter.reinforcementFor) {
      const [objectiveId, index] = encounter.reinforcementFor.split(':');
      const objective = mission.objectives.find(
        (item) => item.id === objectiveId,
      );
      const wave =
        objective?.kind === 'sabotage' && index === undefined
          ? objective.reinforcements
          : (objective?.kind === 'defend' ||
                objective?.kind === 'shutdown' ||
                objective?.kind === 'uplink') &&
              index !== undefined
            ? objective.waves?.[Number(index)]?.wave
            : undefined;
      if (wave !== encounter.wave)
        throw new Error('Posiłki nie odpowiadają celowi misji.');
    }
    if (encounter.bossFor) {
      const objective = mission.objectives.find(
        (item) => item.id === encounter.bossFor,
      );
      if (objective?.kind !== 'killBoss' && objective?.kind !== 'subdue')
        throw new Error('Spotkanie bossa wymaga celu killBoss lub subdue.');
      if (objective.kind === 'subdue') {
        const groups = waves
          .get(encounter.wave)!
          .waves.flatMap((wave) => wave.groups);
        if (
          groups.length !== 1 ||
          groups[0]!.count !== 1 ||
          level.objectiveOrder.indexOf(objective.neutralizeWith) !==
            level.objectiveOrder.indexOf(objective.id) + 1
        )
          throw new Error(
            'Subdue wymaga jednego celu i opaski bezpośrednio po nim.',
          );
      }
    }
  }
  // Reużycie walidacji osiągalności pokoju także dla celów, checkpointów i spawnów.
  roomSchema.parse({
    ...level,
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: level.playerSpawn,
        size: { x: 1, y: 1, z: 1 },
      },
      {
        id: 'exit',
        role: 'exit',
        position: level.playerSpawn,
        size: { x: 1, y: 1, z: 1 },
      },
    ],
    spawnPoints: [
      ...level.spawnPoints,
      ...Object.values(level.objectivePositions),
      ...mission.objectives.flatMap((o) =>
        o.kind === 'uplink' ? o.nodes.map((n) => n.position) : [],
      ),
      ...level.checkpoints.map((point) => point.position),
      ...level.encounters.flatMap((encounter) => encounter.spawnPoints),
      ...level.encounters.flatMap((e) =>
        Object.values(e.deployment ?? {}).flat(),
      ),
      ...level.encounters.flatMap(
        (encounter) =>
          encounter.stealth?.patrols?.flatMap((patrol) => patrol.points) ?? [],
      ),
      ...(level.allies ?? []).map((ally) => ally.spawn),
      ...(level.escort
        ? [level.escort.start, level.escort.station, ...level.escort.hideSpots]
        : []),
      ...(level.objectiveNpcs ?? []).map((npc) =>
        npc.seated
          ? { ...npc.spawn, y: npc.spawn.y + npc.seated.heightM }
          : npc.spawn,
      ),
      ...(level.payload?.route ?? []),
    ],
  });
  return level;
}
