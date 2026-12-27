import { z } from 'zod';
import { musicPaletteSchema } from '../audio/musicSchema';
import dialogueText from '../data/ui/missionDialogue.pl.json';
import type { EventType } from '../core/events';
import { actionSchema } from '../core/input';
import { NODE_TYPES } from '../core/runTypes';
import { vec3Schema, type RoomDefinition } from './roomSchema';
import { layerTypeWeightsSchema } from './sectorSchema';

const id = z.string().min(1);
const positive = z.number().finite().positive();
const count = z.number().int().nonnegative();
const base = { id, label: id };
const objectiveBase = {
  ...base,
  suppressPowers: z.literal(true).optional(),
  group: id.optional(),
  availableWhileGroup: z.object({ group: id, count }).optional(),
  parallel: z.literal(true).optional(),
};
const checkpoints = z
  .array(z.number().gt(0).lt(1))
  .refine((values) => values.every((value, i) => !i || value > values[i - 1]!))
  .optional();
const bonusReward = z.object({ data: count }).strict();
export const dialogueLineSchema = z.object({
  speaker: z.enum([
    'lena',
    'iga',
    'rudy',
    'szron',
    'mira',
    'bajt',
    'tomasz',
    'ida',
    'wolan',
    'nadia',
    'tymon',
    'brandt',
    'lind',
    'marta',
    'sarnecki',
  ]),
  text: id,
  shortText: id.optional(),
});
// Karta odprawy i kolejka radia korzystają z tych samych słowników JSON.
export const missionSpeakerNames = Object.assign(dialogueText.speakers, {
  lind: 'Dr Agata Lind',
  marta: 'Marta Górska',
});
export const missionSpeakerIcons = Object.assign(dialogueText.speakerIcons, {
  lind: 'AL',
  marta: 'MG',
});
function hasCardEntry(
  speaker: string,
): speaker is keyof typeof missionSpeakerNames &
  keyof typeof missionSpeakerIcons {
  return (
    Object.hasOwn(missionSpeakerNames, speaker) &&
    Object.hasOwn(missionSpeakerIcons, speaker)
  );
}
const presentedDialogue = dialogueLineSchema.transform((line, ctx) => {
  const { speaker } = line;
  if (!hasCardEntry(speaker)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Brak podpisu lub ikony mówcy: ' + speaker,
    });
    return z.NEVER;
  }
  return { ...line, speaker };
});
export const RADIO_PRIORITIES = ['tactical', 'story'] as const;
export type RadioPriority = (typeof RADIO_PRIORITIES)[number];
/**
 * Wyzwalacze radia. `enterSection`, `encounter` i `checkpoint` zgłasza wyłącznie scena
 * misji liniowej (id sekcji, spotkania i punktu kontrolnego poziomu).
 */
export const RADIO_TRIGGER =
  /^(lift:[^:\s]+:(snap|progress:(100|[1-9]?\d))|chorus:(off|stun|civilian|parries:3)|firstStation|group:[^:\s]+:[1-9]\d*|runStart|terminal:half|countdown:[^:\s]+:(started|stopped|[1-9]\d*)|hazard:[^:\s]+:warn|enterZone:[^:\s]+|objectivesDone|payload:attacked|uplink:[^:\s]+:(up|down)|boss:phase:[23]|boss:defeated|alarm:[^:\s]+|bonus:[^:\s]+:done|enterNode:[1-9]\d*|enterSection:[^:\s]+|encounter:[^:\s]+:(started|done)|checkpoint:[^:\s]+|objective:[^:]+:(started|done|paused|interrupted|progress:(100|[1-9]?\d)))$/;
