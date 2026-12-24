import { readFileSync } from 'node:fs';
import { ThirdPersonBody } from '../../src/render/thirdPersonBody';
import {
  AnimationMixer,
  Box3,
  BoxGeometry,
  LoopRepeat,
  Mesh,
  MeshToonMaterial,
  PerspectiveCamera,
  Raycaster,
  SkinnedMesh,
  Vector3,
} from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BufferGeometry, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it, vi } from 'vitest';
import { tuning } from '../../src/core/tuning';
import {
  HubNpcs,
  inOutfit,
  npcAnimDue,
  npcOutfit,
} from '../../src/scenes/hubNpcs';
import { NpcRuntime } from '../../src/world/hubNpcs';
import { lifeLayout } from '../fixtures/hubLife';
import hideoutData from '../../src/data/hub/hideout.json';
import { loadHubLayout, type HubNpcDef } from '../../src/world/hubSchema';

const parse = (file: string) => {
  const bytes = readFileSync(`public/assets/models/${file}`);
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
};

it('interpoluje model i yaw, zapętla klipy, robi crossfade oraz sumuje dt odległych mixerów', async () => {
  const [body, clips] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) =>
      url.includes('npc_anims') ? clips : body,
    );
  const t = structuredClone(tuning);
  const npc = new NpcRuntime(lifeLayout().npcs![0]!, t.hub);
  const view = new HubNpcs([npc], t);
  try {
    await view.load();
    const root = view.root.children[0]!;
    expect(root.scale.x).toBe(0.68);
    const far = { x: -100, y: 0, z: -100 };
    npc.step(1, far, false);
    view.render(0.5, 0, npc.position, null);
    expect(root.position.x).toBeCloseTo(0.5);
    // Przejście przez granicę ±pi idzie krótszym łukiem.
    npc.previousBodyYaw = Math.PI - 0.1;
    npc.look.bodyYaw = -Math.PI + 0.1;
    view.render(0.5, 0, npc.position, null);
    expect(root.rotation.y).toBeCloseTo(Math.PI);
    const update = vi.spyOn(AnimationMixer.prototype, 'update');
    view.render(1, 0.01, far, null);
    view.render(1, 0.02, far, null);
    expect(update).not.toHaveBeenCalled();
    view.render(1, 0.03, far, null);
    expect(update).toHaveBeenCalledExactlyOnceWith(0.06);
    update.mockClear();
    view.render(1, 0.01, npc.position, null);
    expect(update).toHaveBeenCalledExactlyOnceWith(0.01);
    const actual = update.mock.contexts[0] as AnimationMixer;
    for (const name of ['PickUp_Table', 'Punch_Jab', 'Punch_Cross']) {
      const action = actual.clipAction(
        clips.animations.find((clip) => clip.name === name)!,
      );
      expect(action.loop).toBe(LoopRepeat);
      expect(action.repetitions).toBe(Infinity);
    }
    const walk = actual.clipAction(
      clips.animations.find((clip) => clip.name === 'Walk_Loop')!,
    );
    const fade = vi.spyOn(walk, 'crossFadeTo');
    npc.route.moving = false;
    view.render(1, 0.01, npc.position, 'kid');
    const talking = actual.clipAction(
      clips.animations.find((clip) => clip.name === 'Idle_Talking_Loop')!,
    );
    expect(fade).toHaveBeenCalledWith(talking, t.hub.npcAnimFadeS, false);
    expect(talking.isRunning()).toBe(true);
    const back = vi.spyOn(talking, 'crossFadeTo');
    view.render(1, 0.01, npc.position, null);
    expect(back).toHaveBeenCalledWith(
      actual.clipAction(
        clips.animations.find((clip) => clip.name === 'Idle_Loop')!,
      ),
      t.hub.npcAnimFadeS,
      false,
    );
  } finally {
    view.dispose();
    load.mockRestore();
    vi.restoreAllMocks();
  }
});

