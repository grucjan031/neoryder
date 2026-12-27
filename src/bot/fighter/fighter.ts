import type { Action, InputSnapshot } from '../../core/input';
import type { Vec3 } from '../../core/math';
import type { Rng } from '../../core/rng';
import type { FighterSkill, FighterStyle, PathId } from './profile';
import type { FighterView, FoeView, LiftRide, PowerView } from './view';

const TAU = Math.PI * 2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const flat = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);
const MINE_PATIENCE_S = 6;
const DIRECTIONS = 16;
/** Ciosy, które wolno zablokować i sparować. */
const PARRYABLE = new Set([
  'melee',
  'swipe',
  'combo',
  'dash',
  'blink',
  'blinkArrive',
  'swap',
]);
/** Zapowiedzi, na które zostaje tylko ucieczka z miejsca. */
const DODGE = new Set([
  'heavy',
  'charge',
  'leap',
  'slam',
  'pull',
  'push',
  'spin',
  'fuse',
  'shockwave',
  'release',
]);

interface Attack {
  kind: string;
  at: number;
  durationS: number;
  answer?: 'parry' | 'block' | 'dodge' | 'none';
  /** Chwila wciśnięcia bloku albo zrywu. */
  actS: number;
  done?: boolean;
}

/**
 * Bot walki w pokojach runu. Widzi to, co gracz (linia wzroku, zapowiedzi, znacznik zagrożenia, minimapa),
 * reaguje z opóźnieniem i błędem z profilu umiejętności, a do sceny trafia wyłącznie wejście gracza.
 * Ograniczenia opisuje docs/systems/bot.md.
 */
export class Fighter {
  private time = 0;
  private previous = new Set<Action>();
  private readonly attacks = new Map<number, Attack>();
  private readonly shotAnswers = new Map<
    number,
    { seenS: number; answer: boolean; lagS: number }
  >();
  private readonly zoneAnswers = new Map<string, { at: number; go: boolean }>();
  private targetId: number | null = null;
  private targetSinceS = 0;
  private head = false;
  private errX = 0;
  private errY = 0;
  private decideS = 0;
  private wish = { x: 0, z: 0 };
  private sprint = false;
  private strafe = 1;
  private strafeS = 0;
  private lastContactS = 0;
  private route: Vec3[] = [];
  private routeS = 0;
  private spellS = 0;
  private blockUntilS = -1;
  private dash: { x: number; z: number } | null = null;
  private clickS = 0;
  private chargeS = 0;
  private cooling = false;
  private stuckAt: Vec3 | null = null;
  private stuckS = 0;
  private unstickS = 0;
  private cover: { point: Vec3; untilS: number } | null = null;
  private coverRetryS = 0;
  private recentHp: { at: number; hp: number }[] = [];

  constructor(
    private readonly skill: FighterSkill,
    private readonly style: FighterStyle,
    private readonly path: PathId,
    private readonly rng: Rng,
    private readonly lookSensitivity: number,
  ) {
    this.strafe = rng.chance(0.5) ? 1 : -1;
  }

  /** Zdarzenie `enemy_telegraph`: gracz widzi je na ekranie albo na znaczniku zagrożenia. */
  telegraph(id: number, kind: string, durationS: number): void {
    this.attacks.set(id, { kind, at: this.time, durationS, actS: 0 });
  }

  /** Nowy pokój: cele i trasy z poprzedniego nie obowiązują. */
  enterRoom(): void {
    this.attacks.clear();
    this.shotAnswers.clear();
    this.zoneAnswers.clear();
    this.targetId = null;
    this.route = [];
    this.cover = null;
    this.lift = undefined;
    this.dash = null;
    this.previous = new Set();
    this.recentHp = [];
    this.lastContactS = this.time;
    this.blockUntilS = -1;
  }

