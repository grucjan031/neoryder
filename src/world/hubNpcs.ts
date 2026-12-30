import { z } from 'zod';
import type { Vec3 } from '../core/math';
import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import {
  easeShift,
  freshPassing,
  keepOff,
  mustHalt,
  passAside,
} from './hubGiveWay';
import type { FreeFloor, Passing, Shift } from './hubGiveWay';
import type { HubNpcDef, NpcRoute, NpcAnimation } from './hubSchema';
import type { HubFocusBox } from './hubStations';
import type { NpcActivity } from './hubNpcActivities';

const missionIdSchema = z.string().regex(/^[a-z0-9_-]+$/);

export const npcConversationSchema = z
  .object({
    id: z.string().min(1),
    npcs: z.array(z.string().min(1)).min(1).max(3),
    radiusM: z.number().finite().positive().optional(),
    /** Rozmowa pojawia się po ukończeniu `after` i znika po ukończeniu `until` (id misji). */
    after: missionIdSchema.optional(),
    until: missionIdSchema.optional(),
    lines: z
      .array(z.object({ npc: z.string().min(1), text: z.string().min(1) }))
      .min(1),
  })
  .superRefine((conversation, ctx) => {
    if (new Set(conversation.npcs).size !== conversation.npcs.length)
      ctx.addIssue({
        code: 'custom',
        path: ['npcs'],
        message: 'Uczestnicy rozmowy muszą być różni.',
      });
    conversation.lines.forEach((line, index) => {
      if (!conversation.npcs.includes(line.npc))
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'npc'],
          message: 'Mówiący NPC musi należeć do uczestników rozmowy.',
        });
    });
  });
export type NpcConversation = z.infer<typeof npcConversationSchema>;

const reactionLinesSchema = z
  .array(
    z
      .string()
      .min(1)
      .refine((text) => text.trim().length > 0),
  )
  .min(1);

/** Teksty rozmów (`src/data/hub/npcs.pl.json`). */
export const npcTextsSchema = z.object({
  talkPrompt: z.string().min(1),
  /** Nazwa nadawcy radiowego → NPC, przy którym stoi odbiornik. */
  radioVoices: z.record(z.string().min(1), z.string().min(1)).optional(),
  conversations: z.array(npcConversationSchema).optional(),
  npcs: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      role: z.string().min(1),
      lines: z.array(z.string().min(1)).min(1),
      /** Ile pierwszych kwestii dotyczy bieżącej pory; rozmowa zaczyna się od nich. */
      fresh: z.number().int().positive().optional(),
      reactions: z
        .object({
          firstVisit: reactionLinesSchema.optional(),
          victory: reactionLinesSchema.optional(),
          death: reactionLinesSchema.optional(),
          /** Zamiast `victory` przy powrocie z tej misji (klucz: id misji). */
          afterMission: z
            .record(missionIdSchema, reactionLinesSchema)
            .optional(),
        })
        .optional(),
      /**
       * Kwestie zależne od kampanii, dołączane do puli rozmowy: od ukończenia `after`
       * (bez niego od początku) do ukończenia `until`.
       */
      campaignLines: z
        .array(
          z
            .object({
              after: missionIdSchema.optional(),
              until: missionIdSchema.optional(),
              lines: reactionLinesSchema,
            })
            .refine(
              ({ after, until }) => after !== undefined || until !== undefined,
              {
                message: 'Kwestia kampanii wymaga `after` albo `until`.',
              },
            ),
        )
        .optional(),
    }),
  ),
});
export type NpcTexts = z.infer<typeof npcTextsSchema> & {
  residents?: readonly HubNpcDef[];
};
export type NpcText = NpcTexts['npcs'][number];

export function loadNpcTexts(
  data: unknown,
  npcs?: readonly HubNpcDef[],
): NpcTexts {
  const texts = npcTextsSchema.parse(data);
  const ids = new Set<string>();
  for (const conversation of texts.conversations ?? []) {
    if (ids.has(conversation.id))
      throw new Error(`Powtórzona rozmowa: ${conversation.id}.`);
    ids.add(conversation.id);
    for (const id of conversation.npcs)
      if (
        npcs &&
        !npcs.some((npc) => npc.id === (texts.radioVoices?.[id] ?? id))
      )
        throw new Error(`Nieznany NPC w rozmowie ${conversation.id}: ${id}.`);
  }
  return npcs ? { ...texts, residents: npcs } : texts;
}

