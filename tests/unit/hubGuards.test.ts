import { readFileSync } from 'node:fs';
import {
  AnimationMixer,
  BoxGeometry,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import hideoutData from '../../src/data/hub/hideout.json';
import { hideoutUpgrades } from '../../src/progression/hideout';
import { HubRifle, hubRifleMaterials } from '../../src/scenes/hubRifle';
import { applyHubExpansion } from '../../src/world/hubExpansion';
import { hubNpcSchema, loadHubLayout } from '../../src/world/hubSchema';
import { applyHubShift, HUB_SHIFTS } from '../../src/world/hubShift';

const layout = loadHubLayout(hideoutData);
const guards = layout.npcs!.filter(({ rifle }) => rifle);
const zone = (id: string) => layout.zones!.find((z) => z.id === id)!.rect;

it('kryjówka bez zakupów ma pięciu strażników z karabinami: w magazynie, przy bramach, na antresoli i w obchodzie', () => {
  expect(guards.map(({ id }) => id).sort()).toEqual([
    'cwiek',
    'flara',
    'kordon',
    'rygiel',
    'zawias',
  ]);
  const { x, z } = guards.find(({ id }) => id === 'rygiel')!.position;
  const store = zone('store');
  expect(x > store.x0 && x < store.x1 && z > store.z0 && z < store.z1).toBe(
    true,
  );
  const dorm = zone('dorm');
  const patrol = guards.find(({ id }) => id === 'cwiek')!.route!;
  // Patrol zagląda do sypialni.
  expect(
    patrol.points.some(
      (p) => p.x > dorm.x0 && p.x < dorm.x1 && p.z > dorm.z0 && p.z < dorm.z1,
    ),
  ).toBe(true);
  expect(guards.find(({ id }) => id === 'flara')!.position.y).toBe(5.5);
});

it('straż nie nosi barw zastrzeżonych, a karabin wymaga wolnych rąk', () => {
  const guard = guards[0]!;
  expect(hubNpcSchema.safeParse(guard).success).toBe(true);
  expect(hubNpcSchema.safeParse({ ...guard, rifle: 'pistol' }).success).toBe(
    false,
  );
  for (const busy of [{ lying: true }, { typing: true }])
    expect(hubNpcSchema.safeParse({ ...guard, ...busy }).success).toBe(false);
});

it('o każdej porze ktoś pilnuje magazynu i antresoli, a śpiący odkładają broń', () => {
  for (const shift of HUB_SHIFTS) {
    const npcs = applyHubShift(layout, shift).npcs!;
    const armed = npcs.filter(({ rifle }) => rifle);
    expect(armed.length, shift).toBeGreaterThanOrEqual(4);
    expect(armed.map(({ id }) => id)).toContain('rygiel');
    expect(
      armed.some(({ position }) => position.y === 5.5),
      shift,
    ).toBe(true);
    for (const { id, seat, lying, asleep } of armed)
      expect(Boolean(seat || lying || asleep), `${shift}: ${id}`).toBe(false);
  }
  const night = applyHubShift(layout, 'night').npcs!;
  expect(night.find(({ id }) => id === 'zmora')!.rifle).toBe('rifle_ar19');
  expect(night.find(({ id }) => id === 'flara')!.rifle).toBeUndefined();
});

it('z rozbudową przybywa straży i dostaje ona lepszą broń', () => {
  const at = (tier: number) =>
    applyHubExpansion(layout, {
      tiers: Object.fromEntries(
        hideoutUpgrades.facilities.map(({ id }) => [id, tier]),
      ),
      carry: 0,
      earned: 0,
    }).npcs!.filter(({ rifle }) => rifle);
  const full = at(3);
  expect(full.length).toBe(guards.length + 3);
  expect(full.find(({ id }) => id === 'rygiel')!.rifle).toBe('rifle_m260');
  expect(full.find(({ id }) => id === 'flara')!.rifle).toBe('rifle_svd30');
  // Układ bazowy zostaje nietknięty.
  expect(guards.find(({ id }) => id === 'rygiel')!.rifle).toBe('rifle_ak94');
});

const parse = async (name: string) => {
  const bytes = readFileSync(`public/assets/models/${name}`);
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
};

it.each([
  ['krótki', 0.535],
  ['wyborowy', 0.9],
])(
  '%s karabin: obie dłonie na broni w postoju, marszu i rozmowie, a lufa patrzy w dół',
  async (_, reach) => {
    const { scene } = await parse('npc_civilian.glb');
    const { animations } = await parse('npc_anims.glb');
    const materials = hubRifleMaterials();
    const model = {
      geometry: new BoxGeometry(0.05, 0.1, 0.8),
      support: new Vector3(0, 0.012, -0.2),
      reach,
    };
    const rifle = HubRifle.attach(scene, model, materials, tuning.hub)!;
    expect(rifle).not.toBeNull();
    const mixer = new AnimationMixer(scene);
    const gun = scene.getObjectByName('hubRifle')!;
    const at = (node: Object3D) => node.getWorldPosition(new Vector3());
    for (const [clip, talking, moving] of [
      ['Idle_Loop', false, false],
      ['Walk_Loop', false, true],
      ['Idle_Talking_Loop', true, false],
    ] as const) {
      mixer.stopAllAction();
      mixer.clipAction(animations.find(({ name }) => name === clip)!).play();
      for (let i = 0; i < 90; i++) {
        mixer.update(1 / 30);
        scene.updateMatrixWorld(true);
        rifle.pose(1 / 30, talking, moving);
      }
      const grip = new Vector3().setFromMatrixPosition(gun.matrixWorld);
      const support = model.support.clone().applyMatrix4(gun.matrixWorld);
      const right = at(scene.getObjectByName('DEF-handR')!);
      const left = at(scene.getObjectByName('DEF-handL')!);
      expect(right.distanceTo(grip), clip).toBeLessThan(0.16);
      expect(left.distanceTo(support), clip).toBeLessThan(0.16);
      const aim = new Vector3(0, 0, -1).applyQuaternion(
        new Quaternion().setFromRotationMatrix(gun.matrixWorld),
      );
      expect(aim.y, clip).toBeLessThan(0.1);
    }
    rifle.dispose();
    expect(scene.getObjectByName('hubRifle')).toBeUndefined();
    expect(scene.getObjectByName('hubGuardBand')).toBeUndefined();
    for (const material of Object.values({ ...materials })) material.dispose();
    model.geometry.dispose();
  },
);
