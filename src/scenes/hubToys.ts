import type { Object3D, Quaternion } from 'three';
import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { HubBilliard } from '../world/hubBilliard';
import { HubBoats } from '../world/hubBoats';
import { HubArcade, hubArcade } from '../world/hubArcade';
import type { ArcadeControls } from '../world/hubArcade';
import { HubRide, hubRide, planRide } from '../world/hubRide';
import { HubPuppets, currentPlay, hubPuppets } from '../world/hubPuppets';
import type { PuppetLine } from '../world/hubPuppets';
import { HubKnives } from '../world/hubKnives';
import type { KnivesOutcome } from '../world/hubKnives';
import type { HubEventKind } from '../world/hubPowerDip';
import type { HubLayout, HubPropDef } from '../world/hubSchema';
import type { HubPropTexts } from '../world/hubProps';
import { HubArcadeView } from './hubArcadeView';
import { HubRideView, RIDE_LEVER } from './hubRideView';
import { HubPuppetsView } from './hubPuppetsView';
import { HubKnivesView } from './hubKnivesView';
import { HubBilliardView, HubBoatsView } from './hubToysView';

export type HubToyKind =
  'billiard' | 'boats' | 'guitar' | 'knives' | 'puppets' | 'ride';

/** Skąd i dokąd patrzy gracz, gdy celuje w zabawkę. */
export interface HubToyAim {
  kind: HubPropDef['kind'];
  eye: Vec3;
  yaw: number;
  pitch: number;
}

const KNIFE_EVENTS: Readonly<Record<KnivesOutcome, HubEventKind>> = {
  bull: 'knifeBull',
  miss: 'knifeMiss',
  record: 'knifeRecord',
  good: 'knifeGood',
  poor: 'knifePoor',
};

export function isHubToy(kind: HubPropDef['kind']): kind is HubToyKind {
  return (
    kind === 'billiard' ||
    kind === 'boats' ||
    kind === 'guitar' ||
    kind === 'knives' ||
    kind === 'puppets' ||
    kind === 'ride'
  );
}

/** Zabawki stacji: bilard w barze, łódki na kanale, gitara na scenie, noże w filar i teatrzyk. Spina symulację z widokiem. */
export class HubToys {
  readonly billiard: HubBilliard | null = null;
  readonly boats: HubBoats | null = null;
  private readonly tableView: HubBilliardView | null = null;
  private readonly boatsView: HubBoatsView | null = null;
  readonly knives: HubKnives | null = null;
  readonly knivesView: HubKnivesView | null = null;
  readonly puppets: HubPuppets | null = null;
  readonly puppetsView: HubPuppetsView | null = null;
  readonly ride: HubRide | null = null;
  readonly rideView: HubRideView | null = null;
  private readonly rideRng: Rng;
  readonly arcade: HubArcade | null = null;
  private readonly arcadeView: HubArcadeView | null = null;
  /** Zapowiedź z głośnika wagonu, odbierana jak kwestia lalki. */
  private announced: string | null = null;
  /** Kwestia, która właśnie padła ze sceny; scena huba pokazuje ją w dymku. */
  private spoken: PuppetLine | null = null;
  private guitarS = 0;

  constructor(
    layout: HubLayout,
    parent: Object3D,
    private readonly t: Tuning['hub'],
    rng: Rng,
    private readonly bus: EventBus,
    texts: HubPropTexts['knives'],
    private readonly completed: ReadonlySet<string>,
    knivesBest = 0,
    arcadeBest = 0,
  ) {
    this.rideRng = rng.fork('ride');
    const machine = layout.props?.find((p) => p.kind === 'arcade');
    if (machine?.sit) {
      this.arcade = new HubArcade(
        machine.focus.position,
        t,
        rng.fork('arcade'),
        bus,
        arcadeBest,
      );
      this.arcadeView = new HubArcadeView(
        this.arcade,
        t,
        hubArcade,
        (machine.sit.yawDeg * Math.PI) / 180,
      );
      parent.add(this.arcadeView.mesh);
    }
    const lever = layout.props?.find((p) => p.kind === 'ride');
    if (lever) {
      const { x, y, z } = lever.focus.position;
      this.ride = new HubRide(
        {
          center: {
            x: x - RIDE_LEVER.x,
            y: y - RIDE_LEVER.y,
            z: z - RIDE_LEVER.z,
          },
          half: t.rideCarHalfM,
        },
        t,
        bus,
      );
      this.rideView = new HubRideView(this.ride, t);
      parent.add(this.rideView.root);
    }
    const table = layout.props?.find((p) => p.kind === 'billiard');
    if (table) {
      const { x, z } = table.focus.position;
      this.billiard = new HubBilliard(
        { x, y: 0, z },
        t,
        rng.fork('billiard'),
        bus,
      );
      this.tableView = new HubBilliardView(this.billiard, t);
      parent.add(this.tableView.root);
    }
    const board = layout.props?.find((p) => p.kind === 'knives');
    if (board) {
      this.knives = new HubKnives(
        board.focus.position,
        t,
        rng.fork('knives'),
        bus,
        knivesBest,
      );
      this.knivesView = new HubKnivesView(this.knives, t, texts);
      parent.add(this.knivesView.root);
    }
    const theatre = layout.props?.find((p) => p.kind === 'puppets');
    if (theatre) {
      this.puppets = new HubPuppets(
        currentPlay(hubPuppets.plays, completed),
        theatre.focus.position,
        t,
        bus,
      );
      this.puppetsView = new HubPuppetsView(this.puppets, t);
      parent.add(this.puppetsView.root);
    }
    const water = layout.setPieces?.find((p) => p.kind === 'waterSurface');
    const stand = layout.props?.find((p) => p.kind === 'boats');
    if (water && stand) {
      this.boats = new HubBoats(water.position.y, t, rng.fork('boats'), bus);
      this.boatsView = new HubBoatsView(this.boats, t, {
        ...stand.focus.position,
        y: t.boatStandTopM,
      });
      parent.add(this.boatsView.root);
    }
  }

