import type RAPIER from '@dimforge/rapier3d-compat';
import type { Camera, Group } from 'three';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { CollisionGroup, interactionGroups } from '../physics';
import {
  crowdHeight,
  HubCrowd,
  hubCrowd,
  hubCrowdTexts,
} from '../world/hubCrowd';
import type { CrowdPerson, CrowdWalker } from '../world/hubCrowd';
import type { FreeFloor } from '../world/hubGiveWay';
import { movementHeadcount, movementStage } from '../world/hubMovement';
import type { MovementProgress } from '../world/hubMovement';
import type { HubFocusBox } from '../world/hubStations';
import { HubCrowdView } from './hubCrowdView';
import { createFreeFloor } from './hubFreeFloor';

/** Cel rozmowy z kimś z tłumu; jeden na raz, bo liczy się tylko najbliższa osoba. */
export const CROWD_TARGET = 'crowd';
const RADIUS_M = 0.27;
/** Poniżej tej wysokości słychać megafon hali. */
const HALL_TOP_M = 1;

export interface CrowdLine {
  conversation: string;
  npc: string;
  text: string;
}

/** Tłum w scenie: symulacja, bryły, widok, zaczepki w przejściu i komunikaty z megafonu. */
export class HubCrowdLife {
  readonly sim: HubCrowd;
  readonly stage: number;
  private readonly view: HubCrowdView;
  private readonly bodies: {
    person: CrowdPerson;
    body: RAPIER.RigidBody;
    half: number;
  }[] = [];
  private barkS: number;
  private megaphoneS: number;
  private announced = 0;
  private readonly ear: Vec3 = { x: 0, y: Infinity, z: 0 };
  private near: CrowdPerson | null = null;
  /** Osoba, na którą gracz patrzy z zasięgu rozmowy. */
  private aim: CrowdPerson | null = null;
  private readonly owners = new Map<number, CrowdWalker | CrowdPerson>();
  private readonly free: FreeFloor<CrowdPerson>;

  constructor(
    rapier: typeof RAPIER,
    world: RAPIER.World,
    readonly headcount: number,
    private readonly rng: Rng,
    private readonly tuning: Tuning['hub'],
    private readonly say: (line: CrowdLine) => void,
    private readonly strike: (kind: 'jab' | 'cross', point: Vec3) => void,
  ) {
    this.stage = movementStage(headcount);
    this.sim = new HubCrowd(hubCrowd, headcount, rng.fork('people'), tuning);
    this.view = new HubCrowdView(this.sim, tuning);
    this.view.onStrike = (index, point): void => {
      const { x, y, z } = this.ear;
      if (
        Math.hypot(x - point.x, y - point.y, z - point.z) <
        tuning.crowdStrikeHearM
      )
        this.strike(index ? 'cross' : 'jab', { ...point });
    };
    this.barkS = tuning.crowdBarkPauseS / 2;
    this.megaphoneS = tuning.crowdMegaphoneS[0]! / 2;
    this.announced = rng.int(0, 1000);
    const groups = interactionGroups(CollisionGroup.World, 0xffff);
    for (const person of this.sim.people) {
      // Leżących osłania łóżko albo nosze.
      if (person.far || person.clip === 'lie') continue;
      const half = crowdHeight(person.clip, person.scale) / 2;
      const desc = rapier.ColliderDesc.cylinder(
        half,
        RADIUS_M * person.scale,
      ).setCollisionGroups(groups);
      const { x, y, z } = person.position;
      if (!person.walker && !person.stand) {
        world.createCollider(desc.setTranslation(x, y + half, z));
        continue;
      }
      const body = world.createRigidBody(
        rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
          x,
          y + half,
          z,
        ),
      );
      const { handle } = world.createCollider(desc, body);
      this.bodies.push({ person, body, half });
      this.owners.set(handle, person.walker ?? person);
    }
    this.free = createFreeFloor(
      rapier,
      world,
      this.owners,
      (who) => who.walker ?? who,
    );
  }

  static headcountFor(progress: MovementProgress): number {
    return movementHeadcount(progress);
  }

  get root(): Group {
    return this.view.root;
  }

  load(): Promise<void> {
    return this.view.load();
  }

  /** `quiet` = nikt inny teraz nie mówi i gracz nie ma otwartej stacji. */
  step(
    dt: number,
    player: Vec3,
    halfHeight: number,
    others: readonly Readonly<Vec3>[],
    quiet: boolean,
  ): void {
    const feet = player.y - halfHeight;
    const t = this.tuning;
    Object.assign(this.ear, player);
    this.sim.step(dt, player, feet, others, this.free);
    for (const { person, body, half } of this.bodies) {
      const { x, y, z } = person.position;
      if (person.stand && person.previous.x === x && person.previous.z === z)
        continue;
      // Schowany za kotarą nie zostawia niewidzialnej bryły. Położenie bez prędkości: kontroler postaci
      // zabierałby gracza ze sobą przy każdym otarciu.
      body.setTranslation({ x, y: person.hidden ? y - 40 : y + half, z }, true);
    }
    this.near = this.sim.nearest(player, feet, t.crowdTalkM);
    this.barkS -= dt;
    if (player.y < HALL_TOP_M) this.megaphoneS -= dt;
    if (!quiet) return;
    if (this.near && this.barkS <= 0) this.talk();
    else if (this.megaphoneS <= 0) this.announce();
  }

  private readonly reading = (text: string): number =>
    this.tuning.chatterLineBaseS + this.tuning.chatterLineCharS * text.length;

  /** Osoba, do której można zagadać; `focus` jest żywą bryłą (idący ją przesuwają). */
  target(
    eye: Vec3,
    yaw: number,
    pitch: number,
    feet: number,
  ): { id: string; focus: HubFocusBox } | null {
    this.aim = this.sim.aimed(eye, yaw, pitch, feet, this.tuning.crowdTalkM);
    return this.aim && { id: CROWD_TARGET, focus: this.aim.focus };
  }

  get targetName(): string | undefined {
    return hubCrowdTexts.groups.find(({ id }) => id === this.aim?.group)?.name;
  }

  /** Odzywa się zagadnięta osoba (`asked`) albo najbliższa, sama z siebie. */
  talk(asked = false): boolean {
    const person = asked ? this.aim : this.near;
    if (!person) return false;
    const line = this.sim.say(person, this.stage, this.reading);
    if (!line) return false;
    this.barkS = this.tuning.crowdBarkPauseS;
    this.say({ conversation: 'crowd', npc: line.name, text: line.text });
    return true;
  }

  private announce(): void {
    const { name, lines, late } = hubCrowdTexts.megaphone;
    const all = this.stage >= late.stage ? [...lines, ...late.lines] : lines;
    const [min, max] = this.tuning.crowdMegaphoneS;
    this.megaphoneS = this.rng.float(min!, max!);
    this.say({
      conversation: 'megaphone',
      npc: name,
      text: all[this.announced++ % all.length]!,
    });
  }

  render(alpha: number, dt: number): void {
    this.view.render(alpha, dt);
  }

  cull(camera: Camera, hidden: (point: Vec3) => boolean): void {
    this.view.cull(camera, hidden);
  }

  get visibleCount(): number {
    return this.view.visibleCount;
  }

  dispose(): void {
    this.view.dispose();
  }
}