/** Wymiary kolidera NPC (cylinder pionowy) i bryły `focus` do wyboru promieniem. */
export const NPC_RADIUS_M = 0.4;
export const NPC_STANDING_HEIGHT_M = 1.8;
export const NPC_SEATED_HEIGHT_M = 1.35;
/** Leżący: grubość ciała pod kocem i odległość osi korzenia od pleców. */
export const NPC_LYING_HEIGHT_M = 0.5;
const NPC_LYING_BACK_M = 0.12;

export const isSeated = (npc: Pick<HubNpcDef, 'animation'>): boolean =>
  npc.animation?.startsWith('Sitting') ?? false;

/** Kotwiczy miednicę nad siedziskiem również podczas obrotu tułowia. Offset w osiach modelu. */
export function npcRootPosition(
  npc: HubNpcDef,
  yaw = (npc.rotationDeg * Math.PI) / 180,
  position: Vec3 = { ...npc.position, y: npc.position.y ?? 0 },
  out: Vec3 = { x: 0, y: 0, z: 0 },
): Vec3 {
  const base = position;
  out.x = base.x;
  out.y = base.y;
  out.z = base.z;
  if (npc.bedRest || npc.lying) {
    const halfLength = (NPC_STANDING_HEIGHT_M * (npc.scale ?? 1)) / 2;
    if (npc.lying) out.y += NPC_LYING_BACK_M * (npc.scale ?? 1);
    out.x += halfLength * Math.sin(yaw);
    out.z += halfLength * Math.cos(yaw);
    return out;
  }
  if (!isSeated(npc) || !npc.seat) return out;
  const { heightM, offset } = npc.seat;
  const scale = npc.scale ?? 1;
  const width = scale * (npc.look?.girth ?? 1);
  out.x += (Math.cos(yaw) * offset.x + Math.sin(yaw) * offset.z) * width;
  out.y += heightM + offset.y * scale;
  out.z += (-Math.sin(yaw) * offset.x + Math.cos(yaw) * offset.z) * width;
  return out;
}

export function npcHeight(
  npc: Pick<HubNpcDef, 'animation' | 'scale' | 'bedRest' | 'lying'>,
): number {
  if (npc.lying) return NPC_LYING_HEIGHT_M * (npc.scale ?? 1);
  if (npc.bedRest) return NPC_RADIUS_M * 2 * (npc.scale ?? 1);
  return (
    (isSeated(npc) ? NPC_SEATED_HEIGHT_M : NPC_STANDING_HEIGHT_M) *
    (npc.scale ?? 1)
  );
}
export function npcRadius(npc: Pick<HubNpcDef, 'scale'>): number {
  return NPC_RADIUS_M * (npc.scale ?? 1);
}

/** Bryła `focus` NPC wyliczona z kolidera: pion od podłogi do czubka głowy. */
export function npcFocusBox(
  npc: HubNpcDef,
  position = npc.position,
): HubFocusBox {
  const height = npcHeight(npc);
  const base = position.y ?? 0;
  return {
    position: { x: position.x, y: base + height / 2, z: position.z },
    size: { x: npcRadius(npc) * 2, y: height, z: npcRadius(npc) * 2 },
  };
}

export interface NpcLine {
  id: string;
  name: string;
  role: string;
  line: string;
}

/**
 * Kolejność kwestii: każdy NPC ma własny licznik; kolejne `talk` daje kolejne kwestie w pętli.
 * `startAt` wybiera pierwszą kwestię NPC w tej wizycie (losowo ze seeda), żeby każda wizyta
 * nie zaczynała się od tego samego zdania.
 */
export class NpcDialogue {
  private readonly cursor = new Map<string, number>();

  constructor(
    private readonly texts: readonly NpcText[],
    private readonly startAt: (id: string, count: number) => number = () => 0,
  ) {}

  has(id: string): boolean {
    return this.texts.some((npc) => npc.id === id);
  }

  talk(id: string): NpcLine | null {
    const npc = this.texts.find((entry) => entry.id === id);
    if (!npc) return null;
    const index =
      this.cursor.get(id) ??
      Math.max(0, Math.floor(this.startAt(id, npc.fresh ?? npc.lines.length))) %
        npc.lines.length;
    this.cursor.set(id, (index + 1) % npc.lines.length);
    return {
      id,
      name: npc.name,
      role: npc.role,
      line: npc.lines[index]!,
    };
  }
}

