import { AdditiveBlending, Mesh, Sprite, Vector3 } from 'three';
import type { BufferGeometry, MeshBasicMaterial } from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BladeView } from '../../src/combat/melee/plasmaBlade';
import { tuning } from '../../src/core/tuning';
import { slashWave } from '../../src/progression/coreDefinitions';
import { SlashWaveFx } from '../../src/render/slashWaveFx';

const waveAt = (distance: number): NonNullable<BladeView['wave']> => ({
  previous: { x: 0, y: 1.6, z: -distance },
  position: { x: 0, y: 1.6, z: -distance },
  dir: { x: 0, y: 0, z: -1 },
  width: slashWave.width,
  rangeM: slashWave.range,
  previousRemainingM: slashWave.range - distance,
  remainingM: slashWave.range - distance,
  impactAgeS: null,
});

describe('render fali cięcia', () => {
  let fx: SlashWaveFx;
  beforeEach(() => (fx = new SlashWaveFx()));
  afterEach(() => fx.dispose());

  const layer = (trail = 0) =>
    fx.root.getObjectByName(
      trail ? `slashWaveTrail${trail}` : 'slashWave',
    ) as Mesh<BufferGeometry, MeshBasicMaterial>;

  it('ustawia pochylony półksiężyc o szerokości trafienia w poprzek toru', () => {
    fx.render(waveAt(0), 0, tuning);
    const head = layer();
    const position = head.geometry.getAttribute('position');
    expect(head.getWorldPosition(new Vector3()).z).toBeCloseTo(-0.8);
    expect(
      (position.getX(position.count - 1) - position.getX(0)) * head.scale.x,
    ).toBeCloseTo(1.6);
    expect(position.getY(0)).toBe(position.getY(1));
    expect(position.getY(position.count - 2)).toBe(
      position.getY(position.count - 1),
    );
    expect(position.getY((position.count - 2) / 2)).toBeCloseTo(0.35);
    const normal = new Vector3(0, 0, 1).applyQuaternion(
      head.getWorldQuaternion(head.quaternion.clone()),
    );
    const sideways = head
      .localToWorld(new Vector3(1, 0, 0))
      .sub(head.getWorldPosition(new Vector3()));
    expect(normal.z).toBeCloseTo(-1);
    expect(Math.abs(sideways.y / sideways.length())).toBeCloseTo(Math.sin(0.4));
    expect(head.material.blending).toBe(AdditiveBlending);
    expect(layer(1).visible).toBe(false);
  });

  it('ponownie używa geometrii, materiałów i kopii smugi', () => {
    fx.render(waveAt(3), 1, tuning);
    const meshes = [layer(), layer(1), layer(2), layer(3)];
    const material = layer().material;
    const geometry = layer().geometry;
    expect(meshes.map((mesh) => mesh.material.opacity)).toEqual([
      1, 0.5, 0.25, 0.12,
    ]);
    expect(
      meshes.map((mesh) => mesh.getWorldPosition(new Vector3()).z),
    ).toEqual([-3, -2.75, -2.5, -2.25]);
    expect(meshes.every((mesh) => mesh.geometry === geometry)).toBe(true);
    fx.render(undefined, 1, tuning);
    expect(fx.root.visible).toBe(false);
    fx.render(waveAt(4), 1, tuning);
    expect(fx.root.visible).toBe(true);
    for (const [i, mesh] of meshes.entries()) expect(layer(i)).toBe(mesh);
    expect(layer().material).toBe(material);
  });

  it('interpoluje zanik po przekroczeniu 80% zasięgu', () => {
    const wave = waveAt(slashWave.range);
    wave.previous.z = -slashWave.range * 0.8;
    wave.previousRemainingM = slashWave.range * 0.2;
    fx.render(wave, 0, tuning);
    expect(layer().material.opacity).toBe(1);
    fx.render(wave, 0.5, tuning);
    expect(layer().material.opacity).toBeCloseTo(0.5);
    expect(layer().getWorldPosition(new Vector3()).z).toBeCloseTo(-8.1);
    fx.render(wave, 1, tuning);
    expect(layer().visible).toBe(false);
  });

  it('wygasza falę w punkcie kolizji z krótkim błyskiem', () => {
    const wave = waveAt(5);
    const impact = fx.root.getObjectByName('slashWaveImpact') as Sprite;
    fx.render(wave, 1, tuning);
    expect(impact.visible).toBe(false);
    wave.impactAgeS = 0;
    fx.render(wave, 0, tuning);
    expect(impact.visible).toBe(true);
    expect(impact.position.z).toBeCloseTo(-4.96);
    expect(impact.material.opacity).toBe(1);
    wave.impactAgeS = tuning.vfx.hitFlashS / 2;
    fx.render(wave, 1, tuning);
    expect(layer().material.opacity).toBeCloseTo(0.5);
    expect(impact.material.opacity).toBeCloseTo(0.25);
    wave.impactAgeS = tuning.vfx.hitFlashS;
    fx.render(wave, 1, tuning);
    expect(impact.visible).toBe(false);
    expect(layer().visible).toBe(false);
  });
});
