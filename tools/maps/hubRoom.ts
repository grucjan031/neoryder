/**
 * Kryjówka jako pokój dla sondy gracza i audytu kolizji: te same bryły i dekoracje na początku kampanii,
 * bez mieszkańców i ruchomego wyposażenia. Trasy wrogów nic tu nie znaczą.
 */
import hideoutData from '../../src/data/hub/hideout.json';
import { hideoutUpgrades } from '../../src/progression/hideout';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { applyHubExpansion } from '../../src/world/hubExpansion';
import { loadHubLayout } from '../../src/world/hubSchema';
import type { HubLayout } from '../../src/world/hubSchema';
import type { RoomDefinition } from '../../src/world/roomSchema';

/** Komplet sal i ludzi oraz ukończona kampania: ostatni stan, jaki widzi gracz. */
const FULL_STRENGTH = 384;
export const EXPANDED_HUB = 'hideout-expanded';

export function expandedHubLayout(): HubLayout {
  const missions = import.meta.glob('../../src/data/missions/m*.json');
  const completed = Object.keys(missions).map((path) =>
    path.split('/').pop()!.replace('.json', ''),
  );
  const state = {
    tiers: Object.fromEntries(
      hideoutUpgrades.facilities.map(({ id, tiers }) => [id, tiers.length]),
    ),
    carry: 0,
    earned: 0,
  };
  return applyHubCampaign(
    applyHubExpansion(loadHubLayout(hideoutData), state, FULL_STRENGTH),
    new Set(completed),
  );
}

export function hubRoom(
  layout: HubLayout = applyHubCampaign(loadHubLayout(hideoutData), new Set()),
) {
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
    blocks: layout.blocks
      .concat(layout.campaignFurniture ?? [])
      .map(({ yaw, ...block }) => ({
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
