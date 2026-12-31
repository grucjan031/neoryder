import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import type { Bone, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { FppBlaster } from '../../src/render/fppBlaster';
import { HandRig } from '../../src/render/handRig';

afterEach(() => vi.restoreAllMocks());

/**
 * Dłoń podpierająca broni dwuręcznych: ręka ma biec od barku spoza kadru (bez widocznego ucięcia),
 * a przedramię nie może przecinać kadru w poprzek.
 */
describe('przedramię dłoni podpierającej w kadrze', () => {
  const twoHanded = [
    'rifle',
    'scatter',
    'sniper',
    'beam',
    'emp',
    'smg',
    'arcCaster',
    'clusterLauncher',
    'crossbow',
    'sg8',
    'pm45',
  ] as const;

  it.each(twoHanded)(
    '%s: ramię schodzi poza kadr, wąski rzut rękawa',
    async (id) => {
      vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
        async (url) => {
          const bytes = readFileSync(`public${url}`);
          return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
        },
      );
      const bus = new EventBus();
      const gun = new FppBlaster(bus, 1, {
        modelOf: (weapon) => weaponDefinitions.get(weapon)?.model,
      });
      const left = new HandRig('L');
      const camera = new PerspectiveCamera(tuning.camera.fov, 16 / 9, 0.01, 10);
      camera.updateMatrixWorld(true);
      try {
        await gun.load();
        bus.emit('weapon_switched', { owner: 1, weapon: id, slot: 0 });
        await gun.load();
        await left.load();
        for (const aim of [0, 1]) {
          gun.place(new Matrix4(), 0, aim);
          gun.root.updateMatrixWorld(true);
          const support = gun.supportMatrix();
          expect(support).not.toBeNull();
          // Jak FppOffhand: najpierw poza dłoni podpierającej, potem gniazdo w tej pozie.
          left.setPose(gun.supportPose, gun.supportPose, 0);
          left.placeAt(support!, 'socket_support', camera.matrixWorld);
          left.root.updateMatrixWorld(true);
          // Rękaw: wierzchołki skóry prowadzone głównie przez jedną kość.
          const sleeve = left.root.getObjectByName(
            'tactical_glove',
          ) as SkinnedMesh;
          const skin = (name: string): Vector3[] => {
            const bone = sleeve.skeleton.bones.indexOf(
              left.root.getObjectByName(name) as Bone,
            );
            const { position, skinIndex, skinWeight } =
              sleeve.geometry.attributes;
            const out: Vector3[] = [];
            for (let i = 0; i < position!.count; i++)
              for (const slot of ['getX', 'getY', 'getZ', 'getW'] as const)
                if (skinIndex![slot](i) === bone && skinWeight![slot](i) > 0.6)
                  out.push(
                    sleeve
                      .getVertexPosition(i, new Vector3())
                      .applyMatrix4(sleeve.matrixWorld),
                  );
            expect(out.length, name).toBeGreaterThan(20);
            return out;
          };
          const ndc = (p: Vector3) => p.clone().project(camera);
          const palm = left.root
            .getObjectByName('palm_center')!
            .getWorldPosition(new Vector3());
          // Ucięty koniec ramienia zawsze poza kadrem: za kamerą albo pod dolną krawędzią.
          const cut = skin('upperarm')
            .sort((a, b) => b.distanceTo(palm) - a.distanceTo(palm))
            .slice(0, 12);
          for (const p of cut)
            expect(
              p.z > -camera.near || ndc(p).y < -1,
              `${id} aim=${aim} koniec ramienia w kadrze`,
            ).toBe(true);
          const corners = skin('forearm');
          const xs = corners
            .filter((p) => p.z < -0.01)
            .map((p) => Math.max(-1, Math.min(1, ndc(p).x)));
          const width = (Math.max(...xs) - Math.min(...xs)) / 2;
          expect(
            width,
            `${id} aim=${aim} szerokość rękawa`,
          ).toBeLessThanOrEqual(0.25);
        }
      } finally {
        gun.dispose();
        left.dispose();
      }
    },
  );
});
