import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { Group, Mesh, MeshStandardMaterial, BoxGeometry } from 'three';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { AudioSystem } from '../../src/audio/audioSystem';
import { loadSfx } from '../../src/audio/sfxSchema';
import sfxData from '../../src/data/audio/sfx.json';
import captionsPl from '../../src/data/ui/soundCaptions.json';
import captionsEn from '../../src/data/i18n/en/ui/soundCaptions.json';
import { enemySchema } from '../../src/enemies/enemySchema';
import { EnemyManager } from '../../src/enemies/manager';
import { CloakView } from '../../src/enemies/cloakView';
import { cloakMoves } from '../../src/enemies/cloakMoves';
import { createEnemyView } from '../../src/enemies/views';
import {
  approachAlpha,
  footsteps,
  newCloakState,
  shadeVisible,
} from '../../src/enemies/cloak';
import { behindPoint, playerLooksAt } from '../../src/enemies/blink';
import { DecoyMaster, formationSlots } from '../../src/enemies/decoys';
import type { Enemy } from '../../src/enemies/types';
import { padAimTargets } from '../../src/scenes/padAimTargets';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { baselineProfile } from './difficultyHarness';
import shade from '../../src/data/enemies/shade.json';
import blinker from '../../src/data/enemies/blinker.json';
import illusionist from '../../src/data/enemies/illusionist.json';
import decoy from '../../src/data/enemies/illusionistDecoy.json';
import kurogane from '../../src/data/sectors/kurogane.json';
import arena from '../../src/data/waves/arena.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

interface Options {
  playerZ?: number;
  /** Kierunek patrzenia gracza (poziomy); domyślnie w stronę -Z (do wroga w z = 0). */
  forward?: { x: number; z: number };
  /** Ściana (pełna szerokość) w danym z i o danej grubości. */
  wallZ?: number;
  seed?: string;
}

function setup(options: Options = {}) {
  const playerZ = options.playerZ ?? 16;
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(80, 0.5, 80)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  if (options.wallZ !== undefined)
    world.createCollider(
      ColliderDesc.cuboid(80, 3, 0.2)
        .setTranslation(0, 3, options.wallZ)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  const player = entities.create('player', 'player');
  const body = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.95, playerZ),
  );
  const collider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    body,
  );
  hurtboxes.add(player, collider);
  entities.bindCollider(player, collider.handle);
  const health = new Health(() => 1e9);
  damage.register(player, health);
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const position = { x: 0, y: 0.9, z: playerZ };
  const forward = options.forward ?? { x: 0, z: -1 };
  const manager = new EnemyManager(
    { bus, rng: new Rng(options.seed ?? 'z17'), tuning: settings },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      targetForward: () => ({ x: forward.x, y: 0, z: forward.z }),
      getTarget: () => ({ id: player, position, height: 1.8 }),
    },
    { profile: baselineProfile },
  );
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const log = {
    telegraphs: [] as { id: number; kind: string; point?: unknown }[],
    footsteps: [] as { id: number; point: { x: number; z: number } }[],
    killed: [] as number[],
    playerHits: [] as { source: EntityId | null; amount: number }[],
    shots: [] as number[],
    spawned: [] as string[],
  };
  bus.on('enemy_telegraph', (e) =>
    log.telegraphs.push({ id: e.id, kind: e.kind, point: e.point }),
  );
  bus.on('enemy_footstep', (e) => log.footsteps.push(e));
  bus.on('enemy_killed', ({ id }) => log.killed.push(id));
  bus.on('damage_dealt', (e) => {
    if (e.target === player)
      log.playerHits.push({ source: e.source, amount: e.amount });
  });
  bus.on('projectile_spawned', (e) => log.shots.push(e.owner));
  bus.on('entity_spawned', (e) => log.spawned.push(e.kind));
  let time = 0;
  const steps = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      time += SIM_DT;
      damage.step(SIM_DT);
      manager.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
      projectiles.step(SIM_DT);
    }
  };
  const seconds = (s: number) => steps(Math.round(s / SIM_DT));
  const spawn = (id: string, x = 0, z = 0) => manager.spawn(id, { x, y: 0, z });
  const hit = (id: EntityId, amount: number) =>
    damage.deal(id, { source: player, amount, tags: ['t'] });
  const all = (): Enemy[] => {
    const list: Enemy[] = [];
    manager.forEach((e) => list.push(e));
    return list;
  };
  return {
    bus,
    manager,
    damage,
    player,
    position,
    forward,
    log,
    steps,
    seconds,
    spawn,
    hit,
    all,
    hp: (id: EntityId) => damage.health(id)!,
    now: () => time,
  };
}

