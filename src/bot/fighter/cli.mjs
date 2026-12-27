import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { loadResults, summarize } from './summary.mjs';

// Pomiar trudności runu botem walki. Opis i ograniczenia: docs/systems/bot.md.
const list = (value) => value.split(',').filter(Boolean);
const { values } = parseArgs({
  options: {
    levels: { type: 'string', default: '1,5,10,15,20,25,30' },
    paths: { type: 'string', default: 'resonance,gunner,blade' },
    skills: { type: 'string', default: 'average,good' },
    sectors: { type: 'string', default: 'kurogane,bulwar' },
    difficulty: { type: 'string', default: 'hard' },
    threat: { type: 'string' },
    /** Ekwipunek bota: none, typical (typowy dla poziomu), max (komplet V). */
    gear: { type: 'string', default: 'none' },
    seeds: { type: 'string', default: '4' },
    /** Wymuszone mapy walk i areny bossów; każda to osobna seria runów. */
    rooms: { type: 'string', default: '' },
    bosses: { type: 'string', default: '' },
    jobs: { type: 'string', default: '4' },
    out: { type: 'string', default: 'perf-report/fighter.jsonl' },
    worker: { type: 'string' },
    /** Tylko tabele z gotowego pliku wyników. */
    summary: { type: 'string' },
  },
});

if (!['none', 'typical', 'max'].includes(values.gear))
  throw new Error('--gear: none, typical albo max.');
if (values.summary) {
  console.log(summarize(await loadResults(values.summary)));
} else if (values.worker !== undefined) {
  // Bez przeglądarki tekstury mają zamienniki; ich ostrzeżenia zalałyby wynik.
  console.warn = () => {};
  const server = await createServer({
    configLoader: 'runner',
    logLevel: 'error',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  });
  const { runFight } = await server.ssrLoadModule(
    '/src/bot/fighter/runFight.ts',
  );
  process.on('message', async (task) => {
    if (task === null) {
      await server.close();
      process.exit(0);
    }
    const result = await runFight(task);
    // Panika w WASM psuje cały proces, więc po błędzie następny run dostaje świeży.
    process.send(result, () => result.outcome === 'error' && process.exit(3));
  });
  process.send('ready');
} else {
  const { threatByLevel } = JSON.parse(
    await readFile(
      new URL('../../data/balance/fighterKits.json', import.meta.url),
      'utf8',
    ),
  );
  const forcedRooms = [
    ...list(values.rooms).map((room) => ({ room })),
    ...list(values.bosses).map((boss) => ({ boss })),
  ];
  if (!forcedRooms.length) forcedRooms.push({});
  const tasks = [];
  for (let seed = 1; seed <= Number(values.seeds); seed++)
    for (const difficulty of list(values.difficulty))
      for (const sector of list(values.sectors))
        for (const level of list(values.levels).map(Number))
          for (const threat of values.threat
            ? list(values.threat).map(Number)
            : [threatByLevel[level] ?? 0])
            for (const path of list(values.paths))
              for (const skill of list(values.skills))
                for (const forced of forcedRooms)
                  tasks.push({
                    ...forced,
                    path,
                    skill,
                    level,
                    threat,
                    sector,
                    difficulty,
                    seed: `walka${seed}`,
                    ...(values.gear !== 'none' && { gear: values.gear }),
                  });
  const results = [];
  const started = Date.now();
  let next = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(Number(values.jobs), tasks.length) },
      () =>
        new Promise((resolve, reject) => {
          const start = () => {
            const child = spawn(
              process.execPath,
              [fileURLToPath(import.meta.url), '--worker', '1'],
              { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] },
            );
            child.on('message', (message) => {
              if (message !== 'ready') {
                results.push(message);
                const r = message;
                console.log(
                  `${results.length}/${tasks.length} ${r.sector} L${r.level} T${r.threat} ${r.path} ${r.skill} ${r.seed}: ${r.outcome} w${r.layer} ${Math.round(r.timeS)}s ${r.cause ?? ''} ${r.error ?? ''}`,
                );
              }
              if (message.outcome !== 'error')
                child.send(tasks[next++] ?? null);
            });
            child.on('error', reject);
            child.on('exit', (code) => {
              if (code === 3) start();
              else if (code) reject(new Error(`Proces bota: kod ${code}`));
              else resolve();
            });
          };
          start();
        }),
    ),
  );
  const key = (r) =>
    [
      r.seed,
      r.difficulty,
      r.sector,
      r.level,
      r.threat,
      r.path,
      r.skill,
      r.room,
      r.boss,
    ].join();
  const order = new Map(tasks.map((task, i) => [key(task), i]));
  results.sort((a, b) => order.get(key(a)) - order.get(key(b)));
  await mkdir('perf-report', { recursive: true });
  await writeFile(
    values.out,
    results.map((r) => JSON.stringify(r)).join('\n') + '\n',
  );
  console.log(
    `${results.length} runów w ${Math.round((Date.now() - started) / 1000)} s → ${values.out}`,
  );
}
