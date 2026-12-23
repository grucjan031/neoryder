/**
 * Miejsca, do których gracz wchodzi (także podwójnym skokiem ze zrywem), a wrogowie dawniej nie mieli drogi:
 * stali wtedy bezczynnie i dało się do nich strzelać bezkarnie. Każdy punkt musi mieć trasę od startu.
 */
import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const SPOTS: Record<string, [number, number, number][]> = {
  // Poręcz mostka L2 za ławką.
  run2: [
    [-8.85, 11.5, -6.09],
    [-8.2, 11.5, -6.2],
  ],
  // Gracz oparty o skośną ścianę kopuły.
  run19: [
    [20.61, 0, 23.47],
    [-26.02, 0, 17.27],
    [23.31, 0, -20.78],
    [-26.29, 0, -16.87],
  ],
  // Wnęki między meblami: wózek widłowy, regał, biurko dyrektora, kontener.
  run22: [
    [13.13, 0, 22.81],
    [-34.97, 0, -23.05],
    [-30.72, 0, 3.99],
    [32.88, 0, 9.43],
  ],
  // Rzędy amfiteatru za fotelami i wnęka przy stole narad.
  run26: [
    [5.08, -4.35, -10.87],
    [-6.92, -3.57, -7.27],
    [5.02, -3.45, -4.72],
    [-13.58, 0, -20.96],
  ],
  // Rzędy foteli, kasa biletowa, sypialnia, posłanie strażnika.
  run27: [
    [5.04, 0, -3.06],
    [5.32, 0, 7.08],
    [18.01, 0, 0.58],
    [-15.85, 0.2, 12.42],
  ],
};

it.each(Object.keys(SPOTS))('%s: wróg ma drogę do każdego zakamarka', (id) => {
  const room = roomDefinitions.get(id)!;
  const nav = new ArenaNavigation(room);
  const lost = SPOTS[id]!.filter(
    ([x, y, z]) => !nav.path(room.playerSpawn, { x, y, z }).length,
  );
  expect(lost).toEqual([]);
});

it('run2: szkło świetlika zatrzymuje gracza', () => {
  const plate = roomDefinitions
    .get('run2')!
    .blocks.find(
      (b) => b.visible === false && b.position.y > 15 && b.size.x >= 24,
    );
  expect(plate?.size.z).toBeGreaterThanOrEqual(36);
});
