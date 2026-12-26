import { BoxGeometry, Group, Mesh, Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  WeaponTrail,
  weaponEdge,
} from '../../src/enemies/animation/weaponTrail';

const tune = { lifeS: 0.1, opacity: 0.85, innerFrac: 0.35 };
const LENGTH = 0.6;

function setup() {
  const root = new Group();
  const hand = new Object3D();
  const baton = new Mesh(new BoxGeometry(0.08, 0.08, LENGTH));
  baton.position.z = LENGTH / 2;
  hand.add(baton);
  root.add(hand);
  const edge = weaponEdge(hand)!;
  const trail = new WeaponTrail(root, edge, () => tune);
  return { root, hand, edge, trail };
}
const vertex = (trail: WeaponTrail, i: number) => {
  trail.mesh.updateWorldMatrix(true, false);
  return new Vector3()
    .fromBufferAttribute(trail.mesh.geometry.attributes.position as never, i)
    .applyMatrix4(trail.mesh.matrixWorld);
};
const drawn = (trail: WeaponTrail) => trail.mesh.geometry.drawRange.count;

describe('smuga za bronią wroga', () => {
  it('mierzy broń z siatek i pomija pustą albo prawie pustą dłoń', () => {
    const { edge } = setup();
    expect(edge.lengthM).toBeCloseTo(LENGTH, 5);
    expect(weaponEdge(undefined)).toBeNull();
    expect(weaponEdge(new Object3D())).toBeNull();
    const fist = new Object3D();
    fist.add(new Mesh(new BoxGeometry(0.1, 0.1, 0.2)));
    expect(weaponEdge(fist)).toBeNull();
  });

  it('przy 40° na klatkę trzyma się łuku broni zamiast ciąć go na proste', () => {
    const { hand, trail } = setup();
    for (let i = 0; i < 6; i++) {
      hand.rotation.y = (i * 40 * Math.PI) / 180;
      trail.update(1 / 60, true);
    }
    expect(trail.mesh.visible).toBe(true);
    const rows = drawn(trail) / 6 + 1;
    expect(rows).toBeGreaterThan(20);
    let worst = 0;
    // Skrajne odcinki nie mają sąsiada po obu stronach, więc sprawdzamy środek wstęgi.
    for (let row = 5; row < rows - 5; row++) {
      const p = vertex(trail, row * 2 + 1);
      expect(p.y).toBeCloseTo(0, 5);
      worst = Math.max(worst, Math.abs(p.length() - LENGTH));
    }
    expect(worst).toBeLessThan(0.02);
  });

  it('gaśnie po ciosie, znika całkiem i nie rysuje nic w spoczynku', () => {
    const { hand, trail } = setup();
    trail.update(1 / 60, false);
    expect(trail.mesh.visible).toBe(false);
    for (let i = 0; i < 4; i++) {
      hand.rotation.y = i * 0.5;
      trail.update(1 / 60, true);
    }
    const alpha = () => trail.mesh.geometry.attributes.color!.getW(1);
    const fresh = alpha();
    trail.update(1 / 60, false);
    expect(trail.mesh.visible).toBe(true);
    expect(alpha()).toBeLessThan(fresh);
    for (let i = 0; i < 8; i++) trail.update(1 / 60, false);
    expect(trail.mesh.visible).toBe(false);
  });

  it('zostaje w świecie, gdy wróg robi wypad', () => {
    const { root, hand, trail } = setup();
    trail.update(1 / 60, true);
    hand.rotation.y = 0.6;
    root.position.set(0, 0, 0.3);
    trail.update(1 / 60, true);
    const rows = drawn(trail) / 6 + 1;
    const oldest = vertex(trail, (rows - 1) * 2 + 1);
    expect(oldest.x).toBeCloseTo(0, 5);
    expect(oldest.z).toBeCloseTo(LENGTH, 5);
  });

  it('nie traci próbek ani liczb przy bardzo szybkim odświeżaniu', () => {
    const { hand, trail } = setup();
    for (let i = 0; i < 60; i++) {
      hand.rotation.y = i * 0.05;
      trail.update(1 / 240, true);
    }
    const { array } = trail.mesh.geometry.attributes.position!;
    expect([...array].every(Number.isFinite)).toBe(true);
    expect(drawn(trail) / 6).toBeLessThanOrEqual(75);
  });
});
