import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
const server = await createServer({
  configLoader: 'runner',
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
});
try {
  const { modelSpeedruns } = await server.ssrLoadModule(
    '/src/balance/speedrunModel.ts',
  );
  const { runMission } = await server.ssrLoadModule(
    '/src/bot/runMissionBots.ts',
  );
  const model = modelSpeedruns().find((m) => m.id === 'm12-sluza');
  const output = process.argv[2];
  if (output) {
    const { file } = await runMission(model, 'r24-e2e', false, 'normal', 10);
    assert.equal(file.steps, 600);
    assert.equal(file.checksums.length, 10);
    await writeFile(output, JSON.stringify(file));
  } else {
    const first = await runMission(model, 'r24', true);
    const second = await runMission(model, 'r24', true);
    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.equal(first.time, second.time);
    assert.equal(first.checksum, second.checksum);
    console.log('M12 assist', first.time, first.checksum);
  }
} finally {
  await server.close();
}
