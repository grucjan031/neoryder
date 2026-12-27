import type { EntityId, EventBus } from '../core/events';
import type { Tuning } from '../core/tuning';
import type { PlayerState } from './playerController';

/** Kroki gracza do odsłuchu: odstęp rośnie z prędkością, żeby sprint nie brzmiał jak terkot. */
export class PlayerFootsteps {
  private travelled = 0;

  constructor(
    private readonly tuning: Tuning,
    private readonly id: EntityId,
    private readonly bus: EventBus,
  ) {}

  update(dt: number, state: PlayerState): void {
    const t = this.tuning.audio.footstep;
    const speed = Math.hypot(state.velocity.x, state.velocity.z);
    const strideM = t.strideBaseM + t.strideSpeedS * speed;
    if (
      !state.grounded ||
      state.sliding ||
      state.dashS > 0 ||
      state.knocked ||
      speed < t.minSpeed
    ) {
      // Pierwszy krok po ruszeniu słychać po połowie odstępu.
      this.travelled = strideM / 2;
      return;
    }
    this.travelled += speed * dt;
    if (this.travelled < strideM) return;
    this.travelled %= strideM;
    this.bus.emit('player_footstep', {
      id: this.id,
      point: {
        x: state.position.x,
        y: state.position.y - state.height / 2,
        z: state.position.z,
      },
      speed,
    });
  }
}