  /** `true`, gdy zabawka zareagowała. */
  use(def: HubPropDef, aim: Omit<HubToyAim, 'kind'>): boolean {
    const { yaw } = aim;
    if (def.kind === 'puppets') {
      const line = this.puppets?.start() ?? null;
      this.spoken = line;
      return line !== null;
    }
    if (def.kind === 'ride') {
      this.announced =
        this.ride?.start(planRide(hubRide, this.completed, this.rideRng)) ??
        null;
      return this.announced !== null;
    }
    if (def.kind === 'knives')
      return this.knives?.throw(aim.eye, yaw, aim.pitch) ?? false;
    if (def.kind === 'billiard') {
      if (!this.billiard?.ready) return false;
      this.tableView?.stroke(yaw);
      return this.billiard.strike(yaw);
    }
    if (def.kind === 'boats')
      return (
        this.boats?.launch({
          x: def.focus.position.x + this.t.boatQuayOffset.x,
          y: this.t.boatQuayOffset.y,
          z: def.focus.position.z + this.t.boatQuayOffset.z,
        }) ?? false
      );
    if (def.kind !== 'guitar' || this.guitarS > 0) return false;
    this.guitarS = this.t.guitarCooldownS;
    this.bus.emit('hub_toy', { kind: 'guitar', point: def.focus.position });
    return true;
  }

  /** Krok automatu; sterowanie tylko, gdy gracz przy nim stoi. */
  stepArcade(dt: number, controls: ArcadeControls | null): HubEventKind | null {
    if (!this.arcade) return null;
    if (!controls) {
      this.arcade.leave();
      return null;
    }
    const end = this.arcade.step(dt, controls);
    return end && (end === 'record' ? 'arcadeRecord' : 'arcadeOver');
  }

  /** Zdarzenie, które mieszkańcy mogą skomentować. */
  step(dt: number, player: Vec3): HubEventKind | null {
    const shown = this.puppets?.step(dt, player);
    if (shown === 'end') return 'puppetsEnd';
    if (shown === 'left') return null;
    if (shown) this.spoken = shown;
    const ride = this.ride?.step(dt, player);
    if (ride === 'end') return 'rideEnd';
    if (ride && ride !== 'left') this.announced = ride.say;
    this.guitarS = Math.max(0, this.guitarS - dt);
    this.boats?.step(dt);
    const knife = this.knives?.step(dt);
    if (knife) return KNIFE_EVENTS[knife];
    const outcome = this.billiard?.step(dt);
    if (outcome === 'pot') return 'billiardPot';
    if (outcome === 'foul') return 'billiardFoul';
    return outcome === 'clear' ? 'billiardClear' : null;
  }

  /** Oddaje nową kwestię ze sceny dokładnie raz. */
  takeLine(): PuppetLine | null {
    const line = this.spoken;
    this.spoken = null;
    return line;
  }

  /** Zapowiedź z głośnika wagonu, dokładnie raz. */
  takeAnnouncement(): string | null {
    const line = this.announced;
    this.announced = null;
    return line;
  }

  /** `aim` tylko, gdy gracz celuje w zabawkę. */
  update(
    alpha: number,
    dt: number,
    eye: Vec3,
    aim: HubToyAim | null,
    facing: Quaternion | null,
  ): void {
    if (this.tableView && this.billiard) {
      const { x, z } = this.billiard.center;
      this.tableView.root.visible =
        Math.hypot(eye.x - x, eye.z - z) < this.t.billiardCullM;
      if (this.tableView.root.visible)
        this.tableView.update(
          alpha,
          dt,
          aim?.kind === 'billiard' ? aim.yaw : null,
        );
    }
    this.puppetsView?.update(alpha, dt);
    this.rideView?.update(alpha, dt);
    if (this.arcade) {
      const { x, y, z } = this.arcade.point;
      this.arcadeView?.update(
        alpha,
        dt,
        Math.hypot(eye.x - x, eye.y - y, eye.z - z),
      );
    }
    this.boatsView?.update(alpha, dt, facing);
    this.knivesView?.update(
      alpha,
      aim?.kind === 'knives'
        ? (this.knives?.aim(aim.eye, aim.yaw, aim.pitch) ?? null)
        : null,
    );
  }

  dispose(): void {
    this.tableView?.dispose();
    this.boatsView?.dispose();
    this.knivesView?.dispose();
    this.puppetsView?.dispose();
    this.rideView?.dispose();
    this.arcadeView?.dispose();
  }
}
