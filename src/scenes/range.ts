import {
  BoxGeometry,
  Group,
  HemisphereLight,
  TorusGeometry,
  SphereGeometry,
  Mesh,
  MeshStandardMaterial,
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  type BufferGeometry,
  type Scene as ThreeScene,
} from 'three';
import { z } from 'zod';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { GameContext } from '../core/context';
import type { EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import { createIndexedDbSaveStore } from '../core/save';
import { Stats } from '../core/stats';
import { Health } from '../combat/damage';
import { withoutAction } from '../allies/squadPresenter';
import { CollisionGroup, interactionGroups } from '../physics';
import { loadMetaManagerStrict } from '../progression/metaSave';
import { RangeMeter, ttkTable } from '../progression/rangeMeter';
import { batchStaticGeometry } from '../render/staticBatch';
import { roomBlockSchema, roomSchema } from '../world/roomSchema';
import { lookDirection, rayAabbDistance } from '../world/hubStations';
import { itemName } from '../ui/hub/workshopState';
import { setInputHint } from '../ui/inputGlyphs';
import gunner from '../data/enemies/gunner.json';
import player from '../data/scenes/roomPlayer.json';
import raw from '../data/scenes/range.json';
import labels from '../data/ui/range.pl.json';
import { RoomScene } from './roomScene';
import type { Scene, CameraPose } from './index';

const position = z.object({ x: z.number(), z: z.number() });
const config = z
  .object({
    room: roomSchema,
    targets: z.array(position).min(2),
    railSpeed: z.number().positive(),
    railTravel: z.number().positive(),
    terminal: roomBlockSchema,
    enemyIds: z.array(z.string()).min(1),
  })
  .parse(raw);
const t = z
  .object({
    readout: z.string(),
    title: z.string(),
    description: z.string(),
    window: z.string(),
    peak: z.string(),
    total: z.string(),
    hits: z.string(),
    crit: z.string(),
    head: z.string(),
    ttk: z.string(),
    build: z.string(),
    terminal: z.string(),
    reset: z.string(),
    command: z.string(),
    enemies: z.record(z.string(), z.string()),
  })
  .parse(labels);

class TargetHealth extends Health {
  override apply(info: { amount: number }): number {
    super.apply(info);
    if (this.dead) this.set(1);
    return Math.max(0, info.amount);
  }
}

class RangeRoom extends RoomScene {
  readonly meter = new RangeMeter();
  private clock = 0;
  private lastHit?: { amount: number; headshot: boolean; distanceM: number };

  override query(name: string): unknown {
    return name === 'lastHit' ? this.lastHit : super.query(name);
  }
  private nextEnemy = 0;
  private opponent: EntityId | null = null;
  private readonly targets = new Map<
    EntityId,
    { health: Health; lastHit: number; shell: MeshStandardMaterial }
  >();
  private rail?: { group: Group; colliders: Collider[]; start: number };
  private readonly geometry = new BoxGeometry();
  private readonly material = new MeshStandardMaterial({ color: 0xcac1aa });
  private readonly ring = new TorusGeometry(0.135, 0.023, 6, 24);
  private readonly round = new SphereGeometry(1, 16, 10);
  private readonly amber = new MeshBasicMaterial({ color: 0xffae1a });
  private terminalDisplay?: (label: string) => void;
  private readonly cleanup: (() => void)[] = [];
  private readonly staticGeometries = new Set<BufferGeometry>();

  private panel(group: Group, width: number, height: number, color: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ink = canvas.getContext('2d')!;
    const texture = new CanvasTexture(canvas);
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
    const geometry = new PlaneGeometry(width, height);
    const sign = new Mesh(geometry, material);
    group.add(sign);
    const draw = (label: string) => {
      ink.fillStyle = '#17212b';
      ink.fillRect(0, 0, 512, 128);
      ink.fillStyle = color;
      ink.fillRect(0, 115, 512, 5);
      ink.font = 'bold 76px Rajdhani, sans-serif';
      ink.textAlign = 'center';
      ink.fillText(label, 256, 91, 472);
      texture.needsUpdate = true;
    };
    this.cleanup.push(() => {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    });
    return { sign, draw };
  }

  async install(ctx: GameContext, three: ThreeScene) {
    await super.init(ctx, three);
    if (this.disposed) return;
    this.prepareEncounter({ invulnerable: true, passive: false, held: 'gun' });
    const fixed = new Group();
    this.root.add(fixed, new HemisphereLight(0xdce6ff, 0x8590a8, 2.4));
    const counter = this.panel(fixed, 2.35, 0.56, '#ffae1a');
    counter.sign.position.set(-3.4, 1.01, -4.285);
    counter.draw(t.title.toLocaleUpperCase('pl'));
    const terminal = this.panel(fixed, 0.96, 0.4, '#93ff71');
    terminal.sign.position.set(
      config.terminal.position.x,
      1.02,
      config.terminal.position.z + config.terminal.size.z / 2 + 0.015,
    );
    this.terminalDisplay = terminal.draw;
    terminal.draw(t.enemies[config.enemyIds[0]!]!);
    config.targets.forEach(({ x, z }, index) => {
      const id = this.entities.create('range-dummy', 'enemy');
      const stats = new Stats({ maxHealth: gunner.maxHealth });
      const health = new TargetHealth(() => stats.get('maxHealth'));
      this.damage.register(id, health, { stats });
      const shell = new MeshStandardMaterial({
        color: 0xe9e5d9,
        emissive: 0xffda98,
        emissiveIntensity: 0,
      });
      this.targets.set(id, { health, lastHit: -Infinity, shell });
      const group = new Group();
      group.position.set(x, 0, z);
      const moving = index === config.targets.length - 1;
      (moving ? this.root : fixed).add(group);
      if (!moving) {
        const marker = this.panel(group, 1.45, 0.44, '#ffe2ac');
        marker.sign.position.y = 2.58;
        marker.draw(Math.abs(z - config.room.playerSpawn.z) + ' m');
      }
      const colliders: Collider[] = [];
      const body = gunner.body;
      const part = (
        material: MeshStandardMaterial,
        dx: number,
        y: number,
        w: number,
        h: number,
        d: number,
      ) => {
        const mesh = new Mesh(this.geometry, material);
        mesh.scale.set(w, h, d);
        mesh.position.set(dx, y, 0);
        group.add(mesh);
      };
      part(this.material, 0, 0.07, 0.66, 0.14, 0.48);
      part(this.material, 0, 0.46, 0.13, 0.78, 0.13);
      part(shell, 0, body.centerY, 0.46, 2 * body.halfHeight, 0.34);
      for (const side of [-1, 1])
        part(shell, side * 0.285, 1.12, 0.1, 0.49, 0.22);
      const helmet = new Mesh(this.round, shell);
      helmet.scale.setScalar(body.headRadius);
      helmet.position.y = body.headY;
      group.add(helmet);
      const sight = new Mesh(this.ring, this.amber);
      sight.position.set(0, 1.15, 0.18);
      group.add(sight);
      batchStaticGeometry(group, this.staticGeometries);
      for (const head of [false, true]) {
        const y = head ? body.headY : body.centerY;
        const collider = this.world.createCollider(
          (head
            ? this.rapier.ColliderDesc.ball(body.headRadius)
            : this.rapier.ColliderDesc.cuboid(0.335, body.halfHeight, 0.17)
          )
            .setTranslation(x, y, z)
            .setCollisionGroups(
              interactionGroups(
                CollisionGroup.Enemy,
                CollisionGroup.Player | CollisionGroup.PlayerProjectile,
              ),
            ),
        );
        this.entities.bindCollider(id, collider.handle);
        this.hurtboxes.add(id, collider, head ? body.headMultiplier : 1, head);
        colliders.push(collider);
      }
      if (moving) this.rail = { group, colliders, start: x };
    });
    batchStaticGeometry(fixed, this.staticGeometries);
    this.cleanup.push(
      ctx.bus.on('damage_dealt', (e) => {
        const target = this.targets.get(e.target);
        if (
          e.source !== this.playerId ||
          (!target && e.target !== this.opponent)
        )
          return;
        this.lastHit = {
          amount: e.amount,
          headshot: !!e.headshot,
          distanceM: e.distanceM ?? 0,
        };
        if (target) target.lastHit = this.clock;
        this.meter.record(this.clock, e.amount, {
          weakpoint: e.headshot === true,
          crit: e.tags.includes('#crit'),
        });
      }),
    );
    const off = ctx.commands?.register('range', t.command, ([action, id]) => {
      if (action === 'reset') this.meter.reset();
      else if (action === 'clear') this.clearOpponent();
      else if (action === 'spawn' && id && config.enemyIds.includes(id))
        this.spawnOpponent(id);
      else return config.enemyIds.join(', ');
      return t.title;
    });
    if (off) this.cleanup.push(off);
    const equip = ctx.commands?.register('weapon', 'weapon <id>', ([id]) =>
      this.equipRangeWeapon(id ?? ''),
    );
    const reset = ctx.commands?.register('recoil reset', 'recoil reset', () => {
      this.player.recoverAimKick(Infinity);
      return 'OK';
    });
    if (equip) this.cleanup.push(equip);
    if (reset) this.cleanup.push(reset);
  }

  private clearOpponent() {
    this.manager.despawnAll();
    this.opponent = null;
  }
  private spawnOpponent(id: string) {
    this.clearOpponent();
    const point = config.room.spawnPoints[0]!;
    this.opponent = this.spawnEnemy(id, { x: point.x, y: 0, z: point.z });
  }
  terminalHint() {
    const state = this.player.getState();
    const { player, hub } = this.ctx.tuning;
    const eye = {
      ...state.position,
      y:
        state.position.y +
        state.height / 2 -
        (player.capsuleHeight - player.eyeHeight),
    };
    const distance = rayAabbDistance(
      eye,
      lookDirection(state.yaw, state.pitch),
      config.terminal,
      hub.focusPaddingM,
    );
    return distance !== null && distance <= hub.interactRangeM
      ? t.enemies[config.enemyIds[this.nextEnemy]!]
      : undefined;
  }
  update(input: InputSnapshot, dt: number) {
    this.clock += dt;
    if (input.pressed.has('swap')) this.meter.reset();
    if (input.pressed.has('power2') && this.terminalHint()) {
      this.spawnOpponent(config.enemyIds[this.nextEnemy]!);
      this.nextEnemy = (this.nextEnemy + 1) % config.enemyIds.length;
      this.terminalDisplay?.(t.enemies[config.enemyIds[this.nextEnemy]!]!);
      input = withoutAction(input, 'power2');
    }
    if (this.rail) {
      const phase = (this.clock * config.railSpeed) % (2 * config.railTravel);
      const x =
        this.rail.start + Math.min(phase, 2 * config.railTravel - phase);
      this.rail.group.position.x = x;
      for (const c of this.rail.colliders)
        c.setTranslation({ ...c.translation(), x });
    }
    super.step(dt, input);
    for (const target of this.targets.values()) {
      target.shell.emissiveIntensity =
        Math.max(
          0,
          1 - (this.clock - target.lastHit) / this.ctx.tuning.range.hitFlashS,
        ) * 2;
      if (
        target.health.current < target.health.max &&
        this.clock - target.lastHit >= this.ctx.tuning.range.regenDelayS
      )
        target.health.reset();
    }
  }
  reading() {
    return this.meter.snapshot(this.clock);
  }
  override dispose() {
    for (const off of this.cleanup.splice(0)) off();
    this.geometry.dispose();
    for (const geometry of this.staticGeometries) geometry.dispose();
    this.material.dispose();
    for (const target of this.targets.values()) target.shell.dispose();
    this.ring.dispose();
    this.round.dispose();
    this.amber.dispose();
    super.dispose();
  }
}

export class RangeScene implements Scene {
  readonly id = 'range';
  private room?: RangeRoom;
  private hud?: HTMLElement;
  private values: HTMLElement[] = [];
  private hint?: HTMLElement;
  private disposed = false;
  async init(ctx: GameContext, three: ThreeScene) {
    const meta = await loadMetaManagerStrict(createIndexedDbSaveStore());
    if (this.disposed) return;
    const equipment = meta.missionEquipment();
    const layout = {
      ...config.room,
      blocks: [...config.room.blocks, config.terminal],
    };
    this.room = new RangeRoom(
      layout,
      {
        ...equipment,
        hp: player.maxHealth,
        energy: player.maxEnergy,
        credits: 0,
      },
      {
        id: layout.id,
        firstBreakS: 0,
        breakS: 0,
        maxAlive: 1,
        minSpawnDistance: 0,
        spawnPoints: layout.spawnPoints,
        waves: [],
      },
      {
        node: { id: layout.id, layer: 1, index: 0, type: 'combat', next: [] },
        manualEncounter: true,
        hideCredits: true,
        staticTriangleBudget: ctx.tuning.arena.batchTriangleBudget,
      },
    );
    await this.room.install(ctx, three);
    if (this.disposed) return;
    const hud = document.createElement('aside');
    hud.dataset.testid = 'range-hud';
    hud.className = 'range-meter';
    hud.setAttribute('aria-label', t.title);
    const node = (tag: string, label = '', cls = '') => {
      const element = document.createElement(tag);
      element.textContent = label;
      element.className = cls;
      return element;
    };
    const field = () => {
      const value = node('b');
      this.values.push(value);
      return value;
    };
    const score = node('div', '', 'range-meter__score');
    score.append(
      node('span', t.window + ' '),
      field(),
      node('small', '/s'),
      node('span', t.peak),
      field(),
    );
    const grid = node('div', '', 'range-meter__grid');
    for (const label of [t.total, t.hits, t.crit, t.head]) {
      const cell = node('div');
      cell.append(node('span', label), field());
      grid.append(cell);
    }
    const table = document.createElement('table');
    table.createCaption().textContent = t.ttk;
    for (const id of config.enemyIds) {
      const row = table.insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = t.enemies[id]!;
      row.append(label);
      row.insertCell().append(field());
    }
    const { loadout } = equipment;
    const kit = node('div', '', 'range-meter__kit');
    kit.append(node('h3', t.build));
    for (const id of loadout.weapons)
      kit.append(
        node(
          'div',
          itemName('weapon', id) +
            ' · mod. ' +
            (loadout.modules?.[id]?.length ?? 0),
        ),
      );
    kit.append(
      node(
        'div',
        [
          itemName('blade', loadout.blade),
          ...loadout.powers.map((id) => itemName('power', id)),
        ].join(' · '),
      ),
    );
    const reset = node('footer');
    reset.append(node('kbd', 'R', 'ui-key'), ' ' + t.reset);
    this.hint = node('div');
    hud.append(
      node('header', t.title + t.readout, 'hud__micro'),
      score,
      grid,
      table,
      kit,
      this.hint,
      reset,
    );
    document.body.append(hud);
    this.hud = hud;
  }
  step(dt: number, input: InputSnapshot) {
    this.room?.update(input, dt);
  }
  render(alpha: number, dt?: number, camera?: CameraPose) {
    this.room?.render(alpha, dt, camera);
    if (!this.room || !this.hint) return;
    const s = this.room.reading();
    const values = [
      s.dpsWindow.toFixed(1),
      s.dpsPeak.toFixed(1),
      s.total.toFixed(1),
      String(s.hits),
      Math.round(s.critShare * 100) + '%',
      Math.round(s.weakpointShare * 100) + '%',
      ...ttkTable(s.dpsWindow, config.enemyIds).map((r) =>
        Number.isFinite(r.seconds) ? r.seconds.toFixed(1) + ' s' : '∞',
      ),
    ];
    values.forEach((v, i) => {
      const node = this.values[i]!;
      if (node.textContent !== v) node.textContent = v;
    });
    const target = this.room.terminalHint();
    setInputHint(this.hint, target ? `${t.terminal} · ${target}` : '');
  }
  photo() {
    return this.room?.photo() ?? null;
  }
  query(name: string) {
    return name === 'range' ? this.room?.reading() : this.room?.query(name);
  }
  dispose() {
    this.disposed = true;
    this.hud?.remove();
    this.room?.dispose();
  }
}
