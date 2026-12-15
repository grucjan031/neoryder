import { tuning } from '../core/tuning';
import { missionCurve as curve } from '../data/balance/missionCurveSchema';
import player from '../data/scenes/roomPlayer.json';
import blaster from '../data/weapons/blaster.json';
import chain from '../data/powers/chain.json';
import type { EnemyDefinition } from '../enemies/enemySchema';
import { loadoutDefinitions } from '../progression/loadout';
import { insideLevelZone } from '../world/levelRuntime';
import { levelDefinitions, levelWaves } from '../world/levels';
import { missionCatalog } from '../world/missionCatalog';
import { RailPayload } from '../world/railPayload';
import type { WavesDefinition } from '../world/waves';
import { enemyDefinitions, PACK_SIZE, runBalance } from './simulator';
import type { BalanceResult } from './simulator';

export const reportSettings = { approachS: 1.5, accuracy: 0.35 };
export const severity = (percent: number) =>
  percent > 100 ? 'zabójcze' : percent > 60 ? 'ciężkie' : '—';
export const lowReserve = (percent: number) => percent < 25;
export const trend = (before: number, after: number) =>
  after > 2 * before ? 'skok' : after < before ? 'spadek' : '';

export function attackDps(e: EnemyDefinition): number {
  if (e.boss) {
    const phases = e.boss.phases;
    return phases.reduce((sum, phase, i) => {
      const weight = phase.hpThreshold - (phases[i + 1]?.hpThreshold ?? 0);
      let seconds = 0;
      let damage = 0;
      for (const pattern of phase.patterns) {
        seconds += pattern.telegraphS + pattern.recoveryS + pattern.cooldownS;
        damage +=
          pattern.damage *
          (pattern.kind === 'fan' ? pattern.projectileCount : 1);
      }
      return sum + (weight * damage) / seconds;
    }, 0);
  }
  if (e.hack) return e.damage / (e.hack.hackTelegraphS + e.hack.hackCooldownS);
  if (e.projectileDamage !== undefined) {
    const count = e.burstCount!;
    return (
      (e.projectileDamage * count) /
      (e.aimTelegraphS! + (count - 1) * e.burstIntervalS! + e.cooldownS)
    );
  }
  return (
    e.damage /
    (e.telegraphS + e.swingActiveS + Math.max(e.cooldownS, e.recoveryS))
  );
}

const mean = (values: number[]) =>
  values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : 0;

interface EncounterRules {
  rateScale?: (enemy: string) => number;
  suppressed?: boolean;
}

function fallbackTtk(
  balance: BalanceResult,
  enemy: string,
  pack: boolean,
  blade: number,
) {
  const loadout = loadoutDefinitions.get('resonance')!;
  const boss = balance.bosses.some((e) => e.id === enemy);
  const index = (boss ? balance.bosses : balance.enemies).findIndex(
    (e) => e.id === enemy,
  );
  const key = boss ? 'bossResults' : pack ? 'packResults' : 'results';
  return Math.min(
    blade,
    ...loadout.weapons.map(
      (id) => balance.attacks.find((a) => a.id === id)![key][index]!.ttkS,
    ),
  );
}

export function measureWave(
  wave: WavesDefinition,
  levelLimit: number,
  balance: BalanceResult,
  settings = reportSettings,
  rules: EncounterRules = {},
) {
  const limit = Math.min(wave.maxAlive, levelLimit, tuning.level.maxAlive);
  const times = [0, 0, 0];
  const damage = [0, 0, 0];
  let health = 0;
  let peak = 0;
  let peakDps = 0;
  let priority = '';
  let highestDps = -1;
  const composition = wave.waves.map(({ groups }) => {
    const rates: number[] = [];
    const duration = [0, 0, 0];
    const counts = new Map<string, number>();
    for (const { enemy, count } of groups)
      counts.set(enemy, (counts.get(enemy) ?? 0) + count);
    for (const [enemy, count] of counts) {
      const e = enemyDefinitions.get(enemy)!;
      health += count * e.maxHealth;
      const rate =
        attackDps(e) * settings.accuracy * (rules.rateScale?.(enemy) ?? 1);
      if (rate > highestDps) {
        highestDps = rate;
        priority = enemy;
      }
      rates.push(...Array<number>(count).fill(rate));
      const single = [...balance.singlePaths, ...balance.bossPaths].find(
        (row) => row.enemy === enemy,
      )!.ttkS;
      const pack = balance.paths.find((row) => row.enemy === enemy)?.ttkS;
      for (const [i, singleTime] of single.entries()) {
        const fallback = i === 1 && rules.suppressed;
        const first = fallback
          ? fallbackTtk(balance, enemy, false, single[0]!)
          : singleTime;
        const packTime =
          pack &&
          (fallback ? fallbackTtk(balance, enemy, true, pack[0]!) : pack[i]!);
        const next =
          packTime !== undefined ? (packTime - first) / (PACK_SIZE - 1) : first;
        duration[i]! += first + (count - 1) * next + count * settings.approachS;
      }
    }
    const concurrent = rates.sort((a, b) => b - a).slice(0, limit);
    const dps = concurrent.reduce((sum, rate) => sum + rate, 0);
    peak = Math.max(peak, concurrent.length);
    peakDps = Math.max(peakDps, dps);
    duration.forEach((seconds, i) => {
      times[i]! += seconds;
      damage[i]! += dps * seconds;
    });
    return [...counts].map(([id, n]) => `${id} ×${n}`).join(', ');
  });
  const pressure = damage.map((hp) => (100 * hp) / player.maxHealth);
  return {
    health,
    peak,
    peakDps,
    priority,
    composition,
    times,
    pressure,
    limit,
    seconds: mean(times),
    percent: mean(pressure),
  };
}

