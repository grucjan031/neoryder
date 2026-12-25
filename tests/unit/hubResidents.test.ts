import { readFileSync } from 'node:fs';
import { Color, Mesh, SkinnedMesh } from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { tuning } from '../../src/core/tuning';
import hideoutData from '../../src/data/hub/hideout.json';
import npcTexts from '../../src/data/hub/npcs.pl.json';
import { createFarMaterial, mergeFarBody } from '../../src/scenes/hubNpcFar';
import { HubNpcs } from '../../src/scenes/hubNpcs';
import {
  DOLNA_IDS,
  RESIDENT_IDS,
  blinkAt,
  speechAt,
  subdivided,
  withoutHead,
} from '../../src/scenes/hubResidents';
import { NpcRuntime } from '../../src/world/hubNpcs';
import { loadHubLayout } from '../../src/world/hubSchema';

const parse = (file: string) => {
  const bytes = readFileSync(`public/assets/models/${file}`);
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
};
let library: Object3D;
let dolna: Object3D;
let body: Object3D;
beforeAll(async () => {
  library = (await parse('npc_residents.glb')).scene;
  dolna = (await parse('npc_dolna.glb')).scene;
  body = (await parse('npc_civilian.glb')).scene;
});

describe('mieszkańcy Kamiennej', () => {
  it('każdy NPC kryjówki i gość kampanii ma twarz, usta, powieki i detale stroju', () => {
    const ids = [
      // Straż i lokatorzy sypialni korzystają z twarzy innych mieszkańców (`look.face`).
      ...loadHubLayout(hideoutData).npcs!.map(
        ({ id, look }) => look?.face ?? id,
      ),
      ...npcTexts.campaignGuests.map(({ npc }) => npc.id),
    ];
    for (const id of ids) {
      expect(RESIDENT_IDS.has(id) !== DOLNA_IDS.has(id), id).toBe(true);
      const heads = DOLNA_IDS.has(id) ? dolna : library;
      for (const part of ['head', 'lids', 'mouth', 'lip', 'chest'])
        expect(
          heads.getObjectByName(`${id}__${part}`),
          `${id}__${part}`,
        ).toBeDefined();
      expect(heads.getObjectByName(`${id}__head`)!.userData.skin).toMatch(
        /^#[0-9a-f]{6}$/,
      );
    }
  });

  it('wagi detali stroju sumują się do 1 i wskazują istniejące kości', () => {
    const skin = body.getObjectByName('civ_skin') as SkinnedMesh;
    const bones = skin.skeleton.bones.length;
    library.traverse((node) => {
      if (!(node instanceof Mesh) || !node.geometry.hasAttribute('_share'))
        return;
      const share = node.geometry.getAttribute('_share');
      const index = node.geometry.getAttribute('_bones');
      for (let i = 0; i < share.count; i += 7) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          sum += share.getComponent(i, k);
          expect(index.getComponent(i, k)).toBeLessThan(bones);
        }
        expect(sum).toBeCloseTo(1, 1);
      }
    });
  });

  it('strój na dystans to jedna siatka z tymi samymi trójkątami, kolorami i szkieletem', () => {
    const [first, second] = ['civ_skin', 'top_hoodie'].map((name) => {
      let found: SkinnedMesh | undefined;
      body.traverse((node) => {
        if (!found && node instanceof SkinnedMesh && node.name.startsWith(name))
          found = node;
      });
      return found!;
    }) as [SkinnedMesh, SkinnedMesh];
    const material = createFarMaterial(0.5, 2);
    const color = new Color('#ff8800');
    const rim = new Color('#8a5cff');
    // Różne szkielety: bezpieczniej zostawić osobne części.
    const alien = second.clone();
    alien.bind(second.skeleton.clone(), second.bindMatrix);
    expect(
      mergeFarBody(
        [
          { mesh: first, color },
          { mesh: alien, color },
        ],
        material,
      ),
    ).toBeNull();
    second.bind(first.skeleton, second.bindMatrix);
    const merged = mergeFarBody(
      [
        { mesh: first, color, keepHue: true },
        { mesh: second, color, rim },
      ],
      material,
    )!;
    expect(merged.skeleton).toBe(first.skeleton);
    expect(merged.geometry.index!.count).toBe(
      first.geometry.index!.count + second.geometry.index!.count,
    );
    const rims = merged.geometry.getAttribute('npcRim');
    const last = rims.count - 1;
    expect(rims.getW(0)).toBe(1);
    expect(rims.getW(last)).toBe(0);
    expect(rims.getX(last)).toBeCloseTo(rim.r);
    expect(merged.geometry.getAttribute('color').getX(last)).toBeCloseTo(
      color.r,
    );
    merged.removeFromParent();
  });

  it('usuwa głowę manekina, zostawia dłonie i dzieli strój bez zmiany kształtu', () => {
    const skin = body.getObjectByName('civ_skin') as SkinnedMesh;
    const cut = withoutHead(skin);
    expect(cut.index!.count).toBeLessThan(skin.geometry.index!.count);
    expect(cut.index!.count).toBeGreaterThan(300);
    expect(withoutHead(skin)).toBe(cut);
    const top = body.getObjectByName('top_coat') as SkinnedMesh;
    const fine = subdivided(top.geometry);
    expect(fine.index!.count).toBe(top.geometry.index!.count * 4);
    fine.computeBoundingBox();
    top.geometry.computeBoundingBox();
    expect(
      fine.boundingBox!.min.distanceTo(top.geometry.boundingBox!.min),
    ).toBeLessThan(1e-5);
  });

  it('mruga krótko i rzadko, a usta rusza tylko w zakresie 0..1', () => {
    let closed = 0;
    for (let i = 0; i < 6000; i++) {
      const blink = blinkAt(i / 100, 0.3, tuning.hub);
      const speech = speechAt(i / 100, 0.3, tuning.hub);
      expect(blink).toBeGreaterThanOrEqual(0);
      expect(blink).toBeLessThanOrEqual(1);
      expect(speech).toBeGreaterThanOrEqual(0);
      expect(speech).toBeLessThanOrEqual(1);
      if (blink > 0.1) closed++;
    }
    expect(closed / 6000).toBeGreaterThan(0.01);
    expect(closed / 6000).toBeLessThan(0.1);
  });

  it('widok zakłada głowę i strój, a siedzący podnosi wzrok na gracza', async () => {
    const clips = await parse('npc_anims.glb');
    const load = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation(async (url) =>
        String(url).includes('npc_residents')
          ? { ...clips, scene: library as never }
          : String(url).includes('npc_civilian')
            ? { ...clips, scene: body as never }
            : clips,
      );
    const def = loadHubLayout(hideoutData).npcs!.find(
      ({ id }) => id === 'tomasz',
    )!;
    const npc = new NpcRuntime(def, tuning.hub);
    const view = new HubNpcs([npc], tuning);
    try {
      await view.load();
      const names: string[] = [];
      view.root.traverse(({ name }) => names.push(name));
      expect(names).toContain('resident:tomasz:DEF-head');
      expect(names).toContain('resident:tomasz:chest');
      expect(names).toContain('resident:tomasz:garb');
      expect(names.some((name) => name.startsWith('headwear:'))).toBe(false);
      const head = view.root.getObjectByName('DEF-head')!;
      const forward = () => {
        const e = head.matrixWorld.elements;
        return Math.atan2(e[9]!, Math.hypot(e[8]!, e[10]!));
      };
      const yaw = npc.look.bodyYaw;
      const far = { x: npc.position.x, y: 1.6, z: npc.position.z + 60 };
      for (let i = 0; i < 90; i++) view.render(1, 1 / 30, far, null);
      const idle = forward();
      const near = {
        x: npc.position.x + Math.sin(yaw) * 1.1,
        y: 1.65,
        z: npc.position.z + Math.cos(yaw) * 1.1,
      };
      for (let i = 0; i < 90; i++) view.render(1, 1 / 30, near, null);
      expect(forward()).toBeGreaterThan(idle + 0.2);
    } finally {
      view.dispose();
      load.mockRestore();
    }
  });
});
