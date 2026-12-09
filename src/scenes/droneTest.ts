import type { Scene } from 'three';
import type { GameContext } from '../core/context';
import type { InputSnapshot } from '../core/input';
import { createIndexedDbSaveStore } from '../core/save';
import { droneBase } from '../allies/drone/droneSchema';
import data from '../data/scenes/droneTest.json';
import { roomDefinitions } from '../world/rooms';
import { WaveDirector, wavesSchema } from '../world/waves';
import { RoomScene } from './roomScene';
import { roomTestRun } from './roomTest';
import { protoBaseWaves, protoParams } from './prototypeScene';

export async function createDroneTest() {
  const room = roomDefinitions.get(data.roomId)!;
  const run = roomTestRun(room, protoParams());
  const saved = await createIndexedDbSaveStore().loadMeta();
  run.loadout = {
    ...run.loadout,
    drone: saved?.meta.drone ?? { core: droneBase.defaultCore },
  };
  return new DroneTest(room, run, protoBaseWaves(room), {
    manualEncounter: true,
  });
}
class DroneTest extends RoomScene {
  override readonly id = 'drone-test';
  private waveDirector?: WaveDirector;
  private stopWaves?: () => void;
  override async init(ctx: GameContext, three: Scene) {
    await super.init(ctx, three);
    if (this.disposed) return;
    const director = new WaveDirector(
      wavesSchema.parse(data.waves),
      {
        spawn: (kind, p) => this.spawnEnemy(kind, p),
        playerPosition: () => this.playerSnapshot().position,
      },
      ctx.bus,
      ctx.rng.fork(this.id),
    );
    this.waveDirector = director;
    this.stopWaves = ctx.bus.on('wave_cleared', ({ wave }) => {
      if (wave === director.totalWaves) director.start();
    });
    director.start();
  }
  override step(dt: number, input: InputSnapshot) {
    super.step(dt, input);
    this.waveDirector?.step(dt);
  }
  override dispose() {
    this.stopWaves?.();
    this.waveDirector?.dispose();
    super.dispose();
  }
}
