import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import {
  voiceHash,
  voiceKey,
  voiceLine,
  voiceText,
} from '../../src/audio/voiceLines';
import { VoicePlayer } from '../../src/audio/voicePlayer';
import type { AudioBackend } from '../../src/audio/synth';
import { HubChatter } from '../../src/world/hubChatter';
import type { NpcConversation } from '../../src/world/hubNpcs';
import { NpcDialogue } from '../../src/world/hubNpcs';
import voiceData from '../../src/data/audio/voice.json';
import { existsSync } from 'node:fs';

interface VoiceKeyModule {
  voiceHash(text: string): string;
  voiceKeyFor(speaker: string, text: string): string | null;
}

describe('mapa nagrań głosu', () => {
  it('skrót i klucz zgadzają się ze skryptem tools/voice', async () => {
    const path = '../../tools/voice/voiceKey.mjs';
    const tool = (await import(/* @vite-ignore */ path)) as VoiceKeyModule;
    for (const text of ['Cześć.', 'Żółć ŁĄKA — „cytat”…', 'a'.repeat(300)]) {
      expect(tool.voiceHash(text)).toBe(voiceHash(text));
      expect(tool.voiceKeyFor('Łucja', text)).toBe(voiceKey('Łucja', text));
    }
  });

  it('pomija didaskalia, mapuje aliasy radiowe', () => {
    expect(voiceText('[Kaszle.] No dobra.  Idź.')).toBe('No dobra. Idź.');
    expect(voiceKey('ida', '[Spod koca słychać oddech.]')).toBeNull();
    expect(voiceKey('Nadia (radio)', 'Halo')).toBe(voiceKey('nadia', 'Halo'));
    expect(voiceKey('Łucja', 'Halo')).toMatch(/^lucja_[0-9a-f]{8}$/);
  });

  it('każde nagranie z voice.json ma plik', () => {
    for (const key of Object.keys(voiceData.lines))
      expect(existsSync(`public/assets/voice/${key}.mp3`), key).toBe(true);
    expect(voiceLine('nikt', 'Tej kwestii nikt nie nagrał.')).toBeNull();
  });
});

const conv = (id: string, npcs: string[], text = 'abc'): NpcConversation => ({
  id,
  npcs,
  lines: npcs.map((npc) => ({ npc, text })),
});

describe('rozmowy NPC bez zapętlania', () => {
  const t = {
    ...tuning.hub,
    chatterLineBaseS: 1,
    chatterLineCharS: 0,
    chatterGapS: 0.5,
    chatterCooldownS: 3,
    chatterGroupGapS: 1,
    chatterVoicePadS: 0.5,
  };
  const positions = new Map([
    ['a', { x: 0, y: 0, z: 0 }],
    ['b', { x: 1, y: 0, z: 0 }],
  ]);
  const player = { x: 0, y: 0, z: 0 };
  const run = (chatter: HubChatter, seconds: number) => {
    const heard: string[] = [];
    for (let s = 0; s < seconds; s += 0.1) {
      chatter.step(0.1, player, false);
      const id = chatter.activeId;
      if (id && heard.at(-1) !== id) heard.push(id);
    }
    return heard;
  };

  it('grupa przechodzi przez wszystkie tematy, zanim powtórzy pierwszy', () => {
    const chatter = new HubChatter(
      [conv('one', ['a', 'b']), conv('two', ['a', 'b']), conv('three', ['a'])],
      positions,
      t,
    );
    const heard = run(chatter, 40);
    expect(heard.slice(0, 3).sort()).toEqual(['one', 'three', 'two']);
    expect(new Set(heard.slice(0, 3)).size).toBe(3);
  });

  it('nagrana kwestia trwa co najmniej tyle co nagranie i podaje pozycję mówiącego', () => {
    const bus = new EventBus();
    const points: unknown[] = [];
    bus.on('hub_chatter_line', ({ point }) => points.push(point));
    const chatter = new HubChatter(
      [conv('one', ['a', 'b'])],
      positions,
      t,
      bus,
      () => 4,
    );
    chatter.step(0.1, player, false);
    run(chatter, 4.2);
    expect(chatter.line?.npc).toBe('a');
    run(chatter, 0.6);
    expect(points[0]).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('rozmowa z graczem zaczyna od wylosowanej kwestii', () => {
    const texts = [{ id: 'x', name: 'X', role: 'r', lines: ['1', '2', '3'] }];
    const dialogue = new NpcDialogue(texts, () => 2);
    expect(dialogue.talk('x')?.line).toBe('3');
    expect(dialogue.talk('x')?.line).toBe('1');
  });
});

function fakeContext() {
  const started: unknown[] = [];
  const param = () => {
    const p = {
      value: 1,
      setValueAtTime: () => p,
      linearRampToValueAtTime: () => p,
      cancelScheduledValues: () => p,
    };
    return p;
  };
  const node = () => ({
    connect: () => undefined,
    disconnect: () => undefined,
  });
  const ctx = {
    currentTime: 0,
    destination: node(),
    createGain: () => ({ ...node(), gain: param() }),
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createBufferSource: () => {
      const s = {
        ...node(),
        buffer: null as unknown,
        onended: null,
        start: () => started.push(s.buffer),
        stop: () => undefined,
      };
      return s;
    },
    decodeAudioData: async (data: ArrayBuffer) => ({
      duration: 1,
      file: new TextDecoder().decode(data),
    }),
  };
  return { ctx: ctx as unknown as AudioBackend, started };
}

describe('VoicePlayer', () => {
  it('czyta nagraną kwestię z rozmowy i z rozmowy z graczem, pomija nienagrane', async () => {
    const bus = new EventBus();
    const fake = fakeContext();
    const player = new VoicePlayer(bus, {
      getContext: () => fake.ctx,
      tuning,
      masterVolume: () => 1,
      loadFile: async (file) => new TextEncoder().encode(file).buffer,
      lookup: (npc, text) =>
        text === 'nagrana' ? { file: `${npc}.mp3`, durationS: 1 } : null,
    });
    bus.emit('hub_chatter_line', {
      conversation: 'c',
      npc: 'mira',
      text: 'nagrana',
      point: { x: 1, y: 0, z: 0 },
    });
    bus.emit('hub_npc_talk', { npc: 'hela', text: 'bez nagrania' });
    bus.emit('hub_npc_talk', { npc: 'teo', text: 'nagrana' });
    await new Promise((r) => setTimeout(r, 0));
    // mira ucięta przez nowszą kwestię zanim się wczytała — gra tylko teo.
    expect(fake.started).toEqual([{ duration: 1, file: 'teo.mp3' }]);
    expect(player.lastFile).toBe('teo.mp3');
    player.dispose();
  });
});
