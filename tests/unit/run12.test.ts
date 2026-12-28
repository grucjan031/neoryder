import { expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { Mesh, MeshBasicMaterial, Scene, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CivilianView } from '../../src/render/civilianView';
import { inOutfit } from '../../src/render/npcAssets';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import type { InputSnapshot } from '../../src/core/input';
import type { Vec3 } from '../../src/core/math';
import { tuning } from '../../src/core/tuning';
import { civilianDefinitions } from '../../src/civilians/civilianSchema';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { RoomScene } from '../../src/scenes/roomScene';
import { roomTestRun } from '../../src/scenes/roomTest';
import waves from '../../src/data/waves/roomTest.json';
import { CommandRegistry } from '../../src/ui/debugCommands';

const room = roomDefinitions.get('run12')!;
const nav = new ArenaNavigation(room);
const feet = (x: number, z: number): Vec3 => ({ x, y: 0, z });
function reach(from: Vec3, to: Vec3) {
  const path = nav.path(from, to);
  const label = JSON.stringify({ from, to });
  for (const [node, end] of [
    [path[0], from],
    [path.at(-2), to],
  ] as const) {
    expect(node, label).toBeDefined();
    expect(
      Math.hypot(node!.x - end.x, node!.y - end.y, node!.z - end.z),
      label,
    ).toBeLessThan(0.8);
  }
}

it('wejście, oba portale studia, obejście techniczne, posiłki i wyjście są połączone', () => {
  expect(room.type).toBe('combat');
  expect(room.arena?.exclusive).toBeFalsy();
  const exit = room.doors.find((d) => d.role === 'exit')!;
  for (const p of [
    ...room.spawnPoints,
    exit.position,
    feet(-14, 4),
    feet(4, 4),
    feet(8, 8.5),
    feet(16, 4),
    feet(16, -7),
    feet(8, -11),
    feet(13, -16),
    feet(-15, -20.6),
  ]) {
    reach(room.playerSpawn, feet(p.x, p.z));
    reach(feet(p.x, p.z), room.playerSpawn);
  }
});

it('pięć stanowisk ma odrębne stroje, parametry naukowca i osiągalne kryjówki', () => {
  const crew = room.civilians!;
  expect(crew.map((c) => c.id).sort()).toEqual([
    'tvAnchor',
    'tvAssistant',
    'tvCamera',
    'tvDirector',
    'tvTechnician',
  ]);
  const sections = [
    { id: 'tvAnchor', x: -3, z: -15.8 },
    { id: 'tvCamera', x: -8.5, z: -3.8 },
    { id: 'tvDirector', x: 13.2, z: -2 },
    { id: 'tvTechnician', x: 15.7, z: -13.6 },
    { id: 'tvAssistant', x: 12.5, z: 13.9 },
  ];
  const looks = new Set<string>();
  const scientist = civilianDefinitions.get('scientist')!;
  for (const { id, x, z } of sections) {
    const person = crew.find((c) => c.id === id)!;
    expect(person.position).toEqual(feet(x, z));
    const def = civilianDefinitions.get(id)!;
    const { clothingVariants } = def;
    for (const key of [
      'maxHealth',
      'fleeSpeedMps',
      'visionAngleDeg',
      'visionRangeM',
      'reactionS',
    ] as const)
      expect(def[key]).toBe(scientist[key]);
    const parts = clothingVariants[0]!.parts;
    expect(parts).not.toContain('top_coat');
    looks.add(parts.join(','));
    reach(room.playerSpawn, person.position);
    for (const spot of room.hideSpots!) reach(person.position, spot);
  }
  expect(looks.size).toBe(5);
  expect(room.hideSpots!.length).toBeGreaterThanOrEqual(crew.length);
});

it('widok ekipy ładuje rzeczywisty rig oraz wszystkie zamówione części stroju', async () => {
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async function (this: GLTFLoader, path) {
      const file = await readFile('public' + path);
      return this.parseAsync(Uint8Array.from(file).buffer, '');
    });
  try {
    for (const { id } of room.civilians!) {
      const def = civilianDefinitions.get(id)!;
      const view = new CivilianView(def, 0, tuning);
      try {
        await view.load();
        const parts: string[] = [];
        view.root.traverseVisible((node) => {
          // Złączone ciało nosi nazwy wszystkich swoich części.
          if (node instanceof Mesh) parts.push(...node.name.split(' '));
        });
        // Własna głowa zastępuje twarz i włosy manekina.
        const { face, parts: worn } = def.clothingVariants[0]!;
        const replaced = ['tv_face', 'tv_crop', 'tv_bun'];
        expect(face).toBeDefined();
        for (const part of worn.filter((name) => !replaced.includes(name)))
          expect(
            parts.some((name) => inOutfit(name, [part])),
            id + ' / ' + part,
          ).toBe(true);
        const skins: SkinnedMesh[] = [];
        view.root.traverseVisible((node) => {
          if (node instanceof SkinnedMesh) skins.push(node);
        });
        expect(skins).toHaveLength(1);
        expect(parts).toContain('civ_skin');
        expect(parts).not.toContain('tv_face');
        expect(parts.some((name) => inOutfit(name, ['top_coat']))).toBe(false);
      } finally {
        view.dispose();
      }
    }
  } finally {
    load.mockRestore();
  }
});