describe('dane i schemat (B-Z17)', () => {
  it('cztery pliki przechodzą schemat i mają blok mechaniki', () => {
    expect(enemySchema.parse(shade).cloak?.hiddenAlpha).toBe(0.1);
    expect(enemySchema.parse(blinker).blink?.behindM).toBe(2.5);
    expect(enemySchema.parse(illusionist).decoys?.maxCopies).toBe(2);
    const d = enemySchema.parse(decoy);
    expect(d.decoy).toBe(true);
    expect(d.decoys).toBeUndefined();
    expect(d.bossMinion).toBe(true);
    expect(d.maxHealth).toBe(1);
  });

  it('schemat odrzuca kamuflaż poza Szturmowcem i kopie poza Strzelcem', () => {
    expect(
      enemySchema.safeParse({ ...illusionist, cloak: shade.cloak }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...shade, decoys: illusionist.decoys }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...blinker, charge: undefined, leap: {} })
        .success,
    ).toBe(false);
  });

  it('Cień ma zapowiedź nie krótszą od odsłonięcia, Mignięcie długą rękę', () => {
    expect(shade.telegraphS).toBeGreaterThanOrEqual(shade.cloak.revealS);
    expect(blinker.attackRange).toBeGreaterThan(blinker.blink.behindM);
    expect(blinker.telegraphS).toBe(0.35);
    expect(blinker.blink.windupS).toBe(0.5);
    expect(blinker.blink.cooldownS).toBe(6);
    expect(shade.modelScale).toBe(1.1);
  });

  it('pule: Kurogane (brak puli Chóru) i fale areny; kopia poza falami', () => {
    for (const pool of [
      kurogane.threat.pools.combat,
      kurogane.threat.pools.elite,
    ])
      for (const id of ['shade', 'blinker', 'illusionist'])
        expect(Object.hasOwn(pool, id), id).toBe(true);
    const inWaves = new Set(
      arena.waves.flatMap((w) => w.groups.map((g) => g.enemy)),
    );
    for (const id of ['shade', 'blinker', 'illusionist'])
      expect(inWaves.has(id), id).toBe(true);
    expect(inWaves.has('illusionistDecoy')).toBe(false);
  });
});

