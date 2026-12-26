import { AnimationClip, Quaternion, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let library: Promise<ReadonlyMap<string, AnimationClip>> | undefined;

export function loadEnemyAnimations(): Promise<
  ReadonlyMap<string, AnimationClip>
> {
  return (library ??= new GLTFLoader()
    .loadAsync('/assets/models/enemy_animations.glb')
    .then(({ animations }) => {
      const clips = new Map(animations.map((clip) => [clip.name, clip]));
      upward = elbows(clips.get('Pistol_Aim_Up'));
      downward = elbows(clips.get('Pistol_Aim_Down'));
      return clips;
    })
    .catch(() => new Map<string, AnimationClip>()));
}

// Pozy UAL góra/dół są statyczne. Wspólny bufor przechowuje tylko próbkę łokci.
let upward: Quaternion[] | undefined, downward: Quaternion[] | undefined;
function elbows(clip: AnimationClip | undefined) {
  if (!clip) return;
  const tracks = maskedClip(clip, 'upper').tracks;
  const pair = ['L', 'R'].map((side) =>
    tracks.find((t) => t.name === 'DEF-forearm' + side + '.quaternion'),
  );
  if (pair[0] && pair[1])
    return [
      new Quaternion().fromArray(pair[0].values),
      new Quaternion().fromArray(pair[1].values),
    ];
}
export function pitchElbows(pitch: number) {
  return pitch > 0 ? upward : downward;
}

const masks = {
  upper: new WeakMap<AnimationClip, AnimationClip>(),
  lower: new WeakMap<AnimationClip, AnimationClip>(),
};
const leg = /^DEF-(hips|(?:thigh|shin|foot|toe)[LR])\./;

/** Korzeń szkieletu zostaje w układzie modelu. Obie maski współdzielą dane klatek. */
export function maskedClip(
  source: AnimationClip,
  mask: keyof typeof masks,
): AnimationClip {
  const cache = masks[mask];
  let clip = cache.get(source);
  if (!clip) {
    clip = new AnimationClip(
      source.name,
      source.duration,
      source.tracks.filter(
        (t) =>
          t.name.startsWith('DEF-') && leg.test(t.name) === (mask === 'lower'),
      ),
    );
    cache.set(source, clip);
  }
  return clip;
}

const q = new Quaternion(),
  v = new Vector3();

/** Próbki dolnej warstwy nie wymagają drugiego miksera ani akcji na cały szkielet. */
export function legSampler(model: Object3D, source: AnimationClip) {
  const clip = maskedClip(source, 'lower');
  const tracks = clip.tracks.map((track) => {
    const [name, property] = track.name.split('.');
    const node = model.getObjectByName(name!)!;
    // GLTFLoader tworzy dla obrotów interpolator sferyczny.
    return {
      target:
        property === 'quaternion'
          ? node.quaternion
          : property === 'position'
            ? node.position
            : node.scale,
      sample: track.InterpolantFactoryMethodLinear(),
    };
  });
  return (phase: number, weight: number) => {
    if (weight <= 0) return;
    const time = phase * clip.duration;
    for (const { target, sample } of tracks) {
      const value = sample.evaluate(time);
      if (target instanceof Quaternion)
        target.slerp(q.fromArray(value), weight);
      else target.lerp(v.fromArray(value), weight);
    }
  };
}
