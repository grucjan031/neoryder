import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SkinnedMesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { tuning } from '../../src/core/tuning';
import { CoverPose } from '../../src/enemies/cover/coverPose';
import { defaultModel } from '../../src/enemies/enemyView';
import { enemyDefinitions } from '../../src/balance/simulator';

async function load(name: string): Promise<Object3D> {
  const file = readFileSync(
    join(__dirname, '../../public/assets/models', `${name}.glb`),
  );
  const { scene } = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  );
  return scene;
}
const y = (root: Object3D, name: string) =>
  root.getObjectByName(name)!.getWorldPosition(new Vector3()).y;
/** Najwyższy punkt głowy; anteny i plecaki nie mają hurtboxa, więc się nie liczą. */
function headTop(root: Object3D): number {
  let highest = -Infinity;
  const point = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (!(node instanceof SkinnedMesh)) return;
    node.skeleton.update();
    const { position, skinIndex, skinWeight } = node.geometry.attributes;
    const head = node.skeleton.bones.findIndex((b) => b.name === 'DEF-head');
    for (let i = 0; i < position!.count; i++) {
      let weight = 0;
      for (let k = 0; k < 4; k++)
        if (skinIndex!.getComponent(i, k) === head)
          weight += skinWeight!.getComponent(i, k);
      if (weight <= 0.5) continue;
      node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld);
      highest = Math.max(highest, point.y);
    }
  });
  return highest;
}
/** Te same warunki co w konstruktorze Strzelca: tylko oni dostają osłonę. */
const models = [
  ...new Set(
    [...enemyDefinitions.values()]
      .filter(
        (d) =>
          d.kind === 'gunner' &&
          d.body &&
          !d.stationary &&
          !d.barrier &&
          !d.hop &&
          !d.drive &&
          !d.net &&
          !d.mark &&
          (d.body.moveRadius ?? d.body.radius) <=
            tuning.enemies.cover.map.capsuleRadiusM,
      )
      .map((d) => d.model ?? defaultModel(d.kind)),
  ),
];

describe('przysiad za osłoną zgadza się z obniżonymi hurtboxami', () => {
  it('są modele do sprawdzenia', () =>
    expect(models).toContain('enemy_gunner'));
  it.each([0.9, 1.1])(
    'klęk przy skali %s i obrocie nad poziomem świata',
    async (scale) => {
      const root = await load('enemy_gunner');
      root.rotation.y = 1.2;
      root.position.set(1, 2, 3);
      root.scale.setScalar(scale);
      const c = tuning.enemies.cover;
      const pose = CoverPose.of(root)!;
      for (let i = 0; i <= 60; i++) {
        pose.restore();
        pose.apply(i / 60, c);
        for (const side of ['L', 'R']) {
          expect(y(root, 'DEF-shin' + side) - 2).toBeGreaterThanOrEqual(0.06);
          expect(y(root, 'DEF-foot' + side) - 2).toBeGreaterThanOrEqual(0.06);
          expect(y(root, 'DEF-toe' + side) - 2).toBeGreaterThanOrEqual(0);
        }
      }
      expect(y(root, 'DEF-shinR') - 2).toBeCloseTo(scale * c.poseKneeM, 3);
    },
  );
  it.each(models)('%s', async (name) => {
    const root = await load(name);
    const c = tuning.enemies.cover;
    const pose = CoverPose.of(root)!;
    expect(pose).not.toBeNull();
    const standing = headTop(root);
    expect(standing).toBeGreaterThan(1);
    const foot = y(root, 'DEF-footL');
    const before = root.getObjectByName('DEF-hips')!.matrixWorld.clone();
    pose.apply(1, c);
    expect(y(root, 'DEF-footL')).toBeCloseTo(foot, 3);
    const heel = (c.poseHeelDeg * Math.PI) / 180;
    expect(y(root, 'DEF-footR')).toBeCloseTo(
      foot * Math.cos(heel) + c.poseToeM * Math.sin(heel),
      3,
    );
    expect(y(root, 'DEF-shinR')).toBeCloseTo(c.poseKneeM, 3);
    expect(y(root, 'DEF-toeR')).toBeGreaterThanOrEqual(0);
    expect(y(root, 'DEF-shinL')).toBeGreaterThan(foot);
    const ratio = headTop(root) / standing;
    expect(ratio).toBeGreaterThan(c.crouchHeight - 0.08);
    expect(ratio).toBeLessThan(c.crouchHeight + 0.05);
    pose.restore();
    root.updateMatrixWorld(true);
    expect(root.getObjectByName('DEF-hips')!.matrixWorld.equals(before)).toBe(
      true,
    );
    expect(headTop(root)).toBeCloseTo(standing, 5);
  });
});