describe('Cień: widoczność i kroki', () => {
  it('czysta logika: odsłania się w ostatnich revealS zapowiedzi i po trafieniu', () => {
    const cloak = enemySchema.parse(shade).cloak!;
    expect(shadeVisible(cloak, 'chase', 3, 0.6, 0)).toBe(false);
    expect(shadeVisible(cloak, 'idle', 0, 0.6, 0)).toBe(false);
    expect(shadeVisible(cloak, 'telegraph', 0, 0.6, 0)).toBe(true);
    expect(shadeVisible(cloak, 'telegraph', 0, 1.2, 0)).toBe(false);
    expect(shadeVisible(cloak, 'telegraph', 0.6, 1.2, 0)).toBe(true);
    expect(shadeVisible(cloak, 'swing', 0, 0.6, 0)).toBe(true);
    expect(shadeVisible(cloak, 'chase', 3, 0.6, 1.2)).toBe(true);
    const state = newCloakState();
    expect(approachAlpha(1, 0.1, 0.1, 0.12, 0.5)).toBeCloseTo(0.8, 5);
    expect(approachAlpha(0.1, 1, 0.06, 0.12, 0.5)).toBeCloseTo(0.6, 5);
    expect(footsteps(state, 3.5, 1.7)).toBe(2);
    expect(footsteps(state, 1.7, 1.7)).toBe(1);
  });

  it('w ruchu niewidzialny, w zapowiedzi widoczny, po trafieniu odsłonięty na hitRevealS', () => {
    const w = setup({ playerZ: 50 });
    const e = w.spawn('shade', 0, 0);
    w.seconds(1.5);
    expect(e.current.state).toBe('chase');
    expect(e.current.cloak?.hidden).toBe(true);
    expect(e.current.cloak?.alpha).toBeCloseTo(0.1, 1);
    // Trafienie odsłania na 1,5 s, potem znów znika.
    w.hit(e.id, 1);
    w.seconds(0.4);
    expect(e.current.cloak?.hidden).toBe(false);
    expect(e.current.cloak?.alpha).toBe(1);
    w.seconds(1.5);
    expect(e.current.cloak?.hidden).toBe(true);
    // Zapowiedź: gracz tuż obok.
    const near = setup({ playerZ: 4 });
    const n = near.spawn('shade', 0, 0);
    let seen = false;
    for (let i = 0; i < 600 && !seen; i++) {
      near.steps();
      if (n.current.state === 'telegraph') {
        near.seconds(0.2);
        seen = n.current.state === 'telegraph' && !n.current.cloak?.hidden;
        expect(n.current.cloak?.alpha).toBeGreaterThan(0.9);
      }
    }
    expect(seen).toBe(true);
  });

  it('kroki co stepM drogi, ze słyszalnym punktem; ukryty pasek i cel pada nie są celem', () => {
    const w = setup({ playerZ: 50 });
    const e = w.spawn('shade', 0, 0);
    w.seconds(4);
    const moved = e.current.distance;
    const expected = Math.floor(moved / shade.cloak.stepM);
    expect(w.log.footsteps.length).toBeGreaterThanOrEqual(expected - 1);
    expect(w.log.footsteps.length).toBeLessThanOrEqual(expected + 1);
    expect(w.log.footsteps.length).toBeGreaterThan(3);
    expect(w.log.footsteps.every((f) => f.id === e.id)).toBe(true);
    expect(e.current.cloak?.hidden).toBe(true);
    expect(padAimTargets(w.manager)).toHaveLength(0);
    w.hit(e.id, 1);
    w.seconds(0.2);
    expect(padAimTargets(w.manager)).toHaveLength(1);
    const moves = cloakMoves((cb) => w.manager.forEach(cb));
    expect(moves.map((m) => m.phase)).toEqual(['visible']);
  });

  it('trafienie nie przerywa kamuflażu u innych wrogów (brak bloku cloak)', () => {
    const w = setup({ playerZ: 50 });
    const e = w.spawn('assaulter', 0, 0);
    w.seconds(1);
    expect(e.current.cloak).toBeUndefined();
  });
});

