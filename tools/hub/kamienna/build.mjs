// Generator kryjówki „Kamienna” (docs/maps/hideout-noir-plan.md) → src/data/hub/hideout.json.
// `node tools/hub/kamienna/build.mjs [--check]`; deterministyczny, bez Math.random.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { auditExceptions } from './_audit.mjs';
import { createLayout } from './_kit.mjs';
import {
  BAR,
  CELL,
  CLINIC,
  FORGE,
  LOCK,
  MEMORIAL,
  PUMPS,
  SERVER,
  STORE,
  DORM,
  buildShell,
} from './_shell.mjs';
import { buildForge } from './_forge.mjs';
import { buildHall } from './_hall.mjs';
import { buildRooms } from './_rooms.mjs';
import { buildClinic } from './_clinic.mjs';
import { buildStore } from './_store.mjs';
import { buildMentor } from './_mentor.mjs';
import { buildDorm } from './_dorm.mjs';
import { buildGuards } from './_guards.mjs';
import { buildShifts } from './_shifts.mjs';
import { buildGrime } from './_grime.mjs';
import { buildLife } from './_life.mjs';
import { buildCorners } from './_corners.mjs';
import { buildTram } from './_tram.mjs';
import { buildHome } from './_home.mjs';
import { buildFavors } from './_favors.mjs';
import { applyCampaign } from './_campaign.mjs';
import { buildDolnaShell, dolnaSigns, furnishDolna } from './_dolna.mjs';
import { buildCrowd } from './_crowd.mjs';
import { buildWing, wingEnglish } from './_wing.mjs';
import { dressSigns } from './_signs.mjs';
import { buildHideoutAmbience, buildSoundscape } from './_ambience.mjs';

const L = createLayout();
buildShell(L);
buildDolnaShell(L);
buildForge(L);
buildHall(L);
buildRooms(L);
buildClinic(L);
buildStore(L);
buildDorm(L);
buildMentor(L);
buildLife(L);
buildGuards(L);
buildCorners(L);
buildTram(L);
buildHome(L);
buildFavors(L);
buildGrime(L);
furnishDolna(L);
const layout = applyCampaign({
  id: 'hideout',
  name: 'Kryjówka Iskry',
  theme: 'hideout',
  playerSpawn: { x: -47.5, y: 0, z: 0 },
  playerSpawnYawDeg: -90,
  ...L,
});
// Napisy angielskie idą po kolei, więc nowe neony stoją na końcu listy.
dolnaSigns(layout);
lightZones(layout);
layout.auditIgnore = auditExceptions(layout);
/** Każda lampa świeci tylko dla kamery w swoim pomieszczeniu i tuż przed jego wejściem. */
function lightZones(L) {
  const grow = (r, x0, x1, z0, z1) => ({
    x0: r.x0 - x0,
    x1: r.x1 + x1,
    z0: r.z0 - z0,
    z1: r.z1 + z1,
  });
  const zones = [
    [BAR, grow(BAR, 1, 1, 1, 4)],
    [SERVER, grow(SERVER, 1, 1, 4, 1)],
    [PUMPS, grow(PUMPS, 1, 1, 4, 1)],
    [MEMORIAL, grow(MEMORIAL, 1, 1, 5, 1)],
    [CELL, grow(CELL, 1, 7, 1, 1)],
    [CLINIC, grow(CLINIC, 1, 0.6, 4, 1)],
    [FORGE, grow(FORGE, 1, 7, 1, 1)],
    [LOCK, grow(LOCK, 14, 8, 1, 1)],
    [STORE, grow(STORE, 1, 1, 1, 5)],
    [DORM, grow(DORM, 1, 1, 1, 5)],
  ];
  const hall = { x0: -42, x1: 40, z0: -13.5, z1: 13.5 };
  for (const l of L.lights) {
    const { x, z } = l.position;
    const zone = zones.find(
      ([r]) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1,
    );
    l.visibleFrom ??= zone ? zone[1] : hall;
  }
}
async function save(name, data) {
  const out = fileURLToPath(
    new URL(`../../../src/data/hub/${name}.json`, import.meta.url),
  );
  writeFileSync(
    out,
    await prettier.format(JSON.stringify(data), {
      ...(await prettier.resolveConfig(out)),
      parser: 'json',
    }),
  );
}
const expansion = buildWing(layout);
dressSigns(layout, expansion.pieces);
await save('hideout', layout);
await save('expansion', expansion);
await save('../i18n/en/hub/expansion', wingEnglish(expansion));
await save('hideoutAmbience', buildHideoutAmbience(layout));
const staged = expansion.pieces.flatMap(({ when, blocks }) =>
  when.strength || when.strengthBelow ? (blocks ?? []) : [],
);
await save('crowd', buildCrowd(layout, staged));
await save('ambience', buildSoundscape());
await save('shifts', buildShifts());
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
    // Skrzydło sprawdzane w całości: każdy stopień z osobna i komplet.
    const { applyHubExpansion } = await server.ssrLoadModule(
      '/src/world/hubExpansion.ts',
    );
    const { hideoutUpgrades } = await server.ssrLoadModule(
      '/src/progression/hideout.ts',
    );
    const { facilities } = hideoutUpgrades;
    const variants = [
      ...facilities.flatMap(({ id, tiers }) =>
        tiers.map((_, i) => ({ [id]: i + 1 })),
      ),
      Object.fromEntries(facilities.map(({ id, tiers }) => [id, tiers.length])),
    ];
    for (const tiers of variants) {
      const built = applyHubExpansion(layout, { tiers, carry: 0, earned: 0 });
      const check = hubLayoutSchema.safeParse(built);
      const label = Object.entries(tiers).map(([id, n]) => `${id} ${n}`);
      if (check.success) continue;
      process.exitCode = 1;
      for (const { path, message } of check.error.issues)
        console.log(
          `  [${label.join(', ')}] ${path.join('.')}: ${message.slice(0, 120)} ${JSON.stringify(built[path[0]]?.[path[1]]?.id ?? built[path[0]]?.[path[1]]?.position ?? '')}`,
        );
    }
    console.log(`Skrzydło: ${variants.length} wariantów sprawdzonych`);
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
