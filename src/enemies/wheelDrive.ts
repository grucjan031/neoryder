import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { CollisionGroup, interactionGroups } from '../physics';
import type { EnemyBody } from './enemyBody';
import type { EnemyDefinition } from './enemySchema';
import { angleDelta, arrivalSpeed, turnToward } from './locomotion';
import { clearWorld } from './tactics';
import type { ChassisSnapshot, EnemyDependencies } from './types';

const epsilon = 1e-6;
const TWO_PI = Math.PI * 2;
/** Kolejne odchyłki kierunku próbowane, gdy prosta droga jest zastawiona (rad). */
const DETOURS = [0.45, 0.9, 1.35, 1.9, 2.4];

export interface DriveInput {
  target: Vec3 | null;
  /** Cel widoczny z wylotu lufy lub soczewki. */
  los: boolean;
  /** Cel w zasięgu ognia. */
  inRange: boolean;
  distance: number;
  /** Punkt, do którego prowadzi trasa, gdy cel nie jest widoczny. */
  route: Vec3 | null;
  /** `route` pochodzi z nawigacji: jedź po węzłach bez własnego szukania objazdu. */
  guided: boolean;
  /** `route` to węzeł pośredni: trzeba przez niego przejechać, a nie tylko się zbliżyć. */
  via: boolean;
  /** Zapowiedź, ogień, ogłuszenie: podwozie hamuje i stoi. */
  hold: boolean;
  speed: number;
  /** Wysokość wylotu nad stopami (próba linii strzału z nowego stanowiska). */
  eyeM: number;
}

interface PostSearch {
  minM: number;
  maxM: number;
  /** Stanowisko musi widzieć cel. */
  los: boolean;
}

/**
 * Podwozie wieżyczek jezdnych (docs/systems/enemies.md, „Wieżyczki jezdne”): skręca w miejscu, jedzie
 * przodem albo tyłem, rozpędza się i hamuje, a kierunek podwozia nie zależy od głowicy. Wybiera stanowisko
 * z linią strzału w paśmie `standoffM`, po serii przejeżdża na kolejne, nie parkuje w wąskich przejściach
 * i ustępuje innym wrogom. Teren, którego koła nie pokonają, traktuje jak ścianę. Zablokowane cofa
 * i szuka innej drogi. Losowość tylko z Rng wroga, bez DOM i Three.js.
 */
export class WheelDrive {
  yaw = 0;
  /** Prędkość wzdłuż podwozia (m/s), ujemna przy cofaniu. */
  velocity = 0;
  /** Ile razy podwozie musiało się wyswobadzać (debug, testy). */
  recoveries = 0;
  /** Widzi cel w zasięgu i nie musi jechać trasą. */
  engaged = false;
  /** Bieżące stanowisko (debug, testy). */
  post: Vec3 | null = null;
  private readonly cfg: NonNullable<EnemyDefinition['drive']>;
  private readonly radius: number;
  private placed = false;
  private postS = 0;
  private wantsMove = false;
  private routing = false;
  private reversing = false;
  private quietS = 0;
  private retreatS = 0;
  private roamS = 0;
  private barredS = 0;
  /** Zostało tyle sekund powolnej wspinaczki na próg wyższy od koła. */
  private climbS = 0;
  private climbed = false;
  private steepS = 0;
  private slipS = 0;
  private crowdS = 0;
  private jamS = 0;
  private contactS = 0;
  private backOffS = 0;
  private backOffTurn = 1;
  private stuckS = 0;
  private stuckRun = 0;
  private anchor: Vec3 | null = null;
  private anchorYaw = 0;
  private detour = 0;
  private detourS = 0;
  private pitch = 0;
  private pitchRate = 0;
  private grade = 0;
  private gradeTarget = 0;
  private left = 0;
  private right = 0;
  private soundM = 0;
  private moving = false;

  constructor(
    private readonly id: number,
    private readonly ctx: { bus: EventBus; tuning: Tuning },
    private readonly deps: EnemyDependencies,
    private readonly body: EnemyBody,
    private readonly rng: Rng,
    definition: EnemyDefinition,
  ) {
    this.cfg = definition.drive!;
    this.radius = definition.body!.radius;
  }