it.each(['klawisz', 'konsola'])(
  'przejęcie przez %s przełącza wszystkie materiały raz',
  async (method) => {
    const scene = new RoomScene(
      room,
      roomTestRun(room, new URLSearchParams()),
      { ...waves, spawnPoints: room.spawnPoints, waves: [] },
      { loadModels: false, manualEncounter: true },
    );
    const commands = new CommandRegistry();
    const three = new Scene();
    const rng = new Rng('nocna-emisja');
    const idle: InputSnapshot = {
      held: new Set(),
      pressed: new Set(),
      released: new Set(),
      lookDelta: { x: 0, y: 0 },
    };
    const use: InputSnapshot = {
      ...idle,
      held: new Set(['power2']),
      pressed: new Set(['power2']),
    };
    const screens = room.broadcast!.screens;
    const checkFeed = (hacked: boolean) => {
      scene.render(1, SIM_DT);
      const texture = hacked ? 'tv_hacked' : 'tv_live';
      expect(scene.query('broadcast')).toEqual({
        hacked,
        screens: screens.map(({ id }) => ({ id, texture })),
      });
      for (const { id } of screens) {
        const mesh = three.getObjectByName('broadcast:' + id) as Mesh;
        expect((mesh.material as MeshBasicMaterial).name).toBe(texture);
        expect((mesh.material as MeshBasicMaterial).map).toBeTruthy();
      }
    };
    try {
      await scene.init(
        {
          bus: new EventBus(),
          rng,
          commands,
          tuning: structuredClone(tuning),
          loop: new GameLoop({ step() {}, render() {} }),
          debug: true,
        },
        three,
      );
      expect(scene.query('civilians')).toHaveLength(5);
      expect(screens).toHaveLength(3);
      checkFeed(false);
      if (method === 'klawisz') {
        commands.execute('tp 13 -14 0 0 0');
        scene.step(SIM_DT, use);
        checkFeed(false);
        commands.execute('tp 13 -16 180 0 0');
        scene.step(SIM_DT, idle);
        scene.step(SIM_DT, use);
        checkFeed(false);
        commands.execute('look 0 4');
        scene.step(SIM_DT, idle);
        scene.step(SIM_DT, use);
      } else {
        const state = rng.getState();
        expect(commands.execute('broadcast hack')).toBe('Przejęto sygnał.');
        expect(rng.getState()).toBe(state);
      }
      checkFeed(true);
      expect(commands.execute('broadcast hack')).toBe('Sygnał już przejęty.');
      checkFeed(true);
      expect(scene.query('phase')).toBe('stopped');
      expect(scene.query('doors')).toMatchObject({ exit: { open: false } });
      scene.clear();
      expect(scene.query('doors')).toMatchObject({ exit: { open: true } });
    } finally {
      scene.dispose();
    }
  },
);