it('model gracza unosi prawą dłoń do brody, a w klęku sięga do kota', async () => {
  const [template, library] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) =>
      url.includes('npc_anims') ? library : template,
    );
  const body = new ThirdPersonBody(new Mesh(), tuning.hub);
  const shot = {
    playerPos: { x: 0, y: 0, z: 0 },
    playerYaw: 0,
    targetPos: { x: 0, y: 1.08, z: 0.44 },
  };
  try {
    await body.load();
    const hand = body.bone('DEF-handR')!;
    body.pose('noodles', shot, 0.5, 1);
    const grip = hand.getWorldPosition(new Vector3());
    expect(grip.y).toBeGreaterThan(1.32);
    expect(
      grip.distanceTo(body.bone('DEF-head')!.getWorldPosition(new Vector3())),
    ).toBeLessThan(0.31);
    const cat = new Vector3(0, 0.3, 0.48);
    body.pose('cat', { ...shot, targetPos: { x: 0, y: 0, z: 0.48 } }, 0.5, 1);
    expect(hand.getWorldPosition(new Vector3()).distanceTo(cat)).toBeLessThan(
      0.14,
    );
  } finally {
    body.dispose();
    load.mockRestore();
  }
});

it('Hela dwukrotnie wykonuje gest z klipu GLB i wraca do spoczynku', async () => {
  const [body, clips] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) =>
      url.includes('npc_anims') ? clips : body,
    );
  const hela = loadHubLayout(hideoutData).npcs!.find(
    ({ id }) => id === 'hela',
  )!;
  const npc = new NpcRuntime(hela, tuning.hub);
  const view = new HubNpcs([npc], tuning);
  try {
    await view.load();
    view.render(1, 0, npc.position, null);
    const hand = view.root.getObjectByName('DEF-handL')!;
    const before = hand.getWorldPosition(new Vector3());
    for (const speaker of ['hela', null]) {
      view.render(1, 1, npc.position, speaker, null, 0.5);
      expect(hand.getWorldPosition(new Vector3()).z).toBeGreaterThan(
        before.z + 0.3,
      );
      view.render(1, 1, npc.position, null);
      expect(hand.getWorldPosition(new Vector3()).z).toBeCloseTo(before.z, 1);
    }
  } finally {
    view.dispose();
    load.mockRestore();
  }
});

it('podawanie zupy idzie czasem symulacji: bez step pauza zatrzymuje postęp, a Hela wraca do bazowego yaw i płynnie do poprzedniej animacji', async () => {
  const [body, clips] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) =>
      url.includes('npc_anims') ? clips : body,
    );
  const hela = loadHubLayout(hideoutData).npcs!.find(
    ({ id }) => id === 'hela',
  )!;
  const npc = new NpcRuntime(hela, tuning.hub);
  const view = new HubNpcs([npc], tuning);
  try {
    await view.load();
    const near = { x: npc.position.x + 1, y: 0, z: npc.position.z + 1 };
    for (let i = 0; i < 90; i++) npc.step(1 / 60, near, false);
    expect(Math.abs(npc.look.bodyYaw - npc.baseYaw)).toBeGreaterThan(0.1);
    view.render(1, 0, npc.position, null);
    view.faceCounter(true);
    view.render(1, 1, npc.position, 'hela', null, 0.25);
    const hand = view.root.getObjectByName('DEF-handL')!;
    const pose = hand.getWorldPosition(new Vector3());
    for (let i = 0; i < 120; i++)
      view.render(1, 0.1, npc.position, 'hela', null, 0.25);
    expect(hand.getWorldPosition(new Vector3()).distanceTo(pose)).toBeLessThan(
      1e-6,
    );
    // Obrót ciała idzie w symulacji: po kilku krokach tułów jest w kierunku bazowym.
    for (let i = 0; i < 240; i++) {
      npc.step(1 / 60, near, false);
    }
    expect(npc.look.bodyYaw).toBeCloseTo(npc.baseYaw, 5);
    view.render(1, 0.016, npc.position, null);
    expect(npc.faceBase).toBe(true);
    view.faceCounter(false);
    expect(npc.faceBase).toBe(false);
  } finally {
    view.dispose();
    load.mockRestore();
  }
});

