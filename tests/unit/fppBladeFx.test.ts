import { expect, it } from 'vitest';
import { Group, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { bladeDefinitions } from '../../src/combat/melee/bladeSchema';
import { FppBladeFx } from '../../src/render/fppBladeFx';
import type { BladeFxItem } from '../../src/render/fppBladeFx';

function bladeModel(): Group {
  const model = new Group();
  const base = new Group();
  base.name = 'blade';
  const tip = new Group();
  tip.name = 'blade_tip';
  tip.position.set(0, 0, -1);
  base.add(tip);
  model.add(base);
  model.position.set(0.2, -0.2, -0.6);
  return model;
}

const visibleMeshes = (fx: FppBladeFx): Mesh[] => {
  const out: Mesh[] = [];
  fx.root.traverse((node) => {
    if (node instanceof Mesh && node.visible) out.push(node);
  });
  return out;
};

it('smuga trzyma stałą pulę próbek, a ukrycie ostrza chowa wszystkie efekty', () => {
  const fx = new FppBladeFx();
  const model = bladeModel();
  const camera = new Matrix4();
  const item: BladeFxItem = {
    key: 'main',
    model,
    visible: true,
    slashing: true,
  };
  for (let i = 0; i < 100; i++) {
    model.rotation.y = i * 0.01;
    fx.update(camera, 1 / 240, [item]);
  }
  const trail = (
    fx as unknown as { trails: Map<string, { ring: unknown[]; count: number }> }
  ).trails.get('main')!;
  expect(trail.ring).toHaveLength(trail.count);
  // Poświata, rozbłysk i smuga są widoczne.
  expect(visibleMeshes(fx).length).toBeGreaterThanOrEqual(3);
  fx.hide();
  expect(visibleMeshes(fx)).toHaveLength(0);
  expect(trail.count).toBe(0);
  fx.dispose();
});

it('nie zapisuje próbek smugi za kamerą', () => {
  const fx = new FppBladeFx();
  const model = bladeModel();
  model.position.set(0, 1, 0.5);
  const item: BladeFxItem = {
    key: 'main',
    model,
    visible: true,
    slashing: true,
  };
  for (let i = 0; i < 10; i++) fx.update(new Matrix4(), 1 / 60, [item]);
  const trail = (
    fx as unknown as { trails: Map<string, { count: number }> }
  ).trails.get('main')!;
  expect(trail.count).toBe(0);
  fx.dispose();
});

it.each([
  ['infernoBlade', 'flameEdge', 'fpp_flame_edge'],
  ['voltBlade', 'arcEdge', 'fpp_arc_edge'],
])(
  '%s ma własny efekt, po zmianie broni wraca zwykły rdzeń',
  (id, flag, effect) => {
    const fx = new FppBladeFx();
    const camera = new Matrix4();
    const model = bladeModel();
    model.getObjectByName('blade')!.userData[flag] = true;
    const item: BladeFxItem = {
      key: 'main',
      model,
      visible: true,
      slashing: false,
    };
    const names = () =>
      visibleMeshes(fx).map((m) =>
        m.material instanceof MeshBasicMaterial ? m.material.name : '',
      );
    fx.setColors(undefined, undefined, bladeDefinitions.get(id)!.element);
    fx.update(camera, 1 / 60, [item]);
    expect(names()).toContain(effect);
    expect(names()).not.toContain('fpp_plasma_blade_halo');
    item.model = bladeModel();
    fx.setColors();
    fx.update(camera, 1 / 60, [item]);
    expect(names()).not.toContain(effect);
    expect(names()).toContain('fpp_plasma_blade');
    expect(names()).toContain('fpp_plasma_blade_halo');
    fx.dispose();
  },
);

it.each([true, false])(
  'mgła Ciszy gęstnieje w ukryciu i respektuje redukcję ruchu (%s)',
  (reduceMotion) => {
    const fx = new FppBladeFx({ settings: { flashes: true, reduceMotion } });
    const camera = new Matrix4();
    const mist = bladeDefinitions.get('cisza')!.mist!;
    fx.setColors(undefined, undefined, undefined, mist);
    const item: BladeFxItem = {
      key: 'main',
      model: bladeModel(),
      visible: true,
      slashing: false,
    };
    const { bladeUniforms: u } = fx as unknown as {
      bladeUniforms: {
        mistDensity: { value: number };
        mistTime: { value: number };
        bladeOuterColor: { value: { getHexString(): string } };
      };
    };
    fx.update(camera, 1 / 60, [item]);
    const materialNames = () =>
      visibleMeshes(fx).map((m) =>
        m.material instanceof MeshBasicMaterial ? m.material.name : '',
      );
    expect(materialNames()).toContain('fpp_mist_edge');
    expect(u.bladeOuterColor.value.getHexString()).toBe(mist.glow.slice(1));
    const idle = u.mistDensity.value;
    item.concealed = true;
    fx.update(camera, 1 / 60, [item]);
    expect(u.mistDensity.value).toBeGreaterThan(idle);
    expect(u.mistTime.value > 0).toBe(!reduceMotion);
    fx.setColors();
    fx.update(camera, 1 / 60, [item]);
    expect(materialNames()).not.toContain('fpp_mist_edge');
    fx.dispose();
  },
);