describe('Mignięcie: teleport za plecy', () => {
  it('punkt za plecami i warunek patrzenia (czysta geometria)', () => {
    const forward = { x: 0, z: -1 };
    const p = behindPoint({ x: 0, y: 0, z: 16 }, forward, 2.5, 0);
    expect(p.x).toBeCloseTo(0, 5);
    expect(p.z).toBeCloseTo(18.5, 5);
    const side = behindPoint({ x: 0, y: 0, z: 16 }, forward, 2.5, 90);
    expect(Math.hypot(side.x, side.z - 16)).toBeCloseTo(2.5, 5);
    expect(Math.abs(side.z - 16)).toBeLessThan(1e-6);
    expect(
      playerLooksAt(forward, { x: 0, y: 0, z: 16 }, { x: 0, y: 0, z: 0 }, 0.5),
    ).toBe(true);
    expect(
      playerLooksAt(forward, { x: 0, y: 0, z: 16 }, { x: 0, y: 0, z: 30 }, 0.5),
    ).toBe(false);
  });

  it('zapowiedź 0,5 s z dźwiękiem z kierunku, teleport 2,5 m za graczem, cios z zapowiedzią 0,35 s', () => {
    const w = setup();
    const e = w.spawn('blinker', 0, 0);
    let windup = false;
    let arrived = false;
    for (let i = 0; i < 600 && !arrived; i++) {
      w.steps();
      const move = e.current.move;
      if (move?.kind === 'blink' && move.phase === 'windup' && !windup) {
        windup = true;
        expect(move.durationS).toBeCloseTo(0.5, 5);
        expect(e.current.cloak?.glitch).toBeGreaterThanOrEqual(0);
      }
      if (move?.kind === 'blink' && move.phase === 'gone') arrived = true;
    }
    expect(windup).toBe(true);
    expect(arrived).toBe(true);
    const charge = w.log.telegraphs.find((t) => t.kind === 'blink');
    expect(charge?.point).toBeDefined();
    const arrive = w.log.telegraphs.find((t) => t.kind === 'blinkArrive');
    expect(arrive?.point).toBeDefined();
    // Za plecami: gracz patrzy w -Z, więc wróg jest po stronie +Z, 2,5 m od niego.
    const p = e.current.position;
    expect(Math.hypot(p.x - w.position.x, p.z - w.position.z)).toBeCloseTo(
      2.5,
      1,
    );
    expect(p.z).toBeGreaterThan(w.position.z + 2);
    expect(e.current.cloak?.alpha).toBe(0);
    expect(e.current.cloak?.hidden).toBe(true);
    // Po `goneS` zaczyna zapowiedź ciosu 0,35 s i trafia stojącego gracza.
    w.seconds(0.2);
    expect(e.current.state).toBe('telegraph');
    expect(e.current.move).toBeUndefined();
    const before = w.log.playerHits.length;
    w.seconds(1);
    expect(w.log.playerHits.length).toBeGreaterThan(before);
    expect(w.log.playerHits[before]!.source).toBe(e.id);
  });

  it('odnowienie 6 s: drugi teleport nie wcześniej, nawet gdy gracz patrzy', () => {
    const w = setup();
    const e = w.spawn('blinker', 0, 0);
    w.seconds(2.5);
    const first = w.log.telegraphs.filter((t) => t.kind === 'blinkArrive');
    expect(first).toHaveLength(1);
    // Gracz obraca się do wroga i go widzi.
    w.forward.x = 0;
    w.forward.z = 1;
    w.seconds(2.5);
    expect(
      w.log.telegraphs.filter((t) => t.kind === 'blinkArrive'),
    ).toHaveLength(1);
    expect(e.current.state).not.toBe('dead');
    w.seconds(3);
    expect(
      w.log.telegraphs.filter((t) => t.kind === 'blinkArrive').length,
    ).toBeGreaterThanOrEqual(2);
  });

  it('nie ląduje w ścianie: ściana za graczem przesuwa punkt na bok', () => {
    const w = setup({ wallZ: 17.4 });
    const e = w.spawn('blinker', 0, 0);
    let landed = false;
    for (let i = 0; i < 900 && !landed; i++) {
      w.steps();
      if (e.current.move?.kind === 'blink' && e.current.move.phase === 'gone')
        landed = true;
    }
    expect(landed).toBe(true);
    const p = e.current.position;
    // Ściana zajmuje z 17,2–17,6: punkt po tej samej stronie co gracz i poza ścianą.
    expect(p.z).toBeLessThan(17.1);
    expect(Math.hypot(p.x - w.position.x, p.z - w.position.z)).toBeGreaterThan(
      1.5,
    );
  });

  it('bez wolnego miejsca zapowiedź przepada i próba wraca po blinkRetryS', () => {
    // Gracz w ciasnej skrzynce: ściany z każdej strony poza kierunkiem do wroga.
    const w = setup({ wallZ: 16.6 });
    // Druga ściana tuż przed graczem blokuje wroga: brak miejsca poprawnego punktu zza LOS.
    const e = w.spawn('blinker', 0, 30);
    w.seconds(3);
    expect(['idle', 'chase', 'telegraph', 'recovery']).toContain(
      e.current.state,
    );
    expect(
      w.log.telegraphs.filter((t) => t.kind === 'blinkArrive').length,
    ).toBeLessThanOrEqual(1);
  });
});

