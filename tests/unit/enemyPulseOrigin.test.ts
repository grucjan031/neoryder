import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Gltf {
  nodes: { name?: string; mesh?: number }[];
  meshes: { primitives: { attributes: { POSITION: number } }[] }[];
  accessors: { min?: number[]; max?: number[] }[];
}

const DIR = 'public/assets/models/';

function readGltf(file: string): Gltf {
  const data = readFileSync(DIR + file);
  return JSON.parse(
    data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'),
  ) as Gltf;
}

/** Kane i Bliźniaczka mają wizjer zaczepiony przy kości głowy (ok. 0,2 m od środka). */
const MAX_OFFSET_M = 0.25;

describe('części pulsujące w zapowiedzi ataku', () => {
  // EnemyView skaluje te węzły wokół ich początku: gdy początek leży w stopach, wizjer odlatuje w górę.
  it.each(readdirSync(DIR).filter((f) => /^enemy_.*\.glb$/.test(f)))(
    '%s: początek węzła leży w obrębie części',
    (file) => {
      const gltf = readGltf(file);
      for (const node of gltf.nodes) {
        if (!['visor', 'chest_core'].includes(node.name ?? '')) continue;
        if (node.mesh === undefined) continue;
        const { min, max } =
          gltf.accessors[
            gltf.meshes[node.mesh]!.primitives[0]!.attributes.POSITION
          ]!;
        const offset = Math.hypot(
          ...min!.map((v, axis) => (v + max![axis]!) / 2),
        );
        expect(offset, node.name).toBeLessThan(MAX_OFFSET_M);
      }
    },
  );
});