it('ubiera NPC wariantami npc_civilian.glb według look: skórowany strój bez brył na tułowiu, wspólny szkielet', async () => {
  const [body, clips] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) =>
      url.includes('npc_anims') ? clips : body,
    );
  const defs = loadHubLayout(hideoutData).npcs!;
  const base = defs[0]!;
  const bare = {
    ...base,
    id: 'bare',
    animation: 'Sitting_Idle_Loop',
    look: { shade: 5, headwear: 'none', torso: 'jacket', prop: 'none' },
  } as const;
  const hooded = {
    ...bare,
    id: 'hooded',
    look: { ...bare.look, headwear: 'hood', torso: 'hoodie', prop: 'wrench' },
  } as const;
  const all = [...defs, bare, hooded];
  const view = new HubNpcs(
    all.map((def) => new NpcRuntime(def, tuning.hub)),
    tuning,
    (id) => (id === 'bare' ? { headwear: 'hair_bob' } : undefined),
  );
  const meshes = (root: Object3D, prefix = ''): Mesh[] => {
    const out: Mesh[] = [];
    root.traverse((node) => {
      if (node instanceof Mesh && node.name.startsWith(prefix)) out.push(node);
    });
    return out;
  };
  const outer: Record<string, string | null> = {
    none: null,
    vest: 'over_vest',
    apron: 'over_apron',
    jacket: 'top_jacket',
    hoodie: 'top_hoodie',
    coat: 'top_coat',
  };
  try {
    await view.load();
    const headCounts = {
      none: 0,
      cap: 2,
      cap_stripe: 3,
      beanie: 3,
      goggles: 4,
      glasses: 5,
      headphones: 3,
      bandana: 3,
      hood: 0,
    };
    for (const def of all) {
      const root = view.root.getObjectByName(`npc:${def.id}`)!;
      const parts = npcOutfit(def);
      const garments = meshes(root).filter(
        (mesh) =>
          !mesh.name.startsWith('headwear:') &&
          !mesh.name.startsWith('npcMarker:') &&
          // Karabin, pas i opaska straży (`hubGuards.test.ts`).
          !/^hub(Rifle|GuardBand)/.test(mesh.name),
      );
      // Tylko części stroju NPC, każda obecna; dokładnie jedna góra.
      expect(
        garments.every((mesh) => inOutfit(mesh.name, parts)),
        def.id,
      ).toBe(true);
      for (const part of parts)
        expect(
          garments.some((mesh) => inOutfit(mesh.name, [part])),
          `${def.id}: ${part}`,
        ).toBe(true);
      expect(
        garments.filter((mesh) =>
          /^top_(shirt|jacket|hoodie|coat)$/.test(mesh.name),
        ),
        def.id,
      ).toHaveLength(1);
      expect(
        garments.some((mesh) => mesh.geometry instanceof BoxGeometry),
      ).toBe(false);
      const skins = garments.filter(
        (mesh): mesh is SkinnedMesh => mesh instanceof SkinnedMesh,
      );
      expect(skins.length).toBeGreaterThanOrEqual(4);
      expect(new Set(skins.map((skin) => skin.skeleton)).size).toBe(1);
      const head = meshes(root, 'headwear:');
      const headwear = def.id === 'bare' ? 'hair_bob' : def.look?.headwear;
      if (headwear === 'hair_bob') {
        expect(head).toHaveLength(1);
        expect(
          head.every(
            (mesh) =>
              mesh.name === 'headwear:hair_bob' && mesh.userData.noOutline,
          ),
        ).toBe(true);
      } else if (headwear)
        expect(head, def.id).toHaveLength(headCounts[headwear]);
      expect(head.every((mesh) => mesh.parent?.name === 'DEF-head')).toBe(true);
    }
    const seated = view.root.getObjectByName('npc:bare')!;
    const skin = seated.getObjectByName('civ_skin') as SkinnedMesh;
    const bone = skin.skeleton.getBoneByName('DEF-head')!;
    const jacket = seated.getObjectByName('top_jacket') as Mesh;
    const bob = meshes(bone, 'headwear:hair_bob');
    view.render(1, 0.3, seated.position, null);
    view.root.updateMatrixWorld(true);
    const toHead = bone.matrixWorld.clone().invert();
    const headIndex = skin.skeleton.bones.indexOf(bone);
    const joints = skin.geometry.getAttribute('skinIndex');
    const weights = skin.geometry.getAttribute('skinWeight');
    const point = new Vector3();
    const crown = new Vector3(0, -Infinity, 0);
    const back = new Vector3(0, 0, Infinity);
    for (let i = 0; i < joints.count; i++) {
      if (
        ![0, 1, 2, 3].some(
          (j) =>
            joints.getComponent(i, j) === headIndex &&
            weights.getComponent(i, j) > 0,
        )
      )
        continue;
      skin
        .getVertexPosition(i, point)
        .applyMatrix4(skin.matrixWorld)
        .applyMatrix4(toHead);
      // Skóra łączy głowę, kark i dłonie. Dolna nasada szyi należy do tułowia.
      if (point.y < 0.02) continue;
      if (point.y > crown.y) crown.copy(point);
      if (point.z < back.z) back.copy(point);
    }
    expect(Number.isFinite(crown.y) && Number.isFinite(back.z)).toBe(true);
    const bounds = new Box3();
    const box = new Box3();
    for (const mesh of bob) {
      mesh.geometry.computeBoundingBox();
      bounds.union(
        box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrix),
      );
    }
    expect(bounds.max.y - crown.y).toBeGreaterThanOrEqual(0.015);
    expect(back.z - bounds.min.z).toBeGreaterThanOrEqual(0.015);
    expect(bounds.min.y).toBeLessThanOrEqual(0.03);

    // Promienie sprawdzają, czy włosy są przed skórą także w tych dwóch miejscach.
    for (const [skinPoint, outward] of [
      [crown, new Vector3(0, 1, 0)],
      [back, new Vector3(0, 0, -1)],
    ] as const) {
      const ray = new Raycaster(
        skinPoint
          .clone()
          .addScaledVector(outward, 0.5)
          .applyMatrix4(bone.matrixWorld),
        outward.clone().negate().transformDirection(bone.matrixWorld),
      );
      const hit = ray.intersectObjects(bob, false)[0];
      expect(hit).toBeDefined();
      const clearance = hit!.point
        .applyMatrix4(toHead)
        .sub(skinPoint)
        .dot(outward);
      expect(clearance).toBeGreaterThanOrEqual(0.015);
    }
    const luma = (mesh: Mesh) => {
      const { r, g, b } = (mesh.material as MeshToonMaterial).color;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const mesh of bob) {
      expect(mesh.material).toBeInstanceOf(MeshToonMaterial);
      expect(luma(mesh)).toBeLessThan(Math.min(luma(skin), luma(jacket)) / 2);
    }
    const legacy = [
      {
        id: 'mira',
        parts: ['over_vest', 'prop_wrench', 'prop_pouches_'],
      },
      { id: 'wolan', parts: ['top_coat'] },
      { id: 'szron', parts: ['top_jacket', 'role_szron_'] },
      { id: 'bajt', parts: ['over_vest', 'prop_backpack'] },
      { id: 'tomasz', parts: ['over_vest', 'prop_pouches_'] },
    ];
    for (const npc of legacy) {
      const root = view.root.getObjectByName(`npc:${npc.id}`)!;
      for (const part of npc.parts)
        expect(meshes(root, part).length, `${npc.id}: ${part}`).toBeGreaterThan(
          0,
        );
      const garment = root.getObjectByName(npc.parts[0]!) as Mesh;
      const { look } = loadHubLayout(hideoutData).npcs!.find(
        ({ id }) => id === npc.id,
      )!;
      expect(
        `#${(garment.material as MeshToonMaterial).color.getHexString()}`,
        npc.id,
      ).toBe(look!.colors!.outer);
    }
    expect(
      meshes(view.root.getObjectByName('npc:hooded')!, 'head_hood').length,
    ).toBe(1);
    const colors = new Map<number, string>();
    for (const def of [...defs.filter((def) => def.look), hooded]) {
      const look = def.look as NonNullable<HubNpcDef['look']>;
      if (look.shade === undefined) continue;
      const name = outer[look.torso ?? 'vest'];
      if (!name) continue;
      const root = view.root.getObjectByName(`npc:${def.id}`)!;
      const material = (root.getObjectByName(name) as Mesh)
        .material as MeshToonMaterial;
      expect(material).toBeInstanceOf(MeshToonMaterial);
      const color = material.color.getHexString();
      // Własny kolor stroju wygrywa z odcieniem z palety.
      if (look.colors?.outer) {
        expect(`#${color}`, def.id).toBe(look.colors.outer);
        continue;
      }
      if (colors.has(look.shade)) expect(color).toBe(colors.get(look.shade));
      colors.set(look.shade, color);
    }
    expect(colors.size).toBeGreaterThan(0);
    const headwear = meshes(view.root, 'headwear:');
    const geometries = new Set<BufferGeometry>(
      headwear.map((mesh) => mesh.geometry),
    );
    expect(geometries.size).toBeLessThan(headwear.length / 2);
    const disposals = [...geometries].map((geometry) =>
      vi.spyOn(geometry, 'dispose'),
    );
    view.dispose();
    view.dispose();
    for (const disposal of disposals) expect(disposal).toHaveBeenCalledOnce();
  } finally {
    view.dispose();
    load.mockRestore();
    vi.restoreAllMocks();
  }
});

