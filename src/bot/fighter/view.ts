import type { Vec3 } from '../../core/math';
import { tuning } from '../../core/tuning';
import type { RoomScene } from '../../scenes/roomScene';

export interface FoeView {
  id: number;
  kind: string;
  def: string;
  feet: Vec3;
  chest: Vec3;
  head: Vec3;
  /** Osłonięty barierą: celem strzałów jest jej emiter. */
  aimAt?: Vec3;
  radius: number;
  distance: number;
  visible: boolean;
  state: string;
  stateTimeS: number;
  reachM: number;
  shieldUp: boolean;
  shielded: boolean;
  flying: boolean;
  cost: number;
  boss: boolean;
  attack?: string;
  hp: number;
  hpFraction: number;
}
export interface ShotView {
  id: number;
  pos: Vec3;
  velocity: Vec3;
}
/** Zapowiedziana strefa obrażeń na ziemi (ładunek, kolec, skok bossa). */
export interface ZoneView {
  id: string;
  center: Vec3;
  radiusM: number;
  /** Mina leży, aż ktoś ją rozbroi albo na nią wejdzie. */
  mine?: true;
}
export interface LiftRide {
  id: string;
  from: number;
  to: number;
  entry: Vec3;
  exit: Vec3;
}
export interface PowerView {
  id: string;
  kind: string;
  slot: number;
  ready: boolean;
  active: boolean;
}
export interface FighterView {
  position: Vec3;
  eye: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  dashReady: boolean;
  stamina: number;
  hp: number;
  maxHp: number;
  energy: number;
  held: 'blade' | 'gun';
  swapping: boolean;
  weapon: {
    id: string;
    speed: number;
    spread: boolean;
    heat: number;
    overheated: boolean;
    window: boolean;
    semi: boolean;
  };
  weapons: string[];
  /** Druga broń palna jest chłodna i można na nią przejść w przegrzaniu. */
  spareReady: boolean;
  slot: number;
  foes: FoeView[];
  shots: ShotView[];
  zones: ZoneView[];
  ring?: { center: Vec3; radiusM: number };
  jet?: { origin: Vec3; yaw: number; halfWidthM: number; rangeM: number };
  charge?: { center: Vec3; yaw: number; halfWidthM: number };
  powers: PowerView[];
  /** Wolna droga w kierunku (m, do `maxM`); ujemna = przepaść. */
  clear(dx: number, dz: number, maxM: number): number;
  /** Czy odcinek nie przecina geometrii świata. */
  sight(from: Vec3, to: Vec3): boolean;
  /** Trasa po podłodze albo pusta tablica. */
  path(to: Vec3): Vec3[];
  /** Pierwsza jazda windą na trasie do celu. */
  lift(to: Vec3): LiftRide | undefined;
  /** Dokąd iść, żeby przejechać; sam wciska przycisk. `null` = stać, `undefined` = koniec jazdy. */
  ride(lift: LiftRide): Vec3 | null | undefined;
}

const PROBE_DROP_M = 3;

