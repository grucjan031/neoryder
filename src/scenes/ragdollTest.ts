import roomData from '../data/scenes/ragdollTest.json';
import waveData from '../data/scenes/scientistTestWaves.json';
import { loadRoom } from '../world/roomSchema';
import { loadWaves } from '../world/waves';
import { RoomScene } from './roomScene';
import { roomTestRun } from './roomTest';

export class RagdollTest extends RoomScene {
  override readonly id = 'ragdoll-test';
  constructor(loadModels = true) {
    const room = loadRoom(roomData);
    super(
      room,
      roomTestRun(
        room,
        new URLSearchParams(
          typeof location === 'undefined' ? '' : location.search,
        ),
      ),
      loadWaves(waveData),
      { loadModels, manualEncounter: true },
    );
  }
}