  next(view: FighterView, dt: number): InputSnapshot {
    this.time += dt;
    const held = new Set<Action>();
    const visible = view.foes.filter((f) => f.visible);
    if (visible.length) this.lastContactS = this.time;
    const target = this.pickTarget(visible);
    const wantGun = this.wantsGun(view, target);
    this.decideS -= dt;
    if (this.decideS <= 0) {
      this.decideS = this.skill.decideS;
      this.move(view, visible, target, wantGun);
    }
    this.answerAttacks(view, wantGun);
    this.answerShots(view, wantGun);
    this.unstick(view, dt);

    const look = this.aim(view, target, dt);
    this.hands(view, wantGun, target, held);
    if (this.time < this.blockUntilS && view.held === 'blade')
      held.add('block');
    else this.attack(view, target, look.aligned, held, dt);
    this.cast(view, visible, target, look.aligned, held);

    let { x, z } = this.wish;
    if (this.dash) {
      ({ x, z } = this.dash);
      if (view.dashReady && view.stamina >= 30) held.add('dash');
      this.dash = null;
    }
    this.keys(view, x, z, held);
    if (
      this.sprint &&
      held.has('moveForward') &&
      !held.has('aim') &&
      view.stamina > 35
    )
      held.add('sprint');
    if (this.shouldJump(view)) held.add('jump');
    if (this.unstickS > 0 && Math.floor(this.time * 3) % 2) held.add('jump');

    const pressed = new Set([...held].filter((a) => !this.previous.has(a)));
    const released = new Set([...this.previous].filter((a) => !held.has(a)));
    this.previous = held;
    return { held, pressed, released, lookDelta: look.delta };
  }

  // ------------------------------------------------------------ cel i ręce

  private pickTarget(visible: readonly FoeView[]): FoeView | null {
    const score = (f: FoeView): number => {
      let s = f.distance;
      if (f.flying) s += this.path === 'blade' ? 7 : 0;
      if (f.shieldUp || f.shielded) s += this.path === 'gunner' ? 7 : 2;
      if (f.kind === 'support' || f.kind === 'medic') s -= 4;
      if (f.hpFraction < 0.4) s -= 2;
      if (f.boss && this.path !== 'blade') s += 4;
      if (f.id === this.targetId) s -= 2.5;
      return s;
    };
    const best = visible.reduce<FoeView | null>(
      (a, b) => (!a || score(b) < score(a) ? b : a),
      null,
    );
    const current = visible.find((f) => f.id === this.targetId);
    // Zmiana celu nie częściej niż co czas decyzji; utrata celu od razu.
    const next =
      current && this.time - this.targetSinceS < this.skill.settleS * 2
        ? current
        : best;
    if (next && next.id !== this.targetId) {
      this.targetId = next.id;
      this.targetSinceS = this.time;
      this.head = this.rng.chance(this.skill.headChance) && !next.flying;
      const e = this.skill.aimErrorDeg * 2.5;
      this.errX = this.rng.float(-e, e);
      this.errY = this.rng.float(-e, e) * 0.5;
    }
    if (!next) this.targetId = null;
    return next;
  }

  private wantsGun(view: FighterView, target: FoeView | null): boolean {
    if (this.style.held === 'gun') {
      // Tarcza z bliska: ciężki cios ostrza zamiast strzelania w płytę.
      const cornered = view.foes.every(
        (f) => f === target || !f.visible || f.distance > 6,
      );
      // Przeciwnik pod nosem też ginie szybciej od ostrza niż od przegrzanej broni.
      const near = view.held === 'blade' ? 4 : 2.6;
      return !(
        target &&
        cornered &&
        !target.flying &&
        !target.boss &&
        target.distance < near + (target.shieldUp ? 0.6 : 0)
      );
    }
    if (!target) return false;
    const high = target.feet.y - view.eye.y;
    // Ostrzem nie sięgnie latających ani stojących wyżej: wtedy broń podręczna.
    return (
      (target.flying && target.distance > 3) ||
      (target.flying && target.chest.y - view.eye.y > 1.4) ||
      (high > 1 && target.distance < 5)
    );
  }

  private hands(
    view: FighterView,
    wantGun: boolean,
    target: FoeView | null,
    held: Set<Action>,
  ): void {
    if (view.swapping || this.previous.has('swap')) return;
    if (wantGun !== (view.held === 'gun')) {
      held.add('swap');
      return;
    }
    if (view.held !== 'gun' || view.weapons.length < 2 || !target) return;
    const close = view.weapons.indexOf('scatter');
    if (
      view.weapon.overheated &&
      view.spareReady &&
      (view.slot !== 1 - close || target.distance < 13)
    ) {
      held.add(view.slot === 0 ? 'weapon3' : 'weapon2');
      return;
    }
    if (close < 0) return;
    const other = 1 - close;
    const wanted =
      target.distance < (view.slot === close ? 8 : 6) ? close : other;
    if (wanted !== view.slot && !view.weapon.overheated && view.spareReady)
      held.add(wanted === 0 ? 'weapon2' : 'weapon3');
  }

