import type { GameContext } from '../../core/context';
import type { EntityId, Team } from '../../core/events';
import { add, distance, normalize, scale, sub } from '../../core/math';
import { fireArc } from './fireModes/arc';
import { fireEmp, fireStun } from './fireModes/gadget';
import type { StunMemory } from './fireModes/gadget';
import { isSingularityWeapon } from './singularity';
import type { SingularityWeapon } from './singularity';
import type { StatusSystem } from '../status/statusSystem';
import type { Vec3 } from '../../core/math';
import { ResourcePool } from '../../core/resource';
import type { Rng } from '../../core/rng';
import type { Stats } from '../../core/stats';
import type { ProjectileSystem } from './projectiles';
import type { DamageSystem } from '../damage';
import { fireProjectile } from './fireModes/projectile';
import type { WeaponDefinition } from './weaponSchema';

export interface WeaponInput {
  triggerHeld: boolean;
  triggerPressed?: boolean;
  cancelDraw?: boolean;
  coolingPressed?: boolean;
  origin: Vec3;
  dir: Vec3;
  /**
   * Postęp celowania 0–1 (ADS): rozrzut przechodzi od `hipSpreadScale` (bez celowania)
   * do `tuning.player.aim.spread` × `aimSpreadScale` przy pełnym celowaniu.
   */
  aim?: number;
  moving?: boolean;
  sprinting?: boolean;
  airborne?: boolean;
}

export type CoolingPhase =
  'waiting' | 'window' | 'late' | 'penalty' | 'success';

/** Premie jednego strzału z perków talentów. */
export interface ShotBoost {
  critical?: boolean;
  /** Mnożnik obrażeń. */
  damage: number;
  /** Wybuch w miejscu trafienia. */
  blast: { damage: number; radiusM: number } | null;
}

/** Perki talentów zmieniające strzał i przegrzanie (`PerkSystem`). */
export interface WeaponPerks {
  /** Pobiera premie naładowane na ten strzał. */
  shot(): ShotBoost | null;
  /** Dodatkowe cele przebijane przez pocisk. */
  pierce(): { targets: number; falloff: number } | null;
  /** Wybuch strzału broni natychmiastowej. */
  blast(point: Vec3, blast: { damage: number; radiusM: number }): void;
  /** Strzelanie bez ciepła zamiast blokady; `null` = zwykłe przegrzanie. */
  overdrive(): { durationS: number; endHeat: number } | null;
}

export interface WeaponDeps {
  perks?: WeaponPerks;
  applyAimKick?(pitchDeg: number, yawDeg: number): void;
  recoverAimKick?(deg: number): void;
  attackSpeed?(): number;
  ammo?: { available(): boolean; consume(): void };
  ownerPosition?(): Vec3;
  projectiles: Pick<ProjectileSystem, 'spawn'> &
    Partial<
      Pick<ProjectileSystem, 'nearbyTargets' | 'wallBetween' | 'pendingPin'>
    >;
  castBeam?(
    origin: Vec3,
    dir: Vec3,
    rangeM: number,
  ): {
    target: EntityId | null;
    distance: number;
    point: Vec3;
    headshot?: boolean;
  };
  damage?: DamageSystem;
  /**
   * Grawiton (osobliwość): rzuca kulę z wylotu. Brak = broń nie strzela. `rechargeOverTime`
   * (misje fabularne) włącza odnowienie ładunku po `chargeCooldownS`; bez niego ładunek wraca
   * dopiero na nowej mapie (nowy `Weapon` albo `reset`).
   */
  singularity?: {
    launch(def: SingularityWeapon, aim: { origin: Vec3; dir: Vec3 }): void;
    rechargeOverTime?(): boolean;
  };
  /** Gadżety (slot 4): nakładanie statusów i klasyfikacja celów (rodzaj, tagi). */
  gadget?: {
    statuses: Pick<StatusSystem, 'apply'>;
    kindOf(id: EntityId): string | undefined;
    tagsOf(id: EntityId): ReadonlySet<string> | undefined;
  };
}

