import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Box3, Mesh, Triangle, Vector3 } from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import {
  moduleDefinitions,
  moduleFitsWeapon,
} from '../../src/progression/moduleSchema';
import { attachModuleVisuals } from '../../src/render/weaponModuleVisuals';

const MODELS = [
  'rifle',
  'rifle_ak94',
  'rifle_ar19',
  'rifle_scarx',
  'rifle_auga9',
  'rifle_famasf3',
  'rifle_svd30',
  'rifle_m260',
  'rifle_qbz195',
  'rifle_acrx',
  'pistol',
  'blaster',
  'revolver',
  'stunner',
  'emp_pistol',
] as const;
/** Tolerancja podstawy względem gniazda z GLB (m): 2 mm z B-Z6. */
const SOCKET_TOLERANCE = 0.002;
/** Strefa montażu: o tyle (m) kryjemy obrys dodatku przy sprawdzaniu przecięcia z korpusem. */
const MOUNT_ZONE = 0.0015;

/**
 * Znane odstępstwa gniazd w GLB (poprawia architekt w modelach Z2): para → sprawdzenie, które pomijamy.
 * - M260 / luneta: pod przednią stopą szyna jest o ok. 5 mm wyżej niż `socket_optic`.
 * - AUG-A9 / chwyty: `socket_under` leży ~20 mm od własnego chwytu pionowego modelu, obrys wchodzi w korpus.
 */
const KNOWN_DEFECTS = new Map<string, 'rail' | 'body'>([
  ['rifle_m260/scope', 'rail'],
  ['rifle_auga9/foregrip', 'body'],
  ['rifle_auga9/stabilizer', 'body'],
  ['rifle_auga9/laser', 'body'],
]);

const load = async (model: string) =>
  (
    await new GLTFLoader().parseAsync(
      new Uint8Array(readFileSync(`public/assets/models/${model}.glb`)).buffer,
      '',
    )
  ).scene;

/** Broń z danych dla modelu; PZ-10 i ER-7 (bez definicji) liczą się jak pistolet. */
const weaponOf = (model: string) =>
  [...weaponDefinitions.values()].find((weapon) => weapon.model === model)
    ?.id ?? 'pistol';

const socketOf = (scene: Object3D, name: string) =>
  scene.getObjectByName(name)!.getWorldPosition(new Vector3());

function triangles(scene: Object3D, skip: Object3D): Triangle[] {
  const result: Triangle[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!(node instanceof Mesh) || node.userData.noOutline) return;
    for (let parent: Object3D | null = node; parent; parent = parent.parent)
      if (parent === skip) return;
    const position = node.geometry.getAttribute('position');
    const index = node.geometry.index;
    const at = (i: number) =>
      new Vector3()
        .fromBufferAttribute(position, index ? index.getX(i) : i)
        .applyMatrix4(node.matrixWorld);
    for (let i = 0; i < (index?.count ?? position.count); i += 3)
      result.push(new Triangle(at(i), at(i + 1), at(i + 2)));
  });
  return result;
}

const cases = MODELS.flatMap((model) =>
  [...moduleDefinitions.values()]
    .filter((module) => moduleFitsWeapon(module, weaponOf(model)))
    .map((module) => ({ model, id: module.id, slot: module.slot })),
);

describe('dodatki na gniazdach GLB (socket_optic / socket_under / muzzle)', () => {
  it('pokrywa 15 modeli i każdy ma gniazda optyki i podwieszenia', async () => {
    expect(MODELS).toHaveLength(15);
    for (const model of MODELS) {
      const scene = await load(model);
      for (const name of ['socket_optic', 'socket_under', 'muzzle'])
        expect(scene.getObjectByName(name), `${model}: ${name}`).toBeDefined();
    }
  });

  it.each(cases.filter(({ slot }) => slot === 'optic' || slot === 'grip'))(
    '$model / $id: podstawa na gnieździe, bez przecięcia z korpusem',
    async ({ model, id, slot }) => {
      const scene = await load(model);
      const socket = socketOf(
        scene,
        slot === 'optic' ? 'socket_optic' : 'socket_under',
      );
      const detach = attachModuleVisuals(scene, [id]);
      try {
        scene.updateMatrixWorld(true);
        const visual = scene.children.find(
          (node) => node.userData.moduleId === id,
        )!;
        expect(visual, 'dodatek założony').toBeDefined();
        const mounts: Box3[] = [];
        const casing: Box3[] = [];
        visual.traverse((node) => {
          if (!(node instanceof Mesh) || node.userData.noOutline) return;
          const box = new Box3().setFromObject(node, true);
          if (node.name === 'module_mount') mounts.push(box);
          else if (node.name !== 'module_foot') casing.push(box);
        });
        const seat = visual.userData.seat as { rail: number; riser: number };
        // Środek podstawy (pól montażowych) w osiach X i Z oraz szyna w osi Y.
        const base = new Box3();
        for (const box of mounts) base.union(box);
        const center = base.getCenter(new Vector3());
        expect(Math.abs(center.x - socket.x), 'X').toBeLessThanOrEqual(
          SOCKET_TOLERANCE,
        );
        expect(Math.abs(center.z - socket.z), 'Z').toBeLessThanOrEqual(
          SOCKET_TOLERANCE,
        );
        const defect = KNOWN_DEFECTS.get(`${model}/${id}`);
        if (defect !== 'rail')
          expect(Math.abs(seat.rail - socket.y), 'Y').toBeLessThanOrEqual(
            SOCKET_TOLERANCE,
          );
        // Przejściówka do linii celowania jest ograniczona i tylko u optyki.
        expect(seat.riser).toBeLessThanOrEqual(slot === 'optic' ? 0.035 : 0);
        // Obrys dodatku (bez stóp i podkładek) nie wchodzi w korpus poza strefą montażu.
        const body = defect === 'body' ? [] : triangles(scene, visual);
        for (const box of casing) {
          const inner = box.clone().expandByScalar(-MOUNT_ZONE);
          if (inner.isEmpty()) continue;
          expect(
            body.some((triangle) => inner.intersectsTriangle(triangle)),
            `${model} / ${id}: obrys wchodzi w korpus`,
          ).toBe(false);
        }
      } finally {
        detach();
      }
    },
  );

  it.each(cases.filter(({ slot }) => slot === 'muzzle'))(
    '$model / $id: wylot współosiowo z muzzle',
    async ({ model, id }) => {
      const scene = await load(model);
      const muzzle = socketOf(scene, 'muzzle');
      const detach = attachModuleVisuals(scene, [id]);
      try {
        scene.updateMatrixWorld(true);
        const visual = scene.children.find(
          (node) => node.userData.moduleId === id,
        )!;
        // Obejma na czole lufy jest współosiowa z gniazdem; reszta wylotu zaczyna się za nią.
        const box = new Box3();
        const collar = new Box3();
        visual.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          const part = new Box3().setFromObject(node, true);
          if (node.name === 'module_mount') collar.union(part);
          else box.union(part);
        });
        const center = collar.getCenter(new Vector3());
        expect(Math.abs(center.x - muzzle.x)).toBeLessThanOrEqual(
          SOCKET_TOLERANCE,
        );
        expect(Math.abs(center.y - muzzle.y)).toBeLessThanOrEqual(
          SOCKET_TOLERANCE,
        );
        expect(box.max.z).toBeLessThanOrEqual(muzzle.z + SOCKET_TOLERANCE);
      } finally {
        detach();
      }
    },
  );
});
