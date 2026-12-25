// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import type { Object3D } from 'three';
import { Arena } from '../../src/scenes/arena';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import type { InputSnapshot } from '../../src/core/input';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { loadLoadout, loadoutDefinitions } from '../../src/progression/loadout';
import { BeamRenderer } from '../../src/render/beamRenderer';
import { ExplosionRenderer } from '../../src/render/explosionRenderer';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import type { Weapon } from '../../src/combat/weapons/weapon';
import type { Action } from '../../src/core/input';
import { FppBlade } from '../../src/render/fppBlade';
import { FppBlaster } from '../../src/render/fppBlaster';
import { FppOffhand } from '../../src/render/fppOffhand';
import { HitSparks } from '../../src/vfx/hitSparks';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
/** Ruch myszy opuszczający celownik z wysokości oczu na głowę pochylonego Szturmowca. */
const AIM_AT_HEAD_PX = 20;
const firing: InputSnapshot = { ...idle, held: new Set(['attack']) };
const press = (action: Action): InputSnapshot => ({
  ...idle,
  pressed: new Set([action]),
});
const active: Arena[] = [];

it('arena podpina iskry wybuchu ognia i reset czyści rdzeń oraz falę', async () => {
  const { scene, bus, three } = await setup('gunner');
  const sparks = vi.spyOn(HitSparks.prototype, 'burst');
  bus.emit('explosion', {
    owner: 1,
    point: { x: 0, y: 0.55, z: 0 },
    radiusM: 4.5,
    tags: ['#fire'],
  });
  expect(sparks).toHaveBeenCalledExactlyOnceWith(
    { x: 0, y: 0.55, z: 0 },
    null,
    0xffb84d,
    tuning.vfx.explosionSparkCount,
  );
  expect(three.getObjectByName('explosion-core')?.visible).toBe(true);
  expect(three.getObjectByName('explosion-ring')?.visible).toBe(true);
  scene.reset();
  expect(three.getObjectByName('explosion-core')?.visible).toBe(false);
  expect(three.getObjectByName('explosion-ring')?.visible).toBe(false);
});

it('gunner starts with a gun: LPM shoots, R swaps to blade and LPM cuts without firing', async () => {
  const { scene, bus } = await setup('gunner');
  const fired = vi.fn();
  const swing = vi.fn();
  bus.on('weapon_fired', fired);
  bus.on('melee_swing', swing);
  expect(scene.heldView().held).toBe('gun');
  expect(document.querySelector('.hud__weapon--inactive')).toBeNull();
  scene.step(SIM_DT, { ...firing, pressed: new Set(['attack']) });
  expect(fired).toHaveBeenCalledOnce();
  expect(swing).not.toHaveBeenCalled();
  scene.step(SIM_DT, press('swap'));
  for (let i = 0; i < Math.ceil(tuning.hands.swapS / SIM_DT); i++)
    scene.step(SIM_DT, idle);
  expect(scene.heldView()).toEqual({
    held: 'blade',
    target: 'blade',
    swapping: false,
    swapT: 1,
  });
  expect(document.querySelector('.hud__weapon--inactive')).not.toBeNull();
  scene.step(SIM_DT, { ...firing, pressed: new Set(['attack']) });
  expect(swing).toHaveBeenCalledExactlyOnceWith({ attacker: 1, stage: 1 });
  expect(fired).toHaveBeenCalledOnce();
  scene.reset();
  expect(scene.heldView().held).toBe('gun');
  expect(document.querySelector('.hud__weapon--inactive')).toBeNull();
});

it.each(['weapon2', 'weapon3'] as const)(
  '%s requests a gun from the blade, including the current slot',
  async (action) => {
    const { scene, commands } = await setup('gunner');
    commands.execute('hold blade');
    scene.step(SIM_DT, press(action));
    expect(scene.heldView()).toMatchObject({
      held: 'blade',
      target: 'gun',
      swapping: true,
    });
    for (let i = 0; i < Math.ceil(tuning.hands.swapS / SIM_DT); i++)
      scene.step(SIM_DT, idle);
    expect(scene.heldView().held).toBe('gun');
    expect(scene.query('weapon')).toBe(
      { weapon2: 'rifle', weapon3: 'scatter' }[action],
    );
  },
);