export class Weapon {
  readonly heat: ResourcePool;
  private rng: Rng;
  private cooldownS = 0;
  private burstLeft = 0;
  private bloom = 0;
  private bloomDelay = 0;
  private firstShot = true;
  halfAngleDeg = 0;
  private publishedAngle?: number;
  private lockS = 0;
  private windowInS = 0;
  /** Kontrolowane przegrzanie: ile zostało, czas całości i ułamek ciepła na końcu. */
  private overdriveS = 0;
  private overdriveTotalS = 1;
  private overdriveEndHeat = 0;
  private coolingAttempt?: 'penalty' | 'success';
  private coolingEventS = 0;
  private lastHeat = 0;
  private shotCount = 0;
  private triggerHeld = false;
  private pressedDuringStop = false;
  private drawTime = 0;
  private cycle = 0;
  private lastOrigin?: Vec3;
  private echo?: {
    critical?: boolean;
    point: Vec3;
    durationS: number;
    leftS: number;
    damage: number;
  };
  private perfect = false;

  /** Jeden klik w końcówce odnowienia. */
  private bufferedShot = false;
  private beamTickS = 0;
  private lastCharge = 0;
  /** Osobliwość: ładunek wykorzystany na tej mapie (wraca po `reset` albo, w misjach, po odnowieniu). */
  private chargeSpent = false;
  private readonly stunMemory: StunMemory = {
    timeS: 0,
    bossStunnedAtS: new Map(),
  };
  readonly beam: { active: boolean; from: Vec3; to: Vec3 } | null;

  constructor(
    readonly owner: EntityId,
    private readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    stats: Stats,
    private readonly deps: WeaponDeps,
    readonly definition: WeaponDefinition,
    private readonly team: Team = 'player',
  ) {
    if (
      (definition.fireMode === 'beam' || definition.fireMode === 'arc') &&
      (!deps.castBeam || !deps.damage)
    )
      throw new Error('Broń natychmiastowa wymaga castBeam i damage');
    if (
      (definition.fireMode === 'stun' || definition.fireMode === 'emp') &&
      (!deps.damage ||
        !deps.gadget ||
        !deps.projectiles.nearbyTargets ||
        !deps.projectiles.wallBetween ||
        (definition.fireMode === 'stun' && !deps.castBeam))
    )
      throw new Error(
        'Gadżet wymaga damage, gadget, nearbyTargets i wallBetween',
      );
    if (isSingularityWeapon(definition) && !deps.singularity)
      throw new Error('Osobliwość wymaga deps.singularity');
    this.beam =
      definition.fireMode === 'beam'
        ? {
            active: false,
            from: { x: 0, y: 0, z: 0 },
            to: { x: 0, y: 0, z: 0 },
          }
        : null;
    this.rng = ctx.rng.fork(this.definition.id);
    this.heat = new ResourcePool({
      start: 0,
      max: () =>
        stats.get('heatCapacity') * (definition.heatCapacityScale ?? 1),
      regenPerS: () =>
        -stats.get('coolingRate') * (definition.coolingScale ?? 1),
      regenDelayS: () => ctx.tuning.weapons.coolDelayS,
    });
  }

  get drawProgress(): number {
    const def = this.definition;
    return def.fireMode === 'lob' && def.draw
      ? Math.min(1, this.drawTime / def.draw.durationS)
      : 0;
  }

  private setDraw(time: number): void {
    const def = this.definition;
    if (def.fireMode !== 'lob' || !def.draw || time === this.drawTime) return;
    const previous = this.drawProgress;
    const perfect =
      time >= def.draw.durationS &&
      time < def.draw.durationS + def.draw.windowS;
    this.drawTime = time;
    if (previous === this.drawProgress && perfect === this.perfect) return;
    this.perfect = perfect;
    this.ctx.bus.emit('weapon_draw', {
      owner: this.owner,
      weapon: def.id,
      progress: this.drawProgress,
      perfect,
    });
  }

  private get attackSpeed(): number {
    const m = this.ctx.tuning.melee;
    return Math.max(
      m.attackSpeedMin,
      Math.min(m.attackSpeedMax, this.deps.attackSpeed?.() ?? 1),
    );
  }

