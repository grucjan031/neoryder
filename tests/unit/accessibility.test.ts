// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  captions,
  captionSchema,
  CaptionQueue,
  SoundCaptions,
} from '../../src/ui/soundCaptions';
import { Input, defaultGamepadSettings } from '../../src/core/input';
import { EventBus } from '../../src/core/events';
import { loadSettings } from '../../src/core/save';
import {
  bindThreatSources,
  threatPosition,
} from '../../src/ui/threatIndicator';

describe('Dostępność', () => {
  it('wczytuje listę sygnałów i odrzuca błędne czasy', () => {
    for (const key of [
      'telegraph',
      'telegraphAim',
      'telegraphHeavy',
      'enemyShot',
      'alarm',
      'stealth',
      'reinforcement',
      'bossSpecial',
      'countdown',
      'fuse',
      'allyDown',
      'allyRevived',
      'overheat',
      'emptyReload',
      'parry',
      'enemyStep',
    ])
      expect(captions[key]?.text).toBeTruthy();
    expect(
      captionSchema.safeParse({ alarm: { ...captions.alarm, durationMs: 0 } })
        .success,
    ).toBe(false);
  });
  it('chroni ważne sygnały, scala powtórki i usuwa wygasłe', () => {
    const queue = new CaptionQueue();
    for (const key of ['alarm', 'waveStart', 'parry', 'enemyStep', 'alarm'])
      queue.push(key, 100);
    expect(queue.lines.map((line) => line.key)).toEqual([
      'alarm',
      'parry',
      'waveStart',
    ]);
    queue.expire(2400);
    expect(queue.lines.map((line) => line.key)).toEqual(['alarm']);
    queue.expire(3600);
    expect(queue.lines).toEqual([]);
  });
  it('pokazuje kierunek względem kamery, odróżnia bossa i usuwa wyłączone napisy', () => {
    const bus = new EventBus();
    let enabled = false;
    const camera = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
    const unbind = bindThreatSources(bus, () => [
      {
        id: 3,
        removed: false,
        current: {
          position: { x: 1, y: 0, z: 0 },
          state: 'aim',
          stateTimeS: 0,
        },
      },
    ]);
    const view = new SoundCaptions(
      bus,
      () => enabled,
      (id) => threatPosition(bus, id),
      () => camera,
    );
    try {
      bus.emit('alarm_raised', { groupId: 'patrol' });
      expect(view.root.childElementCount).toBe(0);
      enabled = true;
      bus.emit('boss_spawned', {
        id: 3,
        name: 'Test',
        maxHealth: 10,
        phaseThresholds: [],
      });
      view.show('telegraphAim', null, 3);
      expect(view.root.textContent).toBe('→ ' + captions.bossSpecial!.text);
      camera.yaw = -20 * Math.PI - Math.PI / 2;
      view.render();
      expect(view.root.textContent).toBe('↑ ' + captions.bossSpecial!.text);
      enabled = false;
      view.render();
      expect(view.root.childElementCount).toBe(0);
    } finally {
      view.dispose();
      unbind();
    }
    expect(threatPosition(bus, 3)).toBeNull();
  });
  it.each([
    ['ShiftLeft', 'sprint'],
    ['KeyK', 'block'],
  ] as const)('przełącza %s tylko na naciśnięcie', (code, action) => {
    const input = new Input(document.createElement('canvas'), undefined, {
      bus: new EventBus(),
      settings: defaultGamepadSettings,
      accessibility: () => ({ toggleSprint: true, toggleBlock: true }),
    });
    try {
      const key = (type: string) =>
        window.dispatchEvent(new KeyboardEvent(type, { code }));
      key('keydown');
      key('keydown');
      key('keyup');
      expect(input.snapshot().held.has(action)).toBe(true);
      key('keydown');
      key('keyup');
      expect(input.snapshot().released.has(action)).toBe(true);
      expect(input.snapshot().held.has(action)).toBe(false);
      key('keydown');
      input.clear();
      expect(input.snapshot().held.size).toBe(0);
    } finally {
      input.dispose();
    }
  });
  it('zachowuje ustawienia starego zapisu', () => {
    localStorage.setItem(
      'neoryder.settings',
      JSON.stringify({ mouseSensitivity: 2 }),
    );
    expect(loadSettings(localStorage)).toMatchObject({
      mouseSensitivity: 2,
      accessibility: {
        soundCaptions: false,
        captionSize: '100',
        captionBackground: 'dim',
        toggleSprint: false,
        toggleBlock: false,
      },
    });
  });
});
