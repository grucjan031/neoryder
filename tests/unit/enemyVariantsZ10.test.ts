import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import { rifleman } from '../../src/enemies/enemyAnimation';
import bladeDancer from '../../src/data/enemies/bladeDancer.json';
import carapace from '../../src/data/enemies/carapace.json';
import heavyGunner from '../../src/data/enemies/heavyGunner.json';
import shotgunner from '../../src/data/enemies/shotgunner.json';
import pistolero from '../../src/data/enemies/pistolero.json';
import poisoner from '../../src/data/enemies/poisoner.json';
import crawler from '../../src/data/enemies/crawler.json';
import gunner from '../../src/data/enemies/gunner.json';
import assaulter from '../../src/data/enemies/assaulter.json';
import shielder from '../../src/data/enemies/shielder.json';
import helixMedic from '../../src/data/enemies/helixMedic.json';
import kurogane from '../../src/data/sectors/kurogane.json';
import bulwar from '../../src/data/sectors/bulwar.json';
import { ENEMY_TRIANGLE_BUDGET } from './enemyModelBudget';

async function load(name: string) {
  const file = readFileSync(
    join(__dirname, '../../public/assets/models', `${name}.glb`),
  );
  return new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  );
}

const triangles = (scene: { traverse: (f: (n: unknown) => void) => void }) => {
  let total = 0;
  scene.traverse((node) => {
    if (node instanceof Mesh)
      total +=
        (node.geometry.index?.count ??
          node.geometry.getAttribute('position').count) / 3;
  });
  return total;
};

const variants = [
  [
    bladeDancer,
    'enemy_blade_dancer',
    'assaulter',
    ['hand_R', 'baton', 'baton_tip', 'visor'],
  ],
  [
    carapace,
    'enemy_carapace',
    'shielder',
    ['shield', 'helmet', 'visor', 'chest_plate', 'weak_core'],
  ],
  [
    heavyGunner,
    'enemy_heavy_gunner',
    'gunner',
    ['hand_R', 'rifle', 'muzzle', 'visor'],
  ],
  [
    shotgunner,
    'enemy_shotgunner',
    'gunner',
    ['hand_R', 'rifle', 'muzzle', 'visor'],
  ],
  [
    pistolero,
    'enemy_pistolero',
    'gunner',
    ['hand_R', 'hand_L', 'rifle', 'muzzle', 'visor'],
  ],
  [poisoner, 'enemy_poisoner', 'medic', ['hand_R', 'nozzle', 'visor']],
] as const;

