import { Ball, QueryFilterFlags, type World } from '@dimforge/rapier3d-compat';
import type { GameContext } from '../core/context';
import { loadSettings } from '../core/save';
import { CollisionGroup, interactionGroups } from '../physics';
import type { CameraPose } from '../player/fpsCamera';
import { deathOverlay } from '../ui/endPrompt';

export class DeathSequence {
  private readonly overlay?: HTMLElement;
  private readonly settings = loadSettings();
  private start?: CameraPose;
  private drop = 0;
  private previous = 0;
  private elapsed = 0;

  constructor(
    private readonly ctx: GameContext,
    cause?: string,
  ) {
    if (typeof document !== 'undefined') this.overlay = deathOverlay(cause);
    ctx.audio?.setMuffled(true);
  }

  get ready(): boolean {
    return this.elapsed >= this.ctx.tuning.run.deathLockS;
  }

  step(dt: number): void {
    this.previous = this.elapsed;
    this.elapsed += dt;
  }

  render(pose: CameraPose, alpha: number, world: World): void {
    const t = this.ctx.tuning.camera;
    const time = this.previous + (this.elapsed - this.previous) * alpha;
    if (this.overlay)
      this.overlay.style.opacity = String(
        Math.min(1, Math.max(0, (time - t.deathFadeStartS) / t.deathFadeS)),
      );
    if (!this.start) {
      this.start = structuredClone(pose);
      // Po przechyle najniższym punktem obrazu bywa róg bliskiej płaszczyzny.
      const camera = this.ctx.camera;
      const near = camera?.near ?? 0;
      const halfHeight = near * Math.tan((pose.fov * Math.PI) / 360);
      const radius = Math.max(
        t.deathClearanceM,
        Math.hypot(near, halfHeight, halfHeight * (camera?.aspect ?? 1)),
      );
      const hit = world.castShape(
        pose.position,
        { x: 0, y: 0, z: 0, w: 1 },
        { x: 0, y: -1, z: 0 },
        new Ball(radius),
        0,
        Math.max(0, pose.position.y - this.ctx.tuning.level.killPlaneY),
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Player, CollisionGroup.World),
      );
      this.drop = hit?.time_of_impact ?? this.ctx.tuning.player.eyeHeight;
    }
    const start = this.start;
    const u = this.settings.reduceMotion ? 0 : Math.min(1, time / t.deathFallS);
    const turn = u * u * (3 - 2 * u);
    pose.position = {
      ...start.position,
      y: start.position.y - this.drop * u * u,
    };
    pose.yaw = start.yaw;
    pose.pitch =
      start.pitch + ((t.deathPitchDeg * Math.PI) / 180 - start.pitch) * turn;
    pose.roll = this.settings.cameraTilt
      ? start.roll + ((t.deathRollDeg * Math.PI) / 180 - start.roll) * turn
      : 0;
    pose.fov = start.fov;
  }

  dispose(): void {
    this.overlay?.remove();
    this.ctx.audio?.setMuffled(false);
  }
}
