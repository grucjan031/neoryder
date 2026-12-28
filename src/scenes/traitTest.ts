import type { Scene } from 'three';
import type { GameContext } from '../core/context';
import { RoomScene } from './roomScene';
import { roomTestRun, testRoomById } from './roomTest';
import { loadWaves } from '../world/waves';
import waves from '../data/waves/roomTest.json';
import { traits } from '../enemies/traits/traitSchema';

export class TraitTest extends RoomScene {
  override readonly id = 'trait-test';
  private offTrait?: () => void;
  constructor(
    private params = new URLSearchParams(
      typeof location === 'undefined' ? '' : location.search,
    ),
    loadModels = true,
  ) {
    const room = testRoomById('indoorTest')!;
    super(
      room,
      roomTestRun(room, params),
      loadWaves({ ...waves, maxAlive: 5 }),
      { manualEncounter: true, loadModels },
    );
  }
  override async init(ctx: GameContext, three: Scene) {
    await super.init(ctx, three);
    if (this.disposed) return;
    const reset = (id: string) => {
      if (!traits.has(id)) return [...traits.keys()].join(', ');
      this.prepareEncounter({
        invulnerable: false,
        passive: false,
        position: { ...testRoomById('indoorTest')!.playerSpawn },
      });
      this.spawnEnemy('executor', { x: 0, y: 0, z: -3 }, undefined, {
        traits: [id],
      });
      for (const x of [-2, 2]) this.spawnEnemy('assaulter', { x, y: 0, z: -3 });
      return id;
    };
    reset(this.params.get('trait') ?? 'volatile');
    this.offTrait = ctx.commands?.register('trait', 'trait <id>', (args) =>
      reset(args[0] ?? ''),
    );
  }
  override dispose() {
    this.offTrait?.();
    super.dispose();
  }
}
