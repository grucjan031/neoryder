import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run21Block.mjs';
export { shots } from './_run21Block.mjs';

export default function generate() {
  const k = createRunRoom({ id: 'run21', name: 'Blok przy Kwiatowej, 7. piętro', weather: 'block', theme: 'block', bounds: R(-16, 16, -8.5, 8.5), startX: START_X, exitX: EXIT_X, doorWidth: 2 });
  build(k);
  // Spawny co najmniej 7 m od startu na podeście (-14, 5,5) i poza jego polem widzenia: korytarz od x = -3, mieszkania 71/72/74 i wyjście.
  for (const [x, z] of [[-3, 0], [3, 0], [7, 0], [10, 0], [14, 0], [-6, -4.9], [8.5, -3.3], [8, 4.5], [14, -5], [13, -7]]) k.arena.floorSpawn(vec(x, 0, z));
  const names = { corridor: 'Korytarz piętra 7', stair: 'Klatka schodowa', exit: 'Wyjście ewakuacyjne', gamer: '71 — Technik', elders: '72 — Starsze małżeństwo', family: '73 — Rodzina', smart: '74 — Pracownik Kurogane' };
  k.finish({ zones: Object.entries(ROOMS).map(([id, r]) => [names[id], R(...r), 'interior']), points: [['A', -10, 0, 0], ['B', 0, 0, 0], ['C', 10, 0, 0]], maxAlive: 6, minSpawnDistance: 7, spawnRing: { minM: 7, maxM: 36 } });
  k.arena.arenaMeta({ batchCellM: 8, navigationCellM: .5, navigationClearanceM: .35, navigationHeadroomM: 2.2 });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run21.json', import.meta.url)));
