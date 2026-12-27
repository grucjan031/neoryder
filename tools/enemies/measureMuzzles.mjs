import { readFile, readdir, writeFile } from 'node:fs/promises';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createServer } from 'vite';

const modelDir = new URL('../../public/assets/models/', import.meta.url);
const enemyDir = new URL('../../src/data/enemies/', import.meta.url);
const aimClips = { rifle: 'Rifle_Aim_Loop', pistols: 'Pistols_Aim_Loop' };
const minCoverHeightM = 1.36;
const maxForwardM = 0.95;
const alternateOrigins = new Set([
  'mortarman', // Pocisk startuje przy rurze na plecach, a węzeł jest na dalmierzu.
  'minelayer', // Mina trafia na podłoże względem stóp, a węzeł jest na rekwizycie w dłoni.
]);

// Warunki utworzenia CoverUser w konstruktorze Gunner.
function usesCoverMap(d, { capsuleRadiusM, wallGapM }) {
  if (
    d.kind !== 'gunner' ||
    d.stationary ||
    d.barrier ||
    d.hop ||
    d.drive ||
    d.net ||
    d.mark ||
    d.decoy
  )
    return false;
  const { moveRadius, radius, controllerOffset } = d.body;
  return (
    (moveRadius ?? radius) <= capsuleRadiusM ||
    (!!d.grenade && radius + controllerOffset < capsuleRadiusM + wallGapM)
  );
}

async function writeMuzzle(file, source, point) {
  // Edytuj wyłącznie pole najwyższego poziomu, z zachowaniem reszty pliku.
  const matches = [...source.matchAll(/^( {2}"muzzle"\s*:\s*)\{[^{}]*\}/gm)];
  if (matches.length !== 1)
    throw new Error(
      `Oczekiwano jednego głównego pola muzzle w ${file.pathname}`,
    );
  const [field, prefix] = matches[0];
  const eol = field.includes('\r\n') ? '\r\n' : '\n';
  const replacement =
    prefix + JSON.stringify(point, null, 2).replaceAll('\n', `${eol}  `);
  await writeFile(
    file,
    source.replace(field, () => replacement),
  );
}

async function loadModel(name) {
  const file = await readFile(new URL(`${name}.glb`, modelDir));
  return new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  );
}

async function measureModel(name, clip) {
  const { scene } = await loadModel(name);
  const muzzle = scene.getObjectByName('hand_R')?.getObjectByName('muzzle');
  if (!muzzle) throw new Error(`Brak węzła muzzle w modelu ${name}`);

  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  mixer.setTime(0);
  // Modele są eksportowane w układzie wroga: +Z do przodu, podłoga na Y=0.
  scene.updateMatrixWorld(true);
  return muzzle.getWorldPosition(new Vector3());
}

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
});

try {
  const { motionSet } = await vite.ssrLoadModule(
    '/src/enemies/animation/motionSet.ts',
  );
  const { tuning } = await vite.ssrLoadModule('/src/core/tuning.ts');
  const { animations } = await loadModel('enemy_motions');

  const modelPoints = new Map();
  const rows = [];
  const write = process.argv.includes('--write');
  const round = (value) => Math.round(value * 100) / 100;
  for (const filename of (await readdir(enemyDir)).sort()) {
    if (!filename.endsWith('.json')) continue;
    const file = new URL(filename, enemyDir);
    const source = await readFile(file, 'utf8');
    const definition = JSON.parse(source);
    const aimClipName = aimClips[motionSet(definition)];
    if (definition.boss || definition.kind === 'boss' || !aimClipName) continue;
    const clip = animations.find((animation) => animation.name === aimClipName);
    if (!clip) throw new Error(`Brak klipu ${aimClipName}`);
    const { id, model, modelScale = 1, muzzle: data } = definition;
    if (!data) throw new Error(`Brak pola muzzle dla ${id}`);
    if (!modelPoints.has(model))
      modelPoints.set(model, await measureModel(model, clip));
    const { x, y, z } = modelPoints
      .get(model)
      .clone()
      .multiplyScalar(modelScale);
    const measured = { x, y, z };
    const cover = usesCoverMap(definition, tuning.enemies.cover.map);
    let active = data;
    if (write && !alternateOrigins.has(id)) {
      active = {
        x: round(x),
        y: round(cover ? Math.max(y, minCoverHeightM) : y),
        z: round(Math.min(z, maxForwardM)),
      };
      if (active.x !== data.x || active.y !== data.y || active.z !== data.z)
        await writeMuzzle(file, source, active);
    }
    rows.push({ id, model, data: active, measured, cover });
  }
  if (rows.length === 0) throw new Error('Brak definicji w zestawie rifle');

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(rows));
  } else {
    const point = ({ x, y, z }) =>
      [x, y, z].map((value) => value.toFixed(3)).join(', ');
    console.table(
      rows.map(({ id, model, data, measured }) => ({
        wróg: id,
        model,
        'dane XYZ [m]': point(data),
        'model XYZ [m]': point(measured),
        'model − dane XYZ [m]': point({
          x: measured.x - data.x,
          y: measured.y - data.y,
          z: measured.z - data.z,
        }),
      })),
    );
  }
} finally {
  await vite.close();
}
