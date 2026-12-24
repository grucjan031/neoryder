import { createServer } from 'vite';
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
    'enemy_projectile.glb',
    'enemy_drone.glb',
    'enemy_hacker.glb',
    'enemy_crawler.glb',
    'enemy_scrap_mech.glb',
    'enemy_turret.glb',
    'enemy_turret_rover.glb',
    'enemy_laser_rover.glb',
  ]);
  const round = (v) => Math.round(v * 10000) / 10000;
  for (const file of (await readdir(root)).filter(
    (f) => f.startsWith('enemy_') && f.endsWith('.glb') && !excluded.has(f),
  )) {
    const b = await readFile(root + '/' + file);
    const { scene, animations } = await new GLTFLoader().parseAsync(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
      '',
    );
    const joints = kipJoints(scene);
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
      const headBounds = new Box3().setFromObject(headNode, true);
      {
        scene.traverse((skin) => {
          if (!skin.isSkinnedMesh) return;
          const bone = skin.skeleton.bones.indexOf(headNode);
          if (bone < 0) return;
          const { skinIndex, skinWeight } = skin.geometry.attributes;
          const vertex = new Vector3();
          for (let i = 0; i < skinIndex.count; i++) {
            for (let j = 0; j < 4; j++)
              if (
                skinIndex.getComponent(i, j) === bone &&
                skinWeight.getComponent(i, j) > 0.5
              ) {
                headBounds.expandByPoint(
                  skin.localToWorld(skin.getVertexPosition(i, vertex)),
                );
                break;
              }
          }
        });
      }
      const head = headBounds.isEmpty()
        ? headNode.getWorldPosition(new Vector3())
        : headBounds.getCenter(new Vector3());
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
    await writeFile(
      output + '/' + file.replace('.glb', '.json'),
      JSON.stringify({ zones, hz: 30, clips }) + '\n',
    );
    console.log(file, Object.keys(clips).length);
  }
} finally {
  await vite.close();
}