  get overheated(): boolean {
    return this.lockS > 0;
  }

  private get windowDurationS(): number {
    return (
      this.definition.activeCooling?.windowDurationS ??
      this.ctx.tuning.weapons.activeCooling.windowDurationS
    );
  }

  get coolingPhase(): CoolingPhase | undefined {
    if (!this.overheated || !this.definition.activeCooling) return undefined;
    if (this.coolingAttempt === 'success') return 'success';
    if (this.windowInS > Number.EPSILON * 16)
      return this.coolingAttempt ?? 'waiting';
    return this.windowInS > -this.windowDurationS + Number.EPSILON * 16
      ? 'window'
      : 'late';
  }

  /** Trwa strzelanie bez ciepła po kontrolowanym przegrzaniu. */
  get overdrive(): boolean {
    return this.overdriveS > 0;
  }

  /** Ciepło jednego strzału (wiązka: jednego tiku); 0 dla broni, która się nie grzeje. */
  get shotHeat(): number {
    const def = this.definition;
    if ('noOverheat' in def && def.noOverheat) return 0;
    if (def.fireMode === 'beam') return def.heatPerS / def.tickHz;
    return 'heatPerShot' in def ? def.heatPerShot : 0;
  }

  /** Strzał grzeje broń; pełne ciepło uruchamia blokadę albo kontrolowane przegrzanie. */
  private addHeat(amount: number): void {
    if (this.overdrive) return;
    this.heat.add(amount, { resetDelay: true });
    if (this.heat.current >= this.heat.max) this.startOverheat();
  }

  private startOverheat(): void {
    if (this.overdrive) return;
    const relief = this.overheated ? null : this.deps.perks?.overdrive();
    if (relief) {
      this.overdriveS = this.overdriveTotalS = relief.durationS;
      this.overdriveEndHeat = relief.endHeat;
      return;
    }
    const config = this.ctx.tuning.weapons;
    const entering = !this.overheated;
    this.lockS =
      config.overheatLockS * (this.definition.overheatLockScale ?? 1);
    this.bufferedShot = this.pressedDuringStop = false;
    this.burstLeft = 0;
    this.windowInS =
      this.definition.activeCooling?.windowStartS ??
      config.activeCooling.windowStartS;
    this.coolingAttempt = undefined;
    const nova = this.definition.overheatNova;
    const point = nova && entering ? this.deps.ownerPosition?.() : undefined;
    if (nova && point) {
      const tags = this.definition.tags;
      for (const target of this.deps.projectiles.nearbyTargets?.(
        point,
        nova.radiusM,
        this.owner,
      ) ?? [])
        this.deps.damage?.deal(target.id, {
          source: this.owner,
          amount: nova.damage,
          knockback: nova.knockback,
          dir: normalize(sub(target.position, point)),
          point: target.position,
          tags,
        });
      this.ctx.bus.emit('explosion', {
        point: { ...point },
        owner: this.owner,
        radiusM: nova.radiusM,
        tags,
      });
    }
  }

  private tryCooling(): void {
    const phase = this.coolingPhase;
    const config = this.definition.activeCooling;
    if (!config || !phase || phase === 'penalty' || phase === 'success') return;
    const defaults = this.ctx.tuning.weapons.activeCooling;
    if (phase === 'window') {
      this.lockS = Math.max(0, this.lockS - (config.bonusS ?? defaults.bonusS));
      this.coolingAttempt = 'success';
    } else {
      this.coolingAttempt = 'penalty';
      this.windowInS = config.penaltyS ?? defaults.penaltyS;
      // Nawet po bardzo późnej próbie kara kończy się pełnym oknem na poprawkę.
      this.lockS = Math.max(this.lockS, this.windowDurationS) + this.windowInS;
    }
  }
  get shots(): number {
    return this.shotCount;
  }

  private setCycle(progress: number): void {
    if (this.cycle === progress) return;
    this.cycle = progress;
    this.ctx.bus.emit('weapon_cycle', {
      owner: this.owner,
      weapon: this.definition.id,
      progress,
    });
  }