  // ------------------------------------------------------------ celowanie

  private aim(
    view: FighterView,
    target: FoeView | null,
    dt: number,
  ): { delta: { x: number; y: number }; aligned: boolean } {
    const s = this.skill;
    const k = Math.min(1, dt / s.aimDriftS);
    const settle =
      1 +
      1.5 *
        Math.exp(-(this.time - this.targetSinceS) / Math.max(s.settleS, 0.05));
    const sigma = s.aimErrorDeg * settle * Math.sqrt(2 * k);
    this.errX += -this.errX * k + this.gauss() * sigma;
    this.errY += -this.errY * k + this.gauss() * sigma * 0.6;
    let point: Vec3 | null = null;
    let radius = 0.3;
    if (target) {
      const emitter = view.held === 'gun' ? target.aimAt : undefined;
      point = { ...(emitter ?? (this.head ? target.head : target.chest)) };
      radius = this.head || emitter ? 0.2 : Math.max(0.28, target.radius);
      if (view.held === 'gun' && view.weapon.speed < 200) {
        const flight = target.distance / view.weapon.speed;
        const last = this.lastSeen.get(target.id);
        if (last) {
          point.x += last.vx * flight * s.leadSkill;
          point.z += last.vz * flight * s.leadSkill;
        }
      }
    } else if (this.route[0]) point = { ...this.route[0], y: view.eye.y };
    this.trackFoes(view, dt);
    if (!point) return { delta: { x: 0, y: 0 }, aligned: false };
    const dx = point.x - view.eye.x,
      dz = point.z - view.eye.z;
    const distance = Math.max(0.5, Math.hypot(dx, dz));
    const deg = Math.PI / 180;
    const yaw = Math.atan2(-dx, -dz) + (target ? this.errX * deg : 0);
    const pitch =
      Math.atan2(point.y - view.eye.y, distance) +
      (target ? this.errY * deg : 0);
    const max = s.turnDegS * deg * dt;
    const step = (error: number): number =>
      Math.max(-max, Math.min(max, error * Math.min(1, dt * 14)));
    const yawError = wrap(yaw - view.yaw);
    const pitchError = pitch - view.pitch;
    const size = Math.atan2(radius, distance);
    const blade = view.held === 'blade';
    return {
      delta: {
        x: -step(yawError) / this.lookSensitivity,
        y: -step(pitchError) / this.lookSensitivity,
      },
      aligned:
        !!target &&
        Math.abs(yawError) < (blade ? 0.6 : Math.max(size * 1.25, 0.02)) &&
        Math.abs(pitchError) < (blade ? 0.7 : Math.max(size * 2.2, 0.03)),
    };
  }

  private readonly lastSeen = new Map<
    number,
    { x: number; z: number; vx: number; vz: number }
  >();

  private trackFoes(view: FighterView, dt: number): void {
    if (!(dt > 0)) return;
    for (const foe of view.foes) {
      const last = this.lastSeen.get(foe.id);
      const vx = last ? (foe.feet.x - last.x) / dt : 0;
      const vz = last ? (foe.feet.z - last.z) / dt : 0;
      const k = 0.15;
      this.lastSeen.set(foe.id, {
        x: foe.feet.x,
        z: foe.feet.z,
        vx: last ? last.vx + (vx - last.vx) * k : 0,
        vz: last ? last.vz + (vz - last.vz) * k : 0,
      });
    }
  }

  private gauss(): number {
    return (
      Math.sqrt(-2 * Math.log(Math.max(1e-6, this.rng.next()))) *
      Math.cos(TAU * this.rng.next())
    );
  }

  // ------------------------------------------------------------ atak

