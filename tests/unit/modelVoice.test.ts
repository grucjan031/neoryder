import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import pl from '../../src/data/ui/modelVoice.pl.json';
import en from '../../src/data/i18n/en/ui/modelVoice.pl.json';
import guidePl from '../../src/data/ui/museumGuide.pl.json';
import guideEn from '../../src/data/i18n/en/ui/museumGuide.pl.json';
import {
  bindModelVoice,
  ModelVoice,
  tokenize,
} from '../../src/render/city/modelVoice';
import type { VoiceTopic } from '../../src/render/city/modelVoice';
import { wrapTokens } from '../../src/render/city/voiceScreen';

const run = (voice: ModelVoice, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) voice.update(1 / 60);
};

describe('głos modelu', () => {
  it('tokeny składają się z powrotem w całe zdanie', () => {
    for (const line of Object.values(pl.lines).flat())
      expect(tokenize(line).join('')).toBe(line);
  });

  it('odsłania zdanie do końca, a potem przechodzi do kolejnego', () => {
    const voice = new ModelVoice('test');
    const first = voice.tokens.join('');
    run(voice, voice.tokens.length * tuning.modelVoice.tokenS + 0.1);
    expect(voice.shown).toBe(voice.tokens.length);
    run(voice, tuning.modelVoice.holdS + tuning.modelVoice.idleGapS + 0.1);
    expect(voice.tokens.join('')).not.toBe(first);
  });

  it('ważniejszy temat przerywa, lżejszy czeka na koniec zdania', () => {
    const voice = new ModelVoice('test');
    const from = (topic: VoiceTopic) =>
      pl.lines[topic].includes(voice.tokens.join(''));
    voice.say('kill');
    expect(from('kill')).toBe(true);
    voice.say('lowHp');
    expect(from('lowHp')).toBe(true);
    voice.say('kill');
    expect(from('lowHp')).toBe(true);
    run(
      voice,
      voice.tokens.length * tuning.modelVoice.tokenS +
        tuning.modelVoice.holdS +
        0.2,
    );
    expect(from('kill')).toBe(true);
  });

  it('nie powtarza zdania, póki są inne', () => {
    const voice = new ModelVoice('test');
    const seen = new Set<string>();
    for (let i = 0; i < pl.lines.wave.length; i++) {
      voice.say('wave');
      seen.add(voice.tokens.join(''));
      run(voice, 20);
    }
    expect(seen.size).toBe(pl.lines.wave.length);
  });

  it('próg małego zdrowia zgłasza się raz na zejście', () => {
    const bus = new EventBus();
    const said: VoiceTopic[] = [];
    const off = bindModelVoice(bus, 1, (topic) => said.push(topic));
    for (const current of [90, 20, 10, 80, 20])
      bus.emit('health_changed', { id: 1, current, max: 100 });
    bus.emit('health_changed', { id: 2, current: 1, max: 100 });
    expect(said).toEqual(['lowHp', 'lowHp']);
    off.forEach((f) => f());
    bus.emit('wave_started', { wave: 1 } as never);
    expect(said).toHaveLength(2);
  });

  it('łamie wiersze tylko między słowami', () => {
    const rows = wrapTokens(
      tokenize('Podłoga jest podniesiona, żebym słyszał kroki.'),
      14,
      (text) => text.length,
    );
    expect(rows.length).toBeGreaterThan(2);
    expect(rows.map((r) => r.join('').trim()).join(' ')).toBe(
      'Podłoga jest podniesiona, żebym słyszał kroki.',
    );
  });

  it('angielski ma te same tematy i liczbę zdań', () => {
    for (const [topic, lines] of Object.entries(pl.lines))
      expect(en.lines[topic as VoiceTopic]).toHaveLength(lines.length);
    for (const [topic, lines] of Object.entries(guidePl.lines))
      expect(guideEn.lines[topic as VoiceTopic]).toHaveLength(lines.length);
  });

  it('przewodnik muzeum mówi własnymi zdaniami o tych samych zdarzeniach', () => {
    expect(Object.keys(guidePl.lines).sort()).toEqual(
      Object.keys(pl.lines).sort(),
    );
    const voice = new ModelVoice('test', 'guide');
    for (const topic of Object.keys(guidePl.lines) as VoiceTopic[]) {
      voice.say(topic);
      run(voice, 30);
      expect(Object.values(guidePl.lines).flat()).toContain(
        voice.tokens.join(''),
      );
    }
  });
});
