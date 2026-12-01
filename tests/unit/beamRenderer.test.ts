import { afterEach, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import type { Group, Sprite, Mesh, MeshBasicMaterial } from 'three';
import { BeamRenderer } from '../../src/render/beamRenderer';

const beam = {
  active: true,
  from: { x: 0, y: 0, z: 0 },
  to: { x: 0, y: 0, z: -8 },
};
const active: BeamRenderer[] = [];
const make = (): BeamRenderer => {
  const renderer = new BeamRenderer();
  active.push(renderer);
  return renderer;
};
afterEach(() => {
  for (const renderer of active.splice(0)) renderer.dispose();
});

const glowScale = (renderer: BeamRenderer): number =>
  (renderer.root.children[0]!.children[1] as Mesh).scale.x;

it('pulsowanie wiązki zależy od czasu klatki, nie od liczby wywołań render', () => {
  const once = make();
  const many = make();
  once.advance(0.05);
  once.render(beam);
  for (let i = 0; i < 6; i++) {
    if (i === 0) many.advance(0.05);
    many.render(beam);
  }
  expect(many.flicker).toBeCloseTo(once.flicker, 10);
  expect(glowScale(many)).toBeCloseTo(glowScale(once), 10);

  // Ten sam czas w krótszych krokach (wyższy FPS) daje ten sam stan.
  const fine = make();
  for (let i = 0; i < 5; i++) {
    fine.advance(0.01);
    fine.render(beam);
  }
  expect(fine.flicker).toBeCloseTo(once.flicker, 10);
});

it('łuk używa ponownie bufora, zaczyna się w wylocie i znika po czasie błysku', () => {
  const bus = new EventBus();
  const view = new BeamRenderer(bus);
  active.push(view);
  const arc = view.root.children[1] as Group;
  const ribbon = arc.children[0] as Mesh;
  const points = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 1, z: -2 },
    { x: 1, y: 1, z: -3 },
  ];
  bus.emit('weapon_arc', { points });
  view.advance(1);
  view.render(null, { x: 0.1, y: 0, z: 0 });
  expect(arc.visible).toBe(true);
  expect(arc.children.filter((child) => child.visible)).toHaveLength(6);
  const buffer = ribbon.geometry.getAttribute('position');
  expect((buffer.getX(0) + buffer.getX(1)) / 2).toBeCloseTo(0.1);
  expect((arc.children[3] as Sprite).position.x).toBeCloseTo(0.1);
  expect(ribbon.geometry.drawRange.count).toBe(6 * 2 * tuning.vfx.arcSegments);
  view.advance(tuning.vfx.arcLifeS / 2);
  expect((ribbon.material as MeshBasicMaterial).opacity).toBeCloseTo(0.5);
  view.advance(tuning.vfx.arcLifeS / 2);
  expect(arc.visible).toBe(false);
  bus.emit('weapon_arc', { points });
  expect(ribbon.geometry.getAttribute('position')).toBe(buffer);
});

it('ignoruje niepoprawny czas klatki i ogranicza długi przestój', () => {
  const renderer = make();
  const start = renderer.flicker;
  renderer.advance(Number.NaN);
  renderer.advance(-1);
  renderer.advance(0);
  expect(renderer.flicker).toBe(start);
  const capped = make();
  capped.advance(5);
  const step = make();
  step.advance(0.1);
  expect(capped.flicker).toBeCloseTo(step.flicker, 10);
});

it('tylko biały rdzeń zapisuje głębię; cyan i poświaty są przezroczyste', () => {
  const renderer = make();
  const main = renderer.root.children[0] as Mesh;
  const [core, ...glows] = main.children as Mesh[];
  const mainMaterial = main.material as MeshBasicMaterial;
  expect(mainMaterial.transparent).toBe(true);
  expect(mainMaterial.depthWrite).toBe(false);
  expect((core!.material as MeshBasicMaterial).depthWrite).toBe(true);
  expect(core!.scale.x).toBeLessThan(1);
  for (const glow of glows)
    expect((glow.material as MeshBasicMaterial).depthWrite).toBe(false);
});
