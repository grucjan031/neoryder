import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const tool = '../../tools/review/modelAudit.mjs';
const { chunks, inspectModel } = await import(tool);
const model = readFileSync('public/assets/models/city/city_car.glb');
it('mierzy GLB w układzie świata z pivotem modelu', () => {
  const r = inspectModel(model, 'city_car');
  expect(r.dimensions[0]).toBeCloseTo(4.42, 2);
  expect(r.triangles).toBeGreaterThan(0);
  expect(r.findings).not.toContainEqual(
    expect.objectContaining({ rule: 'pivot' }),
  );
});
it('wykrywa transformację korzenia, pusty liść, teksturę bez UV i materiał zarezerwowany', () => {
  const { doc, bin } = chunks(model);
  doc.nodes.push(
    { translation: [0, 9, 0], children: doc.scenes[0].nodes },
    { name: 'pusty' },
  );
  doc.scenes[0].nodes = [doc.nodes.length - 2, doc.nodes.length - 1];
  const prim = doc.meshes[0].primitives[0];
  delete prim.attributes.TEXCOORD_0;
  doc.materials[prim.material].pbrMetallicRoughness = {
    baseColorTexture: { index: 0 },
    baseColorFactor: [1, 0, 0, 1],
  };
  const text = Buffer.from(JSON.stringify(doc)),
    length = Math.ceil(text.length / 4) * 4;
  const file = Buffer.alloc(28 + length + bin.length, 32);
  model.copy(file, 0, 0, 20);
  file.writeUInt32LE(file.length, 8);
  file.writeUInt32LE(length, 12);
  text.copy(file, 20);
  file.writeUInt32LE(bin.length, 20 + length);
  file.writeUInt32LE(0x004e4942, 24 + length);
  bin.copy(file, 28 + length);
  const result = inspectModel(file, 'city_car');
  expect(result.findings.map((f: { rule: string }) => f.rule)).toEqual(
    expect.arrayContaining([
      'emptyNode',
      'missingUV',
      'forbiddenColor',
      'pivot',
    ]),
  );
});
