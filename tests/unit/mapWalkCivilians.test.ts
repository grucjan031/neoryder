import { readFile } from 'node:fs/promises';
import { Scene, SkinnedMesh, Vector3 } from 'three';
import type { RagdollPose } from '../../src/civilians/ragdoll';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it, vi } from 'vitest';
import type { CivilianSnapshot } from '../../src/civilians/civilian';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { MapWalkScene } from '../../src/scenes/mapWalk';
import { CommandRegistry } from '../../src/ui/debugCommands';

it('spacer po klinice wyświetla personel i symuluje cywili przy zatrzymanych falach', async () => {
  vi.stubGlobal(
    'location',
    new URL('http://localhost/?scene=map-walk&map=run5'),
  );
  // Wczytaj modele postaci z dysku. Geometria otoczenia w teście pochodzi z bloków mapy.
  const assets = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async function (this: GLTFLoader, path) {
      if (!path.startsWith('/assets/models/city/')) {
        const data = await readFile('public' + path);
        return this.parseAsync(Uint8Array.from(data).buffer, '');
      }
      return this.parseAsync(
        '{"asset":{"version":"2.0"},"scene":0,"scenes":[{}]}',
        '',
      );
    });
  const commands = new CommandRegistry();
  const three = new Scene();
  const walk = new MapWalkScene();
  const people = () =>
    walk.query('civilians') as (CivilianSnapshot & { ragdoll?: RagdollPose })[];
  const idle = {
    held: new Set<never>(),
    released: new Set<never>(),
    pressed: new Set<never>(),
    lookDelta: { x: 0, y: 0 },
  };
  try {
    await walk.init(
      {
        bus: new EventBus(),
        rng: new Rng('clinic-walk'),
        commands,
        debug: false,
        tuning: structuredClone(tuning),
        loop: new GameLoop({ step() {}, render() {} }),
      },
      three,
    );
    expect(people()).toHaveLength(6);
    walk.render(1, SIM_DT);
    await vi.waitFor(() => {
      const coats: SkinnedMesh[] = [];
      three.traverseVisible((node) => {
        if (node instanceof SkinnedMesh && node.name.includes('top_coat'))
          coats.push(node);
      });
      expect(coats.length).toBeGreaterThanOrEqual(6);
    });
    expect(walk.query('phase')).toBe('stopped');
    commands.execute('tp 15.5 10.25');
    for (let i = 0; i < 60; i++) walk.step(SIM_DT, idle);
    expect(people().some((c) => c.state !== 'idle')).toBe(true);
    const settled = (c: CivilianSnapshot) =>
      ['crouching', 'prone', 'surrendering'].includes(c.state);
    for (let i = 0; i < 1200 && !people().some(settled); i++)
      walk.step(SIM_DT, idle);
    expect(people().some(settled)).toBe(true);
    commands.execute('civilian kill');
    walk.step(SIM_DT, idle);
    expect(people().some((c) => c.state === 'dead' && c.deathS > 0)).toBe(true);
    for (let i = 0; i < 10; i++) walk.step(SIM_DT, idle);
    const pose = people().find((c) => c.state === 'dead')!.ragdoll!;
    const alpha = 0.35;
    walk.render(alpha, SIM_DT);
    const matches: boolean[] = [];
    three.traverseVisible((node) => {
      if (!(node instanceof SkinnedMesh) || !node.name.includes('top_coat'))
        return;
      matches.push(
        [
          ['DEF-hips', 0],
          ['DEF-head', 1],
          ['DEF-forearmR', 5],
          ['DEF-shinL', 7],
        ].every(([name, index]) => {
          const n = Number(index);
          const target = new Vector3()
            .copy(pose.previous[n]!.position)
            .lerp(pose.current[n]!.position, alpha);
          return (
            node.skeleton
              .getBoneByName(String(name))!
              .getWorldPosition(new Vector3())
              .distanceTo(target) < 0.001
          );
        }),
      );
    });
    expect(matches).toContain(true);
    expect(walk.query('enemies')).toBe(0);
  } finally {
    walk.dispose();
    assets.mockRestore();
    vi.unstubAllGlobals();
  }
  // Wczytuje komplet modeli postaci: sam trwa ok. 18 s, przy obciążonym procesorze dłużej.
}, 60_000);