export interface NpcLookParams {
  /** Zasięg, w którym NPC zwraca się do gracza (m). */
  rangeM: number;
  /** Prędkość obrotu tułowia (rad/s). */
  turnSpeedRadS: number;
  /** Maksymalne odchylenie głowy względem tułowia (rad). */
  headMaxRad: number;
  /** Maksymalne odchylenie tułowia od kierunku bazowego (rad). */
  bodyMaxRad: number;
}

export interface NpcLookState {
  bodyYaw: number;
  headYaw: number;
}

const TAU = Math.PI * 2;
export const wrapAngle = (angle: number): number =>
  angle - TAU * Math.round(angle / TAU);

/**
 * Obrót NPC do gracza: głowa podąża szybciej (w zakresie `headMaxRad`), tułów powoli i tylko
 * tyle, ile trzeba, by głowa wróciła w zakres; poza zasięgiem wszystko wraca do pozy bazowej.
 * Kąty to yaw kierunku patrzenia (0 = +Z, patrz `hubNpcSchema`).
 */
export function updateNpcLook(
  state: NpcLookState,
  baseYaw: number,
  npc: Vec3,
  /** Cel spojrzenia: domyślnie gracz, w rozmowach podsłuchanych mówiący uczestnik. */
  player: Vec3,
  dt: number,
  params: NpcLookParams,
): NpcLookState {
  const dx = player.x - npc.x;
  const dz = player.z - npc.z;
  const near = Math.hypot(dx, dz) <= params.rangeM;
  const targetYaw = near ? Math.atan2(dx, dz) : baseYaw;
  const step = params.turnSpeedRadS * dt;
  const toward = (from: number, to: number, limit: number): number => {
    const delta = wrapAngle(to - from);
    return from + Math.max(-limit, Math.min(limit, delta));
  };
  // Tułów: cel w obrębie zakresu wokół bazy.
  const bodyGoal =
    baseYaw +
    Math.max(
      -params.bodyMaxRad,
      Math.min(params.bodyMaxRad, wrapAngle(targetYaw - baseYaw)),
    );
  const bodyYaw = toward(state.bodyYaw, bodyGoal, step);
  const headGoal = Math.max(
    -params.headMaxRad,
    Math.min(params.headMaxRad, wrapAngle(targetYaw - bodyYaw)),
  );
  const headYaw =
    state.headYaw +
    Math.max(-step * 2.5, Math.min(step * 2.5, headGoal - state.headYaw));
  return { bodyYaw, headYaw };
}

export interface NpcRouteState {
  position: Vec3;
  segment: number;
  direction: 1 | -1;
  pauseLeft: number;
  yaw: number;
  moving: boolean;
}
/** Czas postoju w punkcie: własny postój punktu albo wspólna pauza trasy. */
const pauseAt = (route: NpcRoute, index: number): number =>
  route.points[index]?.stop?.pauseS ?? route.pauseS ?? 0;

export function createNpcRouteState(npc: HubNpcDef): NpcRouteState {
  return {
    position: { ...npc.position, y: npc.position.y ?? 0 },
    segment: 0,
    direction: 1,
    pauseLeft: npc.route ? pauseAt(npc.route, 0) : 0,
    yaw: (npc.rotationDeg * Math.PI) / 180,
    moving: false,
  };
}
/** Gracz dalej za NPC niż tyle (m) wzdłuż kierunku ruchu nie blokuje trasy. */
const NPC_CONTACT_BEHIND_M = 0.2;

export interface NpcRouteContext {
  playerOnLevel?: boolean;
  player: Vec3;
  talking: boolean;
  tuning: Tuning['hub'];
  /** Suma promieni kolidera NPC i kapsuły gracza (bez zapasu); brak = bez strefy kontaktu. */
  contactRadiusM?: number;
}

function arriveAtRoutePoint(
  state: NpcRouteState,
  route: NpcRoute,
  next: number,
): void {
  state.segment = next;
  if (
    route.mode === 'pingpong' &&
    (next === 0 || next === route.points.length - 1)
  )
    state.direction = state.direction === 1 ? -1 : 1;
  state.pauseLeft = pauseAt(route, next);
  if (state.pauseLeft > 0) state.moving = false;
}

