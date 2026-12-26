import type { Group } from 'three';
import type { GameContext } from '../core/context';
import type { EntityId } from '../core/events';
import type { EnemyManager } from '../enemies/manager';
import type { PlayerController } from '../player/playerController';
import { PerkSystem } from '../progression/perks';
import type { PerkContext, PerkTarget } from '../progression/perks';
import { PerkFxRenderer } from '../render/perkFxRenderer';
import type { FxDensity } from '../render/spells/fxDensity';

export interface ScenePerksDeps extends Omit<
  PerkContext,
  | 'user'
  | 'bus'
  | 'tuning'
  | 'targets'
  | 'stats'
  | 'userPosition'
  | 'refreshDash'
> {
  ctx: GameContext;
  player: PlayerController;
  playerStats: PerkContext['stats'][number];
  manager(): EnemyManager;
  owned(id: string): boolean;
}

function targetsOf(manager: EnemyManager): PerkTarget[] {
  const list: PerkTarget[] = [];
  manager.forEach((enemy) => {
    if (enemy.removed) return;
    const { position } = enemy.current;
    list.push({
      id: enemy.id,
      position: {
        ...position,
        y: position.y + (enemy.definition.body?.centerY ?? 0),
      },
      footY: position.y,
    });
  });
  return list;
}

/** Perki talentów w scenie walki: logika (`PerkSystem`) i obraz (`PerkFxRenderer`). */
export class ScenePerks extends PerkSystem {
  private readonly fx: PerkFxRenderer;
  /** Pule efektów dla obecnego zestawu; `attach` woła je też po zmianie perków. */
  private readonly prepare?: () => void;

  constructor(root: Group, deps: ScenePerksDeps) {
    const { ctx, player, playerStats, manager, owned, ...rest } = deps;
    const user: EntityId = player.id;
    super(
      {
        ...rest,
        user,
        bus: ctx.bus,
        tuning: ctx.tuning,
        // Obie instancje jak w `TalentSystem`: walka i ruch.
        stats: [playerStats, player.stats],
        targets: () => targetsOf(manager()),
        userPosition: () => player.getState().position,
        refreshDash: () => player.refreshDash(),
      },
      owned,
    );
    this.fx = new PerkFxRenderer(ctx.bus, user);
    root.add(this.fx.root);
    this.prepare = () => this.fx.prepare(owned);
    this.prepare();
  }

  /** Pule efektów do rozgrzewki shaderów (`WarmShow`). */
  get fxRoot(): Group {
    return this.fx.root;
  }

  override attach(): void {
    super.attach();
    this.prepare?.();
  }

  render(frameDt: number, ctx: GameContext, density?: FxDensity): void {
    this.fx.advance(frameDt, ctx.camera?.position, density);
  }

  override dispose(): void {
    super.dispose();
    this.fx.dispose();
  }
}
