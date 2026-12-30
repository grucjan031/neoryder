import type { ProjectileSystem } from '../combat/weapons/projectiles';
import type { World } from '@dimforge/rapier3d-compat';
import type { DamageSystem, Hurtboxes } from '../combat/damage';
import type { StatusQuery } from '../combat/status/statusSystem';
import type { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { StatModifier, Stats } from '../core/stats';
import type { EnemyDirectorApi } from './director';
import type { EnemyDefinition } from './enemySchema';
import type { GrabTarget } from '../combat/powers/grabTypes';
import type { DifficultyProfile } from '../world/difficulty';
import type { EnemyMoveState } from './assaulterMoves';

export type EnemyState =
  | 'idle'
  | 'chase'
  | 'telegraph'
  | 'swing'
  | 'recovery'
  | 'reposition'
  | 'aim'
  | 'burst'
  | 'cooldown'
  | 'stunned'
  | 'dead';
export interface EnemySnapshot {
  heading?: number;
  targetDistanceM?: number;
  finishedMove?: EnemyMoveState['kind'];
  aimPitch?: number;
  burstAgeS?: number;
  supportActionS?: number;
  role?: 'suppress' | 'flank' | 'hold';
  shaken?: boolean;
  position: Vec3;
  yaw: number;
  chimeraMode?: 'stalk' | 'sprint' | 'lost';
  claw?: 'L' | 'R' | 'B';
  bodyYaw?: number;
  lean?: number;
  speed: number;
  state: EnemyState;
  stateTimeS: number;
  distance: number;
  shotTimeS?: number;
  /** Ostatni strzał padł z lewej lufy (dwa pistolety). */
  shotLeft?: boolean;
  shieldUp?: boolean;
  controlled?: boolean;
  /** Punkt celowania podczas aim/burst (linia lasera Snajpera). */
  aim?: Vec3;
  /** Mechanika specjalna Szturmowca (wybuch, doskok, szarża); brak poza nią. */
  move?: EnemyMoveState;
  /** Boss: bieżący wzorzec ataku (czasy dla animacji); brak poza atakiem. */
  attack?: {
    kind: string;
    telegraphS: number;
    recoveryS: number;
    /** Boss3: cios przewracający (osobna animacja). */
    heavy?: boolean;
  };
  field?:
    | {
        kind: 'laser';
        center: Vec3;
        yaw: number;
        halfLengthM: number;
        radiusM: number;
      }
    | { kind: 'gridHack'; center: Vec3; radiusM: number; destination: Vec3 }
    /** Boss3: tor szarży od `center` w kierunku `yaw`. */
    | {
        kind: 'charge';
        center: Vec3;
        yaw: number;
        lengthM: number;
        halfWidthM: number;
      }
    /** Boss3: krąg lądowania albo zasięg ciosu. */
    | { kind: 'leap' | 'swipe'; center: Vec3; yaw: number; radiusM: number };
  /** Boss3: biegnący pierścień Rezonansu. */
  ring?: { center: Vec3; radiusM: number; maxM: number };
  /** Boss4: strumień ognia; `yaw` bieżący kierunek, `lengthM` do osłony, `fromYaw`/`toYaw` cały łuk. */
  jet?: {
    active: boolean;
    yaw: number;
    fromYaw: number;
    toYaw: number;
    lengthM: number;
    rangeM: number;
    halfWidthM: number;
  };
  /** Boss4: ogień na podłodze. */
  pools?: {
    center: Vec3;
    radiusM: number;
    ageS: number;
    durationS: number;
  }[];
  /** Boss3: wysokość nad podłogą w trakcie skoku. */
  airM?: number;
  /**
   * Boss5: ruch pojedynkowy w toku. `timeS` od początku ciosu, `index` bieżące cięcie lub doskok,
   * `hidden` — boss zniknął (teleport), `moving` — doskok lub odskok w toku (nietykalny).
   */
  duel?: {
    kind:
      'combo' | 'dash' | 'blink' | 'rain' | 'evade' | 'spin' | 'throw' | 'swap';
    timeS: number;
    index: number;
    hidden?: boolean;
    moving?: boolean;
  };
  /** Boss5: kolce Rezonansu — zapowiedź (`ageS < warnS`) i uderzenie. */
  rain?: { center: Vec3; radiusM: number; ageS: number; warnS: number }[];
  /** Boss5: styl strumienia `jet` (domyślnie ogień). */
  jetStyle?: 'fire' | 'lightning';
  /**
   * Ogłuszenie z mocnego odrzutu (`knockback >= stunKnockback`): kierunek przewrócenia w świecie
   * (poziomy, jednostkowy) i odsunięcie modelu oraz hurtboxów od ściany.
   */
  knockdown?: { x: number; z: number; retreatM?: number };
  death?: { dir: Vec3; durationS: number };
  /** Sanitariusz w trakcie wiązki leczącej: punkt na piersi i na ziemi pod leczonym. */
  healBeam?: { target: EntityId; to: Vec3; feet: Vec3 };
  /** B-Z15: stan wsparcia (tarcza, aura, przyzwanie, stawianie wieżyczki, dron-tarcza); brak poza nim. */
  support?: SupportSnapshot;
  /** B-Z17: ukrycie modelu (Cień, Mignięcie, kopie Iluzjonisty); brak u pozostałych wrogów. */
  cloak?: CloakSnapshot;
  /** B-Z18: stan maszyn (wiązka wieżyczki laserowej, chłodnice Mecha, kule roju); brak u pozostałych. */
  machine?: MachineSnapshot;
  /** Podwozie wieżyczki jezdnej; brak u pozostałych. */
  chassis?: ChassisSnapshot;
  /** B-Z19: stożek ognia Miotacza i sieć Łapacza (zapowiedź, lot); brak u pozostałych. */
  reach?: ReachSnapshot;
  /**
   * Strzelec przy osłonie: faza i jej postęp 0..1, wysokość osłony, strona wychylenia, wygładzony
   * przysiad 0..1 i kierunek do osłony (rad). Brak poza osłoną.
   */
  cover?: {
    phase: import('./cover/coverTactics').CoverPhase;
    phaseT: number;
    height: 'low' | 'high';
    side: import('./cover/coverMap').PeekSide | null;
    crouch: number;
    yaw: number;
  };
  /** B-Z20: bariera Bastionu, laser Znacznika, strefa Zagłuszacza, zbiornik Pochłaniacza; brak u pozostałych. */
  zone?: ZoneSnapshot;
}
/**
 * B-Z20: dane dla widoku strefowego. `barrier`: łuk bariery (`active` gdy blokuje, `downS` czas do odbudowy),
 * `emitter` — kula emitera (świat) i jego zdrowie 0..1. `laser`: wiązka Znacznika do gracza, `progress` 0..1 blokady.
 * `nullZone`: kopuła o promieniu `radiusM` wokół wroga, `inside` — gracz w środku, `active` — strefa działa. `absorb`: ładunek 0..1 zbiornika
 * i `releasing` (zapowiedź wybuchu, 0..1 postępu).
 */
export interface ZoneSnapshot {
  barrier?: {
    active: boolean;
    downS: number;
    center: Vec3;
    yaw: number;
    widthM: number;
    heightM: number;
    standoffM: number;
    sagM: number;
    emitter: { at: Vec3; radiusM: number; health: number };
    /** Świeże trafienia pocisków gracza w barierę (rozbłysk): punkt świata i wiek w sekundach. */
    hits: { at: Vec3; ageS: number }[];
  };
  laser?: { on: boolean; from: Vec3; to: Vec3; progress: number };
  nullZone?: {
    radiusM: number;
    heightM: number;
    inside: boolean;
    active: boolean;
  };
  absorb?: { charge: number; releasing: number };
}
/**
 * B-Z19: dane dla widoków strzelców zasięgowych. `flame`: stożek ognia aktywny (`on`), z wylotem
 * `origin`, kierunkiem `yaw`, zasięgiem i połową kąta. `net`: zapowiedź rzutu (`windup`) albo sieć w locie
 * (`flight` = położenie).
 */
export interface ReachSnapshot {
  flame?: {
    on: boolean;
    origin: Vec3;
    yaw: number;
    rangeM: number;
    halfAngleDeg: number;
  };
  net?: { windup: boolean; flight?: Vec3 };
}
/**
 * B-Z18: dane dla widoków maszyn, liczone w symulacji. `beam`: kierunek `yaw`, długość do przeszkody i
 * `heat` 0..1 (nagrzanie soczewki); `radiators`: które chłodnice żyją, nagrzanie 0..1 i pozostały czas
 * przegrzania; `downed`: kula roju zagłuszona (EMP) leży przy ziemi.
 */
export interface MachineSnapshot {
  beam?: { on: boolean; warning: boolean; lengthM: number; heat: number };
  radiators?: {
    alive: boolean[];
    heat: number;
    overheatS: number;
    /** Trwa zapowiedź albo ogień salwy rakiet (wyrzutnia uniesiona). */
    salvo: boolean;
  };
  downed?: boolean;
}
/**
 * B-Z17: stan widoczności modelu liczony w symulacji. `alpha` 1 = pełna widoczność, `glitch` 0..1 to
 * zakłócenie obrazu (zapowiedź teleportu, pojawienie się i rozpad kopii), `hidden` — pasek HP i
 * znaczniki nad wrogiem są wtedy ukryte, a celowanie wspomagane go pomija.
 */
export interface CloakSnapshot {
  alpha: number;
  glitch: number;
  hidden: boolean;
}
/** Dane dla widoków wsparcia; wszystko w układzie świata. */
export interface SupportSnapshot {
  /** Osłaniacz: aktywna tarcza na sojuszniku (punkt na piersi, stopy, pozostała i pełna wytrzymałość). */
  shield?: {
    target: EntityId;
    to: Vec3;
    feet: Vec3;
    hp: number;
    maxHp: number;
  };
  /** Sygnalista: promień aury i stopy wzmocnionych wrogów. */
  aura?: { radiusM: number; targets: Vec3[] };
  /** Wzywacz: postęp zapowiedzi 0..1. */
  summon?: { progress: number };
  /** Inżynier: postęp stawiania 0..1 i miejsce wieżyczki. */
  deploy?: { progress: number; at: Vec3 };
  /** Dron-tarcza: przypisany sojusznik (albo null) i czy jest wyłączony przez EMP. */
  screen?: { anchor: EntityId | null; off: boolean };
}
/**
 * Podwozie wieżyczki jezdnej: `yaw` niezależny od głowicy, `pitch` przechył zawieszenia (rad, dodatni = nos
 * w dół), `grade` nachylenie podłoża (rad, dodatnie = przód wyżej), `left`/`right` droga kół każdej strony (m).
 */
export interface ChassisSnapshot {
  yaw: number;
  pitch: number;
  grade: number;
  left: number;
  right: number;
  speed: number;
}
export interface EnemyCarry {
  speedMultiplier: number;
  defendRangeM: number;
}
export interface Enemy {
  traits?: readonly string[];
  orders?: import('./tactics/orders').Orders;
  readonly stats?: Stats;
  perception?: import('./perception').Perception;
  /** Bieżący cel taktyczny (debug i testy symulacji). */
  tacticalGoal?: Vec3;
  moveGoal?: Vec3;
  /** false, gdy `moveGoal` jest węzłem pośrednim trasy (bez hamowania i zatrzymania). */
  moveGoalFinal?: boolean;
  routeToPlayer?: boolean;
  /** Podłoga, nad którą wisi latający: od niej nawigacja liczy jego trasę. Brak = stopy w `current.position`. */
  readonly groundM?: number;
  setCarry?(carry: EnemyCarry | null): void;
  readonly id: EntityId;
  readonly definition: EnemyDefinition;
  readonly previous: EnemySnapshot;
  readonly current: EnemySnapshot;
  readonly removed: boolean;
  grabTarget?(): GrabTarget;
  syncControlled?(): void;
  /** Natychmiastowe przestawienie stóp (np. spod ładunku mechanizmu). */
  moveTo?(feet: Vec3): void;
  step(dt: number): void;
  dispose(): void;
}
/** To, czego widok maszyny potrzebuje z wroga; `dormant` — stanowisko jeszcze bez zasilania (zgaszone oko). */
export type EnemyVisual = Pick<
  Enemy,
  'definition' | 'previous' | 'current' | 'removed'
> & { readonly dormant?: boolean };
/** Widok sojusznika dla wroga wspierającego (leczenie): bez dostępu do samego obiektu wroga. */
export interface AllyView {
  id: EntityId;
  position: Vec3;
  health: number;
  maxHealth: number;
  boss: boolean;
  /** Wysokość piersi nad stopami: punkt, w który celuje wiązka. */
  chestY: number;
  /** B-Z15: id danych (np. drone) i archetyp, by wsparcie omijało własnych i bossów. */
  defId: string;
  kind: string;
  /** B-Z15: statystyki wroga — aura Sygnalisty nakłada tu modyfikatory ze źródłem aura:<id>. */
  stats?: Stats;
}
export interface EnemyDependencies {
  /** Definicje zastępujące dane z plików (rewanże: boss z łatkami stopnia). */
  definitions?: ReadonlyMap<string, import('./enemySchema').EnemyDefinition>;
  /** Żywi wrogowie wraz ze zdrowiem (wszyscy, także leczący). */
  allies?(): readonly AllyView[];
  attackGate?(id: EntityId, leadS: number): boolean;
  onAttackStart?(id: EntityId): void;
  los?(from: Vec3, to: Vec3): boolean;
  /** Mapa osłon pokoju i wspólne rezerwacje; dostarcza EnemyManager. Bez nich Strzelec szuka sam. */
  cover?: import('./cover/coverUser').SharedCover;
  vulnerableToBlade?(source: EntityId | null): boolean;
  difficulty?: DifficultyProfile;
  /** ADR 0011: autostep po schodach tylko na dużych arenach z nawigacją powierzchni; w pokojach i testach wyłączony. */
  stepClimbing?: boolean;
  transitWaypoint?(id: EntityId): Vec3 | undefined;
  platformFloors?: readonly import('../physics/platformMotion').MovingPlatform[];
  targetForward?(): Vec3;
  projectiles?: ProjectileSystem;
  world: World;
  entities: EntityRegistry;
  damage: DamageSystem;
  hurtboxes: Hurtboxes;
  getTarget(): {
    crouched?: boolean;
    velocity?: Vec3;
    id: EntityId;
    position: Vec3;
    yaw?: number;
    height?: number;
    /** Oddział stracił gracza: `position` to przypuszczenie, więc nie ma w co celować ani uderzać. */
    guessed?: boolean;
  } | null;
  /**
   * Cel konkretnego wroga (drużyna gracza: gracz albo sojusznik). Gdy podane, `EnemyManager`
   * daje każdemu wrogowi własne `getTarget`; `id` jest null w trakcie konstrukcji wroga.
   */
  getTargetFor?(enemy: { id: EntityId | null; position: Vec3 }): {
    id: EntityId;
    position: Vec3;
    yaw?: number;
    height?: number;
    velocity?: Vec3;
  } | null;
  getNeighbors?(): readonly Enemy[];
  getLocalNeighbors?(): readonly Enemy[];
  /** F2-12: tokeny ataku i sloty flankowania; bez dyrektora wróg atakuje jak w F1. */
  director?: EnemyDirectorApi;
  /** F3-17: tworzy wroga (EnemyManager.spawn); dla wezwań bossa. */
  spawnEnemy?(id: string, position: Vec3): Enemy;
  /** F3-17: punkty spawnu pokoju (y = 0) dla wezwań bossa. */
  spawnPoints?: readonly Vec3[];
  /** F2-02: status 'stunned' ogłusza wroga na czas trwania statusu. */
  statuses?: StatusQuery &
    Partial<
      Pick<import('../combat/status/statusSystem').StatusSystem, 'apply'>
    >;
  medicFog?: import('./medic').MedicFog;
  /** B-Z15: tarcze, aury i przypisania dronów-tarcz; dostarcza EnemyManager. */
  support?: import('./supportHub').SupportHub;
  /** B-Z19: spowolnienie i unieruchomienie gracza (sieć, fala); dostarcza EnemyManager. */
  control?: import('./playerControl').PlayerControl;
  /** B-Z18: limit jednoczesnych atakujących w grupie roju; dostarcza EnemyManager. */
  swarm?: import('./swarm').SwarmCoordinator;
  /** B-Z14: ładunki strzelców (granat, moździerz, rakieta, mina); dostarcza EnemyManager. */
  ordnance?: import('./ordnance').OrdnanceSystem;
  /** Stanowisko stałe: wieżyczka jezdna powstaje bez podwozia (misje, maszty, szyny). */
  mounted?: boolean;
  /** F4-05: modyfikatory Poziomu zagrożenia nakładane na Stats przy konstrukcji wroga (przed utworzeniem Health). */
  spawnModifiers?: readonly StatModifier[];
}
