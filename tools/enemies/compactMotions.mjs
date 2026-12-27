// Odchudza GLB z samymi ruchami po eksporcie z Blendera: usuwa klucze, które interpolacja i tak odtworzy,
// i zapisuje obroty jako 16-bitowe liczby całkowite. Użycie: node tools/enemies/compactMotions.mjs <we.glb> <wy.glb>
import { readFileSync, writeFileSync } from 'node:fs';

const MAX_ROTATION_RAD = (0.12 * Math.PI) / 180;
const MAX_MOVE_M = 0.0003;
const [source, target] = process.argv.slice(2);
if (!source || !target)
  throw new Error('Podaj plik wejściowy i wyjściowy GLB.');

const glb = readFileSync(source);
const jsonLength = glb.readUInt32LE(12);
const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString());
const binStart = 28 + jsonLength;
const floats = (index) => {
  const accessor = json.accessors[index];
  const view = json.bufferViews[accessor.bufferView];
  if (accessor.componentType !== 5126 || view.byteStride)
    throw new Error('Oczekiwano zwartych liczb zmiennoprzecinkowych.');
  const start = binStart + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const count = accessor.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[accessor.type];
  return Float32Array.from({ length: count }, (_, i) =>
    glb.readFloatLE(start + i * 4),
  );
};

const slerp = (a, b, t) => {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = dot < 0 ? -1 : 1;
  dot = Math.min(1, dot * sign);
  const angle = Math.acos(dot);
  const s = Math.sin(angle);
  const p = s < 1e-5 ? 1 - t : Math.sin((1 - t) * angle) / s;
  const q = (s < 1e-5 ? t : Math.sin(t * angle) / s) * sign;
  return a.map((x, i) => x * p + b[i] * q);
};
const errorOf = {
  rotation: (a, b) =>
    2 *
    Math.acos(
      Math.min(1, Math.abs(a.reduce((sum, x, i) => sum + x * b[i], 0))),
    ),
  translation: (a, b) => Math.hypot(...a.map((x, i) => x - b[i])),
};
const between = {
  rotation: slerp,
  translation: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
};

/** Zostawia tylko klucze potrzebne, żeby żadna pominięta próbka nie odeszła dalej niż `limit`. */
function reduce(times, values, path, limit) {
  const keep = new Set([0, times.length - 1]);
  const stack = [[0, times.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    let worst = limit;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const t = (times[i] - times[from]) / (times[to] - times[from]);
      const error = errorOf[path](
        between[path](values[from], values[to], t),
        values[i],
      );
      if (error > worst) [worst, at] = [error, i];
    }
    if (at < 0) continue;
    keep.add(at);
    stack.push([from, at], [at, to]);
  }
  const kept = [...keep].sort((a, b) => a - b);
  const still = kept.every(
    (i) => errorOf[path](values[0], values[i]) <= limit / 4,
  );
  return still ? [0] : kept;
}

// Trzy ciągłe bloki zamiast osobnego widoku na każdy kanał: sam opis JSON maleje kilkukrotnie.
const blocks = { time: [], move: [], turn: [] };
const lengths = { time: 0, move: 0, turn: 0 };
const accessors = [];
const shared = new Map();
function store(block, bytes, accessor) {
  const key = `${accessor.type}${accessor.componentType}${bytes.toString('base64')}`;
  if (shared.has(key)) return shared.get(key);
  accessors.push({
    ...accessor,
    bufferView: Object.keys(blocks).indexOf(block),
    byteOffset: lengths[block],
  });
  blocks[block].push(bytes);
  lengths[block] += bytes.length;
  shared.set(key, accessors.length - 1);
  return accessors.length - 1;
}

let before = 0;
let after = 0;
const animations = json.animations.map((clip) => {
  const samplers = [];
  const channels = clip.channels.map((channel) => {
    const { path, node } = channel.target;
    const sampler = clip.samplers[channel.sampler];
    if (!errorOf[path]) throw new Error(`Nieobsługiwany kanał: ${path}`);
    const size = path === 'rotation' ? 4 : 3;
    const times = floats(sampler.input);
    const flat = floats(sampler.output);
    const values = Array.from(times, (_, i) => [
      ...flat.subarray(i * size, (i + 1) * size),
    ]);
    const kept = reduce(
      times,
      values,
      path,
      path === 'rotation' ? MAX_ROTATION_RAD : MAX_MOVE_M,
    );
    // Blender zapisuje nieruchome kanały jako STEP; po redukcji i tak zostaje w nich jeden klucz.
    if ((sampler.interpolation ?? 'LINEAR') !== 'LINEAR' && kept.length > 1)
      throw new Error(`Skokowy ruch w ${clip.name}: ${path}`);
    before += times.length;
    after += kept.length;
    const input = Buffer.from(Float32Array.from(kept, (i) => times[i]).buffer);
    const output =
      path === 'rotation'
        ? Buffer.from(
            Int16Array.from(
              kept.flatMap((i) => values[i].map((x) => Math.round(x * 32767))),
            ).buffer,
          )
        : Buffer.from(Float32Array.from(kept.flatMap((i) => values[i])).buffer);
    samplers.push({
      input: store('time', input, {
        componentType: 5126,
        count: kept.length,
        type: 'SCALAR',
        min: [Math.fround(times[kept[0]])],
        max: [Math.fround(times[kept.at(-1)])],
      }),
      output: store(
        path === 'rotation' ? 'turn' : 'move',
        output,
        path === 'rotation'
          ? {
              componentType: 5122,
              normalized: true,
              count: kept.length,
              type: 'VEC4',
            }
          : { componentType: 5126, count: kept.length, type: 'VEC3' },
      ),
    });
    return { sampler: samplers.length - 1, target: { node, path } };
  });
  return { name: clip.name, channels, samplers };
});

let offset = 0;
const bufferViews = Object.keys(blocks).map((block) => {
  const view = { buffer: 0, byteOffset: offset, byteLength: lengths[block] };
  offset += lengths[block];
  return view;
});
const pad = (bytes, fill) =>
  Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4, fill)]);
const head = pad(
  Buffer.from(
    JSON.stringify({
      asset: json.asset,
      scene: json.scene ?? 0,
      scenes: json.scenes,
      nodes: json.nodes,
      animations,
      accessors,
      bufferViews,
      buffers: [{ byteLength: offset }],
    }),
  ),
  0x20,
);
const body = pad(Buffer.concat(Object.values(blocks).flat()), 0);
const chunk = (type, bytes) => {
  const header = Buffer.alloc(8);
  header.writeUInt32LE(bytes.length, 0);
  header.write(type, 4, 'latin1');
  return Buffer.concat([header, bytes]);
};
const header = Buffer.alloc(12);
header.write('glTF', 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + head.length + body.length, 8);
writeFileSync(
  target,
  Buffer.concat([header, chunk('JSON', head), chunk('BIN\0', body)]),
);
console.log(
  `${target}: ${Math.round((28 + head.length + body.length) / 1024)} KiB, klipy ${animations.length}, klucze ${before} → ${after}`,
);