const hintEvents = [
  'player_jumped',
  'dash_used',
  'melee_swing',
  'parry_success',
  'weapon_fired',
  'power_used',
  'enemy_executable',
  'execute_performed',
] as const satisfies readonly EventType[];
const hintEvent = z.enum([...hintEvents, 'overheated']);
export type HintEvent = z.infer<typeof hintEvent>;
export const missionHintSchema = z.object({
  id,
  trigger: id.refine(
    (value) =>
      RADIO_TRIGGER.test(value) ||
      (value.startsWith('event:') &&
        hintEvent.safeParse(value.slice(6)).success),
  ),
  text: id.refine(
    (value) =>
      !/[{}]/.test(
        value.replace(/\{(\w+)\}/g, (token, name: string) =>
          actionSchema.safeParse(name).success ? '' : token,
        ),
      ),
  ),
  doneOn: z
    .array(
      z.object({
        event: hintEvent,
        count: z.number().int().positive().default(1),
      }),
    )
    .min(1)
    .optional(),
  timeoutS: positive.default(9),
  delayS: z.number().finite().nonnegative().default(0),
});
export type MissionHint = z.infer<typeof missionHintSchema>;
export const missionObjectiveSchema = z.discriminatedUnion('kind', [
  z.object({
    ...objectiveBase,
    kind: z.literal('subdue'),
    targetName: id,
    hpFraction: z.number().finite().gt(0).lt(1),
    neutralizeWith: id,
    timeLimitS: positive,
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('reach'),
    withEscort: z.boolean().optional(),
    position: vec3Schema,
    radiusM: positive,
    timeLimitS: positive.optional(),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('sabotage'),
    position: vec3Schema,
    holdS: positive,
    fuseS: positive,
    blastRadiusM: positive,
    blastDamage: positive,
    reinforcements: id.optional(),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('pickup'),
    spawnAfter: id,
    dropAtKill: z.boolean().optional(),
    wipeS: positive.optional(),
    bonusWithinS: positive.optional(),
    offset: vec3Schema,
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('exit'),
    withEscort: z.boolean().optional(),
    yaw: z.number().finite().optional(),
    position: vec3Schema,
    holdS: positive,
    unlockAfter: z.array(id),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('interact'),
    prop: z.enum(['toolbox', 'charge', 'authored', 'lever']).optional(),
    yaw: z.number().finite().optional(),
    disablesHazards: z.array(id).min(1).optional(),
    optional: z.boolean().optional(),
    position: vec3Schema,
    holdS: positive,
    unlockAfter: z.array(id),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('defend'),
    withEscort: z.boolean().optional(),
    position: vec3Schema,
    radiusM: positive,
    durationS: positive,
    /** Podpis paska postępu w HUD (domyślnie „Transfer”) i komunikat przerwy. */
    progressLabel: id.optional(),
    pausedLabel: id.optional(),
    raiseAlarm: z
      .object({
        group: id,
        atProgress: z.number().min(0).max(1).multipleOf(0.01),
      })
      .optional(),
    holdS: z.number().finite().nonnegative().default(0),
    checkpoints,
    waves: z
      .array(
        z.object({
          atProgress: z.number().finite().gt(0).max(1),
          wave: id,
        }),
      )
      .optional(),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('shutdown'),
    capsules: z.array(vec3Schema).optional(),
    position: vec3Schema,
    holdS: positive,
    stabilizeS: positive,
    interruptRadiusM: positive,
    interruptS: positive,
    interruptPenalty: z.number().min(0).max(1),
    suppressRadiusM: positive,
    suppressS: positive,
    unlockAfter: z.array(id),
    waves: z
      .array(z.object({ atProgress: z.number().min(0).max(1), wave: id }))
      .optional(),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('killBoss'),
    timeoutS: positive.optional(),
  }),
  z.object({
    ...objectiveBase,
    kind: z.literal('uplink'),
    position: vec3Schema,
    holdS: positive,
    durationS: positive,
    repairHoldS: positive,
    graceS: z.number().nonnegative(),
    bufferBonusS: z.number().nonnegative().optional(),
    bufferObjective: id.optional(),
    failAllDownS: positive,
    checkpoints,
    nodes: z
      .array(z.object({ ...base, position: vec3Schema }))
      .length(3)
      .refine((nodes) => new Set(nodes.map((n) => n.id)).size === 3),
    waves: z
      .array(z.object({ atProgress: z.number().min(0).max(1), wave: id }))
      .optional(),
    unlockAfter: z.array(id),
  }),
  z.object({ ...objectiveBase, kind: z.literal('escortPayload') }),
]);
export const missionSchema = z
  .object({
    id,
    number: z.number().int().positive(),
    title: id,
    summary: id,
    music: musicPaletteSchema.partial().optional(),
    act: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    sectorId: id,
    kind: z.literal('side').optional(),
    contract: z
      .object({
        giver: id,
        contact: id,
        offer: id,
        after: id,
        failOnAlarm: z.object({ group: id, message: id }).optional(),
      })
      .optional(),
    campaignFinale: z.literal(true).optional(),
    level: id.optional(),
    requires: z.array(id),
    layers: z.number().int().positive(),
    typeWeights: z.array(layerTypeWeightsSchema).optional(),
    roomPools: z
      .array(
        z.object({
          fromLayer: z.number().int().positive(),
          toLayer: z.number().int().positive(),
          type: z.enum(NODE_TYPES),
          rooms: z.array(id).min(1),
        }),
      )
      .optional(),
    enemies: z.array(id).min(1).optional(),
    fixedNodes: z
      .array(
        z.object({
          layer: z.number().int().positive(),
          type: z.enum(NODE_TYPES),
          roomId: id,
          objectives: z.array(id),
          final: z.boolean().optional(),
          guards: z
            .array(
              z.object({
                enemy: id,
                count: z.number().int().positive(),
                nearObjective: id.optional(),
                position: vec3Schema.optional(),
                radiusM: positive,
                /** Wieżyczka na stałym stanowisku, bez jazdy. */
                mounted: z.boolean().optional(),
              }),
            )
            .optional(),
        }),
      )
      .min(1),
    objectives: z.array(missionObjectiveSchema),
    interlude: z
      .object({ title: id, lines: z.array(presentedDialogue).min(1) })
      .optional(),
    briefing: z.array(presentedDialogue),
    hints: z
      .array(missionHintSchema)
      .refine((hints) => new Set(hints.map((h) => h.id)).size === hints.length)
      .optional(),
    debrief: z.array(presentedDialogue),
    radio: z.array(
      z.object({
        trigger: z.string().regex(RADIO_TRIGGER),
        /** `story` czeka na spokój (brak aktywnych spotkań); brak pola = `tactical`, od razu. */
        priority: z.enum(RADIO_PRIORITIES).optional(),
        whileCountdown: z.boolean().optional(),
        beforeObjective: id.optional(),
        unlessAlarm: z.boolean().optional(),
        lines: z.array(presentedDialogue).min(1),
      }),
    ),
    countdown: z
      .object({
        ...base,
        startOn: id.regex(RADIO_TRIGGER),
        stopOn: id,
        onExpiry: z.object({ resetTo: id }).optional(),
        retryFromStart: id.optional(),
        completeOnExpiry: id.optional(),
        limitS: positive,
        warnAtS: z.array(z.number().int().positive()),
      })
      .optional(),
    bonuses: z
      .array(
        z.discriminatedUnion('kind', [
          z.object({
            ...base,
            kind: z.literal('liftIntegrity'),
            lifts: z.array(id).min(1),
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('encounterBefore'),
            encounter: id,
            until: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('portIntact'),
            objective: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('towerSnipers'),
            encounter: id,
            until: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('parriesOnPulse'),
            count: z.number().int().positive(),
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('allObjectives'),
            objectives: z.array(id).nonempty(),
            beforeSection: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('countdownRemaining'),
            countdown: id,
            minS: positive,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('pickupWithin'),
            objective: id,
            withinS: positive,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('noHazardContact'),
            hazards: z.array(id).min(1),
            until: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('noAlarm'),
            alarmGroup: z.union([id, z.array(id).nonempty()]),
            until: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('objectiveDone'),
            addsCountdownS: positive.optional(),
            countdown: id.optional(),
            objective: id,
            until: id,
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('noInterrupt'),
            objectives: z.array(id).min(1),
            reward: bonusReward,
          }),
          z.object({
            ...base,
            kind: z.literal('uplinkStable'),
            objective: id,
            maxDown: count.max(3),
            reward: bonusReward,
          }),
        ]),
      )
      .optional(),
    rewards: z.object({
      firstClear: z.object({ data: count }).strict(),
    }),
    splashAct: z
      .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
      .optional(),
  })
  .superRefine((mission, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (
      (mission.kind === 'side') !== Boolean(mission.contract) ||
      (mission.contract &&
        (!mission.level ||
          mission.requires.length > 0 ||
          mission.campaignFinale))
    )
      fail('Zlecenie wymaga kontaktu, poziomu i osobnej bramki.');
    const objectives = new Map(
      mission.objectives.map((objective) => [objective.id, objective]),
    );
    if (
      !mission.level &&
      mission.objectives.some((o) => 'withEscort' in o && o.withEscort)
    )
      fail('Eskorta wymaga poziomu liniowego.');
    if (!mission.level && mission.radio.some((line) => line.unlessAlarm))
      fail('Warunek alarmu w radiu wymaga poziomu liniowego.');
    if (!mission.level && mission.objectives.some((o) => o.kind === 'reach'))
      fail(
        'Cel reach wymaga poziomu liniowego z obsługą powrotu do checkpointu.',
      );
    for (const line of mission.radio)
      if (
        line.beforeObjective &&
        (!mission.level || !objectives.has(line.beforeObjective))
      )
        fail('Nieznany warunek radia.');
    const clock = mission.countdown;
    if (
      clock &&
      (!mission.level ||
        (!objectives.has(clock.stopOn) && !RADIO_TRIGGER.test(clock.stopOn)) ||
        (clock.completeOnExpiry !== undefined &&
          !objectives.has(clock.completeOnExpiry)) ||
        clock.warnAtS.some((s) => s >= clock.limitS) ||
        new Set(clock.warnAtS).size !== clock.warnAtS.length)
    )
      fail('Nieprawidłowa konfiguracja zegara.');
    for (const trigger of [
      clock?.startOn,
      clock?.stopOn,
      ...mission.radio.map((r) => r.trigger),
    ]) {
      if (!trigger?.startsWith('group:')) continue;
      const [, group, count] = trigger.split(':');
      if (
        Number(count) >
        mission.objectives.filter((o) => o.group === group).length
      )
        fail('Nieznany próg grupy celów.');
    }
    const bonuses = mission.bonuses ?? [];
    if (
      new Set(bonuses.map((b) => b.id)).size !== bonuses.length ||
      bonuses.some(
        (b) => !mission.level || ('until' in b && !objectives.has(b.until)),
      )
    )
      fail('Nieprawidłowe cele dodatkowe.');
    if (objectives.size !== mission.objectives.length)
      fail('Powtórzone id celu.');
    for (const objective of mission.objectives) {
      if (
        objective.kind === 'pickup' &&
        objective.dropAtKill &&
        (!mission.level ||
          objectives.get(objective.spawnAfter)?.kind !== 'killBoss')
      )
        fail('Upuszczenie przy śmierci wymaga celu killBoss w misji liniowej.');
      if (objective.kind === 'shutdown' && !mission.level)
        fail('Wygaszanie wymaga poziomu liniowego.');
      if (
        objective.kind === 'uplink' &&
        (!mission.level ||
          (objective.bufferObjective &&
            !isOptional(objectives.get(objective.bufferObjective))))
      )
        fail('Nadajnik wymaga poziomu i opcjonalnego celu bufora.');
      if (objective.kind !== 'subdue') continue;
      const capture = objectives.get(objective.neutralizeWith);
      if (
        !mission.level ||
        capture?.kind !== 'interact' ||
        !capture.unlockAfter.includes(objective.id)
      )
        fail('Subdue wymaga poziomu i interakcji zależnej od pojmania.');
    }
    if (mission.fixedNodes.filter((node) => node.final).length !== 1)
      fail('Misja wymaga dokładnie jednego węzła final.');
    const layers = new Set<number>();
    const assigned = new Set<string>();
    for (const node of mission.fixedNodes) {
      if (node.layer > mission.layers || layers.has(node.layer))
        fail('Nieprawidłowa lub powtórzona warstwa stała.');
      layers.add(node.layer);
      for (const objective of node.objectives) {
        if (!objectives.has(objective) || assigned.has(objective))
          fail(`Nieprawidłowe przypisanie celu: ${objective}.`);
        assigned.add(objective);
      }
      for (const guard of node.guards ?? []) {
        if (
          (guard.nearObjective === undefined) ===
          (guard.position === undefined)
        )
          fail('Osłona wymaga dokładnie jednego punktu: celu lub pozycji.');
        if (
          guard.nearObjective &&
          !node.objectives.includes(guard.nearObjective)
        )
          fail('Osłona wymaga celu bieżącego węzła.');
        if (mission.enemies && !mission.enemies.includes(guard.enemy))
          fail('Osłona spoza listy wrogów misji.');
      }
    }
    for (const objective of objectives.keys())
      if (!assigned.has(objective)) fail(`Cel bez pokoju: ${objective}.`);
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (key: string): void => {
      if (visiting.has(key)) {
        fail('Cykl zależności celów.');
        return;
      }
      if (visited.has(key)) return;
      const objective = objectives.get(key);
      if (!objective) {
        fail(`Nieznany cel: ${key}.`);
        return;
      }
      visiting.add(key);
      const deps =
        objective.kind === 'pickup'
          ? [objective.spawnAfter]
          : 'unlockAfter' in objective
            ? objective.unlockAfter
            : [];
      for (const dependency of deps) visit(dependency);
      visiting.delete(key);
      visited.add(key);
    };
    for (const o of objectives.values()) {
      visit(o.id);
      if (
        o.availableWhileGroup &&
        !mission.objectives.some(
          (member) => member.group === o.availableWhileGroup!.group,
        )
      )
        fail('Nieznana grupa dostępności celu.');
    }
    for (const b of bonuses) {
      if (
        b.kind === 'objectiveDone' &&
        (b.addsCountdownS !== undefined || b.countdown !== undefined) &&
        (!b.addsCountdownS || !clock || b.countdown !== clock.id)
      )
        fail('Nieprawidłowy zegar premii czasowej.');
      if (b.kind === 'countdownRemaining' && b.countdown !== clock?.id)
        fail('Nieznany zegar premii.');
      if (
        b.kind === 'portIntact' &&
        objectives.get(b.objective)?.kind !== 'defend'
      )
        fail('Premia sprawnego portu wymaga celu obrony.');
      if (
        b.kind === 'pickupWithin' &&
        objectives.get(b.objective)?.kind !== 'pickup'
      )
        fail('Premia przejęcia wymaga celu pickup.');
      if (
        b.kind === 'noInterrupt' &&
        (new Set(b.objectives).size !== b.objectives.length ||
          b.objectives.some((id) => objectives.get(id)?.kind !== 'shutdown'))
      )
        fail('Premia wymaga różnych konsol wygaszania.');
      if (
        b.kind === 'objectiveDone' &&
        !isOptional(objectives.get(b.objective))
      )
        fail('Premia wymaga opcjonalnego celu.');
      if (
        b.kind === 'uplinkStable' &&
        objectives.get(b.objective)?.kind !== 'uplink'
      )
        fail('Premia wymaga nadajnika.');
    }
    for (const pool of mission.roomPools ?? []) {
      if (pool.fromLayer > pool.toLayer || pool.toLayer > mission.layers)
        fail('Pula pokojów poza zakresem warstw.');
      if (
        (mission.roomPools ?? []).some(
          (other) =>
            other !== pool &&
            other.type === pool.type &&
            other.fromLayer <= pool.toLayer &&
            other.toLayer >= pool.fromLayer,
        )
      )
        fail('Nakładające się pule pokojów.');
    }
  });
export type MissionDefinition = z.infer<typeof missionSchema>;
export type MissionObjective = z.infer<typeof missionObjectiveSchema>;
export function isOptional(o: MissionObjective | undefined): boolean {
  return o?.kind === 'interact' && o.optional === true;
}
export type DialogueLine = z.infer<typeof presentedDialogue>;

export function loadMission(
  data: unknown,
  rooms: ReadonlyMap<string, RoomDefinition>,
): MissionDefinition {
  const mission = missionSchema.parse(data);
  const check = (roomId: string, type: string) => {
    const room = rooms.get(roomId);
    if (!room || room.type !== type)
      throw new Error(`Nieprawidłowy pokój misji: ${roomId} (${type}).`);
  };
  for (const node of mission.fixedNodes) check(node.roomId, node.type);
  for (const pool of mission.roomPools ?? [])
    for (const room of pool.rooms) check(room, pool.type);
  return mission;
}
