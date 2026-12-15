import { expect, it, vi } from 'vitest';
import { AudioSystem } from '../../src/audio/audioSystem';
import { loadSfx } from '../../src/audio/sfxSchema';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import data from '../../src/data/audio/sfx.json';
import pl from '../../src/data/ui/soundCaptions.json';
import en from '../../src/data/i18n/en/ui/soundCaptions.json';
import { bossPatternSchema } from '../../src/enemies/enemySchema';
import type { EnemyMoveState } from '../../src/enemies/assaulterMoves';

const def = loadSfx(data);
const rules = def.rules.filter((rule) => rule.event === 'enemy_telegraph');
// boss.ts przekazuje wzorzec z wyjątkiem fan, który emituje aim.
const kinds = new Set([
  ...bossPatternSchema.options.map(({ shape }) =>
    shape.kind.value === 'fan' ? 'aim' : shape.kind.value,
  ),
  // assaulter.ts (pull → aim, pozostałe ciężkie ruchy → heavy)
  'swing',
  'heavy',
  'fuse',
  'blink',
  'blinkArrive',
  'hatch',
  'cloak',
  'nullZone',
  // gunner.ts, medic.ts, drone.ts, beamTurret.ts, support.ts
  'aim',
  'heavy',
  'mark',
  'decoys',
  'heal',
  'shield',
  'summon',
  'deploy',
  // ordnance.ts, wywołania telegraph()
  'grenade',
  'mortar',
  'rocket',
  'mineArm',
  'mineBeep',
]);

it('każda emisja wybiera własną regułę przed regułą ogólną', () => {
  const bus = new EventBus();
  const onCue = vi.fn();
  const audio = new AudioSystem(bus, def, {
    tuning,
    masterVolume: () => 1,
    createContext: () => null,
    onCue,
  });
  const play = vi.spyOn(audio, 'play').mockReturnValue(true);
  const point = { x: 2, y: 1, z: 3 };
  for (const kind of kinds) {
    const matches = rules.filter((r) => r.when?.telegraphKind === kind);
    expect(matches, kind).toHaveLength(1);
    const sound = matches[0]!.sound;
    bus.emit('enemy_telegraph', { id: 2, kind, durationS: 1, point });
    expect(play, kind).toHaveBeenLastCalledWith(sound, { point });
    expect(onCue, kind).toHaveBeenLastCalledWith(sound, point, 2);
  }
  expect(play).toHaveBeenCalledTimes(kinds.size);
  audio.dispose();
});

// startMove emituje tylko windup. Fuse i blink mają własny kind, dodge i burrow nie mają windup.
type MoveStyle = Exclude<
  EnemyMoveState['kind'],
  'fuse' | 'blink' | 'dodge' | 'burrow'
>;
const styles: Record<MoveStyle | 'net' | 'cone', 'aim' | 'heavy'> = {
  pull: 'aim',
  net: 'aim',
  cone: 'aim',
  release: 'heavy',
  shockwave: 'heavy',
  throw: 'heavy',
  hop: 'heavy',
  leap: 'heavy',
  charge: 'heavy',
};

it.each(Object.entries(styles))(
  'styl %s zastępuje zwykły sygnał %s',
  (style, kind) => {
    const bus = new EventBus();
    const onCue = vi.fn();
    const audio = new AudioSystem(bus, def, {
      tuning,
      masterVolume: () => 1,
      createContext: () => null,
      onCue,
    });
    const play = vi.spyOn(audio, 'play').mockReturnValue(true);
    const sound = 'telegraph' + style.charAt(0).toUpperCase() + style.slice(1);
    expect(rules.filter((r) => r.when?.telegraphKind === style)).toHaveLength(
      1,
    );
    bus.emit('enemy_telegraph', { id: 2, kind, style, durationS: 1 });
    expect(play.mock.calls).toEqual([[sound, { point: null }]]);
    expect(onCue.mock.calls).toEqual([[sound, undefined, 2]]);
    audio.dispose();
  },
);

it('jawny punkt ma pierwszeństwo, a nierozpoznane id nie dostaje punktu', () => {
  const bus = new EventBus();
  const locate = vi.fn(() => null);
  const audio = new AudioSystem(bus, def, {
    tuning,
    masterVolume: () => 1,
    createContext: () => null,
    locate,
  });
  const play = vi.spyOn(audio, 'play').mockReturnValue(true);
  const point = { x: 1, y: 0, z: 2 };
  bus.emit('enemy_telegraph', { id: 2, kind: 'hatch', durationS: 1, point });
  expect(locate).not.toHaveBeenCalled();
  expect(play).toHaveBeenCalledWith('telegraphHatch', { point });
  bus.emit('enemy_telegraph', { id: 3, kind: 'grenade', durationS: 1 });
  expect(locate).toHaveBeenCalledWith(3);
  expect(play).toHaveBeenLastCalledWith('telegraphGrenade', { point: null });
  audio.dispose();
});

it('każda reguła, również domyślna, ma napisy PL i EN', () => {
  for (const { sound } of rules) {
    const caption = pl[sound as keyof typeof pl];
    expect(caption?.text.trim(), sound).toBeTruthy();
    expect(caption?.direction, sound).toBe(true);
    expect(en[sound as keyof typeof en]?.text.trim(), sound).toBeTruthy();
  }
});

const existing = new Set([
  'swing',
  'heavy',
  'aim',
  'blink',
  'blinkArrive',
  'deploy',
  'fuse',
  'grenade',
  'hatch',
  'mineBeep',
  'mortar',
  'rocket',
  'shield',
  'summon',
]);

it('nowe sygnały są przestrzenne, krótkie i różnią się barwą lub oktawą', () => {
  const signatures = new Map<string, string>();
  for (const { sound, when } of rules) {
    const kind = when?.telegraphKind;
    if (!kind || existing.has(kind)) continue;
    const cue = def.sounds[sound]!;
    expect(cue.spatial, kind).toBe(true);
    for (const layers of cue.variants) {
      const duration = Math.max(
        ...layers.map((l) => (l.delayS ?? 0) + l.durationS),
      );
      expect(duration, kind).toBeGreaterThanOrEqual(0.15);
      expect(duration, kind).toBeLessThanOrEqual(0.9);
      const main = layers.reduce((a, b) => (a.gain >= b.gain ? a : b));
      // Szum ma pasmo filtra. Przedziały oktawowe od 50 Hz.
      const freq = main.wave === 'noise' ? main.filter?.freq : main.freq;
      expect(freq, kind).toBeGreaterThan(0);
      const signature = main.wave + ':' + Math.floor(Math.log2(freq! / 50));
      expect(signatures.get(signature) ?? kind, signature).toBe(kind);
      signatures.set(signature, kind);
    }
  }
});