  private cancelCycle(): void {
    this.lastOrigin = undefined;
    this.echo = undefined;
    this.setCycle(0);
  }

  private stepCycle(dt: number, input: WeaponInput): void {
    const def = this.definition;
    const { origin } = input;
    if (def.fireMode === 'spread' && def.momentum) {
      if (this.lastOrigin) {
        const travel = Math.hypot(
          origin.x - this.lastOrigin.x,
          origin.z - this.lastOrigin.z,
        );
        if (travel <= def.momentum.maxSpeed * dt)
          this.setCycle(
            Math.min(1, this.cycle + travel / def.momentum.distanceM),
          );
      }
      this.lastOrigin = { ...origin };
    }
    const echo = this.echo;
    if (!echo || def.fireMode !== 'projectile') return;
    echo.leftS = Math.max(0, echo.leftS - dt);
    this.setCycle(echo.leftS / echo.durationS);
    if (echo.leftS > 0) return;
    this.echo = undefined;
    if (distance(echo.point, origin) === 0) return;
    fireProjectile(
      def,
      this.deps.projectiles,
      this.rng,
      {
        owner: this.owner,
        team: this.team,
        origin,
        dir: normalize(sub(echo.point, origin)),
      },
      1,
      0,
      def.headshotMultiplier ?? this.ctx.tuning.weapons.headshotMultiplier,
      { damage: echo.damage, critical: echo.critical, blast: null },
    );
    this.ctx.bus.emit('weapon_echo', { weapon: def.id, owner: this.owner });
  }

  /** Stan początkowy (nowy run): zimny, bez blokady przegrzania i odnowienia strzału. */
  reset(): void {
    this.cancelCycle();
    this.heat.set(0);
    this.publishedAngle = undefined;
    this.burstLeft = this.bloom = this.bloomDelay = 0;
    this.firstShot = true;
    this.rng = this.ctx.rng.fork(this.definition.id);
    this.lockS = 0;
    this.overdriveS = 0;
    this.cooldownS = 0;
    this.chargeSpent = false;
    this.coolingEventS = 0;
    this.lastHeat = 0;
    this.pressedDuringStop = false;
    this.triggerHeld = false;
    if (this.drawTime) this.setDraw(0);
    this.bufferedShot = false;
    this.beamTickS = 0;
    this.stunMemory.timeS = 0;
    this.stunMemory.bossStunnedAtS.clear();
    if (this.beam) this.beam.active = false;
    if (this.definition.chargeCooldownS !== undefined) this.publishCharge(true);
  }

  /** Pozostałe odnowienie ładunku gadżetu (s); 0 = gotowy. */
  get chargeRemainingS(): number {
    return this.definition.chargeCooldownS === undefined ? 0 : this.cooldownS;
  }

  private publishCharge(force = false): void {
    const total = this.definition.chargeCooldownS;
    if (total === undefined) return;
    const remaining = this.cooldownS;
    if (
      !force &&
      Math.abs(remaining - this.lastCharge) < 0.1 &&
      !(remaining === 0 && this.lastCharge !== 0)
    )
      return;
    this.lastCharge = remaining;
    this.ctx.bus.emit('gadget_charge', {
      owner: this.owner,
      weapon: this.definition.id,
      remainingS: remaining,
      totalS: total,
    });
  }

  overheat(): void {
    if (this.definition.fireMode === 'lob' && this.definition.draw) return;
    if (this.beam) this.beam.active = false;
    this.heat.set(this.heat.max);
    this.startOverheat();
    this.emitHeat();
  }

  /** Nieaktywna broń zachowuje ciepło i blokadę, bez emisji do HUD. */
  cool(dt: number): void {
    this.cancelCycle();
    this.publishedAngle = undefined;
    this.burstLeft = 0;
    this.firstShot = true;
    this.pressedDuringStop = false;
    this.triggerHeld = false;
    if (this.drawTime) this.setDraw(0);
    this.bufferedShot = false;
    this.beamTickS = 0;
    if (this.beam) this.beam.active = false;
    if (dt > 0) this.advanceCooling(dt, false);
  }

