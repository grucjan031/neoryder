import { describe, expect, it } from 'vitest';
import { validateLayout } from '../../src/world/roomSchema';
import { roomDefinitions } from '../../src/world/rooms';
import { levelDefinitions } from '../../src/world/levels';

const EPS = 1e-4;
type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
type Block = {
  size: { x: number; y: number; z: number };
  position: { x: number; y: number; z: number };
  rotation?: { x?: number; y?: number; z?: number };
};
type Layout = {
  playerSpawn: { x: number; y: number; z: number };
  blocks: Block[];
  spawnPoints: { x: number; y?: number; z: number }[];
};

function footprint(block: Block): Rect {
  const yaw = block.rotation?.y ?? 0;
  const quarter =
    !block.rotation?.x && !block.rotation?.z && Math.abs(Math.cos(yaw)) < 1e-5;
  const w = quarter ? block.size.z : block.size.x;
  const d = quarter ? block.size.x : block.size.z;
  return {
    minX: block.position.x - w / 2,
    maxX: block.position.x + w / 2,
    minZ: block.position.z - d / 2,
    maxZ: block.position.z + d / 2,
  };
}
const contains = (r: Rect, x: number, z: number) =>
  x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

// Referencja: dawna implementacja (liniowe skany, klucze tekstowe) dla punktów na poziomie gruntu.
function supportedCell(floors: Rect[], x: number, z: number): boolean {
  if (floors.some((r) => contains(r, x, z) && contains(r, x + 1, z + 1)))
    return true;
  const tiles = floors.filter(
    (r) => r.minX < x + 1 && r.maxX > x && r.minZ < z + 1 && r.maxZ > z,
  );
  if (!tiles.length) return false;
  const cuts = [
    x,
    x + 1,
    ...tiles.flatMap((r) => [Math.max(x, r.minX), Math.min(x + 1, r.maxX)]),
  ].sort((a, b) => a - b);
  tiles.sort((a, b) => a.minZ - b.minZ);
  for (let i = 1; i < cuts.length; i++) {
    const left = cuts[i - 1]!,
      right = cuts[i]!;
    if (right - left <= EPS) continue;
    let end = z;
    for (const r of tiles) {
      if (r.minX > left || r.maxX < right) continue;
      if (r.minZ > end + EPS) break;
      end = Math.max(end, r.maxZ);
    }
    if (end < z + 1 - EPS) return false;
  }
  return true;
}

function reference(layout: Layout): string[] {
  const g = layout.playerSpawn.y;
  const floors = layout.blocks
    .filter((b) => Math.abs(b.position.y + b.size.y / 2 - g) <= EPS)
    .map(footprint);
  const obstacles = layout.blocks
    .filter(
      (b) =>
        b.position.y - b.size.y / 2 <= g + EPS &&
        b.position.y + b.size.y / 2 > g + EPS,
    )
    .map(footprint);
  const out: string[] = [];
  const points = [layout.playerSpawn, ...layout.spawnPoints];
  const valid = points.map((p, i) => {
    const path = i === 0 ? 'playerSpawn' : `spawnPoints.${i - 1}`;
    if (!floors.some((f) => contains(f, p.x, p.z))) {
      out.push(`${path}|Punkt poza granicami podłogi pokoju.`);
      return false;
    }
    if (obstacles.some((b) => contains(b, p.x, p.z))) {
      out.push(`${path}|Punkt spawnu znajduje się w bloku.`);
      return false;
    }
    return true;
  });
  if (!valid[0]) return out;
  const walkable = (x: number, z: number) =>
    supportedCell(floors, x, z) &&
    !obstacles.some(
      (b) => b.minX < x + 1 && b.maxX > x && b.minZ < z + 1 && b.maxZ > z,
    );
  const key = (x: number, z: number) => `${x},${z}`;
  const sx = Math.floor(layout.playerSpawn.x);
  const sz = Math.floor(layout.playerSpawn.z);
  if (!walkable(sx, sz)) {
    out.push('playerSpawn|playerSpawn nie ma wolnej komórki siatki 1 m.');
    return out;
  }
  const seen = new Set([key(sx, sz)]);
  const queue = [{ x: sx, z: sz }];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    for (const n of [
      { x: p.x - 1, z: p.z },
      { x: p.x + 1, z: p.z },
      { x: p.x, z: p.z - 1 },
      { x: p.x, z: p.z + 1 },
    ]) {
      if (seen.has(key(n.x, n.z)) || !walkable(n.x, n.z)) continue;
      seen.add(key(n.x, n.z));
      queue.push(n);
    }
  }
  layout.spawnPoints.forEach((p, i) => {
    if (valid[i + 1] && !seen.has(key(Math.floor(p.x), Math.floor(p.z))))
      out.push(
        `spawnPoints.${i}|Punkt spawnu nieosiągalny od playerSpawn na siatce 1 m.`,
      );
  });
  return out;
}