/** Odczyt sceny dla bota. Jedyny punkt styku z polami prywatnymi pokoju; niczego nie zmienia. */
export function readRoom(scene: RoomScene): FighterView {
  const player = scene['player'];
  const state = player.getState();
  const { origin } = scene['aim']();
  const wall = (from: Vec3, dir: Vec3, max: number): number | null =>
    scene['castWall'](from, dir, max);
  const sight = (from: Vec3, to: Vec3): boolean => {
    const x = to.x - from.x,
      y = to.y - from.y,
      z = to.z - from.z;
    const d = Math.hypot(x, y, z);
    return d < 1e-3 || wall(from, { x: x / d, y: y / d, z: z / d }, d) === null;
  };
  const damage = scene['damage'];
  const foes: FoeView[] = [];
  const zones: ZoneView[] = [];
  let ring: FighterView['ring'], jet: FighterView['jet'];
  let charge: FighterView['charge'];
  scene['manager'].forEach((enemy) => {
    const s = enemy.current;
    const d = enemy.definition;
    // Gniazdo roju nie ma ciała: celem są jego kule.
    if (enemy.removed || s.state === 'dead' || d.kind === 'swarmNest') return;
    const lift = s.airM ?? 0;
    // Przysiad za osłoną ściska sylwetkę tak samo jak hurtboxy (`CoverUser.squash`).
    const squash =
      1 - (s.cover?.crouch ?? 0) * (1 - tuning.enemies.cover.crouchHeight);
    const chestY = (d.body?.centerY ?? 0) * squash;
    const headY = (d.body?.headY ?? 0) * squash;
    const chest = {
      ...s.position,
      y: s.position.y + chestY + (d.body ? lift : 0),
    };
    const head = { ...chest, y: s.position.y + headY + lift };
    const chestSeen = sight(origin, chest);
    const headSeen = !chestSeen && headY > 0 && sight(origin, head);
    // Bariera Bastionu: pociski przepuszcza dopiero po zniszczeniu świecącego emitera.
    const barrier = s.zone?.barrier?.active ? s.zone.barrier : null;
    const health = damage.health(enemy.id);
    const hp = health?.current ?? 0;
    foes.push({
      id: enemy.id,
      kind: d.kind,
      def: d.id,
      feet: s.position,
      // Wychylonemu znad osłony człowiek celuje w to, co wystaje.
      chest: s.cover && headSeen ? { ...head } : chest,
      head,
      ...(barrier ? { aimAt: { ...barrier.emitter.at } } : {}),
      radius: d.body?.radius ?? d.drone?.radiusM ?? 0.3,
      distance: Math.hypot(chest.x - origin.x, chest.z - origin.z),
      visible: chestSeen || headSeen,
      state: s.state,
      stateTimeS: s.stateTimeS,
      reachM: d.attackRange,
      shieldUp: !!s.shieldUp,
      shielded: d.kind === 'shielder',
      flying: !d.body,
      cost: d.threatCost ?? 5,
      boss: d.kind === 'boss',
      ...(s.attack ? { attack: s.attack.kind } : {}),
      hp,
      hpFraction: health ? hp / health.max : 0,
    });
    for (const [i, zone] of (s.rain ?? []).entries())
      zones.push({
        id: `rain:${enemy.id}:${i}:${zone.center.x.toFixed(1)}`,
        center: zone.center,
        radiusM: zone.radiusM,
      });
    for (const [i, pool] of (s.pools ?? []).entries())
      zones.push({
        id: `pool:${enemy.id}:${i}:${pool.center.x.toFixed(1)}`,
        center: pool.center,
        radiusM: pool.radiusM,
      });
    if (s.field?.kind === 'charge')
      charge = {
        center: s.field.center,
        yaw: s.field.yaw,
        halfWidthM: s.field.halfWidthM,
      };
    else if (s.field && s.field.kind !== 'laser')
      zones.push({
        id: `field:${enemy.id}:${s.field.kind}:${s.field.center.x.toFixed(1)}`,
        center: s.field.center,
        radiusM: s.field.radiusM,
      });
    if (s.attack?.kind === 'slam' && s.state === 'telegraph')
      zones.push({
        id: `slam:${enemy.id}`,
        center: s.position,
        radiusM:
          d.boss?.phases[0]?.patterns.reduce(
            (max, p) => Math.max(max, p.kind === 'slam' ? p.radiusM : 0),
            4,
          ) ?? 4,
      });
    if (s.move?.kind === 'fuse')
      zones.push({ id: `fuse:${enemy.id}`, center: s.position, radiusM: 4 });
    if (s.ring) ring = s.ring;
    if (s.jet)
      jet = {
        origin: s.position,
        yaw: s.jet.yaw,
        halfWidthM: s.jet.halfWidthM,
        rangeM: s.jet.rangeM,
      };
  });
  for (const item of scene['manager'].ordnance.items) {
    if (item.done) continue;
    zones.push({
      id: `ord:${item.id}`,
      center: item.to,
      radiusM: item.blast.radiusM,
      ...(item.kind === 'mine' && { mine: true as const }),
    });
  }
  const shots: ShotView[] = [];
  for (const p of scene['projectiles']['pool'])
    if (p.id !== null && p.team === 'enemy')
      shots.push({
        id: p.id,
        pos: { ...p.pos },
        velocity: {
          x: p.dir.x * p.speed,
          y: p.dir.y * p.speed,
          z: p.dir.z * p.speed,
        },
      });
  const weapon = scene['weapons'][scene['weaponSlot']]!;
  const def = weapon.definition;
  const held = scene['heldItem'].view();
  const powers: PowerView[] = scene['loadout'].powers.map((id, slot) => {
    const power = scene['powers'].get(slot)!;
    return {
      id,
      kind: power.def.kind,
      slot,
      active: power.active,
      ready:
        power.cooldownRemaining <= 0 &&
        scene['perks'].spells.affords(power.def.cost),
    };
  });
  const navigation = scene['navigation'];
  const feet = { ...state.position, y: state.position.y - state.height / 2 };
  return {
    position: state.position,
    eye: origin,
    velocity: state.velocity,
    yaw: state.yaw,
    pitch: state.pitch,
    grounded: state.grounded,
    dashReady: state.dashCooldownS <= 0,
    stamina: player.stamina.current,
    hp: scene['health'].current,
    maxHp: scene['health'].max,
    energy: scene['energy'].current,
    held: held.held,
    swapping: held.swapping,
    weapon: {
      id: def.id,
      speed: 'projectileSpeed' in def ? def.projectileSpeed : 1e3,
      spread: def.fireMode === 'spread',
      heat: weapon.heat.current / weapon.heat.max,
      overheated: weapon.overheated,
      window: weapon.coolingPhase === 'window',
      semi: !('automatic' in def) || def.automatic !== true,
    },
    weapons: scene['weapons'].map((w) => w.definition.id),
    spareReady: scene['weapons'].some(
      (w, i) =>
        i !== scene['weaponSlot'] &&
        !w.overheated &&
        w.heat.current < w.heat.max * 0.5,
    ),
    slot: scene['weaponSlot'],
    foes,
    shots,
    zones,
    ...(ring ? { ring } : {}),
    ...(jet ? { jet } : {}),
    ...(charge ? { charge } : {}),
    powers,
    sight,
    clear: (dx, dz, maxM) => {
      const low = {
        x: state.position.x,
        y: state.position.y - state.height / 2 + 0.55,
        z: state.position.z,
      };
      const free = wall(low, { x: dx, y: 0, z: dz }, maxM) ?? maxM;
      const at = Math.max(0.3, Math.min(free, 1.6) - 0.1);
      const floor = wall(
        { x: low.x + dx * at, y: low.y, z: low.z + dz * at },
        { x: 0, y: -1, z: 0 },
        PROBE_DROP_M,
      );
      return floor === null ? -1 : free;
    },
    path: (to) => navigation?.path(feet, to) ?? [],
    lift: (to) =>
      scene['cabins'].size ? navigation?.elevatorRoute(feet, to)[0] : undefined,
    ride: (lift) => {
      const cabin = scene['cabins'].get(lift.id);
      if (!cabin) return undefined;
      const at = (p: Vec3): number => Math.hypot(p.x - feet.x, p.z - feet.z);
      const open = (stop: number): boolean =>
        cabin.state.stop === stop &&
        cabin.state.phase !== 'moving' &&
        cabin.state.door > 0.9;
      const centre = { x: cabin.def.x, y: cabin.state.y, z: cabin.def.z };
      if (cabin.holds(feet)) {
        if (open(lift.to)) return lift.exit;
        cabin.request(lift.to);
        return at(centre) > 0.4 ? centre : null;
      }
      if (Math.abs(feet.y - lift.exit.y) < 1) return undefined;
      if (at(lift.entry) < 2.5) {
        if (open(lift.from)) return centre;
        cabin.request(lift.from);
      }
      return lift.entry;
    },
  };
}