/** Mutuje serializowalny stan; żadnych obiektów renderu, zegara ani losowości. */
export function stepNpcRoute(
  state: NpcRouteState,
  route: NpcRoute,
  dt: number,
  ctx: NpcRouteContext,
): void {
  state.moving = false;
  if (!(dt > 0) || ctx.talking) return;
  let left = dt;
  let emptySegments = 0;
  while (left > 0) {
    if (state.pauseLeft > 0) {
      const wait = Math.min(left, state.pauseLeft);
      state.pauseLeft -= wait;
      left -= wait;
      const yawDeg = route.points[state.segment]?.stop?.yawDeg;
      if (yawDeg !== undefined) {
        const turn = ctx.tuning.npcWalkTurnRadS * wait;
        const delta = wrapAngle((yawDeg * Math.PI) / 180 - state.yaw);
        state.yaw += Math.max(-turn, Math.min(turn, delta));
      }
      emptySegments = 0;
      if (left <= 0) return;
    }
    const next =
      (state.segment + state.direction + route.points.length) %
      route.points.length;
    const target = route.points[next]!;
    const dx = target.x - state.position.x,
      dz = target.z - state.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= Number.EPSILON) {
      arriveAtRoutePoint(state, route, next);
      if (++emptySegments >= route.points.length * 2) return;
      continue;
    }
    emptySegments = 0;
    const px = ctx.player.x - state.position.x,
      pz = ctx.player.z - state.position.z;
    const playerDistance = Math.hypot(px, pz);
    if (
      ctx.playerOnLevel !== false &&
      playerDistance < ctx.tuning.npcYieldRadiusM &&
      (playerDistance === 0 ||
        (px * dx + pz * dz) / (playerDistance * distance) >=
          ctx.tuning.npcYieldConeCos)
    )
      return;
    const speed = route.speedMS ?? ctx.tuning.npcWalkSpeedMS;
    if (!(speed > 0)) return;
    if (ctx.playerOnLevel !== false && ctx.contactRadiusM !== undefined) {
      const reach = Math.min(speed * left, distance) / distance;
      const along = (px * dx + pz * dz) / distance;
      if (
        along >= -NPC_CONTACT_BEHIND_M &&
        Math.hypot(px - dx * reach, pz - dz * reach) <
          ctx.contactRadiusM + ctx.tuning.npcContactMarginM
      )
        return;
    }
    const travelS = Math.min(left, distance / speed);
    const amount = Math.min(1, (travelS * speed) / distance);
    state.position.x += dx * amount;
    state.position.z += dz * amount;
    const turn = ctx.tuning.npcWalkTurnRadS * travelS;
    const delta = wrapAngle(Math.atan2(dx, dz) - state.yaw);
    state.yaw += Math.max(-turn, Math.min(turn, delta));
    state.moving = true;
    left -= travelS;
    if (amount < 1) return;
    state.position.x = target.x;
    state.position.z = target.z;
    arriveAtRoutePoint(state, route, next);
  }
}

/** Pule wstawek animacji wg animacji bazowej; bazowe spoza mapy nie mają wstawek. */
export const NPC_IDLE_VARIETY: Readonly<
  Partial<Record<NpcAnimation, readonly NpcAnimation[]>>
> = {
  Idle_Loop: ['Idle_Talking_Loop', 'Interact', 'PickUp_Table'],
  Idle_Talking_Loop: ['Idle_Loop', 'Interact'],
  Sitting_Idle_Loop: ['Sitting_Talking_Loop'],
  Sitting_Talking_Loop: ['Sitting_Idle_Loop'],
};

