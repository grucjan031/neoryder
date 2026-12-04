import { tuning } from '../core/tuning';
import player from '../data/scenes/roomPlayer.json';
import { missionCatalog } from '../world/missionCatalog';
import { levelDefinitions } from '../world/levels';
import type { LevelDefinition } from '../world/levelSchema';
import { ArenaNavigation } from '../world/arenaNavigation';
import { analyzeAct } from './missionBalance';
import { runBalance } from './simulator';

type Point = { x: number; y: number; z: number };
const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const rules = tuning.speedrunModel;

export function sustainedSpeed() {
  const p = tuning.player;
  const sprint = player.maxStamina / p.sprintStaminaPerS;
  const recovery =
    p.staminaRegenDelayS + player.maxStamina / player.staminaRegen;
  const average =
    (sprint * p.sprintSpeed + recovery * p.walkSpeed) / (sprint + recovery);
  const dashCycle = Math.max(
    p.dashCooldownS,
    p.dashDurationS,
    p.staminaRegenDelayS + p.dashStaminaCost / player.staminaRegen,
  );
  return Math.max(
    average,
    p.walkSpeed + (p.dashDistance - p.walkSpeed * p.dashDurationS) / dashCycle,
  );
}

export function missionRoute(
  level: LevelDefinition,
  ids: string[],
  walk: (a: Point, b: Point) => number,
) {
  const stops = ids.map((id) => ({ id, point: level.objectivePositions[id]! }));
  stops.unshift({ id: 'start', point: level.playerSpawn });
  const markers = level.checkpoints
    .filter((c) => c.zone && !c.onSignal && !c.uplinkCheckpoint)
    .map((c) => ({
      id: c.id,
      point: c.position,
      after: c.after?.kind === 'objective' ? c.after.id : undefined,
    }));
  for (const { id, zone } of level.radioZones ?? [])
    markers.push({ id, point: zone.position, after: undefined });
  // Centrala między ramionami M17 jest zapisana jako punkt powrotu po każdej podstacji.
  for (const c of level.checkpoints.filter((c) =>
    c.onSignal?.startsWith('group:'),
  )) {
    const index = Number(c.onSignal!.split(':')[2]);
    const after = ids[index - 1]!;
    stops.splice(stops.findIndex((s) => s.id === after) + 1, 0, {
      id: c.id,
      point: c.position,
    });
  }
  for (const { id, point, after } of markers) {
    if (stops.some((s) => distance(s.point, point) === 0)) continue;
    let best = -1,
      extra = Infinity;
    for (
      let i = Math.max(
        0,
        stops.findIndex((s) => s.id === after),
      );
      i < stops.length - 1;
      i++
    ) {
      const a = stops[i]!.point,
        b = stops[i + 1]!.point;
      const cost = distance(a, point) + distance(point, b) - distance(a, b);
      if (cost < extra) {
        best = i;
        extra = cost;
      }
    }
    if (best >= 0) stops.splice(best + 1, 0, { id: 'cp-' + id, point });
  }
  // W Śluzie pozycja grodzi jest na pomoście. Dojście do niej po dnie komory nie uruchamia interakcji.
  if (level.id === 'm12-sluza') {
    const sediment = level.hazards?.find((h) => h.id === 'osad');
    if (sediment?.kind === 'flood') {
      const bridge = level.blocks.find(
        (b) =>
          b.walkable &&
          b.material === 'steel_grating' &&
          b.position.x > sediment.position.x - sediment.size.x / 2 &&
          b.position.x < sediment.position.x + sediment.size.x / 2 &&
          b.size.x > sediment.size.z,
      );
      if (bridge) {
        const steps = level.blocks.filter(
          (b) =>
            b.walkable &&
            b.material === bridge.material &&
            b.position.z === bridge.position.z &&
            b.position.y > 0 &&
            b.position.y < bridge.position.y,
        );
        const low = steps.filter(
          (b) => b.position.y === Math.min(...steps.map((s) => s.position.y)),
        );
        const ends = [
          low.filter((b) => b.position.x < bridge.position.x).at(-1),
          low.find((b) => b.position.x > bridge.position.x),
        ];
        const i = stops.findIndex((s) => s.id === 'cp-przed-b');
        if (i >= 0)
          stops.splice(
            i,
            0,
            ...ends.flatMap((b, j) =>
              b ? [{ id: 'osad-' + j, point: b.position }] : [],
            ),
          );
      }
    }
    for (const [sectionId, goal] of [
      ['komora-a', 'grodz-1'],
      ['komora-b', 'grodz-2'],
    ] as const) {
      const zone = level.sections.find((s) => s.id === sectionId)!.zone;
      if (zone.kind !== 'box')
        throw new Error('Brak komory pomostu: ' + sectionId);
      const plates = level.blocks.filter(
        (b) =>
          b.material === 'steel_grating' &&
          b.position.y > 0 &&
          Math.abs(b.position.x - zone.position.x) < zone.size.x / 2,
      );
      const stair = plates.reduce((low, b) =>
        b.position.y < low.position.y ? b : low,
      );
      const cross = plates.find(
        (b) =>
          b.size.z > b.size.x &&
          b.size.z >=
            Math.abs(stair.position.z - level.objectivePositions[goal]!.z) &&
          b.size.x > stair.size.x &&
          b.position.z === 0,
      );
      const anchors = [
        {
          id: 'schody-' + sectionId,
          point: {
            x: stair.position.x - stair.size.x / 2,
            y: stair.position.y - stair.size.y / 2,
            z: stair.position.z,
          },
        },
      ];
      if (cross) {
        const floor = cross.position.y + cross.size.y / 2;
        const radio = stops.findIndex((s) => s.id === 'cp-obudowa');
        if (radio >= 0) stops.splice(radio, 1);
        for (const [id, z] of [
          ['wejście-kładka', stair.position.z],
          ['cp-obudowa', cross.position.z],
          ['zejście-kładka', level.objectivePositions[goal]!.z],
        ] as const) {
          anchors.push({ id, point: { x: cross.position.x, y: floor, z } });
        }
      }
      stops.splice(
        stops.findIndex((s) => s.id === goal),
        0,
        ...anchors,
      );
    }
  }
  let meters = 0,
    liftS = 0;
  for (const [i, stop] of stops.slice(1).entries()) {
    const start = stops[i]!.point;
    const lift = level.elevators?.find((l) => l.objectives?.ride === stop.id);
    if (!lift) {
      meters += walk(start, stop.point);
      continue;
    }
    const height = lift.stops.at(-1)!.y - lift.stops[0]!.y;
    const speed = lift.speedMS ?? tuning.elevator.elevatorSpeedMps;
    const p = tuning.missions.pion;
    liftS += lift.brakeSnap
      ? (height * p.snapProgress +
          (height * (1 - p.snapProgress) + p.dropM) / p.heldSpeed) /
          speed +
        p.dropS +
        p.pauseS
      : height / speed;
    meters +=
      Math.hypot(start.x - lift.x, start.z - lift.z) +
      Math.hypot(stop.point.x - lift.x, stop.point.z - lift.z);
  }
  if (
    !markers.some((m) => m.id !== 'start') &&
    !level.checkpoints.some((c) => c.onSignal)
  )
    meters *= rules.routeFactor;
  return { stops, meters, liftS };
}

