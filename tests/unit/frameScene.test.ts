import { describe, expect, it, vi } from 'vitest';
import {
  Bone,
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Scene,
  Skeleton,
  SkinnedMesh,
} from 'three';
import {
  FrameScene,
  drawKind,
  refreshSkeleton,
} from '../../src/render/frameScene';
import {
  VIEWMODEL_LAYER,
  applyViewmodelLayer,
} from '../../src/render/viewmodelLayer';

function fixture() {
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  camera.updateMatrixWorld();
  const at = (z: number) => {
    const mesh = new Mesh(new BoxGeometry());
    mesh.position.z = z;
    return mesh;
  };
  return { scene, camera, at, frame: new FrameScene() };
}

describe('FrameScene', () => {
  it('spłaszcza drzewo: kolor ma cały widoczny świat, normalne tylko obiekty w kadrze', () => {
    const { scene, camera, at, frame } = fixture();
    const ahead = at(-5);
    const behind = at(5);
    const hidden = at(-6);
    const hiddenGroup = new Group().add(hidden);
    hiddenGroup.visible = false;
    scene.add(new Group().add(new Group().add(ahead), behind), hiddenGroup);
    frame.begin(scene, camera);
    expect(frame.color.world).toEqual([ahead, behind]);
    expect(frame.mirror.objects).toEqual([ahead, behind]);
    expect(frame.view.world).toEqual([ahead]);
    expect(frame.view.objects).toEqual([ahead]);
    expect(ahead.matrixWorld.elements[14]).toBe(-5);
    frame.end();
    expect(frame.color.world).toEqual([]);
  });

  it('pomija to, co zasłaniają ściany, a z odbić także dalekich ludzi', () => {
    const { scene, camera, at, frame } = fixture();
    const wall = at(-5);
    const person = at(-6);
    const crowd = new Group().add(person);
    crowd.userData.noMirror = true;
    const behindWall = new Group().add(at(-7));
    behindWall.userData.culled = true;
    scene.add(wall, crowd, behindWall);
    frame.begin(scene, camera);
    expect(frame.color.world).toEqual([wall, person]);
    expect(frame.view.world).toEqual([wall, person]);
    expect(frame.mirror.world).toEqual([wall]);
    frame.end();
    expect(frame.mirror.world).toEqual([]);
  });

  it('pomija puste pule, a pokazuje je od pierwszej instancji', () => {
    const { scene, camera, frame } = fixture();
    const pool = new InstancedMesh(new BoxGeometry(), undefined, 4);
    pool.frustumCulled = false;
    pool.count = 0;
    const ribbon = new Mesh(new BoxGeometry());
    ribbon.position.z = -5;
    ribbon.geometry.setDrawRange(0, 0);
    scene.add(pool, ribbon);
    frame.begin(scene, camera);
    expect(frame.color.world).toEqual([]);
    expect(frame.view.objects).toEqual([]);
    frame.end();
    pool.count = 1;
    ribbon.geometry.setDrawRange(0, 6);
    frame.begin(scene, camera);
    expect(frame.color.world).toEqual([pool, ribbon]);
    frame.end();
    // Rozgrzewka kompiluje także puste pule.
    pool.count = 0;
    frame.begin(scene, camera, false);
    expect(frame.color.world).toContain(pool);
    frame.end();
  });

  it('rozdziela ręce od świata, a światła daje obu przebiegom', () => {
    const { scene, camera, at, frame } = fixture();
    const wall = at(-5);
    const hand = at(-1);
    const root = new Group().add(hand);
    applyViewmodelLayer(root);
    const light = new PointLight();
    scene.add(wall, root, new Group().add(light));
    frame.begin(scene, camera);
    expect(frame.color.world).toEqual([wall, light]);
    expect(frame.color.hands).toEqual([hand, light]);
    expect(light.layers.isEnabled(VIEWMODEL_LAYER)).toBe(true);
    frame.end();
  });

  it('zostawia w całości poddrzewa z własną kolejnością, regułą konturu i dziećmi siatek', () => {
    const { scene, camera, at, frame } = fixture();
    const ordered = new Group().add(at(-5));
    ordered.renderOrder = 3;
    const plain = new Group().add(at(-5));
    plain.userData.noOutline = true;
    const parent = at(5);
    parent.add(at(-10));
    scene.add(ordered, plain, parent);
    frame.begin(scene, camera);
    expect(frame.view.world).toEqual([ordered, plain, parent]);
    frame.end();
  });

  it('w rozgrzewce oddaje całe drzewo z ukrytymi obiektami', () => {
    const { scene, camera, at, frame } = fixture();
    const hidden = at(-5);
    hidden.visible = false;
    scene.add(hidden);
    frame.begin(scene, camera, false);
    expect(frame.color.world).toEqual([hidden]);
    frame.end();
  });

  it('liczy szkielet raz na klatkę, a poza klatką zawsze', () => {
    const { scene, camera, frame } = fixture();
    const bone = new Bone();
    const skeleton = new Skeleton([bone]);
    const skin = new SkinnedMesh(new BoxGeometry());
    skin.frustumCulled = false;
    skin.add(bone);
    skin.bind(skeleton);
    scene.add(new Group().add(skin));
    const update = vi.spyOn(Skeleton.prototype, 'update');
    // Kość jest dzieckiem skóry, więc obiekt zostaje poddrzewem; limit i tak działa.
    frame.begin(scene, camera);
    skeleton.update();
    skeleton.update();
    expect(update).toHaveBeenCalledTimes(1);
    refreshSkeleton(skeleton);
    expect(update).toHaveBeenCalledTimes(2);
    frame.end();
    skeleton.update();
    skeleton.update();
    expect(update).toHaveBeenCalledTimes(4);
    frame.begin(scene, camera);
    skeleton.update();
    expect(update).toHaveBeenCalledTimes(5);
    frame.end();
    update.mockRestore();
  });
});

it('drawKind rozróżnia geometrię skórowaną od zwykłej', () => {
  expect(drawKind(new Mesh())).toBe(0);
  expect(drawKind(new SkinnedMesh(new BoxGeometry()))).toBe(1);
});
