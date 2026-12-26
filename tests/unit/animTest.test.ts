import { readFileSync } from 'node:fs';
import { InstancedMesh, PerspectiveCamera, Scene } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { enemyDefinitions } from '../../src/enemies/registry';
import {
  AnimTest,
  animationCases,
  animationTrack,
} from '../../src/scenes/animTest';

const d = enemyDefinitions.get('assaulter')!;
const cases = animationCases(d);
describe('anim-test', () => {
  it.each(['death-head', 'death-b', 'death-f', 'death-l', 'death-r'])(
    'A9 %s rozpad na pierwszej klatce po upadku i deterministyczny restart',
    async (id) => {
      const scene = new AnimTest();
      const three = new Scene();
      const commands = new CommandRegistry();
      const load = vi
        .spyOn(GLTFLoader.prototype, 'loadAsync')
        .mockImplementation((url) =>
          new GLTFLoader().parseAsync(
            Uint8Array.from(readFileSync('public' + url)).buffer,
            '',
          ),
        );
      vi.stubGlobal('location', { search: '?case=' + id });
      const fragments = () => {
        const mesh = three.getObjectByName('combat-flashes')!.parent!;
        if (!(mesh instanceof InstancedMesh)) throw Error('Brak odłamków');
        return mesh.instanceMatrix.array.slice(0, mesh.count * 16);
      };
      try {
        await scene.init(
          {
            camera: new PerspectiveCamera(),
            commands,
            tuning,
            loop: new GameLoop({ step() {}, render: () => scene.render() }),
            debug: true,
            rng: new Rng(1),
            bus: new EventBus(),
          },
          three,
        );
        const length = Number(scene.query('animLength'));
        const fall = Math.ceil(0.52 / SIM_DT);
        expect(length).toBe(fall + 30);
        const first = fragments();
        commands.execute('anim step ' + (length - 31));
        const chips = fragments().length;
        expect(chips).toBeGreaterThan(0);
        commands.execute('anim step 1');
        const burst = fragments();
        expect(burst.length).toBeGreaterThan(chips);
        commands.execute('anim step 29');
        const last = fragments();
        expect(last).not.toEqual(burst);
        scene.render();
        expect(fragments()).toEqual(last);
        const old = three.getObjectByName('combat-flashes')!;
        commands.execute('anim restart');
        expect(three.getObjectByName('combat-flashes')).not.toBe(old);
        expect(fragments()).toEqual(first);
        for (let i = 1; i < length; i++) commands.execute('anim step 1');
        expect(fragments()).toEqual(last);
        console.log(
          'A9',
          id,
          length,
          chips / 16,
          burst.length / 16,
          last.length / 16,
        );
      } finally {
        scene.dispose();
        load.mockRestore();
        vi.unstubAllGlobals();
      }
      expect(three.getObjectByName('combat-flashes')).toBeUndefined();
    },
  );
  it('odtwarza tę samą pozę GLB po restart, step 60 i 60 razy step 1', async () => {
    const scene = new AnimTest();
    const camera = new PerspectiveCamera();
    const commands = new CommandRegistry();
    const loop = new GameLoop({ step: () => {}, render: () => scene.render() });
    const loader = new GLTFLoader();
    const load = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation((url) =>
        loader.parseAsync(
          Uint8Array.from(readFileSync('public' + url)).buffer,
          '',
        ),
      );
    vi.stubGlobal('location', {
      search: '?enemy=trooper&case=walk-l&cam=side',
    });
    try {
      await scene.init(
        {
          camera,
          loop,
          tuning,
          commands,
          debug: true,
          rng: new Rng(1),
          bus: new EventBus(),
        },
        new Scene(),
      );
      const start = scene.query('animFeet');
      expect(start).toMatchObject({
        frame: 0,
        height: { footL: expect.any(Number), footR: expect.any(Number) },
        actions: [{ name: 'Walk_Loop', weight: 1 }],
      });
      expect(commands.execute('anim step 60')).toBe('60');
      const pose = scene.query('animFeet');
      expect(pose).toMatchObject({
        frame: 60,
        bones: {
          footL: { x: expect.any(Number) },
          handR: { y: expect.any(Number) },
        },
      });
      expect(commands.execute('anim restart')).toBe('0');
      expect(scene.query('animFeet')).toEqual(start);
      for (let i = 1; i <= 60; i++)
        expect(commands.execute('anim step 1')).toBe(String(i));
      expect(scene.query('animFeet')).toEqual(pose);
    } finally {
      scene.dispose();
      load.mockRestore();
      vi.unstubAllGlobals();
    }
  });
  it('zawiera dokładny zestaw przypadków i dodatnie czasy', () => {
    const expected =
      'idle walk-f walk-b walk-l walk-r walk-diag run-f run-b run-l run-r start-stop turn-90 aim aim-walk-l aim-walk-b aim-up aim-down burst melee hit-chest-f hit-chest-b hit-chest-l hit-chest-r hit-head hit-leg-l hit-leg-r stun knockdown death-f death-b death-head cover-low'.split(
        ' ',
      );
    expect(cases.map((c) => c.id).sort()).toEqual(expected.sort());
    expect(cases.every((c) => c.phases.every((p) => p.seconds > 0))).toBe(true);
  });
  it('daje te same snapshoty dla skoków i kroków pojedynczych', () => {
    for (const { id } of cases) {
      const a = animationTrack(d, id),
        b = animationTrack(d, id);
      a.advance(a.length - 1, () => b.advance(1));
      expect(a.enemy).toMatchObject({
        previous: b.enemy.previous,
        current: b.enemy.current,
      });
      expect(a.frame).toBe(a.length - 1);
    }
  });
  it('przesuwa stopy po świecie w kierunku względem celu', () => {
    for (const [suffix, x, z] of [
      ['f', 0, 1],
      ['b', 0, -1],
      ['l', 1, 0],
      ['r', -1, 0],
    ] as const) {
      for (const gait of ['walk', 'run', 'aim-walk']) {
        if (gait === 'aim-walk' && !['l', 'b'].includes(suffix)) continue;
        const clip = animationTrack(d, gait + '-' + suffix);
        clip.advance(60);
        const s = clip.enemy.current;
        const speed = d.moveSpeed * (gait === 'run' ? 1 : 0.5);
        expect(s.speed).toBeCloseTo(speed);
        expect(s.yaw).toBe(0);
        expect(s.position.x).toBeCloseTo(speed * x);
        expect(s.position.z).toBeCloseTo(speed * z);
        expect(s.distance).toBeCloseTo(speed);
        expect(s.distance - clip.enemy.previous.distance).toBeCloseTo(
          speed * SIM_DT,
        );
      }
    }
  });
  it('zmienia kierunek co sekundę i obraca w miejscu', () => {
    const diag = animationTrack(d, 'walk-diag');
    for (let i = 1; i <= 8; i++) {
      diag.advance(1);
      const { previous: a, current: b } = diag.enemy;
      expect((b.position.x - a.position.x) / (b.speed * SIM_DT)).toBeCloseTo(
        Math.sin((i * Math.PI) / 4),
      );
      expect((b.position.z - a.position.z) / (b.speed * SIM_DT)).toBeCloseTo(
        Math.cos((i * Math.PI) / 4),
      );
      diag.advance(59);
    }
    const turn = animationTrack(d, 'turn-90');
    turn.advance(100);
    expect(turn.enemy.current).toMatchObject({ distance: 0, yaw: Math.PI / 2 });
  });
  it('respektuje okna ataku i emituje pojedyncze trafienie w głowę', () => {
    const melee = animationTrack(d, 'melee');
    expect(melee.enemy.current.state).toBe('telegraph');
    melee.advance(Math.round(d.telegraphS / SIM_DT));
    expect(melee.enemy.current.state).toBe('swing');
    melee.advance(Math.round(d.swingActiveS / SIM_DT));
    expect(melee.enemy.current.state).toBe('recovery');
    const bus = new EventBus();
    const events: unknown[] = [];
    bus.on('damage_dealt', (e) => events.push(e));
    const death = animationTrack(d, 'death-head', bus);
    death.advance(death.length);
    expect(events).toMatchObject([{ killed: true, headshot: true, target: 1 }]);
    expect(death.enemy.current.death?.dir.z).toBe(-1);
  });
});
