import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { format } from 'prettier';
import { renderReport, type MissionResult } from './report';
import { Scene } from 'three';
import { MissionScene } from '../scenes/mission';
import { missionDefinitions } from '../world/missions';
import { blockingEncounter } from './gateNavigation';
import { MissionBot, type BotView, type BotStop } from './missionBot';
import { modelSpeedruns } from '../balance/speedrunModel';
import { GameLoop, SIM_DT } from '../core/loop';
import { EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { tuning } from '../core/tuning';
import { createMemorySaveStore } from '../core/save';
import { ReplayRecorder } from '../core/replay';
import { replayHeader } from '../ui/replaySession';
import { createStarterMetaState } from '../progression/progressionSchema';
import { MetaManager } from '../progression/meta';
import { saveMetaManager } from '../progression/metaSave';
import { CommandRegistry } from '../ui/debugCommands';
import { configureFx, getLiteFx } from '../render/fxMode';
import {
  difficultyIdSchema,
  selectedDifficulty,
  setDifficultyOverride,
  type DifficultyId,
} from '../world/difficulty';
import medals from '../data/modes/speedrun.json';
import { levelDefinitions } from '../world/levels';
import { ArenaNavigation } from '../world/arenaNavigation';
type Model = ReturnType<typeof modelSpeedruns>[number];
const thresholds: Record<string, { gold: number; bronze: number }> =
  medals.missions;

// botView udostępnia widoczne cele na nominalnej wysokości głowy.
// Dostęp do fizyki izolujemy tutaj, bez zmiany sceny ani stanu symulacji.
function observeTargets(scene: MissionScene, view: BotView) {
  const room = scene['room'];
  if (!room || !view.enemies.length) return;
  const { origin } = room['aim']();
  view.obstructed = (target) => room['projectiles'].wallBetween(origin, target);
  const heads = new Map<number, BotView['position']>();
  for (const box of room['hurtboxes'].values()) {
    if (!box.headshot) continue;
    const collider = room['world'].getCollider(box.colliderHandle);
    if (collider?.isEnabled()) heads.set(box.entity, collider.translation());
  }
  room['manager'].forEach((enemy) => {
    const head = heads.get(enemy.id);
    if (!head) return;
    const p = enemy.current.position;
    const index = view.enemies.findIndex(
      (e) =>
        e.x === p.x &&
        e.z === p.z &&
        e.y === p.y + (enemy.definition.body?.headY ?? 0),
    );
    // Pozycja z botView służy też do nawigacji przez encounterTargets.
    if (index >= 0) view.enemies[index] = { ...view.enemies[index]!, ...head };
  });
}

export async function runMission(
  model: Model,
  seed: string,
  assist: boolean,
  difficulty: DifficultyId = 'normal',
  limitS = tuning.bot.missionLimitS,
) {
  const definition = missionDefinitions.get(model.id)!;
  const store = createMemorySaveStore();
  const meta = createStarterMetaState();
  meta.campaign.completed = [...definition.requires];
  await saveMetaManager(store, new MetaManager(meta));
  const level = levelDefinitions.get(definition.level!)!;
  const requiresFight =
    level.gates.some((g) => g.after.kind === 'encounter') ||
    Object.values(level.objectiveAfter ?? {}).some(
      (g) => g.kind === 'encounter',
    ) ||
    level.encounters.some((e) => e.bossFor) ||
    !!level.chorusRelay ||
    !!level.chorusCore;
  const peaceful = assist && !requiresFight;
  if (assist && requiresFight) difficulty = 'easy';
  const params = new URLSearchParams({
    mission: model.id,
    seed,
    debug: '1',
    fx: 'lite',
    difficulty,
  });
  const previousLite = getLiteFx(),
    previousDifficulty = selectedDifficulty();
  configureFx(params);
  setDifficultyOverride(difficulty);
  const scene = new MissionScene({
    store,
    params,
    peaceful,
    loadModels: false,
    navigate() {},
  });
  try {
    const header = await replayHeader(store, 'mission', seed, params);
    header.bot = { peaceful };
    const recorder = new ReplayRecorder(header);
    let navigation: ArenaNavigation | undefined;
    const graph = {
      path: (from: BotView['position'], to: BotView['position']) => {
        navigation ??= new ArenaNavigation(
          level.arena
            ? { ...level, doors: [] }
            : {
                ...level,
                doors: [],
                blocks: level.blocks.map((b) =>
                  !b.walkable &&
                  !b.rotation &&
                  Math.abs(b.position.y + b.size.y / 2 - level.playerSpawn.y) <
                    tuning.player.capsuleRadius
                    ? { ...b, walkable: true }
                    : b,
                ),
                arena: {
                  points: [],
                  batchCellM: tuning.level.staticCellSizeM,
                  navigationCellM: tuning.elevator.navCellM,
                  navigationMaxRiseM: tuning.enemies.stepHeight,
                  navigationHeadroomM: tuning.player.capsuleHeight,
                  navigationClearanceM: tuning.player.capsuleRadius,
                },
              },
        );
        return navigation.path(
          { ...from, y: from.y - tuning.player.capsuleHeight / 2 },
          to,
        );
      },
    };
    const stops: BotStop[] = model.path.stops.slice(1).map((stop) => {
      const lift = level.elevators?.find(
        (l) => l.objectives?.code === stop.id || l.objectives?.ride === stop.id,
      );
      const shoot =
        level.chorusRelay?.objective === stop.id
          ? level.chorusRelay.position
          : level.chorusCore?.destroy === stop.id
            ? {
                ...level.chorusCore.position,
                y: tuning.missions.cisza.openHeightM,
              }
            : undefined;
      const objective = definition.objectives.find((o) => o.id === stop.id);
      const kind = objective?.kind;
      const radius =
        objective?.kind === 'sabotage' ? objective.blastRadiusM : undefined;
      const guardRadius =
        objective?.kind === 'defend' && objective.suppressPowers
          ? objective.radiusM - (3 * tuning.bot.floorProbeM) / 4
          : undefined;
      if (!lift)
        return {
          ...stop,
          kind,
          shoot,
          radius,
          guardRadius,
          waitForClock: definition.countdown?.completeOnExpiry === stop.id,
        };
      const ride = lift.objectives?.ride === stop.id;
      const inset = tuning.player.capsuleRadius + tuning.bot.goalM;
      return {
        ...stop,
        kind,
        ride: true,
        point: {
          x: ride
            ? lift.x
            : Math.max(
                lift.x - lift.width / 2 + inset,
                Math.min(lift.x + lift.width / 2 - inset, stop.point.x),
              ),
          y: stop.point.y,
          z: lift.z,
        },
      };
    });
    if (stops.some((s) => s.id.startsWith('schody-'))) {
      const safety = definition.objectives.filter(
        (o) =>
          o.kind === 'interact' &&
          o.disablesHazards?.length &&
          !o.unlockAfter.length,
      );
      stops.unshift(
        ...safety.map((o) => ({
          id: o.id,
          kind: o.kind,
          point: level.objectivePositions[o.id]!,
          shoot: undefined,
          radius: undefined,
        })),
      );
    }
    // Obejście końca przegrody, potem powrót na oś schodów przed krawędzią podestu.
    if (level.chorusRelay && level.sightScreenBlocks?.length) {
      const screen = level.blocks[level.sightScreenBlocks.at(-1)!]!;
      const margin = tuning.bot.waypointM + tuning.player.capsuleRadius;
      const z = screen.position.z + screen.size.z / 2 + margin;
      const x = screen.position.x;
      const index = stops.findIndex((s) => s.id === 'cp-przed-placem');
      if (index >= 0)
        stops.splice(
          index,
          0,
          ...[
            { x: x - margin, z },
            { x: x + margin, z },
            { x: x + margin, z: 0 },
          ].map((p, i) => ({
            id: 'podejście-' + i,
            point: { ...p, y: 0 },
          })),
        );
    }
    if (level.id === 'm15-kamienna') {
      const entrance = stops.find((s) => s.id === 'antresola')!;
      entrance.point = { x: -10, y: 5.5, z: -11.75 };
      const waypoints = (
        name: string,
        coordinates: [number, number][],
      ): BotStop[] =>
        coordinates.map(([x, z], i) => ({
          id: name + '-' + i,
          point: { x, z, y: 0 },
        }));
      stops.unshift(
        ...waypoints('schody-antresoli', [
          [-38, -8],
          [-38, -11.5],
          [-37, -11.5],
          [-27, -11.5],
        ]),
      );
      stops.splice(
        stops.findIndex((s) => s.id === 'lacznosc'),
        0,
        ...waypoints('przejście', [
          [-6, -11.5],
          [-6, 10],
          [-5, 9],
          [12, 10],
          [12, 15],
        ]),
      );
      // Powrót przez drzwi w ścianie peronu, po południowych schodach i po kładce nad torami.
      stops.splice(
        stops.findIndex((s) => s.id === 'szyb'),
        0,
        ...waypoints('powrót', [
          [12, 15],
          [12, 10],
          [-38, 10],
          [-38, 11.5],
          [-27, 11.5],
          [-6, 11.5],
          [-6, -11.5],
        ]),
      );
    }
    const bot = new MissionBot(
      stops,
      level.arena ||
        (!level.blocks.some(
          (b) =>
            b.walkable && (b.rotation?.y || (b.rotation?.x && b.rotation?.z)),
        ) &&
          (level.gates.length || level.escort || level.elevators?.length))
        ? graph
        : undefined,
      stops.some((stop) => stop.id.startsWith('schody-')) ||
        !!level.elevators?.length,
      !!level.arena || !!level.escort || !!level.floodFinale,
      level.gates.length
        ? (view, goal) => blockingEncounter(level, view, goal)
        : undefined,
      model.id,
      assist,
    );
    await scene.init(
      {
        bus: new EventBus(),
        commands: new CommandRegistry(),
        rng: new Rng(seed),
        tuning,
        debug: true,
        attemptStartedAt: header.startedAt,
        loop: new GameLoop({ step() {}, render() {} }),
      },
      new Scene(),
    );
    const floorLimit =
      Math.min(
        ...level.sections.map((s) => s.zone.position.y),
        level.playerSpawn.y,
      ) - tuning.bot.fallLimitM;
    let reason = 'limit czasu',
      success = false;
    let view = scene.query('botView') as BotView;
    const segments = [];
    let segment;
    for (let step = 1; step <= Math.ceil(limitS / SIM_DT); step++) {
      observeTargets(scene, view);
      const input = bot.next(view);
      if (!segment || segment.target !== bot.target) {
        segment = {
          target: bot.target,
          steps: 0,
          combatSteps: 0,
          progressSteps: 0,
          payloadSteps: {} as Record<string, number>,
          start: { ...view.position },
        };
        segments.push(segment);
      }
      segment.steps++;
      if (view.enemies.length) segment.combatSteps++;
      if (view.payload) {
        const status = view.payload.status;
        segment.payloadSteps[status] = (segment.payloadSteps[status] ?? 0) + 1;
      }
      const progress = view.progress?.[bot.target] ?? 0;
      recorder.capture(step, input, SIM_DT);
      scene.step(SIM_DT, input);
      if (step % Math.round(tuning.replay.checksumEveryS / SIM_DT) === 0)
        recorder.file.checksums.push({
          step,
          value: scene.query('replayChecksum') as number,
        });
      if (step % 60 === 0)
        await new Promise<void>((resolve) => setImmediate(resolve));
      view = scene.query('botView') as BotView;
      if ((view.progress?.[bot.target] ?? 0) > progress)
        segment.progressSteps++;
      if (view.state === 'settling')
        await new Promise<void>((resolve) => setImmediate(resolve));
      if (scene.query('screen') === 'summary') {
        success = true;
        reason = '';
        break;
      }
      if (view.state !== 'playing') {
        reason =
          view.failure ??
          (view.failureObjective
            ? 'niezaliczony cel ' + view.failureObjective
            : undefined) ??
          (view.state === 'respawning' && view.hp <= 0
            ? 'śmierć gracza'
            : view.state);
        break;
      }
      if (view.position.y < floorLimit) {
        reason = 'wypadnięcie poniżej poziomu';
        break;
      }
      if (bot.stuck) {
        reason =
          'utknięcie' +
          (view.encounters?.length
            ? ' podczas ' + view.encounters.join(', ')
            : ' bez aktywnego spotkania');
        break;
      }
    }
    const file = recorder.file;
    const checksum = scene.query('replayChecksum') as number;
    if (file.checksums.at(-1)?.step !== file.steps)
      file.checksums.push({ step: file.steps, value: checksum });
    return {
      success,
      reason,
      position: view.position,
      target: bot.target,
      time: file.steps * SIM_DT,
      checksum,
      segments,
      file,
    };
  } finally {
    scene.dispose();
    configureFx(new URLSearchParams(previousLite ? 'debug=1&fx=lite' : ''));
    setDifficultyOverride(previousDifficulty);
  }
}
export async function runSuite(options: {
  all?: boolean;
  mission?: string;
  smoke?: boolean;
  assist?: boolean;
  seed: string;
  difficulty: string;
}) {
  const difficulty = difficultyIdSchema.parse(options.difficulty);
  const models = modelSpeedruns();
  const selected = options.smoke
    ? [...models].sort((a, b) => a.model - b.model).slice(0, 4)
    : options.mission
      ? models.filter((m) => m.id === options.mission)
      : models;
  if (!selected.length) throw Error('Nieznana misja ' + options.mission);
  const assist = !!(options.assist || options.smoke);
  const modeDir = (assisted: boolean) =>
    'bot-replays/' +
    (assisted ? 'assist' : 'normal') +
    (difficulty === 'normal' ? '' : '/' + difficulty);
  const dir = modeDir(assist);
  await mkdir(dir, { recursive: true });
  let passed = 0;
  const rows: (MissionResult &
    Omit<Awaited<ReturnType<typeof runMission>>, 'file'>)[] = [];
  for (const model of selected) {
    const result = await runMission(model, options.seed, assist, difficulty);
    const { file, ...summary } = result;
    let replay = '';
    if (!result.success) {
      replay =
        dir +
        '/' +
        model.id +
        '-' +
        encodeURIComponent(options.seed) +
        '.neoreplay.json';
      await writeFile(replay, JSON.stringify(file));
    } else passed++;
    const row = {
      ...summary,
      id: model.id,
      model: model.model,
      routeS: model.routeS,
      timerS: model.timerS,
      combatS: model.combatS,
      ...thresholds[model.id]!,
      replay,
    };
    console.log(JSON.stringify(row));
    rows.push(row);
  }
  if (options.all) {
    const suffix =
      '-' + difficulty + '-' + encodeURIComponent(options.seed) + '.json';
    await writeFile(dir + '/results' + suffix, JSON.stringify(rows, null, 2));
    const counterpart = modeDir(!assist) + '/results' + suffix;
    let other: typeof rows = [];
    try {
      other = JSON.parse(await readFile(counterpart, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    if (difficulty === 'normal' && options.seed === 'r24') {
      // Plik kalibracyjny zawiera tylko pomiar. Progi i model mogą zmienić się po tej serii.
      const observed = (list: typeof rows) =>
        list.map(
          ({
            id,
            success,
            reason,
            position,
            target,
            time,
            replay,
            checksum,
            segments,
          }) => ({
            id,
            success,
            reason,
            position,
            target,
            time,
            replay,
            checksum,
            segments,
          }),
        );
      await writeFile(
        'docs/bot-misje.json',
        await format(
          JSON.stringify({
            seed: options.seed,
            difficulty,
            stepS: SIM_DT,
            normal: observed(assist ? other : rows),
            assist: observed(assist ? rows : other),
          }),
          { parser: 'json' },
        ),
      );
    }
    await writeFile(
      'docs/bot-misje.md',
      await format(
        renderReport(
          assist ? other : rows,
          assist ? rows : other,
          options.seed,
          difficulty,
        ),
        { parser: 'markdown' },
      ),
    );
  }
  console.log(passed + '/' + selected.length);
  return passed === selected.length;
}
