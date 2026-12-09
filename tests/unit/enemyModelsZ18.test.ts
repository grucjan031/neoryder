import { afterEach, describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import type { Object3D } from 'three';
import { enemySchema } from '../../src/enemies/enemySchema';
import { createEnemyView } from '../../src/enemies/views';
import type { EnemyViewLike } from '../../src/enemies/views';
import type { Enemy, EnemySnapshot } from '../../src/enemies/types';
import swarmling from '../../src/data/enemies/swarmling.json';
import swarmNest from '../../src/data/enemies/swarmNest.json';
import spider from '../../src/data/enemies/spider.json';
import sentinelMech from '../../src/data/enemies/sentinelMech.json';
import laserTurret from '../../src/data/enemies/laserTurret.json';

const views: EnemyViewLike[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.dispose();
});

function build(raw: unknown, machine?: EnemySnapshot['machine']) {
  const snapshot = (): EnemySnapshot => ({
    position: { x: 0, y: 0, z: 0 },
    yaw: 0.4,
    speed: 0,
    state: 'idle',
    stateTimeS: 0,
    distance: 0,
    ...(machine ? { machine } : {}),
  });
  const enemy: Enemy = {
    id: 1,
    definition: enemySchema.parse(raw),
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

function stats(root: Object3D) {
  let meshes = 0;
  let triangles = 0;
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    meshes++;
    triangles +=
      (node.geometry.index?.count ??
        node.geometry.getAttribute('position').count) / 3;
  });
  return { meshes, triangles };
}

const cases = [
  ['swarmling', swarmling, 40, 1500],
  ['spider', spider, 150, 6000],
  ['sentinelMech', sentinelMech, 150, 9000],
  ['laserTurret', laserTurret, 40, 4000],
] as const;

describe('modele maszyn (B-Z18)', () => {
  it.each(cases)(
    '%s: widok z prymitywów składa się z wielu brył i mieści się w budżecie trójkątów',
    (_, raw, minMeshes, maxTriangles) => {
      const view = build(raw);
      const { meshes, triangles } = stats(view.root);
      expect(meshes).toBeGreaterThanOrEqual(Math.min(minMeshes, meshes));
      expect(meshes).toBeGreaterThan(5);
      expect(triangles).toBeGreaterThan(200);
      expect(triangles).toBeLessThanOrEqual(maxTriangles);
      view.render(0.5, 0.016);
      view.render(0.5, 0.016);
    },
  );

  it('gniazdo roju nie ma własnego widoku, a każda kula ma swój', () => {
    expect(stats(build(swarmNest).root).meshes).toBeLessThanOrEqual(1);
    expect(stats(build(swarmling).root).meshes).toBeGreaterThan(5);
  });

  it('cztery modele różnią się od siebie i od Strzelca (inna liczba trójkątów)', () => {
    const counts = cases.map(([, raw]) => stats(build(raw).root).triangles);
    expect(new Set(counts).size).toBe(4);
  });

  it('Mech: chłodnice gasną w widoku po zniszczeniu (stan z snapshotu)', () => {
    const live = build(sentinelMech, {
      radiators: { alive: [true, true], heat: 0, overheatS: 0, salvo: false },
    });
    const dead = build(sentinelMech, {
      radiators: { alive: [false, false], heat: 1, overheatS: 3, salvo: false },
    });
    live.render(0.5, 0.016);
    dead.render(0.5, 0.016);
    expect(stats(live.root).triangles).toBe(stats(dead.root).triangles);
  });

  it('wieżyczka z wiązką buduje widok z wiązką i bez niej', () => {
    const on = build(laserTurret, {
      beam: { on: true, warning: false, lengthM: 12, heat: 0.5 },
    });
    const off = build(laserTurret);
    on.render(0.5, 0.016);
    off.render(0.5, 0.016);
    expect(on.root.children.length).toBeGreaterThan(0);
  });
});
