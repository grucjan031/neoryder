import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { EventBus, EntityId } from '../core/events';
import type { HeldKind } from '../combat/heldItem';
import { tuning } from '../core/tuning';
import type { Tuning } from '../core/tuning';
import { HandRig } from './handRig';
import type { HandPose } from './handPoses';
import { spellGestures } from './spellGestures';
import type { SpellGesture } from './spellGestures';

// Układ kamery, metry i radiany YXZ: spoczynek poza dolną krawędzią kadru; gest wnętrzem dłoni do przodu.
const REST = {
  pos: new Vector3(-0.31, -0.8, -0.38),
  rot: new Euler(0.15, -0.18, -0.2, 'YXZ'),
};
/** Moc bez własnego gestu dostaje pchnięcie. */
const DEFAULT = spellGestures.get('push')!;
/** Ramię wchodzi w kadr i z niego schodzi w tym ułamku gestu. */
const RAISE = 0.6;

export class FppOffhand {
  readonly rig = new HandRig('L');
  readonly root = this.rig.root;
  private elapsed = Infinity;
  private enabled = false;
  private gesture: SpellGesture = DEFAULT;
  private sustained = false;
  private readonly off: () => void;
  private readonly base = new Matrix4();
  private readonly cast = new Matrix4();
  private readonly position = new Vector3();
  private readonly quaternion = new Quaternion();
  private readonly scale = new Vector3(1, 1, 1);
  private readonly castPosition = new Vector3();
  private readonly castQuaternion = new Quaternion();
  private readonly castScale = new Vector3();
  private readonly from = new Vector3();
  private readonly turn = new Quaternion();
  private readonly euler = new Euler(0, 0, 0, 'YXZ');

  constructor(
    bus: EventBus,
    owner: EntityId,
    private readonly t: Pick<Tuning, 'hands'> = tuning,
  ) {
    this.off = bus.on('power_used', ({ user, power }) => {
      if (user !== owner || !this.enabled) return;
      this.gesture = spellGestures.get(power) ?? DEFAULT;
      this.elapsed = 0;
    });
  }

  /** Czy moc wciąż trzyma cel: gest `sustain` nie opada, dopóki trwa. */
  sustain(holding: boolean): void {
    this.sustained = holding;
  }

  load(loadModels = true): Promise<void> {
    return this.rig.load(loadModels);
  }

  place(
    camera: Matrix4,
    frameDt: number,
    shown: HeldKind,
    twin: boolean,
    support: Matrix4 | null = null,
    supportPose: HandPose = 'support',
    gripOpen = 0,
  ): void {
    this.enabled = shown !== 'blade' || !twin;
    if (!this.enabled) this.elapsed = Infinity;
    this.elapsed += Math.max(0, frameDt);
    const h = this.t.hands;
    const g = this.gesture;
    const durationS = Math.max(Number.EPSILON, h.castS * g.scale);
    if (this.sustained && g.sustain)
      this.elapsed = Math.min(this.elapsed, durationS * g.outAt);
    const t = this.elapsed / durationS;
    const active = t < 1;
    this.root.visible = this.enabled && (support !== null || active);
    // Szybkie wejście ręki i łagodniejszy powrót; zerowa prędkość na szczycie.
    const raise = g.windEnd * RAISE;
    const amount = !active
      ? 0
      : t < raise
        ? 1 - (1 - t / raise) ** 2
        : t < g.holdUntil
          ? 1
          : (1 - (t - g.holdUntil) / (1 - g.holdUntil)) ** 2;
    const throwing = Math.min(
      1,
      Math.max(0, (t - g.windEnd) / (g.outAt - g.windEnd)),
    );
    const k = 1 - (1 - throwing) ** 3;
    const basePose =
      shown === 'gun' ? supportPose : support ? 'gripBlade' : 'relaxed';
    if (!active && basePose === 'gripBlade' && gripOpen > 0)
      this.rig.setPose(basePose, 'looseBlade', gripOpen);
    else if (t < g.windEnd) this.rig.setPose(basePose, g.wind.pose, amount);
    else if (t < g.holdUntil) this.rig.setPose(g.wind.pose, g.out.pose, k);
    else this.rig.setPose(basePose, g.out.pose, amount);
    this.rig.straighten();
    if (support) {
      this.base
        .copy(support)
        .multiply(
          this.rig
            .socketMatrix(
              shown === 'blade'
                ? 'socket_blade'
                : supportPose === 'bowHandle'
                  ? 'socket_gun'
                  : 'socket_support',
            )
            .invert(),
        );
    } else {
      this.quaternion.setFromEuler(REST.rot);
      this.base
        .compose(REST.pos, this.quaternion, this.scale)
        .premultiply(camera);
    }
    const { wind, out } = g;
    this.from.set(...wind.pos).lerp(this.castPosition.set(...out.pos), k);
    this.quaternion.setFromEuler(this.euler.set(...wind.rot));
    this.quaternion.slerp(
      this.turn.setFromEuler(this.euler.set(...out.rot)),
      k,
    );
    this.cast
      .compose(this.from, this.quaternion, this.scale.set(1, 1, 1))
      .premultiply(camera);
    this.base.decompose(this.position, this.quaternion, this.scale);
    this.cast.decompose(this.castPosition, this.castQuaternion, this.castScale);
    this.position.lerp(this.castPosition, amount);
    this.quaternion.slerp(this.castQuaternion, amount);
    this.root.matrix.compose(this.position, this.quaternion, this.scale);
    this.rig.reach(camera);
    this.root.matrixWorldNeedsUpdate = true;
    // Rdzeń w dłoni rozpala się przy wyrzucie, w zamachu tylko tli.
    this.rig.setGlow(amount * (0.35 + 0.65 * k), h.castGlow);
  }

  dispose(): void {
    this.off();
    this.rig.dispose();
  }
}