export function modelSpeedruns(
  botTimes: ReadonlyMap<string, number> = new Map(),
) {
  const balance = runBalance();
  return analyzeAct(balance).map((act) => {
    const mission = missionCatalog.get(act.id)!;
    const level = levelDefinitions.get(mission.level!)!;
    const goals = level.objectiveOrder
      .map((id) => mission.objectives.find((o) => o.id === id)!)
      .filter((o) => !('optional' in o && o.optional));
    const ids = goals.map((o) => o.id);
    for (const [i, o] of goals.entries())
      if (
        'unlockAfter' in o &&
        o.unlockAfter?.some((id) => !ids.slice(0, i).includes(id))
      )
        throw new Error('Kolejność celów: ' + act.id + '/' + o.id);
    const notes: string[] = [],
      timers: { id: string; seconds: number }[] = [];
    const navigation =
      level.escort &&
      new ArenaNavigation(
        {
          ...level,
          doors: [],
          blocks: [
            ...level.blocks,
            ...level.gates
              .filter(
                (g) =>
                  g.after.kind === 'objective' && !ids.includes(g.after.id),
              )
              .map((g) => g.block),
          ],
          arena: {
            points: [],
            batchCellM: tuning.level.staticCellSizeM,
            navigationCellM: tuning.elevator.navCellM,
            navigationMaxRiseM: tuning.enemies.stepHeight,
            navigationHeadroomM: tuning.player.capsuleHeight,
            navigationClearanceM: tuning.player.capsuleRadius,
          },
        },
        tuning,
      );
    const walk = (a: Point, b: Point) => {
      if (!navigation || distance(a, b) === 0) return distance(a, b);
      const points = navigation.path(a, b);
      if (!points.length) {
        const meters = distance(a, b) * rules.routeFactor;
        notes.push(
          `Graf nie łączy punktów (${a.x}, ${a.z}) → (${b.x}, ${b.z}): obejście ×${rules.routeFactor}, ${meters.toFixed(1)} m.`,
        );
        return meters;
      }
      return points.reduce(
        (sum, p, i) => sum + distance(i ? points[i - 1]! : a, p),
        0,
      );
    };
    const path = missionRoute(level, ids, walk);
    for (const o of goals) {
      let seconds = 'holdS' in o ? o.holdS : 0;
      if (level.chorusRelay?.objective === o.id) seconds = 0; // Trafienie przekaźnika wywołuje done().
      if (o.kind === 'uplink')
        seconds += o.durationS / Math.max(...tuning.missions.uplink.rates);
      if (o.kind === 'defend') seconds += o.durationS;
      if (o.kind === 'shutdown') seconds += o.stabilizeS;
      if (o.kind === 'sabotage') seconds += o.fuseS;
      if (mission.countdown?.completeOnExpiry === o.id)
        seconds += mission.countdown.limitS;
      if (seconds) timers.push({ id: o.id, seconds });
    }
    if (level.floodFinale)
      timers.push({ id: 'zalanie', seconds: tuning.missions.flood.riseS });
    let sharedMeters = 0,
      escortWalkS = 0;
    for (const escort of act.escorts) {
      timers.push({ id: escort.id, seconds: escort.travelS });
      notes.push(
        `Przejazd wagonu: ${escort.length} m przy ${escort.speed} m/s; gracz musi pozostać w promieniu ${tuning.prototypes.payload.pushRadiusM} m.`,
      );
      sharedMeters += escort.length;
    }
    if (level.escort) {
      const npc = level.escort;
      const points = [npc.start, npc.station];
      const exit = goals.find((o) => o.kind === 'exit' && o.withEscort);
      if (exit) points.push(level.objectivePositions[exit.id]!);
      const length = points
        .slice(1)
        .reduce((sum, p, i) => sum + walk(points[i]!, p), 0);
      // EscortNpc dogania prowadzącego biegiem; marsz odbywa się równolegle z ruchem gracza.
      escortWalkS = length / tuning.prototypes.escort.catchUpSpeedMps;
      notes.push(
        `Dogonienie prowadzącego: ${length.toFixed(1)} m przy ${tuning.prototypes.escort.catchUpSpeedMps} m/s. Wyjścia grodzi służą do awaryjnego przestawienia NPC.`,
      );
      sharedMeters += length;
    }
    if (sharedMeters)
      notes.push(`Wspólny odcinek eskorty: ${sharedMeters.toFixed(1)} m.`);
    const needed = new Set<string>();
    // Obie grodzie M05 mają opisane w danych radia boczne przejścia.
    const bypass =
      mission.id === 'm05-adiutant' ? ['grodz-estakada', 'grodz-suwnice'] : [];
    const requireEncounter = (id: string) => {
      if (needed.has(id)) return;
      needed.add(id);
      const prev = level.encounters.find((e) => e.id === id)?.after;
      if (prev?.kind === 'encounter') requireEncounter(prev.id);
    };
    for (const gate of level.gates)
      if (gate.after.kind === 'encounter' && !bypass.includes(gate.id))
        requireEncounter(gate.after.id);
    if (bypass.length)
      notes.push('Dwie boczne trasy nad/pod grodzią: 0 s za straż i tarcze.');
    for (const id of ids) {
      const dep = level.objectiveAfter?.[id];
      if (dep?.kind === 'encounter') requireEncounter(dep.id);
    }
    for (const e of level.encounters)
      if (e.bossFor && ids.includes(e.bossFor)) requireEncounter(e.id);
    if (level.payload) {
      for (const e of level.encounters) if (e.saboteurs) requireEncounter(e.id);
      notes.push(
        `Wagon stoi przy wrogu w promieniu ${tuning.prototypes.payload.contestRadiusM} m. Model przewiduje usunięcie fal sabotażystów. Odjazd z postojów zależy od celów: ${level.payload.stops.map((s) => s.unlockAfter).join(', ')}.`,
      );
    }
    const fights = act.rows
      .filter((e) => needed.has(e.id))
      .map((e) => {
        const boss = level.encounters.find((row) => row.id === e.id)?.bossFor;
        const goal = goals.find((o) => o.id === boss);
        let seconds = Math.min(...e.clearTimes);
        if (goal?.kind === 'subdue') {
          seconds *= 1 - goal.hpFraction;
          notes.push(
            `Pojmanie przy ${goal.hpFraction * 100}% HP, liniowa część TTK.`,
          );
        }
        if (goal?.kind === 'killBoss' && goal.timeoutS)
          seconds = Math.min(seconds, goal.timeoutS);
        return { id: e.id, seconds };
      });
    if (level.chorusCore || level.chorusRelay) {
      const weapon = balance.attacks.find((a) => a.id === 'blaster')!;
      const dps =
        weapon.bossResults.reduce((sum, r) => sum + r.dps, 0) /
        weapon.bossResults.length;
      const hp = level.chorusCore
        ? tuning.missions.cisza.coreHp
        : tuning.missions.chorus.relayHp;
      const target = level.chorusCore ? 'rdzeń' : 'przekaźnik';
      fights.push({ id: target, seconds: hp / dps });
      notes.push(
        `Obiekt neutralny (${target}): ${hp} HP / ${dps.toFixed(1)} DPS blastera na bossach.`,
      );
    }
    const metersPerSecond = sustainedSpeed() / rules.liveRouteFactor;
    let concurrentMeters = 0;
    for (const goal of goals) {
      const index = path.stops.findIndex((s) => s.id === goal.id);
      const next = path.stops[index + 1];
      if (index < 0 || !next) continue;
      const leg = distance(path.stops[index]!.point, next.point);
      // Po uzbrojeniu zapalnik odlicza również poza celem. Obrońca może
      // podejść do krawędzi strefy w kierunku wyjścia w czasie obrony.
      if (goal.kind === 'sabotage')
        concurrentMeters += Math.min(leg, goal.fuseS * metersPerSecond);
      if (
        goal.kind === 'defend' &&
        !goal.withEscort &&
        next.id === goals.at(-1)?.id
      )
        concurrentMeters += Math.min(
          leg,
          goal.radiusM,
          goal.durationS * metersPerSecond,
        );
    }
    if (concurrentMeters)
      notes.push(
        `Ruch podczas odliczania obejmuje ${concurrentMeters.toFixed(1)} m kolejnych odcinków.`,
      );
    const routeS =
      Math.max(0, path.meters - sharedMeters - concurrentMeters) /
        metersPerSecond +
      path.liftS +
      escortWalkS;
    if (path.liftS)
      notes.push(`Windy ${path.liftS.toFixed(1)} s z zerwaniem hamulca.`);
    const timerS = timers.reduce((n, t) => n + t.seconds, 0),
      combatS = fights.reduce((n, t) => n + t.seconds, 0);
    const model = routeS + timerS + combatS;
    const ceil = (s: number) => Math.ceil(s / rules.roundS) * rules.roundS;
    const bot = botTimes.get(act.id);
    const basis = Math.min(model, bot ?? Infinity);
    const gold = Math.max(timerS, basis * rules.gold);
    const standardBronze = ceil(gold * rules.bronze);
    const bronzeRaised = bot !== undefined && standardBronze < bot;
    const covered = new Set(
      level.encounters
        .filter((e) => {
          const owner =
            e.repeatUntil ??
            e.reinforcementFor?.split(':')[0] ??
            e.untilObjective;
          if (e.id === level.chorusCore?.turrets) return false;
          return (
            goals.some(
              (o) =>
                o.id === owner &&
                ['defend', 'shutdown', 'uplink'].includes(o.kind),
            ) ||
            (!!owner && owner === mission.countdown?.completeOnExpiry)
          );
        })
        .map((e) => e.id),
    );
    return {
      id: act.id,
      model,
      basis,
      bot,
      bronzeRaised,
      routeS,
      timerS,
      combatS,
      path,
      timers,
      fights,
      notes,
      optional: act.rows
        .filter((e) => !needed.has(e.id) && !covered.has(e.id))
        .map((e) => e.id),
      covered: [...covered].filter((id) => !needed.has(id)),
      medals: {
        gold: ceil(gold),
        silver: ceil(gold * rules.silver),
        bronze: bronzeRaised ? ceil(bot * rules.gold) : standardBronze,
      },
    };
  });
}
