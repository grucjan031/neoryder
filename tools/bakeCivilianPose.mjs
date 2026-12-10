import fs from 'node:fs/promises';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Próbki położenia przegubów w metrach, w układzie modelu (bez sceny i renderera).
const loader = new GLTFLoader();
async function readModel(name) {
  const bytes = await fs.readFile(
    new URL('../public/assets/models/' + name + '.glb', import.meta.url),
  );
  return loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
}
const { scene } = await readModel('npc_civilian');
const animations = [
  ...(await readModel('npc_anims')).animations,
  ...(await readModel('npc_reactions')).animations,
];
const bones = [
  'hips',
  'head',
  ...['L', 'R'].flatMap((side) =>
    ['upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot'].map(
      (name) => name + side,
    ),
  ),
];
const joints = bones.map((name) => {
  const bone = scene.getObjectByName('DEF-' + name);
  if (!bone) throw new Error('Brak kości ' + name);
  return bone;
});
const mixer = new AnimationMixer(scene);
const point = new Vector3();
const clips = {};
for (const name of [
  'Idle_Loop',
  'Idle_Talking_Loop',
  'Dance_Loop',
  'Jog_Fwd_Loop',
  'Crouch_Idle_Loop',
  'Hands_Up_Loop',
  'Cower_Loop',
  'Prone_Loop',
]) {
  const clip = animations.find((a) => a.name === name);
  const count = Math.round(clip.duration * 30); // źródłowy klatkaż GLB
  const action = mixer.clipAction(clip).play();
  const frames = [];
  for (let i = 0; i < count; i++) {
    mixer.setTime((i * clip.duration) / count);
    frames.push(
      joints.flatMap((bone) =>
        bone
          .getWorldPosition(point)
          .toArray()
          .map((m) => Math.round(m * 1000)),
      ),
    );
  }
  clips[name] = { duration: clip.duration, frames };
  action.stop();
}
await fs.writeFile(
  new URL('../src/data/civilians/rig/poses.json', import.meta.url),
  JSON.stringify({ bones, clips }) + '\n',
);