export function analyzeAct(
  balance = runBalance(),
  settings = reportSettings,
  selection?: ReadonlySet<string>,
) {
  return [...missionCatalog.values()]
    .filter((m) => m.kind !== 'side' && (!selection || selection.has(m.id)))
    .sort((a, b) => a.number - b.number)
    .map((m) => {
      const level = levelDefinitions.get(m.level!)!;
      const rows = level.encounters
        .map((e) => {
          const origin =
            e.deployment?.sniper &&
            e.after?.kind === 'objective' &&
            level.elevators?.some((c) => c.open)
              ? level.objectivePositions[e.after.id]!
              : e.after?.kind === 'alarm'
                ? { ...e.spawnPoints[0]!, y: e.zone.position.y }
                : e.zone.position;
          let section = level.sections.findIndex((s) =>
            insideLevelZone(origin, s.zone),
          );
          // Strefa alarmu może obejmować dwa piętra. Oddział wchodzi na piętrze swojego spawnu.
          if (section < 0 && e.after?.kind === 'alarm')
            section = level.sections.findIndex((s) =>
              insideLevelZone(
                {
                  ...e.spawnPoints[0]!,
                  y: e.spawnPoints[0]!.y ?? e.zone.position.y,
                },
                s.zone,
              ),
            );
          if (section < 0 && e.stealth?.patrols?.length) {
            const route = e.stealth.patrols.flatMap((patrol) => patrol.points);
            section = level.sections.findIndex((s) =>
              route.every((point) => insideLevelZone(point, s.zone)),
            );
          }
          if (section < 0)
            throw new Error(`Starcie poza sekcjami: ${m.id}/${e.id}`);
          const key = e.reinforcementFor;
          const [objectiveId, index] = key?.split(':') ?? [];
          const objective = m.objectives.find((o) => o.id === objectiveId);
          const threshold =
            objective?.kind === 'defend' ||
            objective?.kind === 'shutdown' ||
            objective?.kind === 'uplink'
              ? objective.waves?.[Number(index)]?.atProgress
              : undefined;
          const alarm =
            e.after?.kind === 'alarm'
              ? [e.after.id, ...(e.after.anyOf ?? [])].join(' lub ')
              : undefined;
          const trigger = e.liftSpawn
            ? 'winda ' + e.liftSpawn.id + ' przy ' + e.liftSpawn.percent + '%'
            : threshold !== undefined
              ? `${key} przy ${threshold.toLocaleString('pl-PL', { style: 'percent', maximumFractionDigits: 3 }).replace(/\s/g, '')}${alarm ? ' po alarmie (' + alarm + ')' : ''}`
              : objective?.kind === 'sabotage'
                ? `wybuch ${objective.id}`
                : e.after
                  ? e.after.kind === 'alarm'
                    ? `po alarmie (${alarm})`
                    : `strefa po ${e.after.id}`
                  : 'strefa';
          const wave = levelWaves.get(e.wave)!;
          const limit = level.maxAlive ?? tuning.level.maxAlive;
          const end = m.objectives.find(
            (o) => o.id === (e.repeatUntil ?? e.untilObjective),
          );
          const suppressed = !!(
            (e.repeatUntil && end?.suppressPowers) ||
            objective?.suppressPowers
          );
          const chorus = e.chorus;
          const duty = chorus
            ? (chorus.windowS ?? tuning.missions.chorus.windowS) /
              (chorus.periodS ?? tuning.missions.chorus.periodS)
            : 1;
          const members = chorus?.members ?? [
            'assaulter',
            'shielder',
            'gunner',
            'executor',
          ];
          const rules = {
            suppressed,
            rateScale: (id: string) =>
              id === 'hacker' && e.hackerTarget
                ? 0
                : members.includes(id)
                  ? duty
                  : 1,
          };
          const measure = (w: WavesDefinition) =>
            measureWave(w, limit, balance, settings, rules);
          const measured = measure(wave);
          const ungated = chorus
            ? measureWave(wave, limit, balance, settings, {
                ...rules,
                rateScale: (id) => (id === 'hacker' && e.hackerTarget ? 0 : 1),
              }).percent
            : measured.percent;
          const clearTimes = measured.times.slice();
          const unrestrictedPowerS = suppressed
            ? measureWave(wave, limit, balance, settings).times[1]
            : undefined;
          const clock = m.countdown;
          const defenseS =
            e.repeatUntil && clock?.completeOnExpiry === e.repeatUntil
              ? clock.limitS
              : end?.kind === 'defend'
                ? end.durationS
                : undefined;
          if (e.repeatUntil && defenseS === undefined)
            throw new Error(`Brak czasu obrony: ${m.id}/${e.id}`);
          let shorter: { duration: number; percent: number } | undefined;
          if (defenseS !== undefined && (e.repeatUntil || !level.chorusCore)) {
            // Ekspozycja w oknie przetrwania: po pierwszych grupach pozostały czas zajmuje ostatni skład.
            const turns = wave.waves.map((turn) =>
              measure({ ...wave, waves: [turn] }),
            );
            const exposureAt = (seconds: number) =>
              clearTimes.map((_, path) => {
                let remaining = Math.max(0, seconds - wave.firstBreakS);
                let pressure = 0;
                for (const [index, turn] of turns.entries()) {
                  const duration = turn.times[path]!;
                  const exposure =
                    e.repeatUntil && index === turns.length - 1
                      ? remaining
                      : Math.min(remaining, duration);
                  pressure += (turn.pressure[path]! * exposure) / duration;
                  remaining -= exposure;
                }
                return pressure;
              });
            measured.pressure = exposureAt(defenseS);
            if (e.repeatUntil) {
              const duration = Math.round(defenseS * 0.8);
              shorter = { duration, percent: mean(exposureAt(duration)) };
            }
            measured.times = measured.times.map((t) =>
              e.repeatUntil ? defenseS : Math.min(t, defenseS),
            );
          }
          // Desant może przeżyć transfer. Pozostałą część składu zwalczamy już po wyłączeniu Chóru.
          const overlapS =
            objective?.kind === 'defend' &&
            suppressed &&
            threshold !== undefined
              ? objective.durationS * (1 - threshold)
              : undefined;
          if (overlapS !== undefined) {
            const after = measureWave(wave, limit, balance, settings);
            measured.times = clearTimes.map(
              (t, i) =>
                Math.min(t, overlapS) +
                Math.max(0, 1 - overlapS / t) * after.times[i]!,
            );
            measured.pressure = clearTimes.map(
              (t, i) =>
                Math.min(1, overlapS / t) * measured.pressure[i]! +
                Math.max(0, 1 - overlapS / t) * after.pressure[i]!,
            );
          }
          measured.seconds = mean(measured.times);
          measured.percent = mean(measured.pressure);
          return {
            duty,
            clearTimes,
            defenseS,
            overlapS,
            suppressed,
            unrestrictedPowerS,
            shorter,
            ungated,
            id: e.id,
            wave: e.wave,
            section,
            sectionId: level.sections[section]!.id,
            trigger,
            waveLimit: wave.maxAlive,
            ...measured,
          };
        })
        .sort((a, b) => a.section - b.section);
      const escorts = m.objectives
        .filter((o) => o.kind === 'escortPayload')
        .map((o) => {
          const data = level.payload!;
          const params = tuning.prototypes.payload;
          const route = new RailPayload(data.route, [], params, {
            reinforce: () => {},
          });
          let attackers = 0;
          let targetedDps = 0;
          let damage = 0;
          for (const encounter of level.encounters) {
            const count = encounter.saboteurs ?? 0;
            if (!count) continue;
            for (const turn of levelWaves.get(encounter.wave)!.waves) {
              const pool = turn.groups.flatMap((g) =>
                Array<string>(g.count).fill(g.enemy),
              );
              // Pierwsze N spawnów po tasowaniu. Każdy członek puli ma równe
              // szanse na każdą pozycję w kolejce likwidacji sabotażystów.
              const ttk = pool.map(
                (enemy) =>
                  settings.approachS +
                  mean(
                    [...balance.singlePaths, ...balance.bossPaths].find(
                      (r) => r.enemy === enemy,
                    )!.ttkS,
                  ),
              );
              const rates = pool.map(
                (enemy) =>
                  attackDps(enemyDefinitions.get(enemy)!) *
                  tuning.missions.payloadEnemyDamageScale,
              );
              targetedDps = Math.max(targetedDps, count * mean(rates));
              attackers += count;
              for (let i = 0; i < pool.length; i++) {
                const preceding =
                  pool.length > 1 ? mean(ttk.filter((_, j) => i !== j)) : 0;
                for (let slot = 0; slot < count; slot++) {
                  const exposure =
                    settings.approachS +
                    ttk[i]! +
                    slot * Math.max(0, preceding - turn.spawnIntervalS);
                  damage += (rates[i]! * exposure) / pool.length;
                }
              }
            }
          }
          const travelS = route.lengthM / params.speedMps;
          const reserve = 100 * Math.max(0, 1 - damage / params.maxHealth);
          return {
            id: o.id,
            length: route.lengthM,
            speed: params.speedMps,
            health: params.maxHealth,
            stops: data.stops.length,
            travelS,
            attackers,
            targetedDps,
            damage,
            reserve,
          };
        });
      return {
        act: m.act,
        number: m.number,
        peaceful: level.sections
          .filter(
            (s) =>
              level.chorusCore &&
              insideLevelZone(level.chorusCore.office.position, s.zone),
          )
          .map((s) => s.id),
        escortNpc: level.escort,
        id: m.id,
        title: m.title,
        rows,
        escorts,
        levelLimit: level.maxAlive ?? tuning.level.maxAlive,
        seconds: mean(rows.map((r) => r.seconds)),
        percent: mean(rows.map((r) => r.percent)),
      };
    });
}

