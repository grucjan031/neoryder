import { FppViewModel } from '../render/fppViewModel';
import { Ray } from '@dimforge/rapier3d-compat';
import { StatusSystem } from '../combat/status/statusSystem';
import { BeamRenderer } from '../render/beamRenderer';
import { EmpWaveRenderer } from '../render/empWaveRenderer';
import { LegendaryFxRenderer } from '../render/legendaryFxRenderer';
import { SingularitySystem } from '../combat/weapons/singularity';
import { StunArcRenderer } from '../render/stunArcRenderer';
import { ExplosionRenderer } from '../render/explosionRenderer';
import {
  BoxGeometry,
  Color,
  Euler,
  Group,
  MathUtils,
  Mesh,
  Quaternion,
} from 'three';
import GUI from 'lil-gui';
import type { Object3D, Scene as ThreeScene } from 'three';
import type { Collider, World } from '@dimforge/rapier3d-compat';
import { z } from 'zod';
import sceneData from '../data/scenes/weaponsTest.json';
import playerData from '../data/scenes/roomPlayer.json';
import { add, scale, sub, type Vec3 } from '../core/math';
import { PlasmaBlade } from '../combat/melee/plasmaBlade';
import { resolveBlade } from '../combat/melee/bladeSchema';
import { queryBladeArc, queryBladeSegment } from '../combat/melee/bladeQueries';
import { FlyingBlade } from '../render/flyingBlade';
import { PowerSlots } from '../combat/powers/slots';
import { PlayerEnergy } from '../combat/powers/energy';
import { createPower } from '../combat/powers/registry';
import { sceneCores } from '../progression/coreEquipment';
import type { GameContext } from '../core/context';
import { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import { loadSettings } from '../core/save';
import { Stats } from '../core/stats';
import { HeldItem } from '../combat/heldItem';
import {
  DamageSystem,
  Health,
  Hurtboxes,
  struckHurtbox,
} from '../combat/damage';
import { Weapon } from '../combat/weapons/weapon';
import type { WeaponInput } from '../combat/weapons/weapon';
import {
  blasterDefinition,
  weaponDefinitions,
  weaponModelOf,
} from '../combat/weapons/weaponSchema';
import { ProjectileSystem } from '../combat/weapons/projectiles';
import { moddedWeapon } from '../progression/moddedWeapon';
import {
  moduleDefinitions,
  moduleFitsWeapon,
  sanitizeModules,
} from '../progression/moduleSchema';
import { initPhysics, CollisionGroup, interactionGroups } from '../physics';
import { skinDefinitions, skinFitsWeapon } from '../progression/skinSchema';
import { FppLegs } from '../render/fppLegs';
import { adsFovScale } from '../player/fpsCamera';
import { PlayerController } from '../player/playerController';
import type { PlayerState } from '../player/playerController';
import { getMaterial } from '../render/materials';
import { createStyleLights } from '../render/lights';
import { ProjectileRenderer } from '../render/projectileRenderer';
import type { Scene } from './index';

const vector = z.tuple([
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
]);
const box = z.object({
  size: vector.refine((v) => v.every((n) => n > 0)),
  position: vector,
});
const data = z
  .object({
    slots: z.tuple([z.string(), z.string(), z.string()]),
    /** Slot 4 sceny: gadżet (klawisz 4). */
    gadget: z.string().default('stunner'),
    powers: z.tuple([z.string(), z.string()]),
    heatCapacity: z.number().positive(),
    coolingRate: z.number().nonnegative(),
    playerSpawn: z.object({ x: z.number().finite(), z: z.number().finite() }),
    floor: box,
    wall: box,
    dummy: z.object({ size: vector, maxHealth: z.number().positive() }),
    dummyPositions: z.array(vector).min(3),
    hudLabel: z.string(),
    controls: z.string(),
  })
  .parse(sceneData);

interface Dummy {
  id: EntityId;
  health: Health;
  model: Mesh;
  collider: Collider;
  head: Collider;
  respawnS?: number;
}

export class WeaponsTest implements Scene {
  readonly id = 'weapons-test';
  private ctx!: GameContext;
  private three!: ThreeScene;
  private world!: World;
  private entities!: EntityRegistry;
  private damage!: DamageSystem;
  private statuses!: StatusSystem;
  private beamRenderer!: BeamRenderer;
  private stunRenderer!: StunArcRenderer;
  private empRenderer!: EmpWaveRenderer;
  private legendaryRenderer!: LegendaryFxRenderer;
  private singularities!: SingularitySystem;
  private explosionRenderer!: ExplosionRenderer;
  private player!: PlayerController;
  private legs?: FppLegs;
  private previous!: PlayerState;
  private projectiles!: ProjectileSystem;
  private projectileRenderer!: ProjectileRenderer;
  private readonly hurtboxes = new Hurtboxes();
  private readonly root = new Group();
  private fppView!: FppViewModel;
  private aimPreview!: HeldItem;
  private blade!: PlasmaBlade;
  private powers!: PowerSlots;
  private energy!: PlayerEnergy;
  private readonly flyingBlade = new FlyingBlade();
  private readonly skins = new Map<string, string>();
  private readonly optics = new Map<string, string>();
  /** Dodatki spoza optyki zakładane komendą `mod` (slot → id). */
  private readonly mods = new Map<string, Map<string, string>>();
  private aimGuide?: HTMLDivElement;
  private adsGui?: GUI;
  private playerId!: EntityId;
  private lastHit?: { amount: number; headshot: boolean; distanceM: number };
  private shownWeapon = '';
  private readonly weapons = new Map<string, Weapon>();
  /** Sloty 1–3 z danych i slot 4 (gadżet). */
  private readonly slots = [...data.slots, data.gadget];
  private slot = 0;
  /** Debug: zatrzymuje życie łuku i fali gadżetu (zrzuty ekranu). */
  private holdGadgetVfx = false;
  private readonly dummies: Dummy[] = [];
  private readonly off: (() => void)[] = [];
  private lights!: ReturnType<typeof createStyleLights>;
  private cameraParent: Object3D | null = null;
  private previousFov?: number;
  private hud?: HTMLDivElement;
  private bar?: HTMLDivElement;

  private get weapon(): Weapon {
    return this.weapons.get(this.slots[this.slot]!)!;
  }

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    this.three = three;
    const rapier = await initPhysics();
    this.world = new rapier.World({
      x: 0,
      y: ctx.tuning.physics.gravity,
      z: 0,
    });
    this.entities = new EntityRegistry(ctx.bus);
    this.damage = new DamageSystem(ctx.bus, this.entities);
    this.statuses = new StatusSystem(ctx.bus, this.damage, {
      position: (id) =>
        this.dummies.find((d) => d.id === id)?.model.position ?? null,
      targets: () =>
        this.dummies.filter((d) => !d.health.dead).map((d) => d.id),
    });
    const playerId = this.entities.create('player', 'player');
    this.playerId = playerId;
    this.projectiles = new ProjectileSystem(
      this.world,
      this.entities,
      this.hurtboxes,
      this.damage,
      ctx.bus,
      ctx.tuning,
    );
    this.singularities = new SingularitySystem({
      bus: ctx.bus,
      projectiles: this.projectiles,
      damage: this.damage,
    });
    const stats = new Stats({
      ...playerData,
      heatCapacity: data.heatCapacity,
      coolingRate: data.coolingRate,
    });
    const install = (definition: Weapon['definition']) => {
      this.weapons.set(
        definition.id,
        new Weapon(
          playerId,
          ctx,
          stats,
          {
            projectiles: this.projectiles,
            damage: this.damage,
            gadget: {
              statuses: this.statuses,
              kindOf: (id) => this.entities.kind(id),
              tagsOf: (id) => this.entities.tags(id),
            },
            singularity: {
              launch: (def, aim) =>
                this.singularities.launch(
                  def,
                  playerId,
                  'player',
                  aim.origin,
                  aim.dir,
                ),
            },
            ownerPosition: () => this.player.getState().position,
            applyAimKick: (pitch, yaw) => this.player.applyAimKick(pitch, yaw),
            recoverAimKick: (deg) => this.player.recoverAimKick(deg),
            castBeam: (origin, dir, rangeM) => {
              const ray = new Ray(origin, dir);
              const hit = this.world.castRayAndGetNormal(
                ray,
                rangeM,
                true,
                undefined,
                interactionGroups(
                  CollisionGroup.PlayerProjectile,
                  CollisionGroup.Enemy | CollisionGroup.World,
                ),
                undefined,
                undefined,
                (collider) => {
                  const box = this.hurtboxes.get(collider.handle);
                  return box
                    ? box.entity !== playerId
                    : ((collider.collisionGroups() >>> 16) &
                        CollisionGroup.World) !==
                        0;
                },
              );
              const distance = hit?.timeOfImpact ?? rangeM;
              const box =
                hit && struckHurtbox(this.world, this.hurtboxes, ray, hit);
              return {
                headshot: box?.headshot ?? false,
                target: box?.entity ?? null,
                distance,
                point: {
                  x: origin.x + dir.x * distance,
                  y: origin.y + dir.y * distance,
                  z: origin.z + dir.z * distance,
                },
              };
            },
          },
          definition,
        ),
      );
    };
    for (const definition of weaponDefinitions.values()) install(definition);
    for (const id of this.slots) {
      if (!this.weapons.has(id))
        throw new Error(`Nieznana broń w slocie: ${id}`);
    }
    this.projectileRenderer = new ProjectileRenderer(
      this.projectiles,
      ctx.tuning.weapons.maxProjectiles,
      false,
    );
    this.beamRenderer = new BeamRenderer(ctx.bus);
    this.stunRenderer = new StunArcRenderer(ctx.bus);
    this.empRenderer = new EmpWaveRenderer(ctx.bus);
    this.legendaryRenderer = new LegendaryFxRenderer(ctx.bus);
    this.explosionRenderer = new ExplosionRenderer(ctx.bus);
    this.root.add(
      this.beamRenderer.root,
      this.stunRenderer.root,
      this.empRenderer.root,
      this.legendaryRenderer.root,
      this.explosionRenderer.root,
    );
    three.background = new Color(ctx.tuning.render.world);
    three.add(this.root);
    this.lights = createStyleLights();
    this.root.add(this.lights, this.projectileRenderer.root);
    for (const geometry of [data.floor, data.wall]) {
      const mesh = new Mesh(
        new BoxGeometry(...geometry.size),
        getMaterial('world'),
      );
      mesh.position.set(...geometry.position);
      this.root.add(mesh);
      this.world.createCollider(
        rapier.ColliderDesc.cuboid(
          geometry.size[0] / 2,
          geometry.size[1] / 2,
          geometry.size[2] / 2,
        )
          .setTranslation(...geometry.position)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
    }
    this.player = new PlayerController(
      playerId,
      this.world,
      ctx,
      {
        ...data.playerSpawn,
        y:
          ctx.tuning.player.capsuleHeight / 2 +
          ctx.tuning.player.controllerOffset,
      },
      loadSettings(),
    );
    this.previous = this.player.getState();
    this.hurtboxes.add(playerId, this.player.colliderHandle);
    this.damage.register(playerId, new Health(() => stats.get('maxHealth')), {
      stats,
    });
    const aim = () => this.aim();
    const castWall = (origin: Vec3, dir: Vec3, max: number) =>
      this.world.castRay(
        new Ray(origin, dir),
        max,
        true,
        undefined,
        interactionGroups(CollisionGroup.Player, CollisionGroup.World),
      )?.timeOfImpact ?? null;
    this.energy = new PlayerEnergy(playerId, stats, ctx.bus, ctx.tuning);
    this.blade = new PlasmaBlade(
      resolveBlade(
        'plasmaBlade',
        typeof location === 'undefined'
          ? null
          : new URLSearchParams(location.search).get('blade'),
      ),
      {
        owner: playerId,
        team: 'player',
        stats,
        damage: this.damage,
        statuses: this.statuses,
        targets: () => this.dummies.map((d) => d.id),
        energy: this.energy.pool,
        projectiles: this.projectiles,
        aim,
        castWall,
        positionOf: (id) =>
          this.dummies.find((dummy) => dummy.id === id)?.model.position ?? null,
        hurtboxPosition: (box) =>
          this.world.getCollider(box.colliderHandle)?.translation() ?? null,
        queryArc: (reach, width) => {
          const { origin, dir } = aim();
          const { pitch, yaw } = this.player.getState();
          return queryBladeArc(
            this.world,
            this.hurtboxes,
            add(origin, scale(dir, reach / 2)),
            new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')),
            reach,
            width,
          );
        },
        querySegment: (from, to, radius, dash, dir) =>
          queryBladeSegment(
            this.world,
            this.hurtboxes,
            from,
            to,
            radius,
            dash,
            ctx.tuning.melee.dashCutHeightM,
            dir,
          ),
        dashActive: () => this.player.getState().dashS > 0,
      },
      ctx.bus,
      ctx.tuning,
    );
    this.powers = new PowerSlots(
      data.powers.map((id) =>
        createPower(id, {
          owner: playerId,
          bus: ctx.bus,
          tuning: ctx.tuning,
          energy: this.energy,
          projectiles: this.projectiles,
          statuses: this.statuses,
          damage: this.damage,
          aim,
          castWall,
          targets: () =>
            this.dummies
              .filter((d) => !d.health.dead)
              .map((d) => ({ id: d.id, position: d.model.position })),
        }),
      ),
    );
    sceneCores(ctx).bind(this.blade, this.powers);
    this.root.add(this.flyingBlade.root);
    this.off.push(
      this.projectiles.addInterceptor(this.blade.interceptProjectile),
    );
    if (ctx.camera) this.legs = new FppLegs(three, ctx.tuning);
    this.aimPreview = new HeldItem(ctx.bus, playerId, ctx.tuning, 'gun');
    for (const position of [
      ...data.dummyPositions,
      [50, 1, data.playerSpawn.z] as [number, number, number],
    ]) {
      const id = this.entities.create('dummy', 'enemy');
      const stats = new Stats({ maxHealth: data.dummy.maxHealth });
      const health = new Health(() => stats.get('maxHealth'));
      this.damage.register(id, health, { stats });
      const model = new Mesh(
        new BoxGeometry(...data.dummy.size),
        getMaterial('enemy'),
      );
      model.position.set(...position);
      this.root.add(model);
      const collider = this.world.createCollider(
        rapier.ColliderDesc.cuboid(
          data.dummy.size[0] / 2,
          data.dummy.size[1] / 2,
          data.dummy.size[2] / 2,
        )
          .setTranslation(...position)
          .setCollisionGroups(
            interactionGroups(
              CollisionGroup.Enemy,
              CollisionGroup.Player | CollisionGroup.PlayerProjectile,
            ),
          ),
      );
      this.entities.bindCollider(id, collider.handle);
      this.hurtboxes.add(id, collider);
      const radius = data.dummy.size[0] / 2;
      const y = data.dummy.size[1] / 2 + radius;
      const helmet = new Mesh(
        new BoxGeometry(radius * 2, radius * 2, radius * 2),
        model.material,
      );
      helmet.position.y = y;
      model.add(helmet);
      const head = this.world.createCollider(
        rapier.ColliderDesc.cuboid(radius, radius, radius)
          .setTranslation(position[0], position[1] + y, position[2])
          .setCollisionGroups(collider.collisionGroups()),
      );
      this.entities.bindCollider(id, head.handle);
      this.hurtboxes.add(id, head, ctx.tuning.weapons.headshotMultiplier, true);
      this.dummies.push({ id, health, model, collider, head });
    }
    const modulesOf = (id: string) => {
      const optic = this.optics.get(id);
      const ids = [
        ...(optic ? [optic] : []),
        ...(this.mods.get(id)?.values() ?? []),
      ];
      return sanitizeModules([id], { [id]: ids })[id] ?? [];
    };
    const refreshModules = (id: string) => {
      install(moddedWeapon(id, modulesOf(id))!);
      this.shownWeapon = '';
      this.syncWeaponView();
    };
    this.fppView = new FppViewModel(ctx.bus, playerId, {
      audio: ctx.audio,
      equipPreview: ctx.debug,
      bladeDefinition: this.blade.definition,
      modelOf: weaponModelOf,
      skinOf: (id) => this.skins.get(id),
      modulesOf,
      tuning: ctx.tuning,
    });
    void this.fppView.load(typeof document !== 'undefined');
    this.root.add(this.fppView.root);
    if (ctx.camera) {
      this.cameraParent = ctx.camera.parent;
      this.previousFov = ctx.camera.fov;
      this.root.add(ctx.camera);
    }
    this.off.push(
      ctx.bus.on('damage_dealt', (e) => {
        if (e.source === playerId)
          this.lastHit = {
            amount: e.amount,
            headshot: !!e.headshot,
            distanceM: e.distanceM ?? 0,
          };
      }),
      ctx.bus.on('enemy_killed', ({ id }) => {
        const dummy = this.dummies.find((dummy) => dummy.id === id);
        if (!dummy) return;
        dummy.model.visible = false;
        dummy.collider.setEnabled(false);
        dummy.head.setEnabled(false);
        dummy.respawnS = ctx.tuning.damage.respawnS;
      }),
    );
    const register = (
      name: string,
      help: string,
      run: (args: string[]) => string,
    ): void => {
      const off = ctx.commands?.register(name, help, run);
      if (off) this.off.push(off);
    };
    register('recoil reset', 'recoil reset', () => {
      this.player.recoverAimKick(Infinity);
      return 'OK';
    });
    register(
      'weapon',
      'weapon <id> — wstaw broń do bieżącego slotu',
      (args) => {
        if (args.length !== 1 || !this.weapons.has(args[0]!))
          return `Dostępne bronie: ${[...this.weapons.keys()].join(', ')}`;
        this.slots[this.slot] = args[0]!;
        return `Broń: ${this.weapon.definition.name}`;
      },
    );
    if (ctx.debug)
      register(
        'vfx hold',
        'vfx hold <0|1> — zatrzymaj łuk i falę gadżetu',
        ([v]) => {
          this.holdGadgetVfx = v === '1';
          return this.holdGadgetVfx
            ? 'Efekty gadżetów wstrzymane.'
            : 'Efekty gadżetów działają.';
        },
      );
    register(
      'heat',
      'heat — poziom ciepła bieżącej broni',
      () => `Ciepło: ${this.weapon.heat.current} / ${this.weapon.heat.max}`,
    );
    register('overheat', 'overheat — przegrzej bieżącą broń', () => {
      this.weapon.overheat();
      return 'Broń przegrzana.';
    });
    register('inspect', 'inspect — obejrzyj broń', () => {
      this.fppView.inspect();
      return 'Oglądanie broni';
    });
    if (ctx.debug) {
      register('parry-shot', 'parry-shot — manekin strzela do gracza', () => {
        const shooter = this.dummies.find((d) => !d.health.dead);
        if (!shooter) return 'Brak aktywnego manekina.';
        const origin = shooter.model.position;
        this.projectiles.spawn({
          owner: shooter.id,
          team: 'enemy',
          origin,
          dir: sub(this.player.getState().position, origin),
          speed: blasterDefinition.projectileSpeed,
          damage: blasterDefinition.damage,
          tags: blasterDefinition.tags,
        });
        return 'Manekin oddał strzał.';
      });
      register('skin', 'skin <id|none> — wygląd bieżącej broni', ([id]) => {
        const weapon = this.weapon.definition.id;
        const fits = [...skinDefinitions.values()].filter((s) =>
          skinFitsWeapon(s, weapon),
        );
        if (id === 'none') this.skins.delete(weapon);
        else if (id && fits.some((s) => s.id === id))
          this.skins.set(weapon, id);
        else
          return `Dostępne: ${['none', ...fits.map((s) => s.id)].join(', ')}`;
        return `Skin: ${id}`;
      });
      register(
        'mod',
        'mod <id|none> — dodatek (bez optyki) na bieżącej broni',
        ([id]) => {
          const weaponId = this.weapon.definition.id;
          const available = [...moduleDefinitions.values()].filter(
            (module) =>
              module.slot !== 'optic' && moduleFitsWeapon(module, weaponId),
          );
          const installed =
            this.mods.get(weaponId) ?? new Map<string, string>();
          const module = available.find((candidate) => candidate.id === id);
          if (id === 'none') installed.clear();
          else if (module) installed.set(module.slot, module.id);
          else
            return `Dostępne: ${['none', ...available.map((m) => m.id)].join(', ')}`;
          this.mods.set(weaponId, installed);
          refreshModules(weaponId);
          return `Dodatki: ${[...installed.values()].join(', ') || 'brak'}`;
        },
      );
      register(
        'ads optic',
        'ads optic <id|none> — optyka bieżącej broni',
        ([id]) => {
          const weaponId = this.weapon.definition.id;
          const available = [...moduleDefinitions.values()].filter(
            (module) =>
              module.slot === 'optic' && moduleFitsWeapon(module, weaponId),
          );
          if (id === 'none') this.optics.delete(weaponId);
          else if (id && available.some((module) => module.id === id))
            this.optics.set(weaponId, id);
          else
            return `Dostępne: ${['none', ...available.map((module) => module.id)].join(', ')}`;
          refreshModules(weaponId);
          return `Optyka: ${id}`;
        },
      );
      register(
        'ads eye',
        'ads eye [x y z|reset] — pozycja oka w układzie broni',
        (args) => {
          if (args.length === 1 && args[0] === 'reset') {
            this.fppView.setAdsEye(null);
          } else if (args.length > 0) {
            const [x, y, z] = args.map(Number);
            if (args.length !== 3 || ![x, y, z].every(Number.isFinite))
              return 'Użycie: ads eye [x y z|reset]';
            this.fppView.setAdsEye([x!, y!, z!]);
          }
          const eye = this.fppView.adsEye();
          return eye
            ? `Oko ADS: ${eye.map((axis) => axis.toFixed(4)).join(' ')}`
            : 'Model broni jest jeszcze niedostępny.';
        },
      );
      register(
        'ads guide',
        'ads guide <on|off> — krzyż kontrolny',
        ([mode]) => {
          if (!this.aimGuide || (mode !== 'on' && mode !== 'off'))
            return 'Użycie: ads guide <on|off>';
          this.aimGuide.hidden = mode === 'off';
          return mode === 'on' ? 'Krzyż włączony.' : 'Krzyż wyłączony.';
        },
      );
    }
    if (typeof document !== 'undefined') {
      this.hud = document.createElement('div');
      this.hud.setAttribute('aria-label', data.hudLabel);
      this.hud.style.cssText =
        'position:absolute;left:20px;bottom:24px;width:520px;color:#080808;pointer-events:none';
      const track = document.createElement('div');
      track.style.cssText = 'height:12px;background:#080808';
      this.bar = document.createElement('div');
      this.bar.style.height = '100%';
      track.append(this.bar);
      const help = document.createElement('div');
      help.textContent = data.controls;
      this.hud.append(document.createElement('span'), track, help);
      document.body.append(this.hud);
      if (ctx.debug) {
        this.adsGui = new GUI({
          container: this.hud,
          title: 'Dane przyrządów ADS',
        }).close();
        this.adsGui.domElement.style.pointerEvents = 'auto';
        this.aimGuide = document.createElement('div');
        this.aimGuide.hidden = true;
        this.aimGuide.setAttribute('aria-hidden', 'true');
        this.aimGuide.style.cssText =
          'position:absolute;top:50%;left:50%;width:44px;height:44px;transform:translate(-50%,-50%);pointer-events:none;filter:drop-shadow(0 0 1px black);' +
          'background:linear-gradient(white,white) center top / 2px 10px no-repeat,linear-gradient(white,white) center bottom / 2px 10px no-repeat,linear-gradient(white,white) left center / 10px 2px no-repeat,linear-gradient(white,white) right center / 10px 2px no-repeat';
        document.body.append(this.aimGuide);
      }
    }
    this.world.step();
    this.syncWeaponView();
    this.render(1);
  }

  private aim(): WeaponInput {
    const state = this.player.getState();
    return {
      triggerHeld: false,
      origin: {
        x: state.position.x,
        y:
          state.position.y -
          this.ctx.tuning.player.capsuleHeight / 2 +
          this.ctx.tuning.player.eyeHeight,
        z: state.position.z,
      },
      dir: {
        x: -Math.sin(state.yaw) * Math.cos(state.pitch),
        y: Math.sin(state.pitch),
        z: -Math.cos(state.yaw) * Math.cos(state.pitch),
      },
    };
  }

  step(dt: number, input: InputSnapshot): void {
    this.previous = this.player.getState();
    this.player.step(dt, input);
    if (!(dt > 0)) {
      if (
        this.aimPreview.held === 'gun' &&
        !this.aimPreview.view().swapping &&
        input.pressed.has('attack')
      )
        this.weapon.step(0, { ...this.aim(), triggerPressed: true });
      return;
    }
    if (input.pressed.has('inspect')) this.fppView.inspect();
    for (const [index, action] of (
      ['weapon1', 'weapon2', 'weapon3', 'weapon4'] as const
    ).entries()) {
      if (input.pressed.has(action)) {
        this.slot = index;
        this.aimPreview.requestGun();
      }
    }
    this.damage.step(dt);
    this.statuses.step(dt);
    for (const dummy of this.dummies) {
      if (dummy.respawnS === undefined) continue;
      dummy.respawnS -= dt;
      if (dummy.respawnS > Number.EPSILON * 16) continue;
      dummy.respawnS = undefined;
      dummy.health.reset();
      dummy.model.visible = true;
      dummy.collider.setEnabled(true);
      dummy.head.setEnabled(true);
      this.ctx.bus.emit('health_changed', {
        id: dummy.id,
        current: dummy.health.current,
        max: dummy.health.max,
      });
    }
    this.world.gravity.y = this.ctx.tuning.physics.gravity;
    this.world.timestep = dt;
    this.world.step();
    this.projectileRenderer.capturePrevious();
    const aim = this.aim();
    this.syncWeaponView();
    const state = this.blade.view().state;
    const { bladeInput, triggerHeld } = this.aimPreview.step(dt, input, {
      bladeBusy: state !== 'idle' && state !== 'throwing',
      aimInScale: this.weapon.definition.aimInScale,
    });
    this.blade.step(dt, bladeInput);
    this.powers.step(dt, input);
    this.energy.step(dt);
    for (const weapon of this.weapons.values()) {
      if (weapon !== this.weapon) {
        weapon.cool(dt);
        continue;
      }
      weapon.step(dt, {
        aim: this.aimPreview.aim,
        ...aim,
        triggerHeld,
        triggerPressed: triggerHeld && input.pressed.has('attack'),
        cancelDraw:
          this.aimPreview.view().swapping || this.aimPreview.held !== 'gun',
        ...this.player.weaponMovement,
        coolingPressed:
          weapon === this.weapon && input.pressed.has('coolWeapon'),
      });
    }
    this.projectiles.step(dt);
    this.singularities.step(dt);
  }

  /** Widok FPP dostaje bieżącą broń i jej ciepło przez zdarzenia (jak w arenie). */
  private syncWeaponView(): void {
    const id = this.weapon.definition.id;
    if (id === this.shownWeapon) return;
    this.shownWeapon = id;
    const optic = this.optics.get(id);
    if (this.adsGui) {
      const gui = this.adsGui;
      for (const controller of [...gui.controllers]) controller.destroy();
      const iron = this.weapon.definition.ironSight;
      const module = optic ? moduleDefinitions.get(optic) : undefined;
      const sight = module?.visual.sight;
      const rows: Record<string, string> = {
        Broń: this.weapon.definition.name,
      };
      if (sight && module) {
        rows.Celownik = module.name;
        rows['Znak (lokalnie)'] = sight.target.join(', ');
        rows['Z okularu (lokalnie)'] = String(sight.rearZ);
        rows['Eye relief (m)'] = String(sight.eyeReliefM);
      } else if (iron) {
        rows['Szczerbinka (m)'] = iron.rear.join(', ');
        rows['Muszka (m)'] = iron.front.join(', ');
        rows['Eye relief (m)'] = String(
          iron.eyeReliefM ?? this.ctx.tuning.player.aim.ironEyeReliefM,
        );
        if (iron.rearBaseY !== undefined)
          rows['Podstawa szczerbinki Y (m)'] = String(iron.rearBaseY);
        if (iron.frontBaseY !== undefined)
          rows['Podstawa muszki Y (m)'] = String(iron.frontBaseY);
      }
      for (const key of Object.keys(rows)) gui.add(rows, key).disable();
    }
    this.ctx.bus.emit('weapon_switched', {
      owner: this.playerId,
      weapon: id,
      slot: this.slot,
    });
    this.ctx.bus.emit('heat_changed', {
      id: this.playerId,
      current: this.weapon.heat.current,
      max: this.weapon.heat.max,
      overheated: this.weapon.overheated,
    });
  }

  render(alpha: number, frameDt = 0): void {
    const aim = this.aimPreview.renderAim(alpha);
    const current = this.player.getState();
    const p = this.previous;
    const camera = this.ctx.camera;
    if (camera) {
      this.legs?.update(p, current, alpha, frameDt);
      camera.position.set(
        p.position.x + (current.position.x - p.position.x) * alpha,
        p.position.y +
          (current.position.y - p.position.y) * alpha -
          this.ctx.tuning.player.capsuleHeight / 2 +
          this.ctx.tuning.player.eyeHeight,
        p.position.z + (current.position.z - p.position.z) * alpha,
      );
      camera.rotation.set(
        p.pitch + (current.pitch - p.pitch) * alpha,
        p.yaw + (current.yaw - p.yaw) * alpha,
        0,
        'YXZ',
      );
      const fov = this.ctx.tuning.camera.fov;
      const aimFov = MathUtils.lerp(
        fov,
        fov *
          adsFovScale(
            this.weapon.definition,
            fov,
            this.ctx.tuning.player.aim.fovScale,
          ),
        aim,
      );
      if (camera.fov !== aimFov) {
        camera.fov = aimFov;
        camera.updateProjectionMatrix();
      }
    }
    this.lights.sync();
    this.projectileRenderer.render(alpha);
    this.explosionRenderer.render(frameDt);
    this.flyingBlade.render(
      this.blade.view(),
      alpha,
      this.ctx.tuning,
      this.explosionRenderer,
    );
    if (camera) {
      camera.updateMatrixWorld();
      this.fppView.place(camera.matrixWorld, frameDt, {
        held: this.aimPreview.view(),
        blade: this.blade.view(),
        horizontalSpeed: Math.hypot(current.velocity.x, current.velocity.z),
        aim,
      });
    }
    this.beamRenderer.advance(frameDt);
    this.legendaryRenderer.advance(frameDt);
    if (!this.holdGadgetVfx) {
      this.stunRenderer.advance(frameDt);
      this.empRenderer.advance(frameDt);
    }
    this.beamRenderer.render(
      this.weapon.beam,
      camera ? this.fppView.beamOriginFor(camera) : this.fppView.beamOrigin,
      camera?.position,
    );

    const def = this.weapon.definition;
    const drawing = def.fireMode === 'lob' && def.draw;
    const fraction = drawing
      ? this.weapon.drawProgress
      : this.weapon.heat.fraction;
    if (this.bar) {
      this.bar.style.width = `${fraction * 100}%`;
      this.bar.style.background = `#${new Color(this.ctx.tuning.render.player).lerp(new Color(drawing ? 0xffffff : this.ctx.tuning.render.enemy), fraction).getHexString()}`;
    }
    const label = this.hud?.firstElementChild;
    if (label)
      label.textContent = `${this.slot + 1}: ${this.weapon.definition.name} | ${drawing ? `Naciąg: ${Math.round(fraction * 100)}%` : `Ciepło: ${Math.round(this.weapon.heat.current)} / ${this.weapon.heat.max}`} ${this.weapon.overheated ? ' — PRZEGRZANIE' : ''} | HP: ${this.dummies.map((d) => d.health.current).join(' / ')} | ${this.dummies
        .map((d) =>
          this.statuses
            .list(d.id)
            .map((s) => `${s.id} ×${s.stacks}`)
            .join(', '),
        )
        .filter(Boolean)
        .join(' / ')}`;
  }

  query(name: string): unknown {
    if (name === 'spread') return this.weapon.halfAngleDeg;
    if (name === 'lastHit') return this.lastHit;
    if (name === 'weapon') return this.weapon.definition.id;
    if (name === 'slot') return this.slot;
    if (name === 'slots') return this.slots.slice(0, data.slots.length);
    if (name === 'gadget')
      return {
        id: this.slots[3],
        remainingS: this.weapons.get(this.slots[3]!)?.chargeRemainingS ?? 0,
      };
    if (name === 'gadgetVfx')
      return {
        stun: this.stunRenderer.visible,
        emp: this.empRenderer.visible,
      };
    if (name === 'draw') return this.weapon.drawProgress;
    if (name === 'heat') return this.weapon.heat.current;
    if (name === 'overheated') return this.weapon.overheated;
    if (name === 'weaponHeat')
      return Object.fromEntries(
        [...this.weapons].map(([id, weapon]) => [id, weapon.heat.current]),
      );
    if (name === 'tripwires')
      return this.projectiles.tripwires.filter((w) => w.to).length;
    if (name === 'activeProjectiles') return this.projectiles.activeCount;
    if (name === 'dummyHp')
      return this.dummies.map((dummy) => dummy.health.current);
    if (name === 'dummyStatuses')
      return this.dummies.map((d) => this.statuses.list(d.id));
    if (name === 'beam') return this.weapon.beam;
    if (name === 'shots') return this.weapon.shots;
    if (name === 'ads' && this.ctx.debug)
      return {
        amount: this.aimPreview.aim,
        eye: this.fppView.adsEye(),
        fov: this.ctx.camera?.fov,
      };
    return undefined;
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
    this.adsGui?.destroy();
    this.hud?.remove();
    this.aimGuide?.remove();
    this.aimPreview.dispose();
    this.blade.dispose();
    this.flyingBlade.dispose();
    this.powers.reset();
    this.energy.dispose();
    this.beamRenderer.dispose();
    this.stunRenderer.dispose();
    this.empRenderer.dispose();
    this.legendaryRenderer.dispose();
    this.explosionRenderer.dispose();
    this.statuses.dispose();
    this.projectileRenderer.dispose();
    this.singularities.dispose();
    this.projectiles.dispose();
    this.legs?.dispose();
    this.player.dispose();
    this.hurtboxes.clear();
    for (const id of this.entities.ids()) {
      this.damage.unregister(id);
      this.entities.destroy(id);
    }
    this.world.free();
    this.fppView.dispose();
    if (this.ctx.camera) {
      if (this.previousFov !== undefined) {
        this.ctx.camera.fov = this.previousFov;
        this.ctx.camera.updateProjectionMatrix();
      }
      this.ctx.camera.removeFromParent();
      this.cameraParent?.add(this.ctx.camera);
    }
    this.root.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    this.three.remove(this.root);
    this.root.clear();
    this.weapons.clear();
    this.three.background = null;
  }
}
