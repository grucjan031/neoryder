/**
 * Kryjówka jako pokój dla sondy gracza i audytu kolizji: te same bryły i dekoracje na początku kampanii,
 * bez mieszkańców i ruchomego wyposażenia. Trasy wrogów nic tu nie znaczą.
 */
import hideoutData from '../../src/data/hub/hideout.json';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { loadHubLayout } from '../../src/world/hubSchema';
import type { RoomDefinition } from '../../src/world/roomSchema';

export function hubRoom(completed: ReadonlySet<string> = new Set()) {
  const layout = applyHubCampaign(loadHubLayout(hideoutData), completed);
  const spawn = layout.playerSpawn;
  const FLOOR_MIN_M = 2;
  return {
    id: layout.id,
    name: layout.name,
    theme: layout.theme,
    type: 'boss',
    playerSpawn: spawn,
    spawnPoints: [spawn],
    // Drzwi wymagane przez `RoomScene`, poza stacją.
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: { x: 0, y: -60, z: 0 },
        size: { x: 1, y: 1, z: 1 },
      },
    ],
    blocks: layout.blocks.map(({ yaw, ...block }) => ({
      ...block,
      ...(yaw && { rotation: { x: 0, y: yaw, z: 0 } }),
      ...(!block.model &&
        !block.rotation &&
        !block.ceiling &&
        block.visible !== false &&
        block.size.x >= FLOOR_MIN_M &&
        block.size.z >= FLOOR_MIN_M &&
        block.position.y + block.size.y / 2 < 6 && { walkable: true }),
    })),
    decor: layout.decor,
  } as unknown as RoomDefinition;
}