type Mission = ReturnType<typeof analyzeAct>[number];
const format = (v: number) => v.toFixed(1).replace('.', ',');
const triple = (v: number[]) => v.map(format).join(' / ');
const paths = ['Ostrze', 'Moc', 'Strzelec'];

type CurveInput = Pick<Mission, 'number' | 'act' | 'percent'> & {
  rows: Pick<Mission['rows'][number], 'id' | 'pressure'>[];
};

export function evaluateMissionCurve(campaign: CurveInput[]) {
  const missions = campaign.map(({ number, percent, rows }) => {
    const base = curve.start + curve.step * (number - 1);
    const reason = curve.breathers.find((b) => b.mission === number)?.reason;
    const peak = curve.peaks.some((n) => n === number);
    const lower = base * (reason ? curve.breatherLower : curve.lower);
    const upper = base * (peak ? curve.peakUpper : curve.upper);
    const worst = rows
      .flatMap((row) =>
        row.pressure.map((loss, i) => ({
          encounter: row.id,
          path: paths[i],
          loss,
        })),
      )
      .sort((a, b) => b.loss - a.loss)[0];
    const passed =
      percent >= lower &&
      percent <= upper &&
      !!worst &&
      worst.loss <= curve.encounterLimit;
    return { number, base, lower, upper, percent, worst, reason, peak, passed };
  });
  const averages = [1, 2, 3].map((act) =>
    mean(campaign.filter((m) => m.act === act).map((m) => m.percent)),
  );
  const acts = averages.map((average, i) => {
    const minimum = i ? averages[i - 1]! * curve.actGrowth : 0;
    return { average, minimum, passed: average >= minimum };
  });
  const numbers = new Set(missions.map((m) => m.number));
  const complete = Array.from({ length: 20 }, (_, i) => i + 1).every((n) =>
    numbers.has(n),
  );
  return {
    missions,
    acts,
    passed: complete && [...missions, ...acts].every((m) => m.passed),
  };
}

