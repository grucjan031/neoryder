import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { format } from 'prettier';
import { renderReport, type MissionResult } from './report';
import { Scene } from 'three';
import { MissionScene } from '../scenes/mission';
import { missionDefinitions } from '../world/missions';
import { blockingEncounter } from './gateNavigation';
import { MissionBot, type BotView } from './missionBot';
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
export async function runMission(
  model: Model,
  seed: string,
  assist: boolean,
  difficulty: DifficultyId = 'normal',
  limitS = thresholds[model.id]!.gold * tuning.bot.timeoutGold,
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
    const stops = model.path.stops.slice(1).map((stop) => {
      const lift = level.elevators?.find(
        (l) => l.objectives?.code === stop.id || l.objectives?.ride === stop.id,
      );
      const shoot =
        level.chorusRelay?.objective === stop.id
          ? level.chorusRelay.position
          : level.chorusCore?.destroy === stop.id
            ? level.chorusCore.position
            : undefined;
      const objective = definition.objectives.find((o) => o.id === stop.id);
      const kind = objective?.kind;
      const radius =
        objective?.kind === 'sabotage' ? objective.blastRadiusM : undefined;
      if (!lift) return { ...stop, kind, shoot, radius };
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
    for (let step = 1; step <= Math.ceil(limitS / SIM_DT); step++) {
      const input = bot.next(view);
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
  const rows = [];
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
    let other: MissionResult[] = [];
    try {
      other = JSON.parse(await readFile(counterpart, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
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