describe('warianty danych wrogów (B-Z10)', () => {
  it.each(variants)(
    '%#: dane przechodzą schemat, model ma szkielet, klipy i węzły archetypu',
    async (raw, model, kind, nodes) => {
      expect(raw.model).toBe(model);
      expect(raw.kind).toBe(kind);
      const definition = enemySchema.parse(raw);
      const gltf = await load(model);
      let skin: SkinnedMesh | undefined;
      gltf.scene.traverse((node) => {
        if (node instanceof SkinnedMesh && node.name === 'armored_body')
          skin = node;
      });
      expect(skin).toBeDefined();
      expect(skin!.skeleton.bones).toHaveLength(53);
      const total = triangles(gltf.scene);
      expect(total).toBeGreaterThanOrEqual(3570);
      expect(total).toBeLessThanOrEqual(ENEMY_TRIANGLE_BUDGET);
      const clips = new Set(gltf.animations.map((c) => c.name));
      for (const clip of rifleman(definition)
        ? ['Pistol_Idle_Loop', 'Pistol_Aim_Neutral', 'Pistol_Shoot']
        : kind === 'shielder'
          ? ['Idle_Loop', 'Punch_Enter', 'Punch_Cross']
          : ['Idle_Loop', 'Sword_Idle', 'Sword_Attack'])
        expect(clips.has(clip), clip).toBe(true);
      for (const name of nodes)
        expect(gltf.scene.getObjectByName(name), name).toBeDefined();
      const visor = gltf.scene.getObjectByName('visor') as Mesh;
      expect((visor.material as { name: string }).name).toBe('mat_enemy_glow');
    },
  );

  it('każdy wariant ma własny model, inny niż baza', () => {
    const models = variants.map(([raw]) => raw.model);
    expect(new Set([...models, crawler.model]).size).toBe(7);
    for (const base of [gunner, assaulter, shielder, helixMedic])
      expect(models).not.toContain(base.model);
  });

  it('Pełzacz: kadłub bez szkieletu z węzłami animacji proceduralnej', async () => {
    const definition = enemySchema.parse(crawler);
    expect(definition.kind).toBe('assaulter');
    expect(definition.body!.height).toBeLessThan(0.8);
    const gltf = await load('enemy_crawler');
    let skinned = false;
    gltf.scene.traverse((node) => {
      if (node instanceof SkinnedMesh) skinned = true;
    });
    expect(skinned).toBe(false);
    for (const name of [
      'torso',
      'visor',
      'baton_tip',
      'arm_upper_L',
      'arm_upper_R',
      'arm_lower_L',
      'arm_lower_R',
      'leg_upper_L',
      'leg_upper_R',
      'leg_lower_L',
      'leg_lower_R',
    ])
      expect(gltf.scene.getObjectByName(name), name).toBeDefined();
    expect(triangles(gltf.scene)).toBeLessThanOrEqual(3500);
  });

  it('liczby odpowiadają opisom wariantów', () => {
    const a = enemySchema.parse(assaulter);
    const b = enemySchema.parse(bladeDancer);
    expect(b.telegraphS).toBeLessThan(a.telegraphS);
    expect(b.cooldownS).toBeLessThan(a.cooldownS);
    expect(b.damage).toBeLessThan(a.damage);
    const s = enemySchema.parse(shielder);
    const c = enemySchema.parse(carapace);
    expect(c.shield!.arcDeg).toBe(180);
    expect(c.shield!.arcDeg).toBeGreaterThan(s.shield!.arcDeg);
    expect(c.moveSpeed).toBeLessThan(s.moveSpeed);
    expect(c.maxHealth).toBeGreaterThan(s.maxHealth);
    const g = enemySchema.parse(gunner);
    const h = enemySchema.parse(heavyGunner);
    expect(h.burstCount).toBeGreaterThanOrEqual(10);
    expect(h.turnRateDegS).toBeLessThanOrEqual(120);
    expect(h.moveSpeed).toBeLessThan(g.moveSpeed);
    expect(h.maxHealth).toBeGreaterThan(g.maxHealth);
    const sg = enemySchema.parse(shotgunner);
    expect(sg.preferredRange).toBeLessThanOrEqual(4);
    expect(sg.spreadDeg).toBeGreaterThan(g.spreadDeg!);
    const p = enemySchema.parse(pistolero);
    expect(p.strafeScale).toBeGreaterThan(g.strafeScale!);
    expect(p.maxHealth).toBeLessThan(g.maxHealth);
    expect(p.burstCount).toBe(1);
    const medic = enemySchema.parse(helixMedic);
    const poison = enemySchema.parse(poisoner);
    expect(poison.medic).toEqual(medic.medic);
    expect(poison.missionOnly).toBeUndefined();
  });

  it('wariant pojawia się w pulach sektorów, ale nie w misjach', () => {
    const pools = (sector: typeof kurogane) => [
      ...Object.keys(sector.threat.pools.combat),
      ...Object.keys(sector.threat.pools.elite),
    ];
    expect(pools(kurogane)).toEqual(
      expect.arrayContaining(['bladeDancer', 'heavyGunner']),
    );
    expect(pools(bulwar as unknown as typeof kurogane)).toEqual(
      expect.arrayContaining([
        'shotgunner',
        'pistolero',
        'poisoner',
        'crawler',
        'carapace',
      ]),
    );
  });
});
