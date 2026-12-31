import type { AllyBark } from '../allies/allySchema';
import type { SquadOrder } from '../allies/orders';
import type { Vec3 } from './math';
import type { HeldKind } from '../combat/heldItem';
import type {
  HubStationId,
  LoadoutChoiceInput,
  RewardCard,
  RunRewards,
} from './metaTypes';
import type { NodeType, Rarity, RunSummary } from './runTypes';
import type { StatusApplication } from '../combat/damage/types';

export type EntityId = number;

export type Team = 'player' | 'enemy' | 'neutral';

export interface InputDevice {
  device: 'keyboardMouse' | 'gamepad' | 'touch';
  layout: 'xbox' | 'playstation' | 'generic';
}

/** Mapa wszystkich zdarzeń gry. Nowe zdarzenia dopisuje Architekt po zatwierdzeniu w docs/api.md. */
type ConquestPointId = 'A' | 'B' | 'C' | 'D' | 'E';

/** Rodzaje chwil w `power_effect`; opis w `docs/systems/powers.md`. */
export type PowerEffectKind =
  | 'burst'
  | 'hit'
  | 'mark'
  | 'pulse'
  | 'riftOpen'
  | 'riftClose'
  | 'leap'
  | 'depart'
  | 'arrive'
  | 'open'
  | 'collapse'
  | 'swallow'
  | 'block'
  | 'break'
  | 'return'
  | 'end';