/** Wspólny stan symulacji dla kolidera, fokusowania, rozmów i widoku. */
export class NpcRuntime {
  readonly route: NpcRouteState;
  readonly position: Vec3;
  readonly previousPosition: Vec3;
  readonly focus: HubFocusBox;
  look: NpcLookState;
  previousBodyYaw: number;
  previousHeadYaw = 0;
  previousTravelM = 0;
  travelM = 0;
  previousNod = 0;
  nod = 0;
  private nodLeftS = 0;
  private greeted = false;
  readonly baseYaw: number;
  /** Bieżąca wstawka animacji (null = bazowa) i czas do jej końca lub do następnej. */
  idleClip: NpcAnimation | null = null;
  idleLeftS: number;
  /** Tułów i głowa wracają do kierunku bazowego, ignorując gracza (np. podczas podawania zupy). */
  faceBase = false;
  /** Zewnętrzne sterowanie (spotkanie z kotem): trasa i patrzenie wstrzymane, pozycję i yaw ustawia sterujący. */
  controlled = false;
  /** Obudzony przez gracza (zlecenie): otwiera oczy, ale zostaje na swoim miejscu. */
  awake = false;
  /** Pyta scenę o wolną podłogę; bez tego mieszkaniec na trasie staje przed graczem, zamiast go obejść. */
  freeFloor: FreeFloor<string> | null = null;
  /** Odsunięcie od trasy przy mijaniu gracza (`position` już je zawiera). */
  private readonly shift: Shift = { x: 0, z: 0 };
  private readonly passing: Passing = freshPassing();
  /** Wymuszona poza animacji w czasie sterowania (null = bazowa). */
  pose: NpcAnimation | null = null;
  private readonly idleRng: Rng;
  constructor(
    readonly def: HubNpcDef,
    private readonly tuning: Tuning['hub'],
    rng: Rng = new Rng(def.id),
    readonly activity?: NpcActivity,
  ) {
    this.idleRng = rng;
    this.idleLeftS = this.idleRng.float(0, this.tuning.npcIdleVarietyS[1] ?? 0);
    this.route = createNpcRouteState(def);
    this.position = this.route.position;
    this.previousPosition = { ...this.position };
    this.baseYaw = this.route.yaw;
    this.look = { bodyYaw: this.baseYaw, headYaw: 0 };
    this.previousBodyYaw = this.baseYaw;
    this.focus = npcFocusBox(def, this.position);
  }
  step(
    dt: number,
    player: Vec3,
    talking: boolean,
    playerRadiusM?: number,
    speaking = false,
    lookAt?: Vec3 | null,
    playerOnLevel = true,
  ): void {
    if (this.def.bedRest || this.def.lying || this.def.asleep) return;
    if (!this.activity) this.stepIdleVariety(dt, talking || speaking);
    Object.assign(this.previousPosition, this.position);
    this.previousBodyYaw = this.look.bodyYaw;
    this.previousHeadYaw = this.look.headYaw;
    const t = this.tuning;
    if (this.controlled || this.faceBase) this.shift.x = this.shift.z = 0;
    if (this.controlled) {
      this.look.bodyYaw = this.route.yaw;
      this.look.headYaw = 0;
    } else if (this.def.route && this.faceBase) {
      this.returnToStart(dt);
    } else if (this.def.route) {
      if (this.freeFloor && !talking && dt > 0)
        this.walkAround(dt, player, playerOnLevel, this.freeFloor);
      else
        stepNpcRoute(this.route, this.def.route, dt, {
          player,
          playerOnLevel,
          talking,
          tuning: t,
          contactRadiusM:
            playerRadiusM === undefined
              ? undefined
              : npcRadius(this.def) + playerRadiusM,
        });
      if (!talking) this.lookOnRoute(dt, player, playerOnLevel);
    }
    if (!this.controlled && (!this.def.route || (talking && !this.faceBase))) {
      this.look = updateNpcLook(
        this.look,
        this.def.route ? this.route.yaw : this.baseYaw,
        this.position,
        lookAt ?? player,
        dt,
        {
          rangeM:
            this.faceBase || (!playerOnLevel && !lookAt && !talking)
              ? -1
              : lookAt || (this.def.route && talking)
                ? Infinity
                : t.npcTurnRangeM,
          turnSpeedRadS: t.npcTurnSpeedRadS,
          headMaxRad: t.npcHeadMaxRad,
          bodyMaxRad: Math.min(
            this.activity?.maxTurnRad ?? Math.PI,
            this.def.route
              ? Math.PI
              : isSeated(this.def)
                ? t.npcSeatedBodyMaxRad
                : t.npcStandBodyMaxRad,
          ),
        },
      );
      if (this.def.route) this.route.yaw = this.look.bodyYaw;
    }
    this.focus.position.x = this.position.x;
    this.focus.position.z = this.position.z;
    this.previousTravelM = this.travelM;
    if (this.def.route)
      this.travelM += Math.hypot(
        this.position.x - this.previousPosition.x,
        this.position.z - this.previousPosition.z,
      );
    this.greet(dt, player, playerOnLevel, !!lookAt || speaking || talking);
  }

