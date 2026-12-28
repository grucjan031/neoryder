import { createServer } from 'vite';
import { format } from 'prettier';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { AnimationMixer, Box3, Vector3, LoopOnce } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
});
try {
  const { kipJoints } = await vite.ssrLoadModule('/src/enemies/enemyView.ts');
  const { knockdownPose, knockdownTiming } = await vite.ssrLoadModule(
    '/src/enemies/enemyKnockdown.ts',
  );
  const { tuning } = await vite.ssrLoadModule('/src/core/tuning.ts');
  const root = 'public/assets/models';
  const output = 'src/data/hitboxes';
  await mkdir(output, { recursive: true });
  const zones = ['head', 'chest', 'pelvis', 'armL', 'armR', 'legL', 'legR'];
  const excluded = new Set([
    'enemy_animations.glb',
    'enemy_motions.glb',
    'enemy_projectile.glb',
    'enemy_drone.glb',
    'enemy_hacker.glb',
    'enemy_crawler.glb',
    'enemy_scrap_mech.glb',
    'enemy_turret.glb',
    'enemy_turret_rover.glb',
    'enemy_laser_rover.glb',
    'enemy_goliat.glb',
  ]);
  // `node tools/hitboxes/bake.mjs 0/4` liczy co czwarty model: cztery procesy naraz skracają wypiek.
  // `node tools/hitboxes/bake.mjs enemy_chimera` wypieka jeden model.
  const only = process.argv[2]?.startsWith('enemy_') ? process.argv[2] : null;
  const motionsOnly = process.argv[2] === '--motions-only';
  const [shard, shards] = (
    motionsOnly || only ? '0/1' : (process.argv[2] ?? '0/1')
  )
    .split('/')
    .map(Number);
  const round = (v) => Math.round(v * 10000) / 10000;
  const files = motionsOnly
    ? []
    : (await readdir(root))
        .filter(
          (f) =>
            f.startsWith('enemy_') && f.endsWith('.glb') && !excluded.has(f),
        )
        .filter((_, i) => i % shards === shard)
        .filter((f) => !only || f === only + '.glb');
  const load = async (file) => {
    const b = await readFile(root + '/' + file);
    return new GLTFLoader().parseAsync(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
      '',
    );
  };
  /** Obwiednia wierzchołków skór trzymanych głównie przez kość `bone`. */
  function skinnedTo(scene, bone, bounds) {
    const vertex = new Vector3();
    scene.traverse((skin) => {
      if (!skin.isSkinnedMesh) return;
      const index = skin.skeleton.bones.indexOf(bone);
      const { skinIndex, skinWeight } = skin.geometry.attributes;
      if (index < 0) return;
      for (let i = 0; i < skinIndex.count; i++)
        for (let j = 0; j < 4; j++)
          if (
            skinIndex.getComponent(i, j) === index &&
            skinWeight.getComponent(i, j) > 0.5
          ) {
            bounds.expandByPoint(
              skin.localToWorld(skin.getVertexPosition(i, vertex)),
            );
            break;
          }
    });
    return bounds;
  }
  /**
   * Środek czaszki manekina w układzie kości głowy, wspólny dla wszystkich strojów. Grzebienie, rogi
   * i dzwony wiszą na tej samej kości, ale gracz celuje w twarz, więc nie mogą przesuwać strefy.
   */
  const skull = await (async () => {
    const { scene } = await load('enemy_trooper.glb');
    scene.updateMatrixWorld(true);
    const bone = scene.getObjectByName('DEF-head');
    const bounds = skinnedTo(scene, bone, new Box3());
    return bone.worldToLocal(bounds.getCenter(new Vector3()));
  })();
  if (shard === 0 && !only) files.push('enemy_motions.glb');
  for (const file of files) {
    const shared = file === 'enemy_motions.glb';
    const source = await load(file);
    const { animations } = source;
    const scene = shared
      ? (await load('enemy_trooper.glb')).scene
      : source.scene;
    const joints = shared ? [] : kipJoints(scene);
    const mixer = new AnimationMixer(scene);
    const find = (...names) =>
      names.map((name) => scene.getObjectByName(name)).find(Boolean);
    function point(...names) {
      const node = find(...names);
      if (!node) throw Error(file + ': brak ' + names.join('/'));
      return node.getWorldPosition(new Vector3());
    }
    function frame() {
      scene.updateMatrixWorld(true);
      const headNode = find('DEF-head', 'head');
      const head = scene.getObjectByName('armored_body')
        ? headNode.localToWorld(skull.clone())
        : skinnedTo(
            scene,
            headNode,
            new Box3().setFromObject(headNode, true),
          ).getCenter(new Vector3());
      const hips = point('DEF-hips', 'pelvis');
      const torso = point('DEF-spine003', 'torso');
      const segments = [
        [head, head],
        [torso, point('DEF-neck', 'head')],
        [hips, torso],
      ];
      for (const side of ['L', 'R'])
        segments.push([
          point('DEF-upper_arm' + side, 'upper_arm' + side, 'upper' + side),
          point('DEF-hand' + side, 'hand' + side, 'claw' + side),
        ]);
      for (const side of ['L', 'R'])
        segments.push([
          point('DEF-thigh' + side, 'thigh' + side),
          point('DEF-foot' + side, 'foot' + side),
        ]);
      return segments.flatMap(([a, b]) =>
        [...a.toArray(), ...b.toArray()].map(round),
      );
    }
    const clips = {};
    for (const clip of animations) {
      const action = mixer.clipAction(clip);
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.reset().play();
      const frames = [];
      for (let i = 0; i <= Math.ceil(clip.duration * 30); i++) {
        mixer.setTime(Math.min(clip.duration, i / 30));
        frames.push(frame());
      }
      clips[clip.name] = { duration: clip.duration, frames };
      mixer.stopAllAction();
    }
    if (joints.length) {
      const duration = tuning.enemies.knockdownStunS,
        t = tuning.vfx.enemyKnockdown;
      const timing = knockdownTiming(duration, t);
      const idle =
        animations.find((a) => a.name === 'Pistol_Idle_Loop') ??
        animations.find((a) => a.name === 'Idle_Loop');
      const fighting = animations.find((a) => a.name === 'Sword_Idle') ?? idle;
      const frames = [];
      for (let i = 0; i <= Math.ceil(duration * 30); i++) {
        const time = Math.min(duration, i / 30);
        const clip = time >= timing.landAtS ? fighting : idle;
        if (clip) {
          mixer.clipAction(clip).play();
          mixer.setTime(time);
        }
        const pose = knockdownPose(time, duration, t);
        for (const joint of joints) joint.apply(pose);
        frames.push(frame());
        for (const joint of joints) joint.restore();
        mixer.stopAllAction();
      }
      clips.Knockdown = { duration, frames };
    }
    const data = JSON.stringify({ zones, hz: 30, clips });
    await writeFile(
      output + '/' + file.replace('.glb', '.json'),
      shared ? await format(data, { parser: 'json' }) : data + '\n',
    );
    console.log(file, Object.keys(clips).length);
  }
} finally {
  await vite.close();
}