export interface GameEvents {
  mission_cue: { kind: 'reinforcement' | 'countdown' | 'fuse'; point?: Vec3 };
  replay_diverged: { step: number; expected: number; actual: number | null };
  mission_audio: {
    palette: import('../audio/musicSchema').MusicPalette;
    stealth: boolean;
  };
  radio_line: {
    speaker: string;
    channel: 'radio' | 'squad' | 'local';
    phase: 'open' | 'close';
  };
  'chorus:pulse': { ids: EntityId[] };
  'chorus:warning': { ids: EntityId[] };
  'chorus:off': Record<string, never>;
  civilianPanicked: { id: EntityId };
  civilianKilled: { id: EntityId; by: EntityId | null };
  elevatorCalled: { id: string; stop: number };
  elevatorArrived: { id: string; stop: number };
  elevatorDeparted: { id: string; from: number; to: number };
  elevatorDoors: { id: string; stop: number; opening: boolean };
  /** Metro (run16): wjazd do tunelu stacji, zatrzymanie, sygnał zamykania drzwi, odjazd. */
  metroApproaching: { id: string; point: Vec3 };
  metroArrived: { id: string; point: Vec3 };
  metroDoorsClosing: { id: string; point: Vec3 };
  metroDeparted: { id: string; point: Vec3 };
  /** Gracz został w wagonie przy zamykaniu drzwi i wrócił na peron. */
  metroEjected: { id: string };
  /** Mechanizm pokoju (`src/world/mechanisms.ts`): użycie, dźwięk etapu i krótka wiadomość HUD. */
  mechanism_used: { id: string; by: EntityId | null };
  mechanism_cue: {
    id: string;
    cue: import('../world/mechanismSchema').MechanismCue;
    point: Vec3;
  };
  /** `text`: klucz `messages` w `src/data/ui/mechanisms.pl.json`. */
  mechanism_message: { text: string };
  'input:deviceChanged': InputDevice;
  /** Zmiana właściciela punktu (także na neutralnego); `owners` to migawka wszystkich punktów po zmianie. */
  conquest_captured: {
    id: ConquestPointId;
    owner: 'player' | 'enemy' | 'neutral';
    owners: Partial<Record<ConquestPointId, 'player' | 'enemy' | 'neutral'>>;
  };
  hub_fauna_sound: { kind: 'meow' | 'rat'; point: Vec3 };
  hub_train_passed: { durationS: number };
  hideout_train_light_started: { point: Vec3; durationS: number };
  hub_power_dip: { durationS: number };
  hub_night_train: { kind: 'joint' | 'stop'; point: Vec3 };
  /** Musztra w Kamiennej Dolnej: szereg uderza lewą albo prawą, w chwili ciosu z klatki animacji. */
  hub_drill: { kind: 'jab' | 'cross'; point: Vec3 };
  /** Poranna łódź: pchnięcie drągiem, dobicie, wciągarka żurawika, skrzynka na peronie. */
  hub_ferry: { kind: 'pole' | 'dock' | 'winch' | 'crate'; point: Vec3 };
  /** Wieczorny koncert: początek, wyjście z zasięgu i powrót, koniec. */
  hub_concert: { phase: 'start' | 'near' | 'far' | 'end'; point: Vec3 };
  enemy_executable: { id: EntityId; ready: boolean };
  execute_performed: {
    attacker: EntityId;
    target: EntityId;
    point: Vec3;
    style?: import('../combat/melee/executionStyle').ExecutionStyle;
  };
  alarm_raised: { groupId: string };
  // F0
  run_started: { seed: string };
  scene_loaded: { sceneId: string };
  entity_spawned: { id: EntityId; kind: string };
  /** Wróg z `EnemyManager`: `enemyId` to wariant z danych (`entity_spawned.kind` to tylko archetyp). */
  enemy_spawned: { id: EntityId; enemyId: string };
  entity_despawned: { id: EntityId };
  /** Ładunek `id` (granat, rakieta, mina) należy do wroga `owner`. */
  enemy_ordnance: { id: EntityId; owner: EntityId };
  damage_dealt: {
    distanceM?: number;
    powerId?: string;
    weaponId?: string;
    source: EntityId | null;
    target: EntityId;
    amount: number;
    tags: readonly string[];
    point: Vec3 | null;
    dir: Vec3 | null;
    /** Impuls odrzutu (N·s) z DamageInfo.knockback; 0, gdy brak. */
    knockback: number;
    killed: boolean;
    headshot?: boolean;
    /** Trafienie w słaby punkt wroga (plecak Pancernika) z mnożnikiem z danych wroga. */
    weakPoint?: boolean;
    /** Obrażenia zatrzymane przez blok (modyfikatory BLOCK_SOURCE); brak, gdy blok nie działał. */
    blocked?: number;
    statuses?: readonly StatusApplication[];
  };
  enemy_killed: {
    headshot?: boolean;
    powerId?: string;
    id: EntityId;
    killer: EntityId | null;
    tags: readonly string[];
    dir?: Vec3;
  };
  /** Udane parowanie: odbity pocisk (`projectile`) albo sparowany cios wręcz (`projectile: null`). */
  parry_success: {
    defender: EntityId;
    projectile: EntityId | null;
    attacker: EntityId | null;
    /** Idealne: blok wciśnięty tuż przed trafieniem (`melee.perfectParryMs`). */
    perfect?: boolean;
  };
  power_used: { power: string; user: EntityId };
  power_echo_charge: { user: EntityId; charge: number | null; total: number };
  power_cooldown: { power: string; user: EntityId; cooldownS: number };
  power_released: { power: string; user: EntityId };
  /** Moc działa jeszcze `remainingS` (HUD); 0 = koniec. */
  power_active: { power: string; user: EntityId; remainingS: number };
  /** Odnowienie stanęło lub ruszyło (Leczenie odnawia się tylko w walce). */
  power_cooldown_paused: { power: string; user: EntityId; paused: boolean };
  /** Chwila działania mocy dla obrazu i dźwięku; nie zmienia rozgrywki. */
  power_effect: {
    power: string;
    user: EntityId;
    effect: PowerEffectKind;
    point: Vec3;
    dir?: Vec3;
    radiusM?: number;
  };
  resonance_push: {
    origin: Vec3;
    forward: Vec3;
    range: number;
    cosHalf: number;
    knockback: number;
    lift: number;
  };
  hitstop: { ms: number };