it('polityka aktualizacji mixera: widoczni bliscy co klatkę, dalecy rzadziej, poza kadrem najrzadziej', () => {
  expect(npcAnimDue(true, true, 0, 3, 20)).toBe(true);
  expect(npcAnimDue(false, true, 2, 3, 20)).toBe(false);
  expect(npcAnimDue(false, true, 3, 3, 20)).toBe(true);
  expect(npcAnimDue(true, false, 2, 3, 20)).toBe(false);
  expect(npcAnimDue(true, false, 3, 3, 20)).toBe(true);
  expect(npcAnimDue(false, false, 19, 3, 20)).toBe(false);
  expect(npcAnimDue(false, false, 20, 3, 20)).toBe(true);
  expect(npcAnimDue(false, false, 0, 0, 0)).toBe(false);
});

it('sfera ograniczająca siatki obejmuje wszystkie wierzchołki w pozach wszystkich klipów', async () => {
  const [body, clips] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const instance = clone(body.scene);
  const skins: SkinnedMesh[] = [];
  instance.traverse((node) => {
    if (node instanceof SkinnedMesh) skins.push(node);
  });
  expect(skins.length).toBeGreaterThan(5);
  const { npcBoundsCenterM, npcBoundsRadiusM } = tuning.hub;
  const center = new Vector3(0, npcBoundsCenterM, 0);
  const mixer = new AnimationMixer(instance);
  const point = new Vector3();
  let worst = 0;
  for (const clip of clips.animations) {
    const action = mixer.clipAction(clip);
    action.play();
    for (let step = 0; step < 6; step++) {
      mixer.setTime((clip.duration * step) / 6);
      instance.updateMatrixWorld(true);
      for (const mesh of skins) {
        mesh.skeleton.update();
        const count = mesh.geometry.getAttribute('position').count;
        for (let i = 0; i < count; i += 3)
          worst = Math.max(
            worst,
            mesh.getVertexPosition(i, point).distanceTo(center),
          );
      }
    }
    action.stop();
  }
  expect(worst).toBeLessThan(npcBoundsRadiusM);
});

