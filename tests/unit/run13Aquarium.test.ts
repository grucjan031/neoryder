import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import data from '../../src/data/rooms/run13.json';
import { habitatDecorations, aquariumAnimal } from '../../src/render/aquariumModels';
import { aquariumNoise } from '../../src/render/aquariumMotion';
import { aquariumsSchema } from '../../src/world/aquariumSchema';

const tanks = aquariumsSchema.parse(data.aquariums);
const volume = (p: { x: number; y: number; z: number }, size: typeof p) =>
  new Box3().setFromCenterAndSize(new Vector3().copy(p), new Vector3().copy(size));
const structures = data.blocks.map(b => volume(b.position, b.size));

it.each(tanks)('$id: każda dekoracja opiera się na piasku i zachowuje odstęp także przy maksymalnym wychyleniu', tank => {
  const water = volume(tank.position, tank.size);
  const walls = structures.filter(b => b.intersectsBox(water));
  const sandY = water.min.y + 0.08;
  const offset = new Vector3().copy(tank.position);
  let count = 0;
  for (const g of habitatDecorations(tank.seed, tank.habitatCount, tank.size,
    i => aquariumNoise(tank.seed, i), -Math.sign(tank.position.x))) {
    const position = g.getAttribute('position');
    const sway = g.getAttribute('aquariumSway');
    const bounds = new Box3();
    const v = new Vector3();
    for (let i = 0; i < position.count; i++) {
      const dx = Math.abs(sway.getX(i)), dz = dx * 0.65;
      v.fromBufferAttribute(position, i);
      bounds.expandByPoint(v.set(v.x - dx, v.y, v.z - dz));
      bounds.expandByPoint(v.set(v.x + 2 * dx, v.y, v.z + 2 * dz));
    }
    bounds.translate(offset);
    const label = tank.id + ' #' + count;
    expect(bounds.min.y, label).toBeCloseTo(sandY, 5);
    expect(water.containsBox(bounds.clone().expandByScalar(0.04)), label).toBe(true);
    const padded = bounds.clone().expandByScalar(0.04);
    expect(walls.some(b => b.intersectsBox(padded)), label).toBe(false);
    count++;
    g.dispose();
  }
  expect(count).toBe(tank.habitatCount);
});

it.each(tanks)('$id: obwiednie całych torów zwierząt mieszczą się między dnem a ścianami', tank => {
  const water = volume(tank.position, tank.size);
  const walls = structures.filter(b => b.intersectsBox(water));
  for (const shoal of tank.shoals) {
    const g = aquariumAnimal(shoal.species, shoal.color);
    const p = g.getAttribute('position');
    const v = new Vector3();
    let radius = 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // Rezerwa modelu na deformację płetw i czułków w AquariumView.
      radius = Math.max(radius, v.length() + 0.25);
    }
    g.dispose();
    const center = new Vector3().copy(tank.position).add(shoal.center);
    const span = new Vector3().copy(shoal.range).addScalar(radius * shoal.scale);
    const path = new Box3(center.clone().sub(span), center.clone().add(span));
    expect(water.containsBox(path), shoal.species).toBe(true);
    expect(walls.some(b => b.intersectsBox(path)), shoal.species).toBe(false);
    if (tank.substrate !== false) expect(path.min.y).toBeGreaterThan(water.min.y + 0.08);
  }
});