  // F1 — zdrowie (#01)
  health_changed: {
    id: EntityId;
    current: number;
    max: number;
    tags?: readonly string[];
  };
  player_died: { id: EntityId; cause?: string };
  // F1 — ruch (#02, #04)
  player_jumped: { id: EntityId; double: boolean };
  player_landed: { id: EntityId; speed: number };
  /** Krok gracza z kamery (`player/footsteps.ts`): kosmetyka, symulacja go nie widzi. */
  player_footstep: { id: EntityId; point: Vec3; speed: number };
  /** Cios przewraca gracza: odrzut w `dir` z prędkością `speed`, wybicie `lift` (m/s), leżenie `downS`. */
  player_knocked: {
    id: EntityId;
    dir: Vec3;
    speed: number;
    lift: number;
    downS: number;
  };
  stamina_changed: { id: EntityId; current: number; max: number };
  stamina_denied: { user: EntityId; action: 'dash' | 'doubleJump' };
  dash_used: { user: EntityId; dir: Vec3 };
  slide_started: { user: EntityId };
  slide_ended: { user: EntityId };
  // F1 — kamera i czas (#03, #13)
  'lift:progress': { id: string; percent: number };
  'lift:snap': { id: string };
  camera_shake: { intensity: number; durationS: number; dir: Vec3 | null };
  slowmo: { timeScale: number; durationS: number };
  // F1 — bronie i pociski (#06)
  weapon_spread: { owner: EntityId; halfAngleDeg: number };
  weapon_link: { owner: EntityId; weapon: string };
  weapon_cycle: { weapon: string; owner: EntityId; progress: number };
  weapon_echo: { weapon: string; owner: EntityId };
  weapon_draw: {
    weapon: string;
    owner: EntityId;
    progress: number;
    perfect: boolean;
  };
  weapon_fired: { weapon: string; owner: EntityId };
  heat_changed: {
    id: EntityId;
    current: number;
    max: number;
    overheated: boolean;
  };
  projectile_spawned: { id: EntityId; owner: EntityId; team: Team };
  /** `previousOwner`: strzelec, do którego pocisk może wrócić. */
  projectile_reflected: {
    id: EntityId;
    newOwner: EntityId;
    previousOwner?: EntityId;
  };
  /** Zniszczalny rekwizyt (skrzynia) rozbity: środek, rozmiar i kierunek ostatniego trafienia (albo null). */
  prop_destroyed: {
    id: EntityId;
    kind: string;
    point: Vec3;
    size: Vec3;
    dir: Vec3 | null;
  };
  /** Pocisk trafił geometrię świata (nie hurtbox): punkt, normalna powierzchni, właściciel i tagi pocisku. */
  world_hit: {
    point: Vec3;
    normal: Vec3;
    owner: EntityId;
    tags: readonly string[];
  };
  enemy_wall_slam: { id: EntityId; point: Vec3; normal: Vec3; speed: number };
  // F1 — wręcz (#07)
  melee_swing: { attacker: EntityId; stage: 1 | 2 | 3 | 4 | 'heavy' };
  /** Sparowany cios wręcz (blok w oknie `meleeParryWindowMs`): obrażenia zanegowane, atakujący ogłuszony. */
  melee_parried: {
    defender: EntityId;
    attacker: EntityId;
    point: Vec3;
    perfect?: boolean;
  };
  melee_blocked: {
    defender: EntityId;
    attacker: EntityId | null;
    amount: number;
  };
  // F1 — moce (#11)
  energy_changed: { id: EntityId; current: number; max: number };
  power_denied: {
    power: string;
    user: EntityId;
    reason:
      | 'no_energy'
      | 'cooldown'
      | 'too_heavy'
      | 'out_of_range'
      | 'jammed'
      | 'full_health'
      | 'no_space';
  };
  // F1 — wrogowie (#08)
  enemy_trait: {
    id: EntityId;
    trait: string;
    phase: 'spawned' | 'telegraph' | 'triggered' | 'broken';
  };
  trait_message: { text: string };
  trait_reinforcement: { id: EntityId };
  enemy_telegraph: {
    id: EntityId;
    kind: string;
    /** S1b: wariant brzmienia zapowiedzi; logika gry i testy patrzą tylko na `kind`. */
    style?: string;
    durationS: number;
    /** B-Z17: miejsce zapowiedzi, gdy dźwięk ma być przestrzenny (teleport Mignięcia). */
    point?: Vec3;
  };
  /** B-Z17: krok wroga (Cień) w `point`; słyszalny i widoczny w napisach, także gdy model jest ukryty. */
  enemy_footstep: { id: EntityId; point: Vec3 };
  /** Podwozie wieżyczki jezdnej: odgłos toczenia co odcinek drogi i zatrzymanie. */
  enemy_drive: { id: EntityId; cue: 'roll' | 'brake'; point: Vec3 };
  /** Boss3: szarża zakończona na ścianie lub filarze (pył, dźwięk). */
  boss_wall_impact: { id: EntityId; point: Vec3 };
  /** Boss3: lądowanie po skoku. */
  boss_landed: { id: EntityId; point: Vec3; radiusM: number };
  /** Strażnik sam zauważył gracza (dźwięk i napis); alarm całej grupy to `alarm_raised`. */
  enemy_alerted: { id: EntityId; point: Vec3 };
  /** Tarcza Osłaniacza albo bossa przyjęła trafienie (tylko dźwięk). */
  enemy_shield_hit: { id: EntityId; point: Vec3 | null };
  enemy_stunned: { id: EntityId; durationS: number };
  /** Sanitariusz (`sourceId`) odnowił `amount` HP wrogowi `id` (co krok symulacji wiązki). */
  enemy_healed: { id: EntityId; sourceId: EntityId; amount: number };
  /** Osłaniacz (`sourceId`) nałożył na wroga `id` tarczę o wytrzymałości `amount`. */
  enemy_shielded: { id: EntityId; sourceId: EntityId; amount: number };
  /** Tarcza wroga `id` zniknęła: wyczerpana, zginął Osłaniacz albo chroniony wróg. */
  enemy_shield_down: {
    id: EntityId;
    sourceId: EntityId;
    reason: 'broken' | 'sourceDied' | 'targetDied' | 'outOfRange';
  };
  /** Wzywacz (`sourceId`) przyzwał wroga `id` danych `enemyId`. */
  enemy_summoned: { id: EntityId; sourceId: EntityId; enemyId: string };
  /** Pokój podał swoją muzykę (null = zwykła) i co po spokoju zagra najpewniej: walka czy boss. */
  room_music: {
    music: import('../audio/musicSchema').RoomMusic | null;
    next: 'combat' | 'boss';
  };
  // F1 — arena (#16)
  wave_started: { wave: number; count: number };
  wave_cleared: { wave: number };
  wave_last_kill: { wave: number; id: EntityId };
  // F2 — kontrakty (#01)
  status_applied: {
    target: EntityId;
    status: string;
    stacks: number;
    durationS: number;
    source: EntityId | null;
  };
  status_expired: { target: EntityId; status: string };
  focus: { worldScale: number; durationS: number };
  weapon_switched: { owner: EntityId; weapon: string; slot: number };
  held_item_changed: { owner: EntityId; held: HeldKind; weapon: string | null };
  blade_thrown: { owner: EntityId };
  blade_returned: { owner: EntityId };
  weapon_arc: { points: Vec3[] };
  /** Paralizator: odcinki łuku (od wylotu do celu i łańcuch do kolejnych celów). */
  gadget_stun_bolt: {
    owner: EntityId;
    segments: { from: Vec3; to: Vec3 }[];
  };
  /** Pistolet EMP: fala od wylotu, kierunek, promień i kąt stożka (stopnie, pełny kąt). */
  gadget_emp_wave: {
    owner: EntityId;
    origin: Vec3;
    dir: Vec3;
    radiusM: number;
    coneDeg: number;
  };
  /** Odnowienie ładunku gadżetu (HUD): pozostały i pełny czas; `remainingS` 0 = gotowy. */
  gadget_charge: {
    owner: EntityId;
    weapon: string;
    remainingS: number;
    totalS: number;
  };
  /** Halny: natychmiastowe wiązki z miejsca zabójstwa w głowę do głów kolejnych wrogów. */
  head_beam: { owner: EntityId; from: Vec3; to: Vec3[] };
  /** Grawiton: kula osobliwości zatrzymała się i zaczęła wciągać wrogów. */
  singularity_opened: {
    id: EntityId;
    owner: EntityId;
    point: Vec3;
    radiusM: number;
    durationS: number;
  };
  /** Grawiton: osobliwość zakończyła działanie (wybuch lub koniec sceny). */
  singularity_closed: { id: EntityId; point: Vec3 };
  explosion: {
    point: Vec3;
    radiusM: number;
    owner: EntityId;
    tags: readonly string[];
  };
  synergy_triggered: { synergy: string; user: EntityId };
  /**
   * Perk talentu zadziałał (HUD, dźwięk). `activeS`: efekt trwa tyle sekund, 0 = właśnie się
   * skończył; bez pola to jednorazowe odpalenie.
   */
  perk_triggered: { perk: string; user: EntityId; activeS?: number };
  /** Obraz perka w świecie: łuk między celami, wybuch albo pierścień po ziemi. */
  perk_effect: {
    perk: string;
    user: EntityId;
    kind: 'arc' | 'burst' | 'ring';
    point: Vec3;
    from?: Vec3;
    radiusM?: number;
    durationS?: number;
  };
  // F3 — pętla runu (#01)
  node_selected: { nodeId: string; type: NodeType };
  run_event: { nodeId: string; eventId: string; choiceId: string };
  room_entered: {
    nodeId: string;
    roomId: string;
    type: NodeType;
    layer: number;
  };
  room_cleared: { nodeId: string; type: NodeType; timeS: number };
  reward_offered: { nodeId: string; options: readonly string[] };
  implant_acquired: {
    id: string;
    rarity: Rarity;
    source: 'reward' | 'shop' | 'upgrade' | 'event';
  };
  currency_changed: { currency: 'credits'; amount: number; delta: number };
  shop_purchase: { item: string; kind: 'implant' | 'heal'; price: number };
  rest_used: { choice: 'heal' | 'upgrade'; implant: string | null };
  boss_spawned: {
    id: EntityId;
    name: string;
    maxHealth: number;
    phaseThresholds: number[];
  };
  boss_phase: { id: EntityId; phase: number; phases: number };
  boss_shield: { id: EntityId; current: number; max: number };
  /** Boss5: kwestia bossa w walce (napis pod paskiem). */
  boss_line: { id: EntityId; speaker: string; text: string };
  /** Boss5: boss znika (`phase: 'out'`) albo pojawia się (`'in'`) w `point` (stopy). */
  boss_blink: { id: EntityId; phase: 'out' | 'in'; point: Vec3 };
  /** Boss5: boss odbił ostrzem pocisk gracza w `point`. */
  boss_deflect: { id: EntityId; point: Vec3 };
  /** Boss6: boss `id` rozszczepił się — jego połowa `echoId` pojawia się w `to` (stopy). */
  boss_split: { id: EntityId; echoId: EntityId; from: Vec3; to: Vec3 };
  /** Boss6: połowa `echoId` wraca do bossa `id` (z `from` do `to`, stopy). */
  boss_merge: { id: EntityId; echoId: EntityId; from: Vec3; to: Vec3 };
  run_ended: {
    outcome: 'victory' | 'death';
    summary: RunSummary;
    cause?: string;
  };
  // F4 — meta-progres (#01)
  meta_rewards: {
    runId: string;
    rewards: RunRewards;
    levelBefore: number;
    levelAfter: number;
  };
  level_up: { level: number };
  talents_changed: { talents: readonly string[] };
  unlock_purchased: { id: string };
  /** Spell ulepszony u mentora. */
  power_upgraded: { power: string; level: 2 | 3 };
  /** Kupiony stopień placówki kryjówki i poziom kryjówki po zakupie. */
  hideout_upgraded: { facility: string; tier: number; level: number };
  /** Wypłacony dochód pasywny kryjówki (NOX). */
  hideout_income: { total: number };
  /** Odebrana karta nagrody po runie (wybór 1 z 3). */
  reward_card_claimed: { runId: string; card: RewardCard };
  /** Komplet 16 fragmentów legendy: odblokowano legendarną broń (`unlock`). */
  legend_exchanged: { from: string; to: string; cost: number };
  legend_completed: { legendId: string; unlock: string };
  loadout_changed: { loadout: LoadoutChoiceInput };
  threat_selected: { level: number };
  /** Tracker w trakcie runu: próg osiągnięcia przekroczony (nagroda dopiero przy rozliczeniu). */
  achievement_earned: { id: string };
  /** `MetaManager`: osiągnięcie zapisane w meta (rozliczenie runu, zakup, debug). */
  achievement_unlocked: { id: string };
  hub_prop_used: {
    prop: string;
    kind: 'jukebox' | 'noodles' | 'radio' | 'bag';
    /** Numer utworu po przełączeniu szafy grającej. */
    track?: number;
  };
  /** Zabawka w kryjówce wydała dźwięk: bilard, łódka, gitara. */
  hub_toy: {
    kind:
      | 'cue'
      | 'click'
      | 'cushion'
      | 'pocket'
      | 'boat'
      | 'guitar'
      | 'bell'
      | 'throw'
      | 'stick'
      | 'clang'
      | 'crank'
      | 'puppet'
      | 'puppetFall'
      | 'clap'
      | 'rideLever'
      | 'rideJoint'
      | 'rideBrake'
      | 'rideChime'
      | 'arcadeStart'
      | 'arcadeMove'
      | 'arcadeNut'
      | 'arcadeHelmet'
      | 'arcadeHit'
      | 'arcadeOver'
      | 'turnstile';
    point: Vec3;
  };
  /** Postęp drobnej sprawy mieszkańca; `step` = liczba zamkniętych kroków. */
  hub_favor: {
    id: string;
    step: number;
    phase: 'start' | 'step' | 'done';
  };
  hub_station_opened: { station: HubStationId };
  hub_chatter_line: {
    conversation: string;
    npc: string;
    text: string;
    /** Pozycja mówiącego (głos przestrzenny); brak = rekwizyt, powitanie bez pozycji. */
    point?: Vec3 | null;
  };
  /** Rozmowa w kryjówce przerwana (gracz odszedł, zagadał, otworzył stanowisko) — głos cichnie. */
  hub_chatter_stopped: Record<string, never>;
  /** Kwestia NPC po rozmowie z graczem (E); głos czyta ją, jeśli jest nagrana. */
  hub_npc_talk: { npc: string; text: string; point?: Vec3 | null };
  // Sojusznicy (docs/systems/allies.md); `ally` to id definicji z `src/data/allies`.
  ally_spawned: { id: EntityId; ally: string };
  ally_state: { id: EntityId; ally: string; from: string; to: string };
  ally_downed: {
    id: EntityId;
    ally: string;
    source: EntityId | null;
    point?: Vec3;
  };
  ally_revived: {
    id: EntityId;
    ally: string;
    by: 'player' | 'checkpoint' | 'debug' | 'injector';
    point?: Vec3;
  };
  /** Powalony nie doczekał pomocy: wraca przy następnym checkpoincie albo po fali. */
  ally_evacuated: { id: EntityId; ally: string };
  ally_bark: {
    id: EntityId;
    ally: string;
    kind: AllyBark;
    text: string;
  };
  ally_order: SquadOrder;
}

