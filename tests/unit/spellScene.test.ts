import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene as ThreeScene, type Object3D } from 'three';
import { powerDefinitions } from '../../src/combat/powers/registry';
import { EventBus } from '../../src/core/events';
import type { Action, InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { setRenderWarmUp } from '../../src/render/renderWarmUp';
import { spellGestures } from '../../src/render/spellGestures';
import { SpellTest } from '../../src/scenes/spellTest';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { POWER_GLYPH_IDS } from '../../src/ui/powerIcon';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const press = (action: Action): InputSnapshot => ({
  ...idle,
  held: new Set([action]),
  pressed: new Set([action]),
});
const open = new Set<SpellTest>();
afterEach(() => {
  for (const scene of open) scene.dispose();
  open.clear();
  vi.restoreAllMocks();
});

async function setup(query: string) {
  const scene = new SpellTest(new URLSearchParams(query), false);
  open.add(scene);
  const bus = new EventBus();
  const commands = new CommandRegistry();
  const three = new ThreeScene();
  const camera = new PerspectiveCamera();
  await scene.init(
    {
      bus,
      commands,
      rng: new Rng('spell-scene'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
      camera,
    },
    three,
  );
  const run = (seconds: number, input = idle) => {
    for (let t = 0; t < seconds - 1e-6; t += SIM_DT) {
      scene.step(SIM_DT, t === 0 ? input : idle);
      scene.render(0.5, SIM_DT);
    }
  };
  return { scene, bus, commands, three, run };
}

const fxRoot = (three: ThreeScene): Object3D => {
  const root = three.getObjectByName('spell-fx');
  if (!root) throw new Error('Brak spell-fx');
  return root;
};

describe('sala prób spelli', () => {
  it.each([...powerDefinitions.keys()])(
    '%s poziom 3 działa w prawdziwym pokoju z żywymi wrogami i sprząta po sobie',
    async (id) => {
      const c = await setup(`spell=${id}&level=3&foes=live`);
      const used = vi.fn();
      const damage: number[] = [];
      c.bus.on('power_used', used);
      c.bus.on('damage_dealt', (event) => {
        if (event.powerId === id) damage.push(event.amount);
      });
      c.commands.execute('spell hurt 40');
      c.run(0.5);
      c.run(4, press('power'));
      expect(used).toHaveBeenCalledWith(expect.objectContaining({ power: id }));
      expect(damage.every((amount) => Number.isFinite(amount))).toBe(true);
      // Koniec pokoju w trakcie działania: dispose nie rzuca i zdejmuje obraz.
      c.run(0.2, press('power'));
      c.scene.dispose();
      open.delete(c.scene);
      expect(c.three.getObjectByName('spell-fx')).toBeUndefined();
    },
  );

  it('do sceny trafiają tylko pule wyposażonego spella', async () => {
    const push = await setup('spell=push&level=1');
    const names = (root: Object3D) => root.children.map(({ name }) => name);
    expect(names(fxRoot(push.three))).toEqual([]);
    const fire = await setup('spell=fireball&level=1');
    const fireNames = names(fxRoot(fire.three));
    expect(fireNames.length).toBeGreaterThan(3);
    const well = await setup('spell=gravityWell&level=1');
    expect(names(fxRoot(well.three))).not.toEqual(fireNames);
  });

  it.each(['fireball', 'barrier', 'grab', 'push', 'gravityWell'])(
    '%s: pule czekają na rozgrzewkę ukryte i nie pokazują się w pierwszej klatce gry',
    async (id) => {
      setRenderWarmUp(() => Promise.resolve());
      try {
        const c = await setup(`spell=${id}&level=3&foes=none`);
        const samples = () => {
          const found: Object3D[] = [];
          for (const name of ['spell-fx', 'resonance-waves', 'grab-beam'])
            c.three.getObjectByName(name)?.traverse((node) => {
              if (node.userData.warmUpOnly === true) found.push(node);
            });
          const dome = c.three.getObjectByName('barrier-dome')?.parent;
          if (dome?.userData.warmUpOnly === true) found.push(dome);
          return found;
        };
        c.scene.render(1, 0);
        expect(samples().length).toBeGreaterThan(0);
        expect(samples().every((node) => !node.visible)).toBe(true);
        c.run(0.1);
        expect(samples().every((node) => !node.visible)).toBe(true);
      } finally {
        setRenderWarmUp(undefined);
      }
    },
  );

  it('komendy wybierają spell, poziom i przeciwników', async () => {
    const c = await setup('spell=push');
    c.commands.execute('spell fireball 2');
    c.run(0.1);
    expect(c.scene.query('spell')).toEqual({ id: 'fireball', level: 2 });
    c.commands.execute('spell level 3');
    expect(c.scene.query('spell')).toEqual({ id: 'fireball', level: 3 });
    c.commands.execute('spell nie-ma');
    expect(c.scene.query('spell')).toEqual({ id: 'fireball', level: 3 });
    c.commands.execute('spell foes none');
    c.run(0.1);
    c.commands.execute('spell foes crowd');
    c.run(0.1);
  });

  it('trzeci slot reaguje na akcję power3', async () => {
    const c = await setup('spell=push');
    await (
      c.scene as unknown as {
        equipSpells(
          ids: string[],
          levels: Record<string, 1 | 2 | 3>,
        ): Promise<void>;
      }
    ).equipSpells(['push', 'stun', 'shockwave'], { shockwave: 2 });
    const used: string[] = [];
    c.bus.on('power_used', ({ power }) => used.push(power));
    c.run(0.3, press('power3'));
    c.run(0.3, press('power2'));
    expect(used).toEqual(['shockwave', 'stun']);
  });
});

describe('oprawa każdego spella', () => {
  const sfx = readFileSync('src/data/audio/sfx.json', 'utf8');
  it.each([...powerDefinitions.keys()])(
    '%s ma gest ręki, symbol zastępczy i dźwięk',
    (id) => {
      expect(spellGestures.has(id)).toBe(true);
      expect(POWER_GLYPH_IDS).toContain(id);
      expect(sfx).toContain(`"power": "${id}"`);
    },
  );
});
