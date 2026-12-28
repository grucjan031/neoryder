import { Scene } from 'three';
import { EventBus } from '../../src/core/events';
import { GameLoop } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { RoomScene } from '../../src/scenes/roomScene';
import { roomTestRun } from '../../src/scenes/roomTest';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { roomDefinitions } from '../../src/world/rooms';
import type { RoomDefinition } from '../../src/world/roomSchema';
import { EXPANDED_HUB, expandedHubLayout, hubRoom } from './hubRoom';
import { missionRoom } from './missionRoom';
import waves from '../../src/data/waves/roomTest.json';

/** Pokój z prawdziwymi kolizjami sceny (drzwi, windy, skrzynie, ściany kuloodporne), bez wrogów. */
export async function openRoom(id: string) {
  const mission = missionRoom(id);
  const room = structuredClone(
    mission?.room ??
      (id === 'hideout'
        ? hubRoom()
        : id === EXPANDED_HUB
          ? hubRoom(expandedHubLayout())
          : roomDefinitions.get(id)!),
  ) as RoomDefinition;
  delete room.bossEnemy;
  const params = new URLSearchParams({ seed: 'probe' });
  const scene = new RoomScene(
    room,
    roomTestRun(room, params),
    { ...waves, spawnPoints: room.spawnPoints, waves: [] } as never,
    { manualEncounter: true, loadModels: false },
  );
  const bus = new EventBus();
  await scene.init(
    {
      bus,
      commands: new CommandRegistry(),
      rng: new Rng('probe'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: false,
    } as never,
    new Scene(),
  );
  return { room, scene, seeds: mission?.seeds ?? [], mission: !!mission };
}