  /**
   * Natychmiastowe schłodzenie z zewnątrz (synergia `cool_weapon`, F2-17). Zdejmuje `amount`
   * ciepła; gdy ciepło spada do zera („full”), zdejmuje też blokadę przegrzania.
   */
  vent(amount: number | 'full'): void {
    const left =
      amount === 'full'
        ? 0
        : Math.max(0, this.heat.current - Math.max(0, amount));
    this.heat.set(left);
    if (left === 0) this.lockS = 0;
    this.emitHeat();
  }

  private advanceCooling(
    dt: number,
    publish: boolean,
    coolingPressed = false,
  ): void {
    if (this.definition.fireMode === 'lob' && this.definition.draw)
      this.heat.set(0);
    // Zewnętrzne podgrzanie zasobu również uruchamia blokadę.
    if (
      !this.overheated &&
      !this.overdrive &&
      this.heat.max > 0 &&
      this.heat.current >= this.heat.max
    ) {
      this.startOverheat();
      if (this.beam) this.beam.active = false;
      if (publish) this.emitHeat();
    }
    const wasOverheated = this.overheated;
    if (coolingPressed) this.tryCooling();
    if (wasOverheated) this.windowInS -= dt;
    const bloomDt = Math.max(0, dt - this.bloomDelay);
    this.bloomDelay = Math.max(0, this.bloomDelay - dt);
    this.bloom = Math.max(
      0,
      this.bloom -
        bloomDt *
          ('spreadBloom' in this.definition
            ? (this.definition.spreadBloom?.recoverDegPerS ?? 0)
            : 0),
    );
    if (this.overdrive) {
      this.overdriveS = Math.max(0, this.overdriveS - dt);
      const left = this.overdriveS / this.overdriveTotalS;
      this.heat.set(
        Math.min(
          this.heat.current,
          this.heat.max *
            (this.overdriveEndHeat + (1 - this.overdriveEndHeat) * left),
        ),
      );
    } else this.heat.step(dt);
    this.lockS = Math.max(0, this.lockS - dt);
    if (this.lockS < Number.EPSILON * 16) this.lockS = 0;
    // Osobliwość poza misjami fabularnymi nie odnawia ładunku w czasie (jeden na mapę).
    if (
      !this.chargeSpent ||
      (this.deps.singularity?.rechargeOverTime?.() ?? false)
    )
      this.cooldownS = Math.max(0, this.cooldownS - dt);
    if (this.cooldownS < Number.EPSILON * 16) {
      this.cooldownS = 0;
      this.chargeSpent = false;
    }
    this.coolingEventS += dt;
    this.stunMemory.timeS += dt;
    if (this.definition.chargeCooldownS !== undefined) this.publishCharge();
    if (
      publish &&
      (wasOverheated !== this.overheated ||
        (this.coolingEventS >= 0.1 && this.lastHeat !== this.heat.current))
    )
      this.emitHeat();
  }

  private publishSpread(angle: number): void {
    this.halfAngleDeg = angle;
    if (angle === this.publishedAngle) return;
    this.publishedAngle = angle;
    this.ctx.bus.emit('weapon_spread', {
      owner: this.owner,
      halfAngleDeg: angle,
    });
  }