function actual(layout: Layout): string[] {
  const out: string[] = [];
  validateLayout(
    layout as Parameters<typeof validateLayout>[0],
    {
      addIssue: (i: { path?: PropertyKey[]; message?: string }) =>
        out.push(`${(i.path ?? []).join('.')}|${i.message}`),
    } as unknown as Parameters<typeof validateLayout>[1],
  );
  return out;
}

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

const box = (
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
): Block => ({ position: { x, y, z }, size: { x: sx, y: sy, z: sz } });

describe('walidacja przechodności układu (siatka 1 m, kubełki)', () => {
  it('wykrywa nieosiągalny spawn za cienką ścianą i spawn w bloku', () => {
    const layout: Layout = {
      playerSpawn: { x: 2.5, y: 0, z: 2.5 },
      blocks: [box(5, -0.5, 5, 10, 1, 10), box(5, 1, 5.5, 0.1, 2, 10)],
      spawnPoints: [
        { x: 7.5, y: 0, z: 2.5 },
        { x: 3.5, y: 0, z: 2.5 },
        { x: 5.5, y: 0, z: 5.5 },
      ],
    };
    const issues = actual(layout);
    expect(issues).toContain(
      'spawnPoints.0|Punkt spawnu nieosiągalny od playerSpawn na siatce 1 m.',
    );
    expect(issues.some((i) => i.startsWith('spawnPoints.1'))).toBe(false);
    expect(issues).toEqual(reference(layout));
  });

  it('zamknięty playerSpawn zgłasza brak wolnej komórki', () => {
    const layout: Layout = {
      playerSpawn: { x: 0.1, y: 0, z: 0.1 },
      blocks: [box(0.5, -0.5, 0.5, 1, 1, 1), box(0.5, 1, 0.5, 0.2, 2, 0.2)],
      spawnPoints: [],
    };
    expect(actual(layout)).toEqual([
      'playerSpawn|playerSpawn nie ma wolnej komórki siatki 1 m.',
    ]);
    expect(actual(layout)).toEqual(reference(layout));
  });

  it('daje te same zgłoszenia co referencja na wszystkich pokojach i mapach', () => {
    const rng = lcg(1234);
    const sources: [string, Layout][] = [
      ...[...roomDefinitions].map(([id, r]) => [id, r] as [string, Layout]),
      ...[...levelDefinitions].map(([id, l]) => [id, l] as [string, Layout]),
    ];
    expect(sources.length).toBeGreaterThan(60);
    let issuesSeen = 0;
    for (const [id, source] of sources) {
      const rects = source.blocks.map(footprint);
      const minX = Math.min(...rects.map((r) => r.minX));
      const maxX = Math.max(...rects.map((r) => r.maxX));
      const minZ = Math.min(...rects.map((r) => r.minZ));
      const maxZ = Math.max(...rects.map((r) => r.maxZ));
      const random = Array.from({ length: 150 }, () => ({
        x: minX + rng() * (maxX - minX),
        y: source.playerSpawn.y,
        z: minZ + rng() * (maxZ - minZ),
      }));
      const layout: Layout = {
        playerSpawn: source.playerSpawn,
        blocks: source.blocks,
        spawnPoints: [
          ...source.spawnPoints.filter(
            (p) =>
              p.y === undefined || Math.abs(p.y - source.playerSpawn.y) <= EPS,
          ),
          ...random,
        ],
      };
      const got = actual(layout).filter(
        (i) => !i.includes('Zagrożenie') && !i.includes('zagrożeniu'),
      );
      issuesSeen += got.length;
      expect(got, id).toEqual(reference(layout));
    }
    expect(issuesSeen).toBeGreaterThan(0);
  });
});