it('weapon1 (slot walki wręcz) chowa broń i dobywa ostrza, z ostrzem nic nie robi', async () => {
  const { scene, commands } = await setup('gunner');
  commands.execute('hold blade');
  scene.step(SIM_DT, press('weapon1'));
  expect(scene.heldView()).toMatchObject({ held: 'blade', swapping: false });
  commands.execute('hold gun');
  scene.step(SIM_DT, press('weapon1'));
  expect(scene.heldView()).toMatchObject({
    held: 'gun',
    target: 'blade',
    swapping: true,
  });
  for (let i = 0; i < Math.ceil(tuning.hands.swapS / SIM_DT); i++)
    scene.step(SIM_DT, idle);
  expect(scene.heldView().held).toBe('blade');
  expect(scene.query('weapon')).toBe('rifle');
});

it('throwing the blade from a gun happens immediately and its flight allows swapping to a gun', async () => {
  const { scene, bus } = await setup('gunner');
  const thrown = vi.fn();
  bus.on('blade_thrown', thrown);
  scene.step(SIM_DT, { ...press('bladeThrow'), held: new Set(['bladeThrow']) });
  expect(scene.heldView().held).toBe('blade');
  expect(thrown).toHaveBeenCalledExactlyOnceWith({ owner: 1 });
  scene.step(SIM_DT, press('swap'));
  expect(scene.heldView()).toMatchObject({
    held: 'blade',
    target: 'gun',
    swapping: true,
  });
});

it('renders only the held model and switches visibility halfway through a swap', async () => {
  const { scene } = await setup('gunner');
  let bladeRoot: FppBlade['root'] | undefined;
  let gunRoot: FppBlaster['root'] | undefined;
  let leftRoot: FppOffhand['root'] | undefined;
  const placeBlade = FppBlade.prototype.place;
  const placeGun = FppBlaster.prototype.place;
  const placeLeft = FppOffhand.prototype.place;
  vi.spyOn(FppOffhand.prototype, 'place').mockImplementation(function (
    this: FppOffhand,
    ...args
  ) {
    leftRoot = this.root;
    placeLeft.apply(this, args);
  });
  const visible = (node: Object3D | undefined): boolean => {
    if (!node) return false;
    for (let current: Object3D | null = node; current; current = current.parent)
      if (!current.visible) return false;
    return true;
  };
  vi.spyOn(FppBlade.prototype, 'place').mockImplementation(function (
    this: FppBlade,
    ...args
  ) {
    bladeRoot = this.root;
    placeBlade.apply(this, args);
  });
  vi.spyOn(FppBlaster.prototype, 'place').mockImplementation(function (
    this: FppBlaster,
    ...args
  ) {
    gunRoot = this.root;
    placeGun.apply(this, args);
  });
  scene.render(1);
  expect([bladeRoot?.visible, gunRoot?.visible]).toEqual([false, true]);
  expect([
    visible(bladeRoot?.getObjectByName('hand_R')),
    visible(gunRoot?.getObjectByName('hand_R')),
  ]).toEqual([false, true]);
  expect(visible(leftRoot)).toBe(false); // Bryła broni zastępczej nie ma support.
  scene.step(SIM_DT, press('swap'));
  scene.render(1);
  expect([bladeRoot?.visible, gunRoot?.visible]).toEqual([false, true]);
  for (let i = 0; i < Math.ceil(tuning.hands.swapS / 2 / SIM_DT); i++)
    scene.step(SIM_DT, idle);
  scene.render(1);
  expect([bladeRoot?.visible, gunRoot?.visible]).toEqual([true, false]);
  expect([
    visible(bladeRoot?.getObjectByName('hand_R')),
    visible(gunRoot?.getObjectByName('hand_R')),
  ]).toEqual([true, false]);
  expect(visible(leftRoot)).toBe(false); // Wolna lewa ręka chowa się poza kadr.
});