  step(dt: number, input: WeaponInput): void {
    if (input.cancelDraw) {
      this.cool(dt);
      return;
    }
    if (!(dt > 0)) {
      if (input.triggerPressed && !this.overheated)
        this.pressedDuringStop = true;
      return;
    }
    const pressed =
      this.pressedDuringStop ||
      input.triggerPressed ||
      (input.triggerHeld && !this.triggerHeld);
    this.pressedDuringStop = false;
    this.triggerHeld = input.triggerHeld;
    this.advanceCooling(dt, true, input.coolingPressed);
    if (this.definition.fireMode === 'beam') {
      this.publishSpread(0);
      this.stepBeam(dt, input, this.definition);
      return;
    }
    if (isSingularityWeapon(this.definition)) {
      this.publishSpread(0);
      this.stepSingularity(input, this.definition, pressed);
      return;
    }
    if (
      this.definition.fireMode === 'stun' ||
      this.definition.fireMode === 'emp'
    ) {
      this.publishSpread(0);
      this.stepGadget(input, this.definition, pressed);
      return;
    }
    const aim = Math.min(1, Math.max(0, input.aim ?? 0));
    const hipSpread = this.definition.hipSpreadScale ?? 1;
    const spreadScale =
      hipSpread +
      (this.ctx.tuning.player.aim.spread *
        (this.definition.aimSpreadScale ?? 1) -
        hipSpread) *
        aim;
    const def = this.definition;
    const projectile = def.fireMode === 'arc' ? undefined : def;
    const momentum = def.fireMode === 'spread' ? def.momentum : undefined;
    const echo = def.fireMode === 'projectile' ? def.echo : undefined;
    if (def.fireMode === 'projectile' && def.tripwire)
      this.setCycle(this.deps.projectiles.pendingPin?.(this.owner) ? 1 : 0);
    if (momentum || echo) this.stepCycle(dt, input);
    const recoil = projectile?.recoil;
    const bloom = projectile?.spreadBloom;
    const burst = !def.automatic ? def.burst : undefined;
    if ((!input.triggerHeld || this.overheated) && !this.burstLeft) {
      this.firstShot = true;
      if (recoil) this.deps.recoverAimKick?.(recoil.recoverDegPerS * dt);
    }
    const movement =
      (input.moving || input.sprinting
        ? (projectile?.moveSpreadScale ?? 1)
        : 1) *
      (input.sprinting
        ? (projectile?.sprintSpreadScale ??
          this.ctx.tuning.weapons.sprintSpreadScale)
        : 1) *
      (input.airborne ? this.ctx.tuning.weapons.airSpreadScale : 1);
    const bloomScale = 1 + ((bloom?.adsScale ?? 1) - 1) * aim;
    this.publishSpread(
      ('spreadDeg' in def ? def.spreadDeg + this.bloom * bloomScale : 0) *
        spreadScale *
        (momentum ? 1 + (momentum.spreadScale - 1) * this.cycle : 1) *
        (1 + (movement - 1) * (1 - aim)),
    );
    let shot = def;
    const drawing = def.fireMode === 'lob' && def.draw;
    if (def.fireMode === 'lob' && drawing) {
      if (this.cooldownS > 0 || this.deps.ammo?.available() === false) {
        this.setDraw(0);
        return;
      }
      if (input.triggerHeld) {
        this.setDraw(
          Math.min(
            drawing.durationS + drawing.windowS,
            this.drawTime + dt * this.attackSpeed + Number.EPSILON,
          ),
        );
        return;
      }
      if (!this.drawTime) return;
      const t = this.drawProgress;
      const scale = this.perfect
        ? drawing.perfectScale
        : drawing.minDamage + (1 - drawing.minDamage) * t * t;
      shot = {
        ...def,
        damage: def.damage * scale,
        explosionDamage: def.explosionDamage * scale,
        statuses: t === 1 ? def.statuses : undefined,
        radiusM:
          def.radiusM * (drawing.minRadius + (1 - drawing.minRadius) * t),
        projectileSpeed:
          def.projectileSpeed * (drawing.minSpeed + (1 - drawing.minSpeed) * t),
      };
      this.setDraw(0);
    }
    const config = this.ctx.tuning.weapons;
    const bufferS = def.automatic
      ? def.fireRateHz >= config.autoBufferMinHz
        ? config.autoTriggerBufferS
        : 0
      : config.triggerBufferS;
    if (this.overheated) this.bufferedShot = false;
    else if (
      pressed &&
      !drawing &&
      this.burstLeft === 0 &&
      this.cooldownS > 0 &&
      this.cooldownS <= bufferS + Number.EPSILON * 16
    )
      this.bufferedShot = true;
    const wantsShot =
      drawing ||
      pressed ||
      (input.triggerHeld && def.automatic) ||
      this.bufferedShot ||
      this.burstLeft > 0;
    if (!wantsShot || this.overheated || this.cooldownS > 0) return;
    if (!this.burstLeft) this.bufferedShot = false;
    const ammo = this.deps.ammo;
    if (ammo && !ammo.available()) {
      this.burstLeft = 0;
      return;
    }
    if (burst) this.burstLeft = (this.burstLeft || burst.count) - 1;
    ammo?.consume();
    const boost = this.deps.perks?.shot() ?? null;
    if (momentum) {
      shot = {
        ...shot,
        damage: shot.damage * (1 + (momentum.damageScale - 1) * this.cycle),
      };
      this.setCycle(0);
    }
    if (shot.fireMode === 'arc') {
      const points = fireArc(
        boost?.critical ? { ...shot, tags: [...shot.tags, '#critical'] } : shot,
        input,
        this.owner,
        this.deps,
        this.ctx.tuning.weapons.headshotMultiplier,
        boost?.damage,
      );
      if (boost?.blast) this.deps.perks?.blast(points[1]!, boost.blast);
      this.ctx.bus.emit('weapon_arc', { points });
    } else
      fireProjectile(
        shot,
        this.deps.projectiles,
        this.rng,
        {
          owner: this.owner,
          team: this.team,
          origin: input.origin,
          dir: input.dir,
        },
        spreadScale,
        this.halfAngleDeg,
        def.headshotMultiplier ?? this.ctx.tuning.weapons.headshotMultiplier,
        boost,
        this.deps.perks?.pierce(),
      );
    const speed = this.attackSpeed;
    if (recoil) {
      const ads = 1 + (recoil.adsScale - 1) * aim;
      this.deps.applyAimKick?.(
        recoil.verticalDeg * (this.firstShot ? recoil.firstShotScale : 1) * ads,
        (this.rng.float(-1, 1) + recoil.horizontalBias) *
          recoil.horizontalDeg *
          ads,
      );
    }
    this.firstShot = false;
    if (bloom) {
      this.bloom = Math.min(bloom.maxDeg, this.bloom + bloom.perShotDeg);
      this.bloomDelay = this.ctx.tuning.weapons.coolDelayS;
    }
    this.cooldownS =
      1 / (this.burstLeft && burst ? burst.rateHz : def.fireRateHz) / speed;
    if (def.fireMode === 'projectile' && echo) {
      const range = def.projectileSpeed * def.projectileLifetimeS;
      const hit = this.deps.castBeam?.(input.origin, input.dir, range);
      const durationS = this.cooldownS * echo.delayFraction;
      this.echo = {
        point: hit
          ? { ...hit.point }
          : add(input.origin, scale(input.dir, range)),
        durationS,
        leftS: durationS,
        damage: echo.damageScale * (boost?.damage ?? 1),
        critical: boost?.critical,
      };
      this.setCycle(1);
    }
    this.shotCount++;
    if (!('noOverheat' in def && def.noOverheat))
      this.addHeat(this.definition.heatPerShot);
    this.ctx.bus.emit('weapon_fired', {
      weapon: this.definition.id,
      owner: this.owner,
    });
    this.emitHeat();
  }