  private attack(
    view: FighterView,
    target: FoeView | null,
    aligned: boolean,
    held: Set<Action>,
    dt: number,
  ): void {
    this.clickS -= dt;
    if (view.held === 'gun') {
      const w = view.weapon;
      if (w.overheated) {
        if (w.window && this.rng.chance(this.skill.dodgeChance * 0.15))
          held.add('coolWeapon');
        this.cooling = false;
        return;
      }
      if (w.heat >= this.skill.heatStop) this.cooling = true;
      if (w.heat < 0.45) this.cooling = false;
      if (!target) return;
      if (target.distance > 10 && !this.dash) held.add('aim');
      if (!aligned || this.cooling) return;
      if (w.spread && target.distance > 14) return;
      if (!w.semi) held.add('attack');
      else if (this.clickS <= 0) {
        held.add('attack');
        this.clickS = 0.11;
      }
      return;
    }
    if (!target) {
      this.chargeS = 0;
      return;
    }
    const reach = 2.2 + target.radius;
    // Tarcza i parada wrogów przepuszczają tylko ciężki cios.
    if (
      (target.shieldUp || target.kind === 'executor') &&
      target.distance < 3.6 &&
      target.hpFraction > 0.3
    ) {
      this.chargeS += dt;
      if (this.chargeS < 0.68 || target.distance > reach + 0.4) {
        if (this.chargeS < 1.4) held.add('attack');
        else this.chargeS = 0;
      } else this.chargeS = 0;
      return;
    }
    this.chargeS = 0;
    if (target.distance > reach || !aligned) {
      if (
        target.distance > 5 &&
        target.distance < 13 &&
        aligned &&
        this.clickS <= 0 &&
        this.rng.chance(0.006)
      ) {
        held.add('bladeThrow');
        this.clickS = 1;
      }
      return;
    }
    if (this.clickS <= 0) {
      held.add('attack');
      this.clickS = 0.12;
    }
  }

