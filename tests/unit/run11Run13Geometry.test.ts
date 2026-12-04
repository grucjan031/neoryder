import { Box3, Euler, Matrix4, Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { roomDefinitions } from '../../src/world/rooms';

describe.each(['run11', 'run13'])('%s', id => {
  const room = roomDefinitions.get(id)!;
  const shapes = room.blocks.map(b => {
    const r = b.rotation;
    const transform = new Matrix4().makeRotationFromEuler(new Euler(r?.x, r?.y, r?.z))
      .setPosition(new Vector3().copy(b.position));
    const half = new Vector3().copy(b.size).multiplyScalar(0.5);
    const box = new Box3(half.clone().negate(), half);
    return { b, box, world: box.clone().applyMatrix4(transform), inverse: transform.invert() };
  });

  it('pokrywa posadzkę bez dziur i podwójnych lic, także za progami', () => {
    const floors = shapes.filter(s => s.b.walkable && Math.abs(s.world.max.y) < 1e-6);
    const rooms = id === 'run11'
      ? [[-16, 18, 20, 40], [-4, 18, -40, 20]]
      : [[-16, 16, 12, 36], [-4, 4, -40, 12]];
    for (const door of room.doors) {
      const z = door.position.z;
      rooms.push([-2, 2, Math.min(z, z + Math.sign(z)), Math.max(z, z + Math.sign(z))]);
    }
    for (const [x0, x1, z0, z1] of rooms as [number, number, number, number][]) {
      const cuts = (axis: 'x' | 'z', lo: number, hi: number) =>
        [...new Set([lo, hi, ...floors.flatMap(s => [s.world.min[axis], s.world.max[axis]])
          .filter(v => v > lo && v < hi)])].sort((a,b) => a-b);
      const xs = cuts('x', x0, x1), zs = cuts('z', z0, z1);
      for (let i=1;i<xs.length;i++) for (let j=1;j<zs.length;j++) {
        if (xs[i]! - xs[i-1]! < 1e-6 || zs[j]! - zs[j-1]! < 1e-6) continue;
        const p = new Vector3((xs[i-1]! + xs[i]!)/2, -0.01, (zs[j-1]! + zs[j]!)/2);
        expect(floors.filter(s => s.world.containsPoint(p)).length, p.toArray().join(',')).toBe(1);
      }
    }
  });

  it('oddziela kapsuły posiłków od przeszkód i zasłania posiłki od obu punktów wejścia', () => {
    const {capsuleHeight, capsuleRadius} = tuning.player;
    const entry = room.doors.find(d => d.role === 'entry')!;
    const opaque = shapes.filter(s => !s.b.model && s.b.visible !== false && !(s.b.material ?? '').includes('glass'));
    for (const spawn of room.spawnPoints) {
      const label = JSON.stringify(spawn);
      for (const s of shapes) {
        if (s.world.max.y < 0.05 || s.world.min.y >= capsuleHeight) continue;
        const dx = Math.max(0, s.world.min.x - spawn.x, spawn.x - s.world.max.x);
        const dz = Math.max(0, s.world.min.z - spawn.z, spawn.z - s.world.max.z);
        expect(Math.hypot(dx,dz), label).toBeGreaterThanOrEqual(capsuleRadius);
      }
      for (const from of [room.playerSpawn, entry.position]) for (const dx of [-0.25, 0, 0.25]) {
        const eye = new Vector3(from.x, 1.65, from.z);
        const target = new Vector3(spawn.x + dx, 1.65, spawn.z);
        const ray = new Ray(eye, target.clone().sub(eye).normalize());
        expect(opaque.some(s => {
          const local = ray.clone().applyMatrix4(s.inverse);
          const hit = local.intersectBox(s.box, new Vector3());
          return hit && hit.distanceTo(local.origin) < eye.distanceTo(target);
        }), label).toBe(true);
      }
    }
  });
});