afterEach(() => {
  for (const scene of active.splice(0)) scene.dispose();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

async function setup(loadout?: string, debug = false) {
  window.history.replaceState(
    null,
    '',
    `/?scene=arena${loadout === undefined ? '' : `&loadout=${loadout}`}`,
  );
  const bus = new EventBus();
  const switched = vi.fn();
  bus.on('weapon_switched', switched);
  const scene = new Arena(false);
  const commands = new CommandRegistry();
  const three = new ThreeScene();
  const camera = new PerspectiveCamera();
  await scene.init(
    {
      bus,
      rng: new Rng('arena-loadout'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug,
      camera,
      commands,
    },
    three,
  );
  active.push(scene);
  commands.execute('god');
  return { scene, commands, bus, switched, three, camera };
}

it('keeps the F1 loadout without a parameter and ignores empty weapon and power slots', async () => {
  const { scene, commands, bus, switched } = await setup();
  expect(scene.query('loadout')).toBe('classic');
  expect(scene.query('weapon')).toBe('blaster');
  expect(scene.query('powerSlots')).toEqual(['push']);
  expect(document.querySelector('.hud__weapon-name')?.textContent).toBe(
    'Blaster',
  );
  expect(switched).toHaveBeenCalledExactlyOnceWith({
    owner: 1,
    weapon: 'blaster',
    slot: 0,
  });
  const used = vi.fn();
  bus.on('power_used', used);
  scene.step(SIM_DT, press('power2'));
  scene.step(SIM_DT, press('weapon2'));
  scene.step(SIM_DT, press('weapon3'));
  scene.step(SIM_DT, press('weapon1'));
  expect(switched).toHaveBeenCalledOnce();
  expect(used).not.toHaveBeenCalled();
  expect(scene.query('energy')).toBe(100);
  commands.execute('hold gun');
  scene.step(0, firing);
  expect(scene.query('heat')).toBe(0);
  scene.step(SIM_DT, firing);
  expect(scene.query('heat')).toBe(14);
  scene.step(SIM_DT, press('power'));
  expect(used).toHaveBeenCalledExactlyOnceWith({ user: 1, power: 'push' });
  expect(scene.query('energy')).toBe(90);
});

it('falls back from unknown URL ids to classic and warns only in debug', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { scene } = await setup('missing', true);
  expect(scene.query('loadout')).toBe('classic');
  expect(warn).toHaveBeenCalledWith(
    'Nieznany ekwipunek: missing. Wybrano classic.',
  );
  warn.mockClear();
  await setup('missing', false);
  expect(warn).not.toHaveBeenCalled();
});

it('switches only on presses, emits the new heat immediately and keeps heat per weapon', async () => {
  const { scene, bus, switched } = await setup('gunner');
  const events: unknown[] = [];
  bus.on('weapon_switched', (event) => events.push(event));
  bus.on('heat_changed', (event) => events.push(event));
  scene.step(SIM_DT, firing);
  expect(scene.query('heat')).toBe(3.4);
  events.length = 0;
  scene.step(SIM_DT, { ...idle, held: new Set(['weapon3']) });
  expect(scene.query('weapon')).toBe('rifle');
  scene.step(SIM_DT, press('weapon3'));
  expect(events).toEqual([
    { owner: 1, weapon: 'scatter', slot: 1 },
    { id: 1, current: 0, max: 100, overheated: false },
  ]);
  expect(document.querySelector('.hud__weapon-name')?.textContent).toBe(
    'Rozpraszacz',
  );
  scene.step(SIM_DT, firing);
  expect(scene.query('heat')).toBe(28);
  expect(
    document.querySelector('.hud__meter--heat .hud__value')?.textContent,
  ).toBe('28 / 100');
  scene.step(SIM_DT, press('weapon2'));
  expect(scene.query('heat')).toBe(3.4);
  expect(scene.query('weaponHeat')).toEqual({
    rifle: 3.4,
    scatter: 28,
  });
  scene.step(SIM_DT, press('weapon3'));
  events.length = 0;
  for (let i = 0; i < 120; i++) scene.step(SIM_DT, idle);
  expect(scene.query('weaponHeat')).toEqual({
    rifle: 0,
    scatter: 0,
  });
  // Tylko aktywny rozpraszacz może publikować ciepło; ukryty karabin nie nadpisuje HUD.
  const heatValues = events.map(
    (event) => (event as { current: number }).current,
  );
  expect(heatValues.every((value) => value <= 28)).toBe(true);
  expect(
    document.querySelector('.hud__meter--heat .hud__value')?.textContent,
  ).toBe('0 / 100');
  expect(switched).toHaveBeenLastCalledWith({
    owner: 1,
    weapon: 'scatter',
    slot: 1,
  });
});

it('routes F/E to independent data powers, queues E in hitstop and resets equipment through debug', async () => {
  const { scene, commands, bus } = await setup('bladeDancer');
  const used = vi.fn();
  const denied = vi.fn();
  bus.on('power_used', used);
  bus.on('power_denied', denied);
  expect(scene.query('powerSlots')).toEqual(['push', 'shockwave']);
  scene.step(SIM_DT, press('power'));
  scene.step(0, press('power2'));
  expect(used).toHaveBeenCalledTimes(1);
  scene.step(SIM_DT, idle);
  expect(used.mock.calls.map(([event]) => event.power)).toEqual([
    'push',
    'shockwave',
  ]);
  expect(scene.query('energy')).toBe(50);
  expect(scene.query('powerCooldowns')).toEqual([0.6 - SIM_DT, 1.5]);
  expect(
    document.querySelectorAll('.hud__power-cooldown')[1]?.textContent,
  ).toBe('1.5 s');
  scene.step(SIM_DT, press('power2'));
  expect(denied).toHaveBeenCalledExactlyOnceWith({
    user: 1,
    power: 'shockwave',
    reason: 'cooldown',
  });
  expect(commands.execute('loadout missing')).toContain('Dostępne ekwipunki:');
  expect(scene.query('loadout')).toBe('bladeDancer');
  scene.step(SIM_DT, firing);
  commands.execute('spawn assaulter 2');
  expect(commands.execute('loadout gunner')).toBe('Ekwipunek: Strzelec');
  expect(scene.query('loadout')).toBe('gunner');
  expect(scene.query('weapon')).toBe('rifle');
  expect(scene.query('weaponHeat')).toEqual({
    rifle: 0,
    scatter: 0,
  });
  expect(scene.query('powerSlots')).toEqual(['push']);
  expect(scene.query('powerCooldowns')).toEqual([0]);
  expect(scene.query('energy')).toBe(100);
  expect(scene.query('enemies')).toBe(0);
  expect(scene.query('wave')).toBe(0);
  for (let i = 0; i < 121; i++) scene.step(SIM_DT, idle);
  expect(scene.query('wave')).toBe(1);
  expect(document.querySelectorAll('.hud__power-name')[1]?.textContent).toBe(
    '—',
  );
  expect(
    document.querySelectorAll('.hud__power-cooldown')[0]?.textContent,
  ).toBe('');
  scene.step(SIM_DT, press('weapon3'));
  scene.reset();
  expect(scene.query('weapon')).toBe('rifle');
  expect(scene.query('loadout')).toBe('gunner');
});

it('supports a data loadout with beam and EMP, renders effects and stops the beam on switching', async () => {
  const get = loadoutDefinitions.get.bind(loadoutDefinitions);
  const loadout = loadLoadout({
    ...get('classic')!,
    startHeld: 'gun',
    weapons: ['beam', 'emp'],
  });
  vi.spyOn(loadoutDefinitions, 'get').mockImplementation((id) =>
    id === 'classic' ? loadout : get(id),
  );
  const beamRender = vi.spyOn(BeamRenderer.prototype, 'render');
  const explosionRender = vi.spyOn(ExplosionRenderer.prototype, 'render');
  const { scene, bus, camera } = await setup();
  const explosions = vi.fn();
  bus.on('explosion', explosions);
  scene.step(SIM_DT, firing);
  const beam = scene.query('beam') as Weapon['beam'];
  expect(beam).toMatchObject({ active: true, to: { z: -8 } });
  expect(beam?.to.x).toBeCloseTo(0);
  scene.render(1, SIM_DT);
  expect(beamRender).toHaveBeenLastCalledWith(
    beam,
    expect.anything(),
    camera.position,
  );
  expect(explosionRender).toHaveBeenLastCalledWith(SIM_DT);
  scene.step(SIM_DT, press('weapon3'));
  expect(beam).toMatchObject({ active: false });
  scene.step(SIM_DT, firing);
  for (let i = 0; i < 130; i++) scene.step(SIM_DT, idle);
  expect(explosions).toHaveBeenCalledOnce();
  expect(explosions.mock.calls[0]?.[0]).toMatchObject({
    owner: 1,
    radiusM: 3.5,
  });
});

it('casts arena beams against the first world collider or enemy hurtbox, excluding the player', async () => {
  const getLoadout = loadoutDefinitions.get.bind(loadoutDefinitions);
  const loadout = loadLoadout({
    ...getLoadout('classic')!,
    startHeld: 'gun',
    weapons: ['beam'],
  });
  vi.spyOn(loadoutDefinitions, 'get').mockImplementation((id) =>
    id === 'classic' ? loadout : getLoadout(id),
  );
  const getWeapon = weaponDefinitions.get.bind(weaponDefinitions);
  vi.spyOn(weaponDefinitions, 'get').mockImplementation((id) =>
    id === 'beam' ? { ...getWeapon(id)!, rangeM: 40 } : getWeapon(id),
  );
  const { scene, commands, bus } = await setup();
  scene.step(SIM_DT, firing);
  expect((scene.query('beam') as Weapon['beam'])?.to.z).toBeCloseTo(-18.845, 2); // wiązka staje na licu siatki dekoracji przy ścianie (decorShapes)
  commands.execute('spawn assaulter 1');
  // W pozie bojowej wróg się pochyla, więc strzał na wysokości oczu idzie nad głową: celownik niżej.
  scene.step(SIM_DT, { ...idle, lookDelta: { x: 0, y: AIM_AT_HEAD_PX } });
  const damage = vi.fn();
  bus.on('damage_dealt', damage);
  for (let i = 0; i < 6; i++) scene.step(SIM_DT, firing);
  const hits = damage.mock.calls.map(([event]) => event);
  expect(hits).toContainEqual(
    expect.objectContaining({
      source: 1,
      amount: 4 * tuning.weapons.headshotMultiplier,
      tags: ['#gun', '#laser'],
      headshot: true,
    }),
  );
  expect(hits.every((hit) => hit.target !== 1)).toBe(true);
  expect((scene.query('beam') as Weapon['beam'])!.to.z).toBeGreaterThan(-5);
});

it('removes HUD, effect listeners and loadout command on dispose', async () => {
  const { scene, commands, bus, three } = await setup('gunner');
  active.splice(active.indexOf(scene), 1);
  scene.dispose();
  expect(document.querySelector('.hud')).toBeNull();
  expect(three.children).toHaveLength(0);
  expect(commands.execute('loadout classic')).toContain('Nieznana komenda');
  expect(() =>
    bus.emit('explosion', {
      owner: 1,
      point: { x: 0, y: 0, z: 0 },
      radiusM: 1,
      tags: [],
    }),
  ).not.toThrow();
});

it('arena dodaje root Błyskawicy, rysuje łuk po użyciu mocy i odpina root w dispose', async () => {
  const { scene, commands, three } = await setup('resonance');
  expect(scene.query('powerSlots')).toEqual(['chain', 'push']);
  expect(three.getObjectByName('lightning')).toBeDefined();
  commands.execute('spawn assaulter 1');
  scene.step(SIM_DT, press('power'));
  scene.render(1, SIM_DT);
  const glow = three.getObjectByName('lightning-glow');
  expect(glow?.visible).toBe(true);
  active.splice(active.indexOf(scene), 1);
  scene.dispose();
  expect(three.getObjectByName('lightning')).toBeUndefined();
});