function curveReport(campaign: Mission[]) {
  const result = evaluateMissionCurve(campaign);
  const verdict = (passed: boolean) => (passed ? 'TAK' : 'NIE');
  return [
    '',
    '## Bramka krzywej R28',
    '',
    `**R28-M dla całej kampanii — ${verdict(result.passed)}.** Baza w % HP = ${curve.start} + ${curve.step} × (numer misji − 1). Najgorsze starcie na dowolnej ścieżce może kosztować najwyżej ${curve.encounterLimit}% HP. Porównania poprzedzają zaokrąglenie.`,
    '',
    '| Misja | Baza | Przedział | Średnia | Maksimum (% HP) | Wyjątek | Spełnia |',
    '| --- | ---: | ---: | ---: | --- | --- | --- |',
    ...result.missions.map((m) => {
      const w = m.worst;
      const max = w
        ? `${format(w.loss)} · ${w.encounter} · ${w.path}`
        : 'brak starć';
      return `| M${String(m.number).padStart(2, '0')} | ${format(m.base)} | ${format(m.lower)}–${format(m.upper)} | ${format(m.percent)} | ${max} | ${m.reason ?? (m.peak ? 'Finał' : '—')} | ${verdict(m.passed)} |`;
    }),
    '',
    `Każda misja ma równą wagę. Wymagany mnożnik średniej poprzedniego aktu wynosi ${curve.actGrowth.toLocaleString('pl-PL')}.`,
    '',
    ...result.acts.map(
      (a, i) =>
        `- Akt ${['I', 'II', 'III'][i]} — ${format(a.average)}% HP` +
        (i
          ? `, minimum ${format(a.minimum)}% HP — ${verdict(a.passed)}`
          : ' (punkt odniesienia)'),
    ),
  ];
}

