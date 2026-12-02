import { loadWaves } from './waves';
import type { MissionDefinition } from './missionSchema';
import { loadLevel } from './levelSchema';
import { missionDefinitions } from './missions';

const waveModules = import.meta.glob('../data/waves/*.json', {
  eager: true,
  import: 'default',
});
export const levelWaves = new Map(
  Object.values(waveModules).map((raw) => {
    const wave = loadWaves(raw);
    return [wave.id, wave] as const;
  }),
);
const modules = import.meta.glob('../data/levels/*.json', {
  eager: true,
  import: 'default',
});
export const levelDefinitions = new Map(
  [...missionDefinitions.values()]
    .filter((mission) => mission.level && mission.kind !== 'side')
    .map((mission) => {
      const level = loadLevel(
        modules[`../data/levels/${mission.level}.json`],
        mission,
        levelWaves,
      );
      return [level.id, level] as const;
    }),
);

const sideLayers = import.meta.glob('../data/sideLevels/*.json', {
  eager: true,
  import: 'default',
});
export function levelForMission(mission: MissionDefinition) {
  const base = levelDefinitions.get(mission.level ?? '');
  if (!base) throw new Error('Brak mapy misji: ' + mission.id);
  if (mission.kind !== 'side') return base;
  const layer = sideLayers[`../data/sideLevels/${mission.id}.json`];
  if (!layer) throw new Error('Brak warstwy zlecenia: ' + mission.id);
  return loadLevel(
    {
      ...layer,
      id: base.id,
      name: mission.title,
      type: base.type,
      theme: base.theme,
      blocks: base.blocks,
      decor: base.decor,
      lights: base.lights,
      signs: base.signs,
      decals: base.decals,
      ambientFx: base.ambientFx,
      rainShelters: base.rainShelters,
      sections: base.sections,
      spawnPoints: base.spawnPoints,
      setPieces: base.setPieces,
      staticBatching: base.staticBatching,
      gates: [],
    },
    mission,
    levelWaves,
  );
}