it('NPC poza kadrem nie animuje się często, a po powrocie do kadru dostaje zaległy dt od razu', async () => {
  const [body, clips] = await Promise.all([
    parse('npc_civilian.glb'),
    parse('npc_anims.glb'),
  ]);
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) =>
      url.includes('npc_anims') ? clips : body,
    );
  const t = structuredClone(tuning);
  const npc = new NpcRuntime(lifeLayout().npcs![0]!, t.hub);
  const view = new HubNpcs([npc], t);
  try {
    await view.load();
    npc.step(1, { x: -100, y: 0, z: -100 }, false);
    view.render(1, 0, npc.position, null);
    const camera = new PerspectiveCamera(60, 1, 0.1, 100);
    const place = (x: number, z: number, yaw: number): void => {
      camera.position.set(x, 1.6, z);
      camera.rotation.set(0, yaw, 0);
      camera.updateMatrixWorld();
    };
    const root = view.root.children[0]!;
    // Kamera obok NPC, patrzy w przeciwną stronę.
    place(root.position.x, root.position.z + 3, Math.PI);
    view.cull(camera);
    expect(view.visibleCount).toBe(0);
    const update = vi.spyOn(AnimationMixer.prototype, 'update');
    const far = { x: 100, y: 0, z: 100 };
    const framesToUpdate = (): number => {
      update.mockClear();
      let frames = 0;
      while (update.mock.calls.length === 0 && frames < 100) {
        view.render(1, 0.01, far, null);
        frames++;
      }
      return frames;
    };
    framesToUpdate();
    expect(framesToUpdate()).toBe(t.hub.npcAnimHiddenFrames);
    update.mockClear();
    view.render(1, 0.01, far, null);
    view.render(1, 0.01, far, null);
    expect(update).not.toHaveBeenCalled();
    place(root.position.x, root.position.z + 3, 0);
    view.cull(camera);
    expect(view.visibleCount).toBe(1);
    expect(update).toHaveBeenCalledExactlyOnceWith(0.02);
  } finally {
    view.dispose();
    load.mockRestore();
    vi.restoreAllMocks();
  }
});