  /** Gadżet: jeden ładunek, strzał na kliknięcie, odnowienie `chargeCooldownS` zamiast ciepła. */
  private stepGadget(
    input: WeaponInput,
    def: Extract<WeaponDefinition, { fireMode: 'stun' | 'emp' }>,
    pressed: boolean,
  ): void {
    if (
      pressed &&
      this.cooldownS > 0 &&
      this.cooldownS <= this.ctx.tuning.weapons.triggerBufferS
    )
      this.bufferedShot = true;
    if (!pressed && !this.bufferedShot) return;
    if (this.cooldownS > 0) return;
    this.bufferedShot = false;
    if (def.fireMode === 'stun') {
      const result = fireStun(
        def,
        input,
        this.owner,
        this.deps,
        this.stunMemory,
      );
      this.ctx.bus.emit('gadget_stun_bolt', {
        owner: this.owner,
        segments: result.segments,
      });
    } else {
      fireEmp(def, input, this.owner, this.deps);
      this.ctx.bus.emit('gadget_emp_wave', {
        owner: this.owner,
        origin: { ...input.origin },
        dir: { ...input.dir },
        radiusM: def.radiusM,
        coneDeg: def.coneDeg,
      });
    }
    this.cooldownS = def.chargeCooldownS;
    this.shotCount++;
    this.ctx.bus.emit('weapon_fired', { weapon: def.id, owner: this.owner });
    this.publishCharge(true);
  }