  /** Podwozie stoi wystarczająco długo, żeby zacząć zapowiedź strzału. */
  get settled(): boolean {
    return this.quietS + epsilon >= this.cfg.settleS;
  }

  private get sloped(): boolean {
    return Math.abs(this.grade) > this.ctx.tuning.enemies.wheels.flatRad;
  }

  /** Po serii: przejazd na kolejne stanowisko. */
  relocate(): void {
    this.wantsMove = true;
  }

  snapshot(): ChassisSnapshot {
    return {
      yaw: this.yaw,
      pitch: this.pitch,
      grade: this.grade,
      left: this.left,
      right: this.right,
      speed: this.velocity,
    };
  }

  step(dt: number, input: DriveInput): { position: Vec3; distance: number } {
    const from = this.body.position();
    const t = this.ctx.tuning.enemies.wheels;
    if (!this.placed) {
      const look = input.route ?? input.target;
      if (look) this.yaw = Math.atan2(look.x - from.x, look.z - from.z);
      this.placed = !!look;
    }
    for (const key of [
      'retreatS',
      'roamS',
      'barredS',
      'climbS',
      'backOffS',
      'detourS',
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    // Na skraju zasłony linia strzału migocze: staje dopiero, gdy widzi cel przez chwilę.
    const contact = !!input.target && input.los && input.inRange;
    this.contactS = contact ? this.contactS + dt : 0;
    this.engaged = contact && (this.engaged || this.contactS >= t.contactS);
    const goal = input.hold ? null : this.plan(dt, from, input);
    const before = this.velocity;
    const oldYaw = this.yaw;
    const push = this.drive(dt, from, goal, input);
    const movement = this.body.move(
      dt,
      Math.sin(this.yaw) * this.velocity + push.x,
      Math.cos(this.yaw) * this.velocity + push.z,
      this.ctx.tuning,
    );
    const to = movement.position;
    if (this.deps.transitWaypoint?.(this.id)) {
      // Winda prowadzi wroga sama: podwozie tylko ustawia się wzdłuż ruchu.
      if (movement.distance > epsilon)
        this.yaw = turnToward(
          this.yaw,
          Math.atan2(to.x - from.x, to.z - from.z),
          this.cfg.turnDegS,
          dt,
        );
      this.velocity = 0;
      this.anchor = null;
    }
    const along =
      (to.x - from.x) * Math.sin(this.yaw) +
      (to.z - from.z) * Math.cos(this.yaw);
    // Przed ścianą koła nie mielą na pełnych obrotach: zostaje najwyżej prędkość pełzania.
    // Na schodach zostaje pęd, bo pełzając, podwozie zsuwa się z krawędzi stopnia.
    // Pojedynczy krok zatrzymany na spoinie klocków podłogi to nie ściana: poślizg musi potrwać.
    this.slipS =
      !this.sloped &&
      Math.abs(along / dt) < Math.abs(this.velocity) * t.slipFrac
        ? this.slipS + dt
        : 0;
    if (this.slipS >= t.slipS)
      this.velocity =
        Math.sign(this.velocity) *
        Math.min(Math.abs(this.velocity), t.crawlMps);
    this.watch(dt, to, goal !== null);
    const turned = angleDelta(oldYaw, this.yaw) * (this.cfg.trackM / 2);
    this.left += along + turned;
    this.right += along - turned;
    this.suspension(dt, (this.velocity - before) / dt);
    const still = goal === null && Math.abs(this.velocity) < t.restMps;
    this.quietS = still ? this.quietS + dt : 0;
    this.sound(to, Math.abs(along) + Math.abs(turned), still);
    return { position: to, distance: Math.abs(along) };
  }

  /** Punkt, do którego podwozie jedzie w tym kroku; null = hamuj i stój. */
  private plan(dt: number, from: Vec3, input: DriveInput): Vec3 | null {
    const t = this.ctx.tuning.enemies.wheels;
    const c = this.cfg;
    if (this.post) {
      this.postS -= dt;
      if (
        this.postS <= 0 ||
        Math.hypot(this.post.x - from.x, this.post.z - from.z) <= t.arriveM
      )
        this.post = null;
      else return this.post;
    }
    if (this.engaged) {
      if (this.wantsMove) {
        this.wantsMove = false;
        this.pickPost(from, input, {
          minM: c.relocateM[0],
          maxM: c.relocateM[1],
          los: true,
        });
      } else if (this.routing) {
        // Pierwszy kontakt: nie staje w drzwiach ani na skraju zasięgu, tylko zjeżdża na stanowisko.
        if (input.distance > c.standoffM[1] || this.narrow(from) || this.sloped)
          this.pickPost(from, input, {
            minM: t.arriveM * 2,
            maxM: c.relocateM[1],
            los: true,
          });
      } else if (input.distance < c.minTargetM && this.retreatS <= 0) {
        this.retreatS = t.retreatRetryS;
        this.pickPost(from, input, {
          minM: c.relocateM[0],
          maxM: c.relocateM[1],
          los: true,
        });
      } else if (this.crowded(dt, from))
        this.pickPost(from, input, {
          minM: this.radius * 2,
          maxM: c.relocateM[1],
          los: true,
        });
      this.routing = false;
      return this.post;
    }
    if (!input.route || (this.barredS > 0 && !this.sloped)) {
      if (this.crowded(dt, from))
        this.pickPost(from, input, {
          minM: this.radius * 2,
          maxM: c.relocateM[1],
          los: false,
        });
      return this.post;
    }
    this.routing = true;
    this.wantsMove = false;
    if (
      !input.via &&
      Math.hypot(input.route.x - from.x, input.route.z - from.z) <= t.arriveM
    ) {
      // Bez drogi do celu nie stoi bez końca w jednym miejscu.
      if (this.roamS <= 0) {
        this.roamS = t.roamS;
        this.pickPost(from, input, {
          minM: c.relocateM[0],
          maxM: c.relocateM[1],
          los: false,
        });
      }
      return this.post;
    }
    return input.route;
  }

  /** Skręt, rozpędzanie i hamowanie; zwraca boczne odsunięcie od nakładającego się sąsiada. */
  private drive(
    dt: number,
    from: Vec3,
    goal: Vec3 | null,
    input: DriveInput,
  ): { x: number; z: number } {
    const t = this.ctx.tuning.enemies.wheels;
    const c = this.cfg;
    let want = 0;
    if (goal) {
      const dx = goal.x - from.x,
        dz = goal.z - from.z;
      const gap = Math.hypot(dx, dz);
      let heading = Math.atan2(dx, dz);
      const steering = this.backOffS > 0;
      if (steering) {
        // Wyswobadzanie: cofnięcie po łuku od ostatniego kierunku jazdy.
        this.yaw += this.backOffTurn * t.backOffTurnRad * dt;
        want = (this.reversing ? 1 : -1) * input.speed * t.backOffScale;
      } else {
        if (goal !== this.post && (!input.guided || this.detour !== 0))
          heading = this.around(from, heading, gap, input);
        const delta = Math.abs(angleDelta(this.yaw, heading));
        this.reversing =
          gap < t.reverseM &&
          delta > (this.reversing ? Math.PI / 2 : t.reverseRad);
        const face = this.reversing ? heading + Math.PI : heading;
        this.yaw = angleDelta(0, turnToward(this.yaw, face, c.turnDegS, dt));
        const off = Math.cos(angleDelta(this.yaw, face));
        const edge = Math.cos(t.pivotRad);
        let limit = input.speed * Math.max(0, (off - edge) / (1 - edge));
        if (goal === this.post)
          limit = Math.min(limit, arrivalSpeed(gap, c.brakeMps2, dt));
        want = this.reversing ? -limit : limit;
      }
      const sign = Math.sign(want) || 1;
      const course = this.yaw + (sign < 0 ? Math.PI : 0);
      const lead = Math.min(
        (this.velocity * this.velocity) / (2 * c.brakeMps2),
        Math.max(0, gap - t.probeM),
      );
      const terrain = this.terrain(from, course, lead);
      if (terrain === 'barred') {
        want = 0;
        this.steepS += dt;
        if (this.steepS >= t.steepS) this.bar(from, input);
      } else {
        this.steepS = 0;
        if (terrain === 'slope') want *= t.slopeScale;
        else if (this.climbS > 0)
          want = Math.max(-t.crawlMps, Math.min(t.crawlMps, want));
      }
      const flow = this.traffic(from, course);
      // Zator z wrogiem, który też nie ustępuje: po chwili powoli przeciska się obok.
      this.jamS = flow < 0.1 ? this.jamS + dt : Math.max(0, this.jamS - dt);
      want *= this.jamS > t.jamS ? Math.max(flow, t.jamScale) : flow;
    }
    const rate =
      Math.abs(want) > Math.abs(this.velocity) && want * this.velocity >= 0
        ? c.accelMps2
        : c.brakeMps2;
    this.velocity +=
      Math.max(-1, Math.min(1, (want - this.velocity) / (rate * dt))) *
      rate *
      dt;
    const push = this.separate(from);
    if (goal && input.via && goal !== this.post) {
      // Ostatnie centymetry do węzła trasy: dosunięcie zamiast manewrowania w miejscu.
      const dx = goal.x - from.x,
        dz = goal.z - from.z;
      const gap = Math.hypot(dx, dz);
      if (gap > epsilon && gap < t.nudgeM) {
        push.x += (dx / gap) * Math.min(t.separateMps, gap / dt);
        push.z += (dz / gap) * Math.min(t.separateMps, gap / dt);
      }
    }
    return push;
  }

  /**
   * Droga dalej jest za stroma lub urywa się. Na trasie nawigacji najpierw powoli wspina się na próg,
   * na który wchodzą piesi; dopiero gdy i to zawiedzie, zjeżdża z trasy i próbuje później.
   */
  private bar(from: Vec3, input: DriveInput): void {
    const t = this.ctx.tuning.enemies.wheels;
    this.steepS = 0;
    if (this.sloped) {
      this.backOff();
      return;
    }
    this.barredS = t.barredS;
    this.post = null;
    this.climbed = input.guided && !this.climbed;
    if (this.climbed) {
      this.climbS = t.climbS;
      this.barredS = 0;
      return;
    }
    this.pickPost(from, input, {
      minM: this.cfg.relocateM[0],
      maxM: this.cfg.relocateM[1],
      los: false,
    });
  }

  /**
   * Teren przed kołami: próg wyższy niż `maxStepM` (na trasie po nieudanym podejściu: `stepHeight`), urwisko lub bieg stromszy niż `maxSlopeDeg` zatrzymuje
   * podwozie. Ściany zostawia kolizji ciała. Stojąc już na pochyłości, zawsze może z niej zjechać.
   */
  private terrain(
    from: Vec3,
    course: number,
    leadM = 0,
  ): 'flat' | 'slope' | 'barred' {
    const t = this.ctx.tuning.enemies.wheels;
    const { maxSlopeDeg } = this.cfg;
    const stepM =
      this.climbS > 0 ? this.ctx.tuning.enemies.stepHeight : this.cfg.maxStepM;
    const sloped = this.sloped;
    const drop = sloped ? t.slopeDropM : t.wallM;
    const heights: number[] = [];
    let last = 0;
    for (let i = 1; i <= t.probes; i++) {
      const h = this.ground(from, course, leadM + t.probeM * i);
      if (h !== null && h - last > t.wallM) break;
      if (h === null || h - last < -drop) {
        // Urwisko tuż przed kołami; dalsze sprawdzi następny krok.
        if (i <= 2) return 'barred';
        break;
      }
      if (i === 1 && !sloped && h > stepM + t.stepSlackM) return 'barred';
      heights.push(h);
      last = h;
    }
    const run = t.probeM * t.probes;
    if (
      !sloped &&
      heights.length === t.probes &&
      Math.abs(last) >
        Math.tan((maxSlopeDeg * Math.PI) / 180) * run + t.stepSlackM
    )
      return 'barred';
    const near = this.ground(from, course, t.probeM);
    const rear = this.ground(from, course, -t.probeM);
    if (near !== null && rear !== null && Math.abs(near - rear) < t.wallM) {
      const facing = Math.cos(angleDelta(this.yaw, course)) < 0 ? -1 : 1;
      this.gradeTarget = facing * Math.atan2(near - rear, t.probeM * 2);
    }
    return sloped ? 'slope' : 'flat';
  }

  /** Wysokość podłoża względem stóp w odległości `aheadM`; null, gdy pod spodem nic nie ma. */
  private ground(from: Vec3, course: number, aheadM: number): number | null {
    const { probeUpM } = this.ctx.tuning.enemies.wheels;
    const hit = this.deps.world.castRay(
      new Ray(
        {
          x: from.x + Math.sin(course) * aheadM,
          y: from.y + probeUpM,
          z: from.z + Math.cos(course) * aheadM,
        },
        { x: 0, y: -1, z: 0 },
      ),
      probeUpM * 2.5,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return hit ? probeUpM - hit.timeOfImpact : null;
  }

  /**
   * Bez nawigacji (misje liniowe) albo po zaklinowaniu: najbliższy wolny kierunek do celu. Bez trasy
   * nigdy nie zawraca od celu; gdy droga jest zamknięta, zostaje w okolicy i próbuje później.
   */
  private around(
    from: Vec3,
    heading: number,
    gap: number,
    input: DriveInput,
  ): number {
    const t = this.ctx.tuning.enemies.wheels;
    if (this.detourS > 0) return heading + this.detour;
    this.detourS = t.detourS;
    const look = Math.min(t.lookAheadM, gap);
    const free = (yaw: number): boolean =>
      this.body.clearAhead(yaw, look) >= look - epsilon &&
      this.terrain(from, yaw) !== 'barred';
    if (free(heading)) {
      this.detour = 0;
      return heading;
    }
    const side = Math.sign(this.detour) || (this.rng.chance(0.5) ? 1 : -1);
    for (const offset of input.guided ? DETOURS : DETOURS.slice(0, 3))
      for (const s of [side, -side])
        if (free(heading + offset * s)) {
          this.detour = offset * s;
          return heading + this.detour;
        }
    if (!input.guided) this.bar(from, input);
    return heading;
  }

  /** Ułamek prędkości przy wrogu przed zderzakiem: podwozie nie taranuje swoich. */
  private traffic(from: Vec3, course: number): number {
    const t = this.ctx.tuning.enemies.wheels;
    let scale = 1;
    for (const other of this.others()) {
      const p = other.current.position;
      if (Math.abs(p.y - from.y) > t.levelM) continue;
      const x = p.x - from.x,
        z = p.z - from.z;
      const ahead = x * Math.sin(course) + z * Math.cos(course);
      const side = Math.abs(x * Math.cos(course) - z * Math.sin(course));
      const reach =
        this.radius + (other.definition.body?.radius ?? 0) + t.bumperM;
      // Stykający się sąsiad blokuje tylko jazdę wprost na niego, nie odjazd w bok.
      if (ahead <= side || side >= reach || ahead >= reach + t.trafficM)
        continue;
      scale = Math.min(scale, Math.max(0, (ahead - reach) / t.trafficM));
    }
    return scale;
  }

  private separate(from: Vec3): { x: number; z: number } {
    const t = this.ctx.tuning.enemies.wheels;
    const push = { x: 0, z: 0 };
    for (const other of this.others()) {
      const p = other.current.position;
      if (Math.abs(p.y - from.y) > t.levelM) continue;
      let x = from.x - p.x,
        z = from.z - p.z;
      const length = Math.hypot(x, z);
      const reach = this.radius + (other.definition.body?.radius ?? 0);
      if (length >= reach) continue;
      if (length <= epsilon) {
        x = this.id < other.id ? -1 : 1;
        z = 0;
      } else {
        x /= length;
        z /= length;
      }
      push.x += x * t.separateMps;
      push.z += z * t.separateMps;
    }
    return push;
  }

  /** Inny wróg napiera na stojące podwozie: po chwili trzeba mu ustąpić. */
  private crowded(dt: number, from: Vec3): boolean {
    const t = this.ctx.tuning.enemies.wheels;
    let pressed = false;
    for (const other of this.others()) {
      const p = other.current.position;
      if (Math.abs(p.y - from.y) > t.levelM) continue;
      const reach =
        this.radius + (other.definition.body?.radius ?? 0) + t.bumperM * 2;
      if (Math.hypot(p.x - from.x, p.z - from.z) < reach) pressed = true;
    }
    this.crowdS = pressed ? this.crowdS + dt : 0;
    if (this.crowdS < t.yieldS) return false;
    this.crowdS = 0;
    return true;
  }

  private *others() {
    for (const other of this.deps.getLocalNeighbors?.() ??
      this.deps.getNeighbors?.() ??
      [])
      if (
        other.id !== this.id &&
        !other.removed &&
        other.current.state !== 'dead' &&
        other.definition.body
      )
        yield other;
  }

  /** Brak postępu mimo celu jazdy: cofnij po łuku, potem szukaj objazdu lub innego stanowiska. */
  private watch(dt: number, at: Vec3, driving: boolean): void {
    const t = this.ctx.tuning.enemies.wheels;
    if (
      !driving ||
      !this.anchor ||
      Math.hypot(at.x - this.anchor.x, at.z - this.anchor.z) > t.progressM ||
      Math.abs(angleDelta(this.anchorYaw, this.yaw)) > t.progressRad
    ) {
      if (driving && this.anchor)
        this.stuckRun = Math.max(0, this.stuckRun - dt);
      this.anchor = { ...at };
      this.anchorYaw = this.yaw;
      this.stuckS = 0;
      return;
    }
    this.stuckS += dt;
    if (this.stuckS < t.stuckS) return;
    this.stuckS = 0;
    this.anchor = null;
    this.stuckRun++;
    this.backOff();
    if (this.stuckRun >= t.stuckLimit) {
      this.stuckRun = 0;
      this.barredS = t.barredS;
    }
  }

  private backOff(): void {
    const t = this.ctx.tuning.enemies.wheels;
    this.recoveries++;
    this.post = null;
    this.backOffS = t.backOffS;
    this.backOffTurn = this.rng.chance(0.5) ? 1 : -1;
    this.detour = this.backOffTurn * DETOURS[1]!;
    this.detourS = t.detourS * 3;
  }

  /**
   * Losuje punkty wokół podwozia i wybiera najlepszy: w paśmie `standoffM` od celu, z linią strzału, na tym
   * samym poziomie, z wolną drogą dla całej sylwetki, z dala od innych wrogów i nie w wąskim przejściu.
   */
  private pickPost(from: Vec3, input: DriveInput, search: PostSearch): boolean {
    const t = this.ctx.tuning.enemies.wheels;
    const c = this.cfg;
    const target = input.target;
    const offset = this.rng.float(0, TWO_PI);
    const options: { at: Vec3; yaw: number; length: number; score: number }[] =
      [];
    for (let i = 0; i < t.postSamples; i++) {
      const yaw = offset + (i * TWO_PI) / t.postSamples;
      const length = this.rng.float(search.minM, search.maxM);
      const at = {
        x: from.x + Math.sin(yaw) * length,
        y: from.y,
        z: from.z + Math.cos(yaw) * length,
      };
      let score = this.rng.float(0, 1);
      if (target) {
        const reach = Math.hypot(target.x - at.x, target.z - at.z);
        score +=
          Math.max(0, c.standoffM[0] - reach) * 1.5 +
          Math.max(0, reach - c.standoffM[1]);
      }
      let taken = false;
      for (const other of this.deps.getNeighbors?.() ?? []) {
        if (
          other.id === this.id ||
          other.removed ||
          other.current.state === 'dead'
        )
          continue;
        const p = other.current.position;
        if (Math.abs(p.y - at.y) > t.levelM) continue;
        const gap = Math.hypot(p.x - at.x, p.z - at.z);
        if (gap < t.spacingM / 2) taken = true;
        else if (gap < t.spacingM) score += 1;
      }
      if (!taken) options.push({ at, yaw, length, score });
    }
    options.sort((a, b) => a.score - b.score);
    let best: Vec3 | null = null;
    let bestScore = Infinity;
    let accepted = 0;
    for (const { at, yaw, length, score } of options) {
      if (accepted >= t.postChecks || score >= bestScore) break;
      if (
        search.los &&
        target &&
        !clearWorld(this.deps, { ...at, y: at.y + input.eyeM }, target)
      )
        continue;
      if (!this.level(from, yaw, length)) continue;
      if (this.body.clearAhead(yaw, length + t.bumperM) < length) continue;
      accepted++;
      const total = score + (this.narrow(at) ? t.narrowPenalty : 0);
      if (total < bestScore) {
        bestScore = total;
        best = at;
      }
    }
    if (!best) return false;
    this.post = best;
    this.postS =
      (Math.hypot(best.x - from.x, best.z - from.z) / input.speed) *
        t.postTimeScale +
      t.postGraceS;
    return true;
  }

  /** Cała droga leży na jednym poziomie (bez schodów, ramp i krawędzi). */
  private level(from: Vec3, yaw: number, length: number): boolean {
    const t = this.ctx.tuning.enemies.wheels;
    const steps = Math.ceil((length + this.radius) / t.probeM);
    for (let i = 1; i <= steps; i++) {
      const h = this.ground(from, yaw, ((length + this.radius) * i) / steps);
      if (h === null || Math.abs(h) > t.levelStepM) return false;
    }
    return true;
  }

  /** Stojąc tutaj, podwozie zostawiłoby za wąskie przejście w którejś osi. */
  private narrow(at: Vec3): boolean {
    const t = this.ctx.tuning.enemies.wheels;
    const reach = this.radius * 2 + t.passageM;
    const free = (yaw: number): number => {
      const hit = this.deps.world.castRay(
        new Ray(
          { x: at.x, y: at.y + t.passageHeightM, z: at.z },
          { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
        ),
        reach,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      );
      return hit ? hit.timeOfImpact : reach;
    };
    for (let i = 0; i < 4; i++) {
      const yaw = (i * Math.PI) / 4;
      if (free(yaw) + free(yaw + Math.PI) < reach) return true;
    }
    return false;
  }

  /** Sprężyste przechylenie nadwozia: nos w dół przy hamowaniu, w górę przy ruszaniu. */
  private suspension(dt: number, accel: number): void {
    const t = this.ctx.tuning.enemies.wheels;
    const limit = this.cfg.brakeMps2;
    const goal =
      (-Math.max(-limit, Math.min(limit, accel)) / limit) * t.pitchRad;
    const w = TWO_PI * t.springHz;
    this.pitchRate +=
      ((goal - this.pitch) * w * w - 2 * t.springDamping * w * this.pitchRate) *
      dt;
    this.pitch += this.pitchRate * dt;
    this.grade +=
      (this.gradeTarget - this.grade) * (1 - Math.exp(-dt / t.gradeS));
  }

  private sound(at: Vec3, travelM: number, still: boolean): void {
    const t = this.ctx.tuning.enemies.wheels;
    this.soundM += travelM;
    if (this.soundM >= t.soundM) {
      this.soundM = 0;
      this.moving = true;
      this.ctx.bus.emit('enemy_drive', { id: this.id, cue: 'roll', point: at });
    }
    if (still && this.moving) {
      this.moving = false;
      this.soundM = 0;
      this.ctx.bus.emit('enemy_drive', {
        id: this.id,
        cue: 'brake',
        point: at,
      });
    }
  }
}
