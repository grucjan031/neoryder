// Generator kryjówki „Węzeł Kamienna” (docs/maps/hideout.md) → src/data/hub/hideout.json.
// Uruchom: `node tools/hub/hideout/build.mjs` (zapis) lub `node tools/hub/hideout/build.mjs --check`
// (zapis + walidacja `loadHubLayout` przez Vite SSR, wypisuje błędy schematu).
// Deterministyczny: bez Math.random, ta sama treść przy każdym uruchomieniu.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createLayout } from './_kit.mjs';
import { buildHall, buildTunnelHaze } from './_hall.mjs';
import { buildWings } from './_wings.mjs';
import { buildInteriors } from './_interiors.mjs';
import { buildHeroes } from './_heroes.mjs';
import { applyCampaign } from './_campaign.mjs';
import {
  buildDen,
  buildFauna,
  buildNpcs,
  buildProps,
  buildStations,
  buildZones,
} from './_life.mjs';

export function buildHideout() {
  const L = createLayout();
  buildHall(L);
  buildWings(L);
  buildInteriors(L);
  buildHeroes(L);
  buildTunnelHaze(L);
  buildStations(L);
  buildProps(L);
  buildDen(L);
  buildNpcs(L);
  buildZones(L);
  buildFauna(L);
  return applyCampaign({
    id: 'hideout',
    name: 'Kryjówka Iskry',
    theme: 'hideout',
    playerSpawn: { x: -3.2, y: 0, z: 12.2 },
    blocks: L.blocks,
    stations: L.stations,
    panels: L.panels,
    npcs: L.npcs,
    fires: L.fires,
    neonTexts: L.neonTexts,
    signs: L.signs,
    lights: L.lights,
    decals: L.decals,
    ambientFx: L.ambientFx,
    decor: L.decor,
    setPieces: L.setPieces,
    props: L.props,
    fauna: L.fauna,
    zones: L.zones,
  });
}

const out = fileURLToPath(
  new URL('../../../src/data/hub/hideout.json', import.meta.url),
);

if (
  import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('build.mjs')
) {
  const layout = buildHideout();
  // Zapis w stylu Prettiera (jak reszta danych), żeby `npm run format` nie zmieniał wyniku generatora.
  const prettier = await import('prettier');
  const options = (await prettier.resolveConfig(out)) ?? {};
  writeFileSync(
    out,
    await prettier.format(JSON.stringify(layout), {
      ...options,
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
          const path = issue.path.join('.');
          let at = '';
          const [head, index] = issue.path;
          if (typeof index === 'number' && layout[head]?.[index]) {
            const item = layout[head][index];
            at =
              ' ' +
              JSON.stringify(item.id ?? item.position ?? '').slice(0, 120);
          }
          console.log(`  ${path}: ${issue.message}${at}`);
        }
        process.exitCode = 1;
      }
    } finally {
      await server.close();
    }
  }
}