  /** Jedno skinienie po złapaniu kontaktu wzrokowego. Powrót dopiero spoza zasięgu spojrzenia. */
  private greet(
    dt: number,
    player: Vec3,
    onLevel: boolean,
    busy: boolean,
  ): void {
    const t = this.tuning;
    const dx = player.x - this.position.x,
      dz = player.z - this.position.z;
    const d2 = dx * dx + dz * dz;
    this.previousNod = this.nod;
    if (!onLevel || d2 > t.npcTurnRangeM ** 2) this.greeted = false;
    else if (
      !this.greeted &&
      !busy &&
      !this.controlled &&
      !this.faceBase &&
      !this.route.moving &&
      d2 < t.npcNodRangeM ** 2 &&
      Math.abs(
        wrapAngle(Math.atan2(dx, dz) - this.look.bodyYaw - this.look.headYaw),
      ) < t.npcNodConeRad
    ) {
      this.greeted = true;
      this.nodLeftS = t.npcNodDurationS;
    }
    this.nodLeftS = Math.max(0, this.nodLeftS - dt);
    this.nod =
      this.nodLeftS > 0
        ? Math.sin((Math.PI * this.nodLeftS) / t.npcNodDurationS) ** 2
        : 0;
  }
  /** Krok po trasie z obejściem gracza: staje tylko wtedy, gdy obok nie ma miejsca. */
  private walkAround(
    dt: number,
    player: Vec3,
    playerOnLevel: boolean,
    free: FreeFloor<string>,
  ): void {
    const { route, shift, passing, tuning: t } = this;
    const { position } = route;
    const { points, speedMS = t.npcWalkSpeedMS } = this.def.route!;
    const [fromX, fromZ] = [shift.x, shift.z];
    const beforeM = Math.hypot(position.x - player.x, position.z - player.z);
    const room = (from: Vec3, x: number, z: number, reach: number): number =>
      free(this.def.id, from, x, z, reach);
    position.x -= shift.x;
    position.z -= shift.z;
    const next =
      points[
        (route.segment + route.direction + points.length) % points.length
      ]!;
    const [dx, dz] = [next.x - position.x, next.z - position.z];
    const straightM = Math.hypot(dx, dz);
    let halt = false;
    if (route.pauseLeft > 0) {
      const gap = Math.hypot(player.x - position.x, player.z - position.z);
      if (!playerOnLevel || gap > t.crowdClearM + t.crowdReturnM)
        easeShift(shift, { x: 0, z: 0 }, t.crowdStepMs * dt);
    } else if (straightM > 1e-6) {
      const [hx, hz] = [dx / straightM, dz / straightM];
      let lateral = 0;
      if (playerOnLevel) {
        const plan = passAside(
          position,
          hx,
          hz,
          player,
          passing,
          {
            lookM: t.crowdAsideLookM + speedMS,
            behindM: t.crowdClearM + 0.2,
            straightM,
          },
          t,
          room,
        );
        lateral = plan.lateral;
        halt = mustHalt(
          plan,
          shift.x * hz - shift.z * hx,
          (player.x - position.x) * hz - (player.z - position.z) * hx,
          passing,
          0,
          t,
        );
      }
      easeShift(
        shift,
        { x: hz * lateral, z: -hx * lateral },
        t.crowdStepMs * dt,
      );
    }
    const vx = (shift.x - fromX) / dt;
    const vz = (shift.z - fromZ) / dt;
    const aside = Math.hypot(vx, vz) > 0.2;
    const before = { ...route, position: { ...position } };
    if (halt) route.moving = aside;
    else {
      stepNpcRoute(route, this.def.route!, dt, {
        player,
        playerOnLevel: false,
        talking: false,
        tuning: t,
      });
      route.moving ||= aside;
    }
    if (aside) {
      const ahead = halt ? 0 : speedMS / (straightM || 1);
      const turn = t.npcWalkTurnRadS * 2 * dt;
      const delta = wrapAngle(
        Math.atan2(dx * ahead + vx, dz * ahead + vz) - route.yaw,
      );
      route.yaw += Math.max(-turn, Math.min(turn, delta));
    }
    const ok =
      !playerOnLevel ||
      keepOff(
        position,
        shift,
        { x: 0, z: 0 },
        beforeM,
        player,
        t.crowdStepMs * dt,
        t,
        (x, z, reach) => room(position, x, z, reach),
      );
    if (!ok) {
      Object.assign(position, before.position);
      Object.assign(route, before, { position, moving: false });
      shift.x = fromX;
      shift.z = fromZ;
    }
    passing.stuckS = halt || !ok ? passing.stuckS + dt : 0;
    position.x += shift.x;
    position.z += shift.z;
  }

