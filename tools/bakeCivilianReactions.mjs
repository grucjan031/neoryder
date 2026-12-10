// Klipy reakcji cywilów złożone z klipów npc_anims.glb: kości ustawiane kierunkami w układzie modelu.
// node tools/bakeCivilianReactions.mjs → public/assets/models/npc_reactions.glb
// Potem: node tools/bakeCivilianPose.mjs (próbki szkieletu dla ragdolla).
import fs from 'node:fs/promises';
import {
  AnimationClip,
  AnimationMixer,
  Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FPS = 15;
const TAU = Math.PI * 2;
const models = new URL('../public/assets/models/', import.meta.url);
async function readModel(name) {
  const bytes = await fs.readFile(new URL(`${name}.glb`, models));
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
}
const { scene } = await readModel('npc_civilian');
const { animations } = await readModel('npc_anims');
const bones = [];
scene.traverse((node) => node.isBone && bones.push(node));
const bone = (name) => {
  const found = scene.getObjectByName(`DEF-${name}`);
  if (!found) throw new Error(`Brak kości ${name}`);
  return found;
};
const position = (node) => node.getWorldPosition(new Vector3());
const rotation = (node) => node.getWorldQuaternion(new Quaternion());

/** Obrót kości zadany w układzie modelu. */
function turn(node, q) {
  const world = q.multiply(rotation(node));
  node.quaternion.copy(rotation(node.parent).invert().multiply(world));
  node.updateMatrixWorld(true);
}
/** Kieruje odcinek od kości do `end` wzdłuż `dir` (x: lewa strona postaci, y: góra, z: przód). */
function aim(name, end, [x, y, z]) {
  const node = bone(name);
  const from = position(bone(end)).sub(position(node)).normalize();
  turn(
    node,
    new Quaternion().setFromUnitVectors(from, new Vector3(x, y, z).normalize()),
  );
}
/** Przechył wokół +Z, po którym lewy i prawy przegub leżą na jednej wysokości. */
function level(name, joint) {
  const d = position(bone(`${joint}L`)).sub(position(bone(`${joint}R`)));
  pitch(name, -Math.atan2(d.y, d.x), [0, 0, 1]);
}
function pitch(name, angle, axis = [1, 0, 0]) {
  turn(
    bone(name),
    new Quaternion().setFromAxisAngle(new Vector3(...axis), angle),
  );
}
const sides = [
  ['L', 1],
  ['R', -1],
];

/** Dłonie złożone na tyle głowy, łokcie na boki. */
function coverHead(elbow, reach) {
  for (const [s, k] of sides) {
    aim(`upper_arm${s}`, `forearm${s}`, [k * elbow[0], elbow[1], elbow[2]]);
    const head = position(bone('head'));
    const target = head.add(new Vector3(k * reach[0], reach[1], reach[2]));
    const dir = target.sub(position(bone(`forearm${s}`)));
    aim(`forearm${s}`, `hand${s}`, dir.toArray());
    aim(`hand${s}`, `f_middle01${s}`, [
      -k * 0.9,
      reach[3] ?? 0.25,
      reach[4] ?? -0.1,
    ]);
  }
}

const recipes = {
  Hands_Up_Loop: {
    base: 'Idle_Loop',
    durationS: 2.4,
    pose(t) {
      const shake = 0.012 * Math.sin(TAU * t * 7);
      for (const [s, k] of sides) {
        aim(`upper_arm${s}`, `forearm${s}`, [k * 0.86, 0.42 + shake * k, 0.12]);
        aim(`forearm${s}`, `hand${s}`, [k * 0.14, 1, 0.1 + shake]);
        aim(`hand${s}`, `f_middle01${s}`, [k * 0.06, 1, -0.06]);
      }
      pitch('head', 0.07 + 0.03 * Math.sin(TAU * t));
    },
  },
  Cower_Loop: {
    base: 'Crouch_Idle_Loop',
    durationS: 2,
    pose(t) {
      const breath = 0.025 * Math.sin(TAU * t * 2);
      pitch('spine002', 0.2 + breath);
      pitch('head', 0.45);
      coverHead([0.62, 0.45, 0.65], [0.07, 0.14, -0.06, 0.2, -0.3]);
    },
  },
  Sitting_Cower_Loop: {
    base: 'Sitting_Idle_Loop',
    durationS: 2,
    pose(t) {
      pitch('spine001', 0.32 + 0.025 * Math.sin(TAU * t * 2));
      pitch('head', 0.4);
      coverHead([0.62, 0.45, 0.65], [0.07, 0.14, -0.06, 0.2, -0.3]);
    },
  },
  // Na brzuchu, głową w stronę +Z; biodra nad punktem postaci.
  Prone_Loop: {
    base: 'Idle_Loop',
    durationS: 2.8,
    pose(t) {
      const breath = 0.006 * Math.sin(TAU * t * 2);
      const hips = bone('hips');
      pitch('hips', Math.PI / 2);
      hips.position.copy(
        hips.parent.worldToLocal(new Vector3(0, 0.135, -0.02)),
      );
      hips.updateMatrixWorld(true);
      aim('hips', 'spine001', [0, 0.02, 1]);
      level('hips', 'thigh');
      aim('spine001', 'spine002', [0, 0.05 + breath, 1]);
      aim('spine002', 'spine003', [0, 0.02 + breath, 1]);
      aim('spine003', 'neck', [0, -0.02, 1]);
      level('spine003', 'upper_arm');
      aim('neck', 'head', [0, 0.02, 1]);
      for (const [s, k] of sides) {
        aim(`thigh${s}`, `shin${s}`, [k * 0.17, -0.045, -1]);
        aim(`shin${s}`, `foot${s}`, [k * 0.06, -0.02, -1]);
        aim(`foot${s}`, `toe${s}`, [k * 0.35, -0.45, -0.8]);
      }
      coverHead([0.86, -0.06, 0.5], [0.05, 0.13, 0.08, -0.05, 0.1]);
    },
  },
};

const mixer = new AnimationMixer(scene);
const clips = [];
for (const [name, { base, durationS, pose }] of Object.entries(recipes)) {
  const source = animations.find((a) => a.name === base);
  const action = mixer.clipAction(source).play();
  const count = Math.round(durationS * FPS);
  const times = [];
  const values = new Map(bones.map((b) => [b, []]));
  const hips = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    mixer.setTime(source.duration * 0.999 * (t % 1));
    scene.updateMatrixWorld(true);
    pose(t % 1);
    times.push(t * durationS);
    for (const [b, list] of values) list.push(...b.quaternion.toArray());
    hips.push(...bone('hips').position.toArray());
  }
  action.stop();
  clips.push(
    new AnimationClip(name, durationS, [
      new VectorKeyframeTrack('DEF-hips.position', times, hips),
      ...[...values].map(
        ([b, list]) =>
          new QuaternionKeyframeTrack(`${b.name}.quaternion`, times, list),
      ),
    ]),
  );
}

// Plik niesie same klipy: szkielet jako puste węzły o nazwach kości.
const rig = new Object3D();
rig.name = 'npc_reactions';
for (const b of bones) {
  const node = new Object3D();
  node.name = b.name;
  rig.add(node);
}
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((data) => {
      this.result = data;
      this.onloadend?.();
    });
  }
};
const glb = await new GLTFExporter().parseAsync(rig, {
  binary: true,
  animations: clips,
});
await fs.writeFile(new URL('npc_reactions.glb', models), Buffer.from(glb));
console.log(clips.map((c) => c.name).join(' '), glb.byteLength, 'B');