function finalActNotes(act: Mission[]) {
  const mission = (n: number) => act.find((m) => m.number === n);
  const m14 = mission(14),
    m15 = mission(15),
    m17 = mission(17),
    m18 = mission(18),
    m20 = mission(20);
  if (!m14 || !m15 || !m17 || !m18 || !m20) return [];
  const second = mean(act.filter((m) => m.act === 2).map((m) => m.percent));
  const comparison = (p: number) =>
    `${format(p / m14.percent)}× M14 i ${format(p / second)}× średniej aktu II`;
  const surge = m15.rows.find((r) => r.id === 'napor')!;
  const stairs = m15.rows.find((r) => r.id === 'wylom')!;
  const port = m20.rows.find((r) => r.id === 'port')!;
  const landing = m20.rows.find((r) => r.id === 'desant')!;
  const rails = m20.rows.find((r) => r.id === 'szyny')!;
  const overlap = landing.times.map(
    (t, i) =>
      port.pressure[i]! +
      (Math.min(t, landing.overlapS!) * landing.peakDps * 100) /
        player.maxHealth,
  );
  const core = tuning.missions.cisza;
  const unitRate = rails.peakDps / rails.peak;
  const before = mean(m18.rows.map((r) => r.ungated));
  return [
    '',
    '## Akt III (M15–M20)',
    '',
    `Punkt odniesienia to średnia utrata HP na starcie, uśredniona po trzech ścieżkach. M14 (już akt III w katalogu) daje ${format(m14.percent)}%, a średnia siedmiu misji aktu II (M07–M13, równa waga misji) wynosi ${format(second)}%.`,
    '',
    `**M15 — schody i zastawka.** Schody wymagają ${stairs.defenseS} s obrony, lecz skończona fala wyczerpuje się po ${triple(stairs.times)} s przy stracie ${triple(stairs.pressure)}% HP. Przy zastawce natarcie powtarza ostatnią turę do upływu ${surge.defenseS} s. Kosztuje ${triple(surge.pressure)}% HP (${comparison(surge.percent)}). To pierwszy kandydat do próby bez god. Powódź narasta przez ${tuning.missions.flood.riseS} s po otwarciu zastawki.`,
    '',
    `**M18 — rytm Chóru.** Uczestnik taktu może zacząć atak tak, by trafić w okno. Model mnoży jego średni DPS przez ${format(100 * m18.rows[0]!.duty)}%. Niezsynchronizowani zachowują pełny DPS. Przy identycznych składach średnia misji zmienia się z ${format(before)}% bez bramki do ${format(m18.percent)}% z bramką (${comparison(m18.percent)}). M17 osiąga ${format(m17.percent)}% — ${m18.percent <= m17.percent ? 'M18 pozostaje poniżej M17' : 'M18 przekracza M17'}. Pojedyncza zsynchronizowana salwa może nadal trafić kilkoma atakami naraz.`,
    '',
    `**M20 — transfer.** Przez ${port.defenseS} s Moc używa szybszego z ostrza i podstawowej broni swojego zestawu. Jedna grupa portu zajmuje jej ${format(port.clearTimes[1]!)} s wobec ${format(port.unrestrictedPowerS!)} s z mocami (oba czasy z dojściem). Hakerzy celują w port (${core.portHp} HP). Ciągłe posiłki kosztują gracza ${triple(port.pressure)}% HP. Desant dołącza na ostatnie ${format(landing.overlapS!)} s. Razem w oknie transferu, przy uprzednio zniszczonych wieżyczkach: ${triple(overlap)}% HP (${comparison(mean(overlap))}). Przy pełnej obsadzie powtarzanej fali szybsza likwidacja zmienia liczbę wyczyszczonych grup, a średni DPS trwa do końca zegara.`,
    '',
    `**M20 — szyny, rdzeń i biuro.** W fazie 1 rdzeń osłania tarcza. ${rails.peak} wieżyczki dają łącznie ${format(rails.peakDps)} DPS. Jeśli wszystkie przetrwają transfer i utrzymają linię ognia, przez ${port.defenseS} s dołożą do ${format(rails.peakDps * port.defenseS!)} HP obrażeń. W fazie 3 Chór milknie, moce wracają, a rdzeń ma ${core.coreHp} HP. Ocalałe wieżyczki gasną kolejno co ${format(core.turretIntervalS)} s (ostatnia po ${format(rails.peak * core.turretIntervalS)} s). Przy pełnym składzie to jeszcze do ${format((unitRate * core.turretIntervalS * rails.peak * (rails.peak + 1)) / 2)} HP. Faza 4, biuro — bez walki.`,
    '',
    `Przy bazowych obrażeniach zniszczenie odsłoniętego rdzenia wymaga ${Math.ceil(core.coreHp / blaster.damage)} celnych trafień blasterem po ${blaster.damage} HP lub ${Math.ceil(core.coreHp / chain.damage)} bezpośrednich trafień Błyskawicą po ${chain.damage} HP. Czas zależy również od chłodzenia broni i dostępnej energii.`,
    '',
    '## Propozycje strojenia',
    '',
    ...(
      [
        [m15, surge, 'countdown.limitS', 'skrócenie najdłuższej ekspozycji'],
        [
          m20,
          port,
          'durationS celu transfer',
          'mniej czasu pod ostrzałem bez mocy',
        ],
      ] as const
    ).map(([{ id }, row, field, reason]) => {
      return `- \`src/data/missions/${id}.json\`, \`${field}\`: ${row.defenseS} → ${row.shorter!.duration} s (−${row.defenseS! - row.shorter!.duration} s). Cel: ${reason}. Powtórne obliczenie dla \`${row.id}\` daje ${format(row.percent)} → ${format(row.shorter!.percent)}% HP, przed ewentualnym nakładaniem innych starć.`;
    }),
  ];
}

function changes(
  previous: { seconds: number; percent: number } | undefined,
  current: { seconds: number; percent: number },
) {
  if (!previous) return '—';
  return (
    (['seconds', 'percent'] as const)
      .flatMap((key) => {
        const label = trend(previous[key], current[key]);
        return label
          ? [
              `${key === 'seconds' ? 'czas' : 'presja'} ${label} ×${format(current[key] / previous[key])}`,
            ]
          : [];
      })
      .join(', ') || '—'
  );
}