  /** W marszu tułów idzie za trasą; na postoju mieszkaniec zerka na gracza, nie przerywając pracy. */
  private lookOnRoute(dt: number, player: Vec3, playerOnLevel: boolean): void {
    const t = this.tuning;
    const watching = !this.route.moving && playerOnLevel;
    const clip = this.animation(false);
    const free = clip.startsWith('Idle') && this.route.pauseLeft > 0;
    const look = updateNpcLook(
      this.look,
      this.route.yaw,
      this.position,
      player,
      dt,
      {
        rangeM: watching ? t.npcTurnRangeM : -1,
        turnSpeedRadS: watching ? t.npcTurnSpeedRadS : t.npcWalkTurnRadS * 2,
        headMaxRad: t.npcHeadMaxRad,
        bodyMaxRad: free ? t.npcStandBodyMaxRad : 0,
      },
    );
    this.look = look;
  }

  /** Podawanie zupy: mieszkaniec z trasą wraca prosto do pierwszego punktu i staje w kierunku bazowym. */
  private returnToStart(dt: number): void {
    const { route, tuning: t } = this;
    const start = this.def.route!.points[0]!;
    const dx = start.x - route.position.x,
      dz = start.z - route.position.z;
    const distance = Math.hypot(dx, dz);
    const reach = (this.def.route!.speedMS ?? t.npcWalkSpeedMS) * dt;
    route.moving = distance > reach;
    const amount = route.moving ? reach / distance : 1;
    route.position.x += dx * amount;
    route.position.z += dz * amount;
    if (!route.moving) {
      route.segment = 0;
      route.direction = 1;
      route.pauseLeft = pauseAt(this.def.route!, 0);
    }
    this.look = updateNpcLook(
      this.look,
      route.moving ? Math.atan2(dx, dz) : this.baseYaw,
      this.position,
      this.position,
      dt,
      {
        rangeM: -1,
        turnSpeedRadS: t.npcWalkTurnRadS,
        headMaxRad: t.npcHeadMaxRad,
        bodyMaxRad: 0,
      },
    );
    route.yaw = this.look.bodyYaw;
  }

  private stepIdleVariety(dt: number, busy: boolean): void {
    if (this.def.route || this.def.rifle || !(dt > 0)) return;
    const pool = NPC_IDLE_VARIETY[this.def.animation ?? 'Idle_Loop'];
    if (!pool) return;
    if (busy) {
      this.idleClip = null;
      return;
    }
    this.idleLeftS -= dt;
    if (this.idleLeftS > 0) return;
    const t = this.tuning;
    if (this.idleClip) {
      this.idleClip = null;
      this.idleLeftS = this.idleRng.float(
        t.npcIdleVarietyS[0] ?? 0,
        t.npcIdleVarietyS[1] ?? 0,
      );
    } else {
      this.idleClip = this.idleRng.pick(pool);
      this.idleLeftS = this.idleRng.float(
        t.npcIdleVarietyLenS[0] ?? 0,
        t.npcIdleVarietyLenS[1] ?? 0,
      );
    }
  }

  animation(speaking: boolean): NpcAnimation {
    if (this.def.bedRest || this.def.lying) return 'Idle_Loop';
    if (this.def.asleep) return this.def.animation ?? 'Idle_Loop';
    const route = this.def.route;
    // Czynność postoju tylko w jego trakcie: NPC ustępujący graczowi po prostu stoi.
    const stop =
      this.route.pauseLeft > 0
        ? route?.points[this.route.segment]?.stop?.animation
        : undefined;
    const base = route
      ? this.route.moving
        ? (route.moveAnimation ?? 'Walk_Loop')
        : (stop ?? route.pauseAnimation ?? this.def.animation ?? 'Idle_Loop')
      : (this.def.animation ?? 'Idle_Loop');
    if (this.controlled && this.pose) return this.pose;
    if (!speaking) return this.idleClip ?? base;
    return base === 'Idle_Loop'
      ? 'Idle_Talking_Loop'
      : base === 'Sitting_Idle_Loop'
        ? 'Sitting_Talking_Loop'
        : base;
  }
}