  private cast(
    view: FighterView,
    visible: readonly FoeView[],
    target: FoeView | null,
    aligned: boolean,
    held: Set<Action>,
  ): void {
    this.recentHp.push({ at: this.time, hp: view.hp });
    while (this.recentHp[0] && this.time - this.recentHp[0].at > 3)
      this.recentHp.shift();
    if (this.time < this.spellS) return;
    const near = (m: number): number =>
      visible.filter((f) => f.distance < m).length;
    const around = (m: number): number =>
      target
        ? view.foes.filter((f) => flat(f.feet, target.feet) < m).length
        : 0;
    const big = visible.some((f) => f.boss || f.cost >= 5);
    const hp = view.hp / view.maxHp;
    const lost = Math.max(0, ...this.recentHp.map((r) => r.hp)) - view.hp;
    const shooters = visible.filter(
      (f) => f.state === 'aim' || f.state === 'burst',
    ).length;
    const wants = (p: PowerView): boolean => {
      switch (p.kind) {
        case 'cone':
          return p.id === 'shockwave'
            ? near(3.6) >= 2
            : !!target &&
                target.distance < 6 &&
                aligned &&
                (this.path === 'resonance' ||
                  target.shieldUp ||
                  near(6) >= 2 ||
                  (this.path === 'gunner' && target.distance < 4.5));
        case 'chain':
          return !!target && target.distance < 13 && aligned;
        case 'fireball':
          return (
            !!target && target.distance > 4 && target.distance < 22 && aligned
          );
        case 'spectralDaggers':
          return !!target && target.distance < 15 && aligned;
        case 'stun':
          return near(8) >= 2 || (big && near(7) >= 1);
        case 'gravityWell':
          return !!target && (around(5) >= 3 || big) && target.distance < 15;
        case 'soulBind':
          return !!target && around(8) >= 2 && aligned;
        case 'heal':
          return hp < this.skill.healHp;
        case 'spectralArmor':
          return hp < 0.75 && (near(6) >= 2 || shooters >= 2 || big);
        case 'barrier':
          return (
            hp < 0.75 && (shooters >= 2 || near(4) >= 3 || (big && lost > 15))
          );
        case 'spectralWolf':
        case 'quantumAllies':
          return visible.length >= 3 || big;
        case 'focus':
          return (
            !p.active &&
            (visible.length >= 4 || (hp < 0.5 && visible.length > 1))
          );
        case 'timeRewind':
          return lost >= 28;
        case 'phaseStep':
          return near(3) >= 2 && hp < 0.6;
        default:
          return false;
      }
    };
    const order: Record<string, number> = {
      heal: 0,
      timeRewind: 1,
      spectralArmor: 2,
      barrier: 3,
      quantumAllies: 4,
      spectralWolf: 5,
      gravityWell: 6,
      stun: 7,
    };
    const ready = view.powers
      .filter((p) => p.ready && wants(p))
      .sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9));
    const power = ready[0];
    if (!power) return;
    held.add((['power', 'power2', 'power3'] as const)[power.slot] ?? 'power');
    this.spellS =
      this.time +
      this.skill.spellDelayS *
        (this.path === 'resonance' ? 0.6 : 1.4) *
        this.rng.float(0.7, 1.3);
  }

  // ------------------------------------------------------------ obrona

  private answerAttacks(view: FighterView, wantGun: boolean): void {
    for (const [id, attack] of this.attacks) {
      const foe = view.foes.find((f) => f.id === id);
      if (
        !foe ||
        foe.state === 'stunned' ||
        this.time > attack.at + attack.durationS + 0.6
      ) {
        this.attacks.delete(id);
        continue;
      }
      if (attack.done) continue;
      const dx = foe.feet.x - view.position.x,
        dz = foe.feet.z - view.position.z;
      const bearing = Math.abs(wrap(Math.atan2(-dx, -dz) - view.yaw));
      const notice =
        this.skill.reactionS + (bearing > 0.9 ? this.skill.rearNoticeS : 0);
      if (this.time < attack.at + notice) continue;
      const impact = attack.at + attack.durationS;
      if (!attack.answer) {
        const danger = foe.boss ? 16 : Math.max(foe.reachM + 1.6, 3.6);
        const parry = PARRYABLE.has(attack.kind);
        if (
          (!parry && !DODGE.has(attack.kind)) ||
          foe.distance > danger ||
          (!foe.visible && bearing < 0.9)
        ) {
          attack.answer = 'none';
          attack.done = true;
          continue;
        }
        const blade = view.held === 'blade' && !wantGun;
        const faces = bearing < 1.35;
        attack.answer =
          parry && blade && faces && this.rng.chance(this.skill.parryChance)
            ? 'parry'
            : parry && blade && faces && this.rng.chance(this.skill.blockChance)
              ? 'block'
              : this.rng.chance(this.skill.dodgeChance)
                ? 'dodge'
                : 'none';
        attack.actS =
          attack.answer === 'parry'
            ? impact - 0.1 + this.gauss() * this.skill.parryErrorS
            : attack.answer === 'block'
              ? this.time
              : impact - 0.24 + this.gauss() * this.skill.parryErrorS;
      }
      if (this.time < attack.actS) continue;
      attack.done = true;
      if (attack.answer === 'parry' || attack.answer === 'block')
        this.blockUntilS = Math.max(
          this.blockUntilS,
          impact + (foe.boss ? 0.7 : 0.18),
        );
      else if (attack.answer === 'dodge') {
        const length = Math.hypot(dx, dz) || 1;
        // Szarża i skok: w bok od toru; cios z bliska: do tyłu po skosie.
        const side = this.rng.chance(0.5) ? 1 : -1;
        const cross =
          attack.kind === 'charge' || attack.kind === 'leap' ? 1 : 0.5;
        const back = attack.kind === 'charge' ? 0.1 : 0.9;
        const goal = (s: number) => ({
          x: (-dx * back - dz * s * cross) / length,
          z: (-dz * back + dx * s * cross) / length,
        });
        const a = goal(side),
          b = goal(-side);
        this.dash = view.clear(a.x, a.z, 4) >= view.clear(b.x, b.z, 4) ? a : b;
        this.wish = this.dash;
        this.decideS = 0.25;
      }
    }
  }

  private answerShots(view: FighterView, wantGun: boolean): void {
    const active = new Set<number>();
    for (const shot of view.shots) {
      active.add(shot.id);
      const speed = Math.hypot(shot.velocity.x, shot.velocity.z);
      if (speed < 1) continue;
      const dx = view.position.x - shot.pos.x,
        dz = view.position.z - shot.pos.z;
      const along = (dx * shot.velocity.x + dz * shot.velocity.z) / speed;
      if (along <= 0) continue;
      const miss =
        Math.abs(dx * shot.velocity.z - dz * shot.velocity.x) / speed;
      const tti = along / speed;
      if (miss > 0.75 || tti > 0.9) continue;
      let answer = this.shotAnswers.get(shot.id);
      if (!answer) {
        const bearing = Math.abs(wrap(Math.atan2(dx, dz) - view.yaw));
        const front = bearing < 0.9;
        answer = {
          seenS: this.time + (front ? 0 : this.skill.rearNoticeS),
          answer: this.rng.chance(
            front ? this.skill.blockChance : this.skill.blockChance * 0.5,
          ),
          lagS: this.gauss() * this.skill.parryErrorS,
        };
        this.shotAnswers.set(shot.id, answer);
      }
      if (!answer.answer || this.time < answer.seenS + this.skill.reactionS)
        continue;
      if (view.held === 'blade' && !wantGun) {
        if (tti < 0.09 + answer.lagS)
          this.blockUntilS = Math.max(this.blockUntilS, this.time + 0.22);
      } else if (tti > 0.12) {
        // Krok w bok od toru pocisku.
        const side =
          Math.sign(dx * shot.velocity.z - dz * shot.velocity.x) || 1;
        this.wish = {
          x: (side * shot.velocity.z) / speed,
          z: (-side * shot.velocity.x) / speed,
        };
        this.decideS = Math.max(this.decideS, 0.12);
      }
    }
    for (const id of this.shotAnswers.keys())
      if (!active.has(id)) this.shotAnswers.delete(id);
  }

  private shouldJump(view: FighterView): boolean {
    if (!view.ring || !view.grounded) return false;
    const gap = flat(view.ring.center, view.position) - view.ring.radiusM;
    return gap > 0 && gap < 2.6 && this.rng.chance(this.skill.dodgeChance);
  }

  // ------------------------------------------------------------ ruch

  private move(
    view: FighterView,
    visible: readonly FoeView[],
    target: FoeView | null,
    wantGun: boolean,
  ): void {
    const p = view.position;
    let x = 0,
      z = 0;
    const add = (dx: number, dz: number, w: number): void => {
      const l = Math.hypot(dx, dz);
      if (l < 1e-6) return;
      x += (dx / l) * w;
      z += (dz / l) * w;
    };
    this.sprint = false;
    this.strafeS -= this.skill.decideS;
    if (this.strafeS <= 0) {
      this.strafe = -this.strafe;
      this.strafeS = this.skill.strafeFlipS * this.rng.float(0.6, 1.5);
    }
    const danger = this.avoidZones(view, add);
    const blade = !wantGun;
    if (this.rideLift(view, visible)) return;
    if (!target) this.seek(view, add);
    else {
      this.route = [];
      const dx = target.feet.x - p.x,
        dz = target.feet.z - p.z;
      // Samotnego wroga z tarczą trzeba przycisnąć: z daleka pociski tylko ją głaszczą.
      // Bariera Bastionu stoi 1,5 m przed nim i zatrzymuje tylko pociski, więc wchodzi się za nią.
      const press =
        !blade && (target.shieldUp || !!target.aimAt) && visible.length === 1;
      const far = blade
        ? 1.5 + target.radius
        : press
          ? target.aimAt
            ? 1
            : 2.4
          : this.style.farM;
      const near = blade || press ? 0 : Math.max(this.style.nearM, 6);
      if (this.takeCover(view, visible)) {
        add(this.cover!.point.x - p.x, this.cover!.point.z - p.z, 2);
        this.sprint = true;
      } else if (blade) {
        if (target.distance > far) {
          // Na inne piętro prowadzi trasa, nawet gdy przeciwnika widać przez klatkę schodową.
          const direct =
            (target.flying || Math.abs(target.feet.y - p.y) < 1.2) &&
            view.clear(
              dx / target.distance,
              dz / target.distance,
              Math.min(target.distance, 6),
            ) >=
              Math.min(target.distance - target.radius, 6) - 0.4;
          if (direct) add(dx, dz, 2);
          else {
            this.route = view.path(target.feet);
            this.lift ??= this.startLift(view, target.feet);
            const next = this.ahead(p);
            if (next) add(next.x - p.x, next.z - p.z, 2);
            else add(dx, dz, 1);
          }
          this.sprint = target.distance > 4;
          if (
            direct &&
            target.distance > 3.5 &&
            target.distance < 7.5 &&
            view.dashReady &&
            view.stamina > 60 &&
            !danger &&
            this.rng.chance(0.25)
          )
            this.dash = { x: dx / target.distance, z: dz / target.distance };
        } else add(-dz * this.strafe, dx * this.strafe, 0.5);
      } else {
        if (target.distance > far) add(dx, dz, 1);
        else if (target.distance < near) add(-dx, -dz, 1.2);
        add(-dz * this.strafe, dx * this.strafe, 0.9);
        for (const foe of visible)
          if (foe.distance < 4.5 && !foe.flying && !press)
            add(p.x - foe.feet.x, p.z - foe.feet.z, 1.4);
      }
    }
    if (this.unstickS > 0)
      add(Math.cos(this.unstickS * 9 + this.time), Math.sin(this.time * 2), 2);
    this.wish = this.freeDirection(view, x, z);
  }

  /** Brak kontaktu: chwilę czeka, potem idzie po trasie do najbliższego wroga z minimapy. */
  private seek(
    view: FighterView,
    add: (x: number, z: number, w: number) => void,
  ): void {
    const p = view.position;
    const nearest = view.foes.reduce<FoeView | null>(
      (a, b) => (!a || b.distance < a.distance ? b : a),
      null,
    );
    if (!nearest) {
      this.route = [];
      return;
    }
    this.routeS -= this.skill.decideS;
    if (this.routeS <= 0 || !this.route.length) {
      this.routeS = 0.5;
      // Do latającego idzie po podłodze pod nim, nie po piętrze nad nim.
      const below = nearest.flying ? nearest.feet.y - 2 : nearest.feet.y;
      const goal = { ...nearest.feet, y: below };
      this.route = view.path(goal);
      this.lift ??= this.startLift(view, goal);
      if (!this.route.length) this.route = [nearest.feet];
    }
    const next = this.ahead(p);
    if (!next) return;
    if (
      this.path !== 'blade' &&
      this.time - this.lastContactS < this.skill.waitContactS
    )
      return;
    add(next.x - p.x, next.z - p.z, 1.5);
    this.sprint = nearest.distance > 14;
  }

  private lift: { ride: LiftRide; untilS: number } | undefined;

  private startLift(view: FighterView, goal: Vec3) {
    const ride = view.lift(goal);
    return ride && { ride, untilS: this.time + 40 };
  }

  /** Droga prowadzi windą: dojście, wezwanie, jazda i wyjście mają pierwszeństwo przed walką z dystansu. */
  private rideLift(view: FighterView, visible: readonly FoeView[]): boolean {
    if (!this.lift) return false;
    const goal =
      this.time < this.lift.untilS ? view.ride(this.lift.ride) : undefined;
    if (
      goal === undefined ||
      (visible.length && goal && flat(goal, view.position) > 4)
    ) {
      this.lift = undefined;
      return false;
    }
    this.sprint = false;
    const p = view.position;
    if (!goal) this.wish = { x: 0, z: 0 };
    else {
      const route = flat(goal, p) > 3 ? view.path(goal) : [];
      while (route.length > 1 && flat(route[0]!, p) < 1) route.shift();
      const next = route[0] ?? goal;
      this.wish = this.freeDirection(view, next.x - p.x, next.z - p.z);
    }
    return true;
  }

  private ahead(p: Vec3): Vec3 | undefined {
    while (this.route.length > 1 && flat(this.route[0]!, p) < 1)
      this.route.shift();
    return this.route[0];
  }

  private avoidZones(
    view: FighterView,
    add: (x: number, z: number, w: number) => void,
  ): boolean {
    const p = view.position;
    let danger = false;
    for (const zone of view.zones) {
      const gap = flat(zone.center, p) - zone.radiusM - 0.5;
      if (gap > 0 || Math.abs(zone.center.y - p.y) > 3) continue;
      // Mina na jedynym przejściu: bot nie umie jej rozbroić, więc po chwili bez wroga po niej przechodzi.
      if (zone.mine && this.time - this.lastContactS > MINE_PATIENCE_S)
        continue;
      let known = this.zoneAnswers.get(zone.id);
      if (!known) {
        known = { at: this.time, go: this.rng.chance(this.skill.zoneChance) };
        this.zoneAnswers.set(zone.id, known);
      }
      if (!known.go || this.time < known.at + this.skill.reactionS) continue;
      danger = true;
      add(p.x - zone.center.x + 1e-3, p.z - zone.center.z, 3.5);
      if (gap < -1.5 && view.dashReady && this.rng.chance(0.3)) {
        const l = flat(p, zone.center) || 1;
        this.dash = {
          x: (p.x - zone.center.x) / l,
          z: (p.z - zone.center.z) / l,
        };
      }
    }
    if (this.zoneAnswers.size > 200) this.zoneAnswers.clear();
    if (view.charge || view.jet) {
      const lane = view.charge ?? {
        center: view.jet!.origin,
        yaw: view.jet!.yaw,
        halfWidthM: view.jet!.halfWidthM + 1.2,
      };
      const dx = p.x - lane.center.x,
        dz = p.z - lane.center.z;
      const side = dx * Math.cos(lane.yaw) - dz * Math.sin(lane.yaw);
      const along = dx * Math.sin(lane.yaw) + dz * Math.cos(lane.yaw);
      if (along > -1 && Math.abs(side) < lane.halfWidthM + 1.2) {
        danger = true;
        const s = Math.sign(side) || 1;
        add(Math.cos(lane.yaw) * s, -Math.sin(lane.yaw) * s, 3);
      }
    }
    return danger;
  }

  /** Osłona przy niskim zdrowiu albo gdy strzela kilku naraz i nie ma czym odpowiedzieć. */
  private takeCover(view: FighterView, visible: readonly FoeView[]): boolean {
    if (this.cover) {
      const arrived = flat(this.cover.point, view.position) < 0.7;
      if (this.time > this.cover.untilS || (arrived && visible.length))
        this.cover = null;
      else return !arrived || !visible.length;
    }
    if (this.time < this.coverRetryS) return false;
    const shooters = visible.filter(
      (f) => f.state === 'aim' || f.state === 'burst',
    );
    const dry =
      view.weapon.overheated || (this.path === 'resonance' && view.energy < 15);
    const need =
      shooters.length >= 1 &&
      (view.hp / view.maxHp < this.skill.coverHp ||
        (shooters.length >= 2 && dry) ||
        shooters.length >= 4);
    if (!need || this.path === 'blade') return false;
    this.coverRetryS = this.time + 2.5;
    if (!this.rng.chance(this.skill.coverChance)) return false;
    const p = view.position;
    for (const radius of [2.5, 5, 7.5])
      for (let i = 0; i < DIRECTIONS; i++) {
        const angle = (i * TAU) / DIRECTIONS;
        const dx = Math.sin(angle),
          dz = Math.cos(angle);
        if (view.clear(dx, dz, radius) < radius - 0.1) continue;
        const point = { x: p.x + dx * radius, y: p.y, z: p.z + dz * radius };
        if (
          visible.every(
            (f) => !view.sight({ ...point, y: view.eye.y - 0.3 }, f.head),
          )
        ) {
          this.cover = { point, untilS: this.time + 2.4 };
          return true;
        }
      }
    return false;
  }

  /** Kierunek najbliższy życzeniu, w którym nie ma ściany ani przepaści. */
  private freeDirection(
    view: FighterView,
    x: number,
    z: number,
  ): { x: number; z: number } {
    const length = Math.hypot(x, z);
    if (length < 0.05) return { x: 0, z: 0 };
    const wishYaw = Math.atan2(x, z);
    let best = { x: 0, z: 0 },
      bestScore = -Infinity;
    for (let i = 0; i < DIRECTIONS; i++) {
      const offset = (i * TAU) / DIRECTIONS;
      const dx = Math.sin(wishYaw + offset),
        dz = Math.cos(wishYaw + offset);
      const agree = Math.cos(offset);
      if (agree <= bestScore) continue;
      const clear = view.clear(dx, dz, 2.2);
      if (clear < 0) continue;
      const score = agree - Math.max(0, 1.4 - clear) * 1.1;
      if (score > bestScore) {
        bestScore = score;
        best = { x: dx, z: dz };
      }
    }
    return best;
  }

  private unstick(view: FighterView, dt: number): void {
    this.unstickS = Math.max(0, this.unstickS - dt);
    if (Math.hypot(this.wish.x, this.wish.z) < 0.1) {
      this.stuckAt = null;
      return;
    }
    if (!this.stuckAt || flat(this.stuckAt, view.position) > 0.6) {
      this.stuckAt = { ...view.position };
      this.stuckS = 0;
      return;
    }
    this.stuckS += dt;
    if (this.stuckS > 1.1) {
      this.stuckS = 0;
      this.unstickS = 0.8;
      this.route = [];
    }
  }

  private keys(
    view: FighterView,
    x: number,
    z: number,
    held: Set<Action>,
  ): void {
    if (Math.hypot(x, z) < 0.1) return;
    // Kierunek ruchu względem patrzenia, zaokrąglony do ośmiu kierunków klawiszy.
    const forward = -x * Math.sin(view.yaw) - z * Math.cos(view.yaw);
    const right = x * Math.cos(view.yaw) - z * Math.sin(view.yaw);
    const sector = Math.round(Math.atan2(right, forward) / (Math.PI / 4));
    if (Math.abs(sector) <= 1) held.add('moveForward');
    if (Math.abs(sector) >= 3) held.add('moveBack');
    if (sector >= 1 && sector <= 3) held.add('moveRight');
    if (sector <= -1 && sector >= -3) held.add('moveLeft');
  }
}