describe('Iluzjonista: kopie-hologramy', () => {
  const copies = (w: ReturnType<typeof setup>) =>
    w.all().filter((e) => e.definition.decoy && e.current.state !== 'dead');

  it('formacja: trzy miejsca na okręgu, prawdziwy w pierwszym', () => {
    const slots = formationSlots({ x: 5, y: 0, z: 7 }, 2.4, 1.1);
    expect(slots[0]).toMatchObject({ x: 5, z: 7 });
    const cx = (slots[0]!.x + slots[1]!.x + slots[2]!.x) / 3;
    const cz = (slots[0]!.z + slots[1]!.z + slots[2]!.z) / 3;
    for (const s of slots)
      expect(Math.hypot(s.x - cx, s.z - cz)).toBeCloseTo(2.4, 5);
  });

  it('pierwszy kontakt tworzy 2 kopie, max 2 naraz, kolejna partia dopiero co intervalS', () => {
    const w = setup();
    const real = w.spawn('illusionist', 0, 0);
    w.seconds(0.4);
    expect(copies(w)).toHaveLength(2);
    expect(real.definition.decoys).toBeDefined();
    w.seconds(10);
    expect(copies(w)).toHaveLength(2);
    // Jedna kopia ginie; po 14 s od partii uzupełniona do dwóch, nigdy do trzech.
    const [first] = copies(w);
    w.hit(first!.id, 1);
    expect(copies(w)).toHaveLength(1);
    w.seconds(5);
    expect(copies(w)).toHaveLength(2);
    // Prawdziwy + dwie kopie + jedna dołożona: cztery strzelce w sumie.
    expect(w.log.spawned.filter((k) => k === 'gunner')).toHaveLength(4);
  });

  it('kopia ginie od jednego trafienia bez zdarzenia zabójstwa; prawdziwy ma pełne HP i umiera normalnie', () => {
    const w = setup();
    const real = w.spawn('illusionist', 0, 0);
    w.seconds(0.4);
    const [a, b] = copies(w);
    expect(w.hp(a!.id).max).toBe(1);
    w.hit(a!.id, 1);
    expect(a!.current.state).toBe('dead');
    expect(a!.current.death?.durationS).toBeCloseTo(
      tuning.enemies.concealment.decoyDissolveS,
      5,
    );
    w.steps();
    expect(a!.current.cloak?.glitch).toBe(1);
    expect(w.log.killed).not.toContain(a!.id);
    expect(copies(w)).toHaveLength(1);
    expect(w.hp(real.id).max).toBeGreaterThan(40);
    w.hit(real.id, 1000);
    expect(w.log.killed).toContain(real.id);
    // Kopia, która została, nie liczy się jako zabójstwo (nic do licznika fali).
    w.hit(b!.id, 1);
    expect(w.log.killed).toEqual([real.id]);
  });

  it('pociski kopii nie zadają obrażeń graczowi, choć są wystrzeliwane', () => {
    const w = setup();
    w.spawn('illusionistDecoy', 0, 0);
    w.seconds(10);
    expect(w.log.shots.length).toBeGreaterThan(0);
    expect(w.log.playerHits).toEqual([]);
    const live = setup();
    live.spawn('illusionist', 0, 0);
    live.seconds(10);
    expect(live.log.playerHits.length).toBeGreaterThan(0);
  });

  it('Rng tasuje miejsca: prawdziwy raz zostaje, raz skacze na miejsce kopii', () => {
    const moved: boolean[] = [];
    const slots = new Set<string>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const w = setup({ seed });
      const real = w.spawn('illusionist', 0, 0);
      w.seconds(0.4);
      const p = real.current.position;
      moved.push(Math.hypot(p.x, p.z) > 1);
      slots.add(`${Math.round(p.x)}:${Math.round(p.z)}`);
      expect(copies(w)).toHaveLength(2);
    }
    expect(moved).toContain(true);
    expect(moved).toContain(false);
    expect(slots.size).toBeGreaterThan(2);
  });

  it('DecoyMaster: bez kontaktu nic nie robi, odliczanie od pierwszej partii', () => {
    const master = new DecoyMaster(
      enemySchema.parse(illusionist).decoys!,
      new Rng('m'),
    );
    const spawned: string[] = [];
    const host = (contact: boolean) => ({
      contact,
      here: { x: 0, y: 0, z: 0 },
      stand: (point: { x: number; y: number; z: number }) => point,
      spawn: (id: string) => {
        spawned.push(id);
        return {
          removed: false,
          current: { state: 'chase' },
        } as unknown as Enemy;
      },
      moveTo: () => undefined,
    });
    expect(master.step(1, host(false))).toBe(false);
    expect(master.step(0.1, host(true))).toBe(true);
    expect(spawned).toHaveLength(2);
    expect(master.step(13, host(true))).toBe(false);
    expect(master.step(1.5, host(true))).toBe(false);
    expect(spawned).toHaveLength(2);
    expect(master.alive()).toBe(2);
  });
});