export type EventType = keyof GameEvents;
export type Handler<K extends EventType> = (payload: GameEvents[K]) => void;

interface Subscription {
  original: unknown;
  invoke(payload: unknown): void;
}

export class EventBus {
  private readonly handlers = new Map<EventType, Subscription[]>();

  get listenerCount(): number {
    let count = 0;
    for (const list of this.handlers.values()) count += list.length;
    return count;
  }

  on<K extends EventType>(type: K, h: Handler<K>): () => void {
    const entry: Subscription = {
      original: h,
      invoke: (payload) => h(payload as GameEvents[K]),
    };
    const list = this.handlers.get(type) ?? [];
    list.push(entry);
    this.handlers.set(type, list);
    return () => this.remove(type, entry);
  }

  once<K extends EventType>(type: K, h: Handler<K>): () => void {
    let active = true;
    const wrapped: Handler<K> = (payload) => {
      if (!active) return;
      active = false;
      unsubscribe();
      h(payload);
    };
    const unsubscribe = this.on(type, wrapped);
    const entry = this.handlers.get(type)?.at(-1);
    if (entry) entry.original = h;
    return unsubscribe;
  }

  off<K extends EventType>(type: K, h: Handler<K>): void {
    const list = this.handlers.get(type);
    if (list)
      this.handlers.set(
        type,
        list.filter((entry) => entry.original !== h),
      );
  }

  emit<K extends EventType>(type: K, payload: GameEvents[K]): void {
    for (const entry of [...(this.handlers.get(type) ?? [])]) {
      try {
        entry.invoke(payload);
      } catch (error) {
        console.error(error);
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }

  private remove(type: EventType, entry: Subscription): void {
    const list = this.handlers.get(type);
    if (list)
      this.handlers.set(
        type,
        list.filter((item) => item !== entry),
      );
  }
}
