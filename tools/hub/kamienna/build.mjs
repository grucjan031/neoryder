// Generator kryjówki „Kamienna” (docs/maps/hideout-noir-plan.md) → src/data/hub/hideout.json.
// `node tools/hub/kamienna/build.mjs [--check]`; deterministyczny, bez Math.random.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { createLayout } from './_kit.mjs';
import { buildShell } from './_shell.mjs';
import { buildForge } from './_forge.mjs';
import { buildHall } from './_hall.mjs';
import { buildRooms } from './_rooms.mjs';
import { buildLife } from './_life.mjs';
import { applyCampaign } from './_campaign.mjs';

const L = createLayout();
buildShell(L);
buildForge(L);
buildHall(L);
buildRooms(L);
buildLife(L);
const layout = applyCampaign({
  id: 'hideout',
  name: 'Kryjówka Iskry',
  theme: 'hideout',
  playerSpawn: { x: -47.5, y: 0, z: 0 },
  playerSpawnYawDeg: -90,
  ...L,
});
const out = fileURLToPath(
  new URL('../../../src/data/hub/hideout.json', import.meta.url),
);
writeFileSync(
  out,
  await prettier.format(JSON.stringify(layout), {
    ...(await prettier.resolveConfig(out)),
    parser: 'json',
  }),
);
console.log(
  `hideout.json: ${layout.blocks.length} bloków, ${layout.decor.length} dekoracji, ${layout.lights.length} świateł, ${layout.npcs.length} NPC`,
);
if (process.argv.includes('--check')) {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    server: { middlewareMode: true, watch: null, ws: false },
  });
  try {
    const { hubLayoutSchema } = await server.ssrLoadModule(
      '/src/world/hubSchema.ts',
    );
    const result = hubLayoutSchema.safeParse(layout);
    if (result.success) console.log('Schemat: OK');
    else {
      for (const issue of result.error.issues) {
        const [head, index] = issue.path;
        const item = typeof index === 'number' ? layout[head]?.[index] : null;
        console.log(
          `  ${issue.path.join('.')}: ${issue.message.slice(0, 120)} ${item ? JSON.stringify(item.id ?? item.position ?? '') : ''}`,
        );
      }
      process.exitCode = 1;
    }
  } finally {
    await server.close();
  }
}
