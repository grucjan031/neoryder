import { createServer } from 'vite';
import { parseArgs } from 'node:util';
const { values } = parseArgs({
  options: {
    mission: { type: 'string' },
    difficulty: { type: 'string', default: 'normal' },
    seed: { type: 'string', default: 'r24' },
    all: { type: 'boolean' },
    assist: { type: 'boolean' },
    smoke: { type: 'boolean' },
  },
});
if ([values.all, values.smoke, values.mission].filter(Boolean).length !== 1)
  throw Error('Wybierz --mission <id>, --all lub --smoke.');
const server = await createServer({
  configLoader: 'runner',
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
});
try {
  const { runSuite } = await server.ssrLoadModule('/src/bot/runMissionBots.ts');
  if (!(await runSuite(values))) process.exitCode = 1;
} finally {
  await server.close();
}
