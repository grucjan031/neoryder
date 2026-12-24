import { afterEach, expect, it } from 'vitest';
import { Group, Object3D } from 'three';
import { enemySchema } from '../../src/enemies/enemySchema';
import { createEnemyView } from '../../src/enemies/views';
import type { EnemyViewLike } from '../../src/enemies/views';
import type {
  ChassisSnapshot,
  Enemy,
  EnemySnapshot,
} from '../../src/enemies/types';
import turret from '../../src/data/enemies/turret.json';

const views: EnemyViewLike[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.dispose();
});

function turretView(
  state: EnemySnapshot['state'],
  shotTimeS?: number,
  chassis?: ChassisSnapshot,
) {
  const snapshot = (): EnemySnapshot => ({
    position: { x: 0, y: 0, z: 0 },
    yaw: 1.2,
    speed: 0,
    state,
    stateTimeS: 0.05,
    distance: 0,
    shotTimeS,
    chassis,
  });
  const enemy: Enemy = {
    id: 1,
    definition: enemySchema.parse(turret),
    previous: snapshot(),
    current: snapshot(),
    removed: false,
    step: () => {},
    dispose: () => {},
  };
  const view = createEnemyView(enemy, false);
  views.push(view);
  return view;
}

/** Model jak z enemy_turret.glb: stała podstawa i głowica z lufami, okiem i wylotem. */
function fakeModel() {
  const model = new Group();
  const base = new Object3D();
  base.name = 'base_model';
  const head = new Group();
  head.name = 'turret_head';
  const barrels = new Group();
  barrels.name = 'barrels';
  const eye = new Object3D();
  eye.name = 'eye';
  head.add(barrels, eye);
  // Podwozie z turret_rover.py: kadłub niesie głowicę, cztery koła kręcą się osobno.
  const hull = new Group();
  hull.name = 'hull';
  hull.position.y = 0.3;
  const wheels = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'].map(
    (name) => {
      const wheel = new Object3D();
      wheel.name = name;
      return wheel;
    },
  );
  model.add(base, hull, head, ...wheels);
  return { model, base, head, barrels, eye, hull, wheels };
}

it('model GLB zastępuje bryłę zastępczą, a znacznik egzekucji i laser zostają', () => {
  const view = turretView('aim', 0.01);
  const marker = view.root.getObjectByName('executeMarker');
  expect(marker).toBeDefined();
  expect(view.root.getObjectByName('turretHead')).toBeDefined();
  const { model, base, barrels, eye } = fakeModel();
  (view as unknown as { useModel(m: Object3D): void }).useModel(model);
  view.render(1);
  expect(marker!.parent).toBe(view.root);
  expect(view.root.getObjectByName('laser')).toBeDefined();
  expect(base.parent).toBe(model);
  expect(model.parent?.parent).toBe(view.root);
  // Głowica modelu obraca się z widokiem, odrzut i pulsowanie działają na węzłach modelu.
  const turretHead = view.root.getObjectByName('turretHead')!;
  expect(barrels.parent?.parent).toBe(turretHead);
  expect(turretHead.rotation.y).toBeCloseTo(1.2);
  expect(barrels.position.z).toBeLessThan(0);
  expect(eye.scale.x).toBeGreaterThan(1);
  // Bryła zastępcza (cokół, obudowa głowicy) znika.
  expect(view.root.getObjectByName('base')).toBeUndefined();
  expect(view.root.getObjectByName('head')).toBeUndefined();
});

it('koła kręcą się o drogę, kadłub pochyla się przy hamowaniu, głowica trzyma kierunek w świecie', () => {
  const { model, hull, wheels } = fakeModel();
  const view = turretView('idle', undefined, {
    yaw: 0.5,
    pitch: 0.08,
    grade: 0,
    left: 0.34,
    right: 0.17,
    speed: 1,
  });
  (view as unknown as { useModel(m: Object3D): void }).useModel(model);
  view.render(1);
  const radius = turret.drive.wheelRadiusM;
  expect(wheels[0]!.rotation.x).toBeCloseTo(0.34 / radius);
  expect(wheels[1]!.rotation.x).toBeCloseTo(0.17 / radius);
  expect(hull.rotation.x).toBeCloseTo(0.08);
  const head = view.root.getObjectByName('turretHead')!;
  expect(head.rotation.y).toBeCloseTo(1.2 - 0.5);
  expect(head.parent?.parent).toBe(hull);
});

it('model bez kompletu węzłów zostawia bryłę zastępczą', () => {
  const view = turretView('idle');
  const { model, eye } = fakeModel();
  eye.removeFromParent();
  (view as unknown as { useModel(m: Object3D): void }).useModel(model);
  expect(model.parent).toBeNull();
  expect(view.root.getObjectByName('base')).toBeDefined();
});
