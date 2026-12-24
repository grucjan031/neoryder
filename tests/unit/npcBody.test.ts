import { expect, it } from 'vitest';
import {
  Bone,
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshToonMaterial,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { gradientMap } from '../../src/render/materials';
import { mergeBody, NpcSleep } from '../../src/render/npcBody';

function skinned(
  bones: Bone[],
  material: MeshToonMaterial,
  bone: number,
): SkinnedMesh {
  const geometry = new BoxGeometry(0.2, 0.2, 0.2);
  const count = geometry.getAttribute('position').count;
  const index = new Uint8Array(count * 4);
  const weight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    index[i * 4] = bone;
    weight[i * 4] = 1;
  }
  geometry.setAttribute('skinIndex', new BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  const mesh = new SkinnedMesh(geometry, material);
  mesh.bind(new Skeleton(bones));
  return mesh;
}

function fixture() {
  const root = new Group();
  const hips = new Bone();
  hips.position.y = 1;
  const head = new Bone();
  head.position.y = 0.6;
  hips.add(head);
  root.add(hips);
  root.updateMatrixWorld(true);
  const coat = new MeshToonMaterial({ color: '#884422', gradientMap });
  const face = new MeshToonMaterial({
    color: '#ddbbaa',
    emissive: '#ddbbaa',
    emissiveIntensity: 0.5,
    gradientMap,
  });
  root.add(skinned([hips, head], coat, 0), skinned([hips, head], face, 1));
  const badge = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), coat);
  badge.position.set(0, 0.2, 0.3);
  head.add(badge);
  return { root, hips, head, badge, face };
}

it('łączy skóry i sztywne dodatki w jedną siatkę z kolorem i świeceniem w wierzchołkach', () => {
  const { root, face } = fixture();
  const body = mergeBody(root)!;
  const meshes: Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  expect(meshes).toEqual([body]);
  const color = body.geometry.getAttribute('color');
  const glow = body.geometry.getAttribute('glow');
  expect(new Color().fromBufferAttribute(color, 24).getHex()).toBe(
    face.color.getHex(),
  );
  expect(glow.getX(0)).toBe(0);
  expect(glow.getX(24)).toBeCloseTo(face.color.r * 0.5);
});

it('sztywny dodatek po scaleniu rusza się razem z kością', () => {
  const { root, hips, head, badge } = fixture();
  const corner = new Vector3().fromBufferAttribute(
    badge.geometry.getAttribute('position'),
    0,
  );
  const pose = () => {
    hips.rotation.y = 0.7;
    head.rotation.x = -0.4;
    root.position.set(3, 0, 2);
    root.updateMatrixWorld(true);
  };
  const reference = fixture();
  reference.hips.rotation.y = 0.7;
  reference.head.rotation.x = -0.4;
  reference.root.position.set(3, 0, 2);
  reference.root.updateMatrixWorld(true);
  const expected = reference.badge.localToWorld(corner.clone());
  const body = mergeBody(root)!;
  pose();
  body.skeleton.update();
  const actual = body.getVertexPosition(48, new Vector3());
  body.localToWorld(actual);
  expect(actual.distanceTo(expected)).toBeLessThan(1e-5);
});

it('nie rusza modelu, którego części nie da się złączyć bez zmiany obrazu', () => {
  const { root, face } = fixture();
  face.transparent = true;
  const count = root.children.length;
  expect(mergeBody(root)).toBeNull();
  expect(root.children).toHaveLength(count);
});

it('poza kadrem usypia kości, ale przesuwa kulę postaci; rysowanie budzi ją na następną klatkę', () => {
  const { root, head } = fixture();
  const parent = new Group();
  parent.add(root);
  const body = mergeBody(root)!;
  const sleep = new NpcSleep(root, body);
  for (let i = 0; i < 5; i++) expect(sleep.awake()).toBe(true);
  const draw = body.onBeforeRender as unknown as () => void;
  draw();
  expect([sleep.awake(), sleep.awake(), sleep.awake()]).toEqual([
    true,
    true,
    false,
  ]);
  const before = head.matrixWorld.clone();
  parent.position.x = 3;
  head.rotation.y = 1;
  expect(sleep.awake()).toBe(false);
  parent.updateMatrixWorld();
  expect(head.matrixWorld.equals(before)).toBe(true);
  expect(body.getWorldPosition(new Vector3()).x).toBe(3);
  draw();
  expect(sleep.awake()).toBe(true);
  parent.updateMatrixWorld();
  expect(head.getWorldPosition(new Vector3()).x).toBeCloseTo(3);
  expect(head.matrixWorld.equals(before)).toBe(false);
});