export function renderMissionReport(
  act: Mission[],
  date: string,
  settings = reportSettings,
) {
  const entries = act.flatMap((m) =>
    m.rows.map((row) => ({ mission: m.id, row })),
  );
  const ranked = [...entries].sort(
    (a, b) => Math.max(...b.row.pressure) - Math.max(...a.row.pressure),
  );
  const lines = [
    '# Balans misji — fale i eskorta',
    '',
    `Data wygenerowania (UTC): ${date}. Generator: \`npm run balance:missions\`.`,
    '',
    '## Założenia',
    '',
    `Poziom normalny, bazowe ${player.maxHealth} HP gracza. Kolejność wartości w trójkach: Ostrze / Moc / Strzelec. Symulator z [raportu TTK](balance.md) wybiera dla typu wroga najlepsze combo lub ciężkie cięcie, priorytet mocy albo broń odpowiedniego loadoutu w otwartej przestrzeni. Pierwszy cel kosztuje pojedynczy TTK; każdy kolejny tego typu w tej samej turze kosztuje (TTK paczki − pojedynczy TTK) / ${PACK_SIZE - 1}. Boss korzysta z pojedynczego pomiaru. Dodano ${format(settings.approachS)} s dojścia na każdego wroga. Dla powtarzanych fal czas wyznacza zegar obrony.`,
    '',
    `W każdej turze sumujemy DPS najsilniejszych przeciwników do limitu żywych i mnożymy przez skuteczność ${format(100 * settings.accuracy)}% oraz czas czyszczenia daną ścieżką. Sumujemy obrażenia kolejnych tur. To scenariusz utrzymania pełnej presji aż do ostatniego zabójstwa. Tabela pokazuje szczyt DPS po korekcie celności. Kolumna żywych podaje szczyt / maxAlive fali / maxAlive poziomu; dodatkowy limit globalny wynosi ${tuning.level.maxAlive}.`,
    '',
    'DPS serii = obrażenia pocisku × liczba pocisków / (celowanie + odstępy w serii + odnowienie). W zwarciu cykl obejmuje zapowiedź, aktywne cięcie i dłuższy z czasów odzyskania gotowości i odnowienia. Haker korzysta z cyklu zakłócenia. Dla Brandta sumujemy obrażenia i czasy wzorców każdej fazy, licząc pociski wachlarza i ważąc DPS udziałem fazy w HP. Pomijamy dodatkową osłonę i przywołanych pomocników w presji bossa.',
    '',
    'Środek strefy startowej przypisuje starcie do sekcji. W sekcji zachowujemy kolejność wpisów poziomu. W M01 wybuch masztu przekazuje klucz celu przez RoomScene.reinforceMission. W M03 MissionObjectives przekazuje klucz celu i indeks po przekroczeniu progu obrony. MissionScene uruchamia wpis reinforcementFor o tym kluczu; blokada ponownego startu zapobiega podwójnemu naliczeniu posiłków po sabotażu, także przy aktywacji strefy. Spotkania mogą trwać równolegle.',
    '',
    '## Top 15 starć o najwyższej presji',
    '',
    'Ranking według największej przewidywanej utraty HP na jednej ze ścieżek. Pełne zestawienie poniżej wskazuje także skoki ponad dwukrotne i ścieżki przekraczające budżet zdrowia.',
    '',
    ...ranked.slice(0, 15).map(({ mission, row }, i) => {
      const percent = Math.max(...row.pressure);
      return `${i + 1}. **${mission} / ${row.id}** (${row.wave}) — ${paths[row.pressure.indexOf(percent)]}, ${format(percent)}% HP.`;
    }),
    '',
    '## Starcia w kolejności sekcji',
    '',
    'Flagi ścieżek według niezaokrąglonego wyniku: powyżej 60% HP ciężkie, powyżej 100% zabójcze. Zmiana porównuje średnie z trzech ścieżek z poprzednim starciem, również na granicy misji. Skok oznacza wzrost ponad dwukrotny. Strzałka w składzie oddziela kolejne tury.',
  ];
  let previous: Mission['rows'][number] | undefined;
  for (const m of act) {
    lines.push(
      '',
      `### ${m.id} — ${m.title}`,
      '',
      '| Sekcja / starcie | Wyzwalacz | Fala i skład tur | HP | Żywi | DPS | Czas (s) | Utrata HP (%) | Flagi ścieżek | Zmiana |',
      '| --- | --- | --- | ---: | --- | ---: | --- | --- | --- | --- |',
    );
    for (const r of m.rows) {
      lines.push(
        `| ${r.sectionId} / ${r.id} | ${r.trigger} | ${r.wave}: ${r.composition.join(' → ')} | ${r.health} | ${r.peak} / ${r.waveLimit} / ${m.levelLimit} | ${format(r.peakDps)} | ${triple(r.times)} | ${triple(r.pressure)} | ${r.pressure.map(severity).join(' / ')} | ${changes(previous, r)} |`,
      );
      previous = r;
    }
    if (!m.rows.length || m.peaceful.length)
      lines.push('', `Bez walki — ${m.peaceful.join(', ') || m.title}.`);
  }
  lines.push(
    '',
    '## Eskorty',
    '',
    '| Misja / cel | HP | m/s | Trasa (m) | Jazda bez postojów (s) | Postoje | Celujących | Celowany DPS | Zapas HP | Flaga <25% |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  );
  for (const m of act)
    for (const e of m.escorts) {
      lines.push(
        `| ${m.id} / ${e.id} | ${e.health} | ${format(e.speed)} | ${format(e.length)} | ${format(e.travelS)} | ${e.stops} | ${e.attackers} | ${format(e.targetedDps)} | ${format(e.reserve)}% | ${lowReserve(e.reserve) ? 'niski zapas' : '—'} |`,
      );
    }
  for (const m of act) {
    const npc = m.escortNpc;
    if (!npc) continue;
    const t = tuning.prototypes.escort;
    const distance = Math.hypot(
      npc.station.x - npc.start.x,
      npc.station.y - npc.start.y,
      npc.station.z - npc.start.z,
    );
    lines.push(
      '',
      `**${m.id} / ${npc.label}** — ${t.maxHealth} HP, marsz ${format(t.speedMps)} m/s. Od startu do celu w linii prostej ${format(distance)} m (${format(distance / t.speedMps)} s marszu). Kryjówki: ${npc.hideSpots.length}.`,
    );
    if (levelDefinitions.get(missionCatalog.get(m.id)!.level!)!.chorusRelay)
      lines.push(
        '',
        'Po uwolnieniu Tymona przeciwnicy nie wybierają go jako celu, a filtr obrażeń NPC zeruje trafienia. Celowany DPS 0, zapas 100%.',
      );
    else {
      const station = missionCatalog
        .get(m.id)!
        .objectives.find((o) => o.kind === 'defend' && o.withEscort);
      const guards = m.rows.filter((r) =>
        r.trigger.startsWith(station?.id + ':'),
      );
      const damage = guards.reduce(
        (sum, r) => sum + (player.maxHealth * r.percent) / 100,
        0,
      );
      lines.push(
        '',
        `Przy stanowisku Bajta (${station?.kind === 'defend' ? station.durationS : 0} s) alarm sprowadza ${guards.length} fale. Gdy Bajt jest bliższy każdemu strzelającemu niż gracz, przejęcie całego modelowanego ostrzału daje ${format(damage)} HP obrażeń i ${format(Math.max(0, 100 * (1 - damage / t.maxHealth)))}% zapasu. Bez alarmu te posiłki zadają 0. Podział ognia na trasie zależy od pozycji.`,
      );
    }
  }
  lines.push(
    '',
    `Celowany DPS to najwyższa wśród tur oczekiwana suma DPS sabotażystów. Model uśrednia tasowaną kolejkę spawnów i trzy ścieżki gracza. Na zauważenie zasadzki zakłada ${format(settings.approachS)} s (jeden odcinek dojścia z modelu). Następnie na każdy cel przypada dojście i pojedynczy TTK. Ekspozycja kolejnego celu uwzględnia odstęp spawnów. Przy czystej linii ognia model zakłada trafienie dużego wagonu każdym atakiem. Osłony, prowokacja i przypadkowe trafienia zmieniają rzeczywisty wynik. HUD pokazuje bieżące i maksymalne HP wagonu.`,
    ...act.flatMap((m) =>
      m.escorts.map(
        (e) =>
          `\n${m.id}: oczekiwana utrata ${format(e.damage)} HP z ${e.health}, zapas ${format(e.reserve)}%.`,
      ),
    ),
    '',
    '## Krzywa misji',
    '',
    'Każde starcie i każda ścieżka mają równą wagę w średniej misji.',
    '',
    '| Misja | Starcia | Średni czas (s) | Średnia utrata HP (%) | Zmiana względem poprzedniej misji |',
    '| --- | ---: | ---: | ---: | --- |',
  );
  act.forEach((m, i) =>
    lines.push(
      `| ${m.id} | ${m.rows.length} | ${format(m.seconds)} | ${format(m.percent)} | ${changes(act[i - 1], m)} |`,
    ),
  );
  for (const [label, series] of [
    ['Misje', act],
    ['Starcia', entries.map((e) => e.row)],
  ] as const) {
    const monotone = (key: 'seconds' | 'percent') =>
      series.every((r, i) => !i || r[key] >= series[i - 1]![key])
        ? 'tak'
        : 'nie';
    lines.push(
      '',
      `${label} — przebieg niemalejący: czas ${monotone('seconds')}, presja ${monotone('percent')}.`,
    );
  }
  lines.push(
    ...curveReport(act),
    ...finalActNotes(act),
    '',
    '## Ograniczenia',
    '',
    'Czas starcia oznacza ekspozycję. Dla repeatUntil odejmujemy początkową przerwę od czasu ostrzału, rozliczamy pierwsze składy do ich modelowego TTK, a ostatni utrzymujemy do końca obrony. HP i skład w tabeli opisują jeden przebieg zapisanych tur. Pomijamy opóźnienia uzupełniania składu, ruch w wodzie, alternatywne wejścia i przerwy postępu obrony. Hakerów atakujących terminal lub port uwzględniamy w TTK, a ich ostrzał pomijamy w utracie HP gracza. Reset portu i opóźnienie transferu mogą wydłużyć ekspozycję.',
    '',
    'Udział okna w okresie przybliża średni DPS. Gra sprawdza przewidywany moment trafienia po zapowiedzi. Model pomija serie trafień w jednym takcie, skrócenie walki przy ogłuszeniu Tymona oraz opcjonalne spowolnienie finałowego taktu M18 z 2,4 do 3 s (udział okna spada z 14,6% do 11,7%). Dla desantu M20 część grupy pozostałą po transferze szacujemy proporcją niewykorzystanego TTK. Wspólny ostrzał portu i desantu zakłada równoległą ekspozycję. Zajęcie gracza jedną grupą może wydłużyć życie drugiej. Czas niszczenia odsłoniętego rdzenia zależy od trafień, dystansu i wyposażenia. Nie przypisujemy neutralnemu rdzeniowi TTK wroga. Fale szyn liczymy przy aktywacji, a ich przeżycie do transferu przedstawiamy jako osobny wariant.',
    '',
    'Dla pieszej eskorty odległość w linii prostej pomija trasę wokół przeszkód, kryjówki, oczekiwanie i sprint. Dla Bajta podajemy scenariusz alarmu przy stanowisku z celnością przyjętą dla gracza. Zapas dla całej trasy zależy od pozycji gracza i NPC. Średnie misji obejmują także opcjonalne alarmy i starcia, które można ominąć.',
    '',
    'Model pomija oczekiwanie na spawny, osłony, tokeny ataku, utratę linii widzenia, podział ognia na sojuszników oraz zmniejszanie się liczby żywych. Zawyża ekspozycję, gdy gracz szybko eliminuje najgroźniejszy cel. Z kolei pominięcie nakładania się spotkań może zaniżyć presję. Celność gracza i warunki trafienia pochodzą z symulatora TTK. Wynik powyżej 100% oznacza wyczerpanie bazowego HP w tym scenariuszu, a nie zmierzone prawdopodobieństwo śmierci.',
    '',
    '## Wynik generatora',
    '',
    `\`npm run balance:missions\` — liczba misji: ${act.length}, starć: ${entries.length}, eskort: ${act.reduce((sum, m) => sum + m.escorts.length + Number(!!m.escortNpc), 0)}. ${ranked.filter(({ row }) => Math.max(...row.pressure) > 60).length} starć przekracza 60% HP dla co najmniej jednej ścieżki.`,
    '',
  );
  const reportedMissions = act.map((m) => missionCatalog.get(m.id)!);
  const transmitters = reportedMissions.filter((m) =>
    m.objectives.some((o) => o.kind === 'uplink'),
  );
  if (transmitters.length) {
    const selection = new Set(
      transmitters.flatMap((m) => [...m.requires, m.id]),
    );
    lines.push('## Porównanie aren nadajników z poprzednimi misjami', '');
    for (const m of act.filter((m) => selection.has(m.id))) {
      const objective = missionCatalog
        .get(m.id)!
        .objectives.find((o) => o.kind === 'defend' || o.kind === 'uplink');
      if (!objective) continue;
      const seconds =
        objective.durationS /
        (objective.kind === 'uplink' ? tuning.missions.uplink.rates[2]! : 1);
      lines.push(
        `### ${m.id} — ${m.title}`,
        '',
        `Czas transmisji: ${format(seconds)} s.`,
        '',
      );
      for (const row of m.rows.filter((r) =>
        r.trigger.startsWith(objective.id + ':'),
      ))
        lines.push(
          `- ${row.wave} · ${row.trigger} · ${format(row.peakDps)} DPS · ${triple(row.pressure)}% HP`,
        );
      lines.push('');
    }
  }
  const timed = reportedMissions.filter((m) => m.countdown);
  if (timed.length) {
    lines.push('## Misje z oknem procedur', '');
    for (const m of act.filter((row) => timed.some((m) => m.id === row.id))) {
      lines.push(
        '### ' + m.id + ' — ' + m.title,
        '',
        'Limit okna: ' + missionCatalog.get(m.id)!.countdown!.limitS + ' s.',
        '',
      );
      for (const row of m.rows)
        lines.push(
          '- ' +
            row.wave +
            ' · ' +
            format(row.peakDps) +
            ' DPS · ' +
            triple(row.pressure) +
            '% HP',
        );
      lines.push('');
    }
  }
  const shutdowns = reportedMissions.filter((m) =>
    m.objectives.some((o) => o.kind === 'shutdown'),
  );
  if (shutdowns.length) {
    for (const m of act.filter((row) =>
      shutdowns.some((m) => m.id === row.id),
    )) {
      lines.push('### ' + m.id + ' — ' + m.title, '');
      for (const o of missionCatalog.get(m.id)!.objectives)
        if (o.kind === 'shutdown')
          lines.push(
            '- ' +
              o.label +
              ' · podłączenie ' +
              format(o.holdS) +
              ' s · stabilizacja ' +
              format(o.stabilizeS) +
              ' s',
          );
      lines.push('');
      for (const row of m.rows)
        lines.push(
          '- ' +
            row.wave +
            ' · ' +
            row.trigger +
            ' · ' +
            format(row.peakDps) +
            ' DPS · ' +
            triple(row.pressure) +
            '% HP',
        );
      lines.push('');
    }
  }
  const tabletMissions = reportedMissions.filter((m) =>
    m.objectives.some((o) => o.kind === 'pickup' && o.wipeS),
  );
  for (const m of act.filter((row) =>
    tabletMissions.some((m) => m.id === row.id),
  )) {
    lines.push('### ' + m.id + ' — ' + m.title, '');
    for (const o of missionCatalog.get(m.id)!.objectives)
      if (o.kind === 'pickup' && o.wipeS)
        lines.push(`- ${o.label} · czyszczenie po ${format(o.wipeS)} s`);
    for (const row of m.rows)
      lines.push(
        `- ${row.wave} · ${row.trigger} · ${format(row.peakDps)} DPS · ${triple(row.pressure)}% HP`,
      );
    lines.push('');
  }
  const encounterMissions = reportedMissions.filter((m) => {
    const level = levelDefinitions.get(m.level ?? '');
    return level?.escort || level?.chorusCore;
  });
  for (const m of act.filter((row) =>
    encounterMissions.some((m) => m.id === row.id),
  )) {
    lines.push('### ' + m.id + ' — ' + m.title, '');
    for (const row of m.rows)
      lines.push(
        `- ${row.wave} · ${row.trigger} · ${format(row.peakDps)} DPS · ${triple(row.pressure)}% HP`,
      );
    lines.push('');
  }
  for (const m of reportedMissions) {
    const lifts = levelDefinitions
      .get(m.level ?? '')
      ?.elevators?.filter((c) => c.open);
    if (!lifts?.length) continue;
    lines.push('### ' + m.id + ' — ' + m.title, '');
    for (const c of lifts) {
      const distance = c.stops.at(-1)!.y - c.stops[0]!.y;
      const t = tuning.missions.pion;
      const travel = c.brakeSnap
        ? (distance * t.snapProgress +
            (distance * (1 - t.snapProgress) + t.dropM) / t.heldSpeed) /
            c.speedMS! +
          t.dropS +
          t.pauseS
        : distance / c.speedMS!;
      lines.push(
        '- ' +
          c.id +
          ' · ' +
          format(distance) +
          ' m · ' +
          format(travel) +
          ' s',
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}