  /** Grawiton: jeden rzut na mapę (klik); w misjach fabularnych ładunek wraca po `chargeCooldownS`. */
  private stepSingularity(
    input: WeaponInput,
    def: SingularityWeapon,
    pressed: boolean,
  ): void {
    if (!pressed || this.cooldownS > 0 || this.chargeSpent) return;
    this.deps.singularity!.launch(def, {
      origin: { ...input.origin },
      dir: { ...input.dir },
    });
    this.chargeSpent = true;
    this.cooldownS = def.chargeCooldownS ?? 1;
    this.shotCount++;
    this.ctx.bus.emit('weapon_fired', { weapon: def.id, owner: this.owner });
    this.publishCharge(true);
  }

  /** Czy ładunek osobliwości jest wykorzystany na tej mapie (dla testów i HUD). */
  get chargeIsSpent(): boolean {
    return this.chargeSpent;
  }

  private stepBeam(
    dt: number,
    input: WeaponInput,
    def: Extract<WeaponDefinition, { fireMode: 'beam' }>,
  ): void {
    const beam = this.beam!;
    const wasActive = beam.active;
    const ammo = this.deps.ammo;
    beam.active =
      input.triggerHeld && !this.overheated && (ammo?.available() ?? true);
    if (!beam.active) {
      this.beamTickS = 0;
      return;
    }
    if (!wasActive) {
      this.shotCount++;
      this.ctx.bus.emit('weapon_fired', { weapon: def.id, owner: this.owner });
    }
    const hit = this.deps.castBeam!(input.origin, input.dir, def.rangeM);
    Object.assign(beam.from, input.origin);
    Object.assign(beam.to, hit.point);
    this.beamTickS += dt;
    const amount = def.dps / def.tickHz;
    const weapons = this.ctx.tuning.weapons;
    while (this.beamTickS + Number.EPSILON * 16 >= 1 / def.tickHz) {
      if (ammo && !ammo.available()) break;
      this.beamTickS -= 1 / def.tickHz;
      ammo?.consume();
      const boost = this.deps.perks?.shot();
      // Naładowany tik wiązki jest wart sekundy strzelania, bo sam tik jest za krótki.
      const tick =
        amount + (boost ? def.dps * Math.max(0, boost.damage - 1) : 0);
      if (boost?.blast) this.deps.perks?.blast(hit.point, boost.blast);
      if (hit.target !== null && hit.distance <= def.rangeM)
        this.deps.damage!.deal(hit.target, {
          source: this.owner,
          amount: tick * (hit.headshot ? weapons.headshotMultiplier : 1),
          weaponId: def.id,
          distanceM: hit.distance,
          tags: boost?.critical ? [...def.tags, '#critical'] : def.tags,
          point: hit.point,
          dir: input.dir,
          ...(hit.headshot ? { headshot: true } : {}),
          ...(this.team === 'player'
            ? {
                knockback: Math.min(
                  weapons.hitKnockbackMax,
                  amount * weapons.hitKnockbackPerDamage,
                ),
              }
            : {}),
          ...(def.statuses ? { statuses: def.statuses } : {}),
        });
    }
    this.addHeat(def.heatPerS * dt);
    if (this.overheated) {
      beam.active = false;
      this.beamTickS = 0;
    }
    this.emitHeat();
  }

  private emitHeat(): void {
    this.lastHeat = this.heat.current;
    this.coolingEventS = 0;
    this.ctx.bus.emit('heat_changed', {
      id: this.owner,
      current: this.heat.current,
      max: this.heat.max,
      overheated: this.overheated,
    });
  }
}
