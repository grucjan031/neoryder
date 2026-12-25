import { afterEach, describe, expect, it } from 'vitest';
import { Scene as ThreeScene } from 'three';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { HubScene } from '../../src/scenes/hub';
import type { HubCrowdLife } from '../../src/scenes/hubCrowdLife';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { hubCrowd } from '../../src/world/hubCrowd';
import type { CrowdPerson, CrowdWalker } from '../../src/world/hubCrowd';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const forward: InputSnapshot = { ...idle, held: new Set(['moveForward']) };

let scene: HubScene | null = null;
afterEach(() => {
  scene?.dispose();
  scene = null;
});

/** Cała kryjówka na koniec gry, z fizyką i pełnym tłumem, bez modeli. */
async function hideout() {
  const commands = new CommandRegistry();
  scene = new HubScene({
    metaStore: createMemorySaveStore(),
    navigate: () => undefined,
    params: new URLSearchParams('strength=384'),
    loadModels: false,
    screens: {
      show: () => undefined,
      hide: () => undefined,
      refresh: () => undefined,
      dispose: () => undefined,
    },
  });
  await scene.init(
    {
      bus: new EventBus(),
      commands,
      rng: new Rng('hub-room'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
    },
    new ThreeScene(),
  );
  const { sim } = Reflect.get(scene, 'crowd') as HubCrowdLife;
  const player = () =>
    scene!.query('playerPos') as { x: number; y: number; z: number };
  const gap = (p: CrowdPerson) => {
    const { x, y, z } = player();
    return Math.abs(p.position.y - (y - 0.9)) > 1.4
      ? Infinity
      : Math.hypot(p.position.x - x, p.position.z - z);
  };
  return { scene, commands, sim, player, gap };
}

type Lane = (typeof hubCrowd.lanes)[number];
interface Leg {
  id: string;
  from: Lane['points'][number];
  to: Lane['points'][number];
}
/** Odcinki tras, na których da się stanąć: dłuższe niż 2 m i poza kotarami. */
const legs: Leg[] = hubCrowd.lanes.flatMap((lane) => {
  const visible = lane.points.filter(({ stop }) => !stop?.hidden);
  return visible.slice(1).flatMap((to, i) => {
    const from = visible[i]!;
    const long = Math.hypot(from.x - to.x, from.z - to.z) >= 2;
    return long ? [{ id: `${lane.id} ${i}`, from, to }] : [];
  });
});

/** Zawroty: ile razy ktoś w ruchu zmienił kierunek o ponad 120° z klatki na klatkę. */
function watchJitter(people: readonly CrowdPerson[]) {
  const last = new Map<number, { x: number; z: number }>();
  const turns = new Map<number, number>();
  return {
    turns,
    look() {
      for (const p of people) {
        const x = p.position.x - p.previous.x;
        const z = p.position.z - p.previous.z;
        const step = Math.hypot(x, z);
        if (step < 0.003) {
          last.delete(p.id);
          continue;
        }
        const before = last.get(p.id);
        if (before && (before.x * x + before.z * z) / step < -0.5)
          turns.set(p.id, (turns.get(p.id) ?? 0) + 1);
        last.set(p.id, { x: x / step, z: z / step });
      }
    },
  };
}

const longestWait = (walkers: readonly CrowdWalker[]) => {
  const still = new Map<CrowdWalker, number>();
  let longest = 0;
  return () => {
    for (const w of walkers) {
      const s = w.moving || w.pauseS > 0 ? 0 : (still.get(w) ?? 0) + SIM_DT;
      still.set(w, s);
      longest = Math.max(longest, s);
    }
    return longest;
  };
};

const seen = (p: CrowdPerson) => !p.hidden && p.clip !== 'lie';

describe('tłum ustępuje graczowi', () => {
  it('bez gracza na drodze nikt nie utyka na trasie', async () => {
    const { scene, commands, sim } = await hideout();
    commands.execute('hub tp 30 -8 0 0 0');
    const wait = longestWait(sim.walkers);
    let longest = 0;
    for (let t = 0; t < 120; t += SIM_DT) {
      scene.step(SIM_DT, idle);
      longest = wait();
    }
    expect(longest).toBeLessThan(20);
  }, 120_000);

  it('gracz stojący na trasie: każdy go obchodzi albo czeka w odstępie, bez drgania', async () => {
    const { scene, commands, sim, gap } = await hideout();
    const tight: string[] = [];
    for (const { id, from, to } of legs.filter((_, i) => i % 4 === 1)) {
      const [x, z] = [(from.x + to.x) / 2, (from.z + to.z) / 2];
      commands.execute(`hub tp ${x} ${z} 0 0 ${(from.y + to.y) / 2}`);
      // Teleportacja może postawić gracza w kimś: chwila na rozejście się.
      for (let t = 0; t < 2.5; t += SIM_DT) scene.step(SIM_DT, idle);
      const jitter = watchJitter(sim.people);
      let min = Infinity;
      for (let t = 0; t < 8; t += SIM_DT) {
        scene.step(SIM_DT, idle);
        jitter.look();
        for (const p of sim.people) if (seen(p)) min = Math.min(min, gap(p));
      }
      if (min < tuning.hub.crowdKeepM - 0.1) tight.push(`${id}: ${min}`);
      for (const [who, n] of jitter.turns)
        if (n > 3) tight.push(`${id}: ${who} drga ${n}`);
    }
    expect(tight).toEqual([]);
  }, 180_000);

  it('gracz idący trasą pod prąd przechodzi i nikt nie wchodzi mu w kamerę', async () => {
    const { scene, commands, sim, gap, player } = await hideout();
    const tight: string[] = [];
    const long = legs.filter(
      ({ from, to }) =>
        Math.hypot(from.x - to.x, from.z - to.z) > 6 && from.y === to.y,
    );
    for (const { id, from, to } of long) {
      const length = Math.hypot(from.x - to.x, from.z - to.z);
      const [dx, dz] = [(from.x - to.x) / length, (from.z - to.z) / length];
      const yaw = (Math.atan2(-dx, -dz) * 180) / Math.PI;
      commands.execute(`hub tp ${to.x} ${to.z} ${yaw} 0 ${to.y}`);
      for (let t = 0; t < 1; t += SIM_DT) scene.step(SIM_DT, idle);
      const jitter = watchJitter(sim.people);
      const start = player();
      let min = Infinity;
      let who = '';
      for (let t = 0; t < 8; t += SIM_DT) {
        scene.step(SIM_DT, forward);
        jitter.look();
        for (const p of sim.people)
          if (seen(p) && gap(p) < min) {
            min = gap(p);
            who = `${p.id}/${p.clip}`;
          }
      }
      const end = player();
      const gone = (end.x - start.x) * dx + (end.z - start.z) * dz;
      if (gone < length - 1.5 || min < 0.53)
        tight.push(
          `${id}: ${gone.toFixed(1)}/${length.toFixed(1)} m, ${min.toFixed(2)} ${who}`,
        );
      for (const [p, n] of jitter.turns)
        if (n > 3) tight.push(`${id}: ${p} drga ${n}`);
    }
    expect(tight).toEqual([]);
  }, 180_000);
});