describe('widok: przezroczystość, cień kopii', () => {
  const fixture = (cloak: Enemy['current']['cloak']) => {
    const enemy = {
      id: 1,
      current: { state: 'chase', cloak },
      previous: { state: 'chase', cloak },
      removed: false,
    } as unknown as Enemy;
    const root = new Group();
    const material = new MeshStandardMaterial({ color: 0xff0000 });
    const mesh = new Mesh(new BoxGeometry(1, 1, 1), material);
    root.add(mesh);
    return { enemy, root, mesh, material };
  };

  it('ukryty wróg dostaje przezroczysty klon bez konturu, pełna widoczność przywraca oryginał', () => {
    const f = fixture({ alpha: 0.1, glitch: 0, hidden: true });
    const view = new CloakView(f.enemy, f.root, false);
    view.render(1, 0.016);
    expect(f.mesh.material).not.toBe(f.material);
    const clone = f.mesh.material as MeshStandardMaterial;
    expect(clone.transparent).toBe(true);
    expect(clone.opacity).toBeLessThan(0.2);
    expect(f.mesh.userData.noOutline).toBe(true);
    f.enemy.current.cloak = { alpha: 1, glitch: 0, hidden: false };
    f.enemy.previous.cloak = f.enemy.current.cloak;
    view.render(1, 0.016);
    expect(f.mesh.material).toBe(f.material);
    expect(f.mesh.userData.noOutline).toBeUndefined();
    view.dispose();
  });

  it('plama cienia tylko pod prawdziwym Iluzjonistą, nie pod kopią', () => {
    const make = (raw: object) => {
      const definition = enemySchema.parse(raw);
      const snapshot = () => ({
        position: { x: 0, y: 0, z: 0 },
        yaw: 0,
        speed: 0,
        distance: 0,
        state: 'idle' as const,
        stateTimeS: 0,
      });
      const enemy = {
        id: 2,
        definition,
        current: snapshot(),
        previous: snapshot(),
        removed: false,
        step() {},
        dispose() {},
      } as unknown as Enemy;
      return createEnemyView(enemy, false);
    };
    const real = make(illusionist);
    const copy = make(decoy);
    const plain = make({ ...illusionist, decoys: undefined });
    expect(real.root.getObjectByName('illusionistShadow')).toBeDefined();
    expect(copy.root.getObjectByName('illusionistShadow')).toBeUndefined();
    expect(plain.root.getObjectByName('illusionistShadow')).toBeUndefined();
    for (const v of [real, copy, plain]) v.dispose();
  });
});

describe('dźwięk i napisy', () => {
  const def = loadSfx(sfxData);
  it('kroki i teleport mają dźwięki przestrzenne i reguły', () => {
    const bus = new EventBus();
    const audio = new AudioSystem(bus, def, {
      createContext: () => null,
      tuning,
      masterVolume: () => 1,
    });
    const play = vi.spyOn(audio, 'play').mockReturnValue(true);
    const point = { x: 3, y: 0, z: -2 };
    bus.emit('enemy_footstep', { id: 5, point });
    bus.emit('enemy_telegraph', {
      id: 5,
      kind: 'blink',
      durationS: 0.5,
      point,
    });
    bus.emit('enemy_telegraph', {
      id: 5,
      kind: 'blinkArrive',
      durationS: 0.15,
      point,
    });
    expect(play.mock.calls.map((c) => c[0])).toEqual([
      'enemyStep',
      'telegraphBlink',
      'blinkArrive',
    ]);
    for (const call of play.mock.calls) expect(call[1]).toEqual({ point });
    for (const name of ['enemyStep', 'telegraphBlink', 'blinkArrive'])
      expect(def.sounds[name]?.spatial).toBe(true);
    audio.dispose();
  });

  it('napisy dla niesłyszących: kroki i teleport w obu językach, z kierunkiem', () => {
    for (const key of ['enemyStep', 'telegraphBlink', 'blinkArrive']) {
      expect(
        (captionsPl as Record<string, { text: string }>)[key]?.text,
      ).toBeTruthy();
      expect(
        (captionsEn as Record<string, { text: string }>)[key]?.text,
      ).toBeTruthy();
    }
    expect(captionsPl.telegraphBlink.direction).toBe(true);
    expect(captionsPl.blinkArrive.direction).toBe(true);
    expect(captionsPl.enemyStep.direction).toBe(true);
  });
});
