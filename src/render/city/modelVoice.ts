import type { EntityId, EventBus } from '../../core/events';
import { Rng } from '../../core/rng';
import { tuning } from '../../core/tuning';
import guide from '../../data/ui/museumGuide.pl.json';
import wieszcz from '../../data/ui/modelVoice.pl.json';

export type VoiceTopic = keyof typeof wieszcz.lines;

/** Kto mówi z ekranów mapy: model językowy (run31) albo przewodnik audio muzeum (run33). */
export const VOICE_TEXTS = { wieszcz, guide } satisfies Record<
  string,
  Omit<typeof wieszcz, 'lines'> & { lines: Record<VoiceTopic, string[]> }
>;
export type VoiceSpeaker = keyof typeof VOICE_TEXTS;

/** Waga tematu: wyższy przerywa niższy, równe i niższe czekają na koniec zdania. */
const WEIGHT: Record<VoiceTopic, number> = {
  idle: 0,
  kill: 1,
  headshot: 1,
  hurt: 1,
  parry: 2,
  power: 1,
  wave: 2,
  mechanism: 3,
  lowHp: 3,
  cleared: 4,
  died: 5,
};

/** Zdanie dzielone na „tokeny” po kilka liter: tak wypisuje je model. */
export function tokenize(text: string): string[] {
  return text.match(/\s?[^\s]{1,4}/gu) ?? [];
}

/**
 * Wypowiedzi modelu językowego mapy: wybiera zdanie do tematu, nie powtarza ostatnich i odsłania je
 * token po tokenie. Czysto kosmetyczne, bez DOM i three.js.
 */
export class ModelVoice {
  tokens: string[] = [];
  shown = 0;
  /** Zmienia się przy każdej zmianie obrazu. */
  revision = 0;
  /** Liczba rozpoczętych zdań. */
  spoken = 0;
  private topic: VoiceTopic = 'idle';
  private next: VoiceTopic | null = null;
  private timeS = 0;
  private readonly rng: Rng;
  private readonly used = new Map<VoiceTopic, number[]>();

  constructor(
    seed: string,
    private readonly speaker: VoiceSpeaker = 'wieszcz',
  ) {
    this.rng = new Rng(seed);
    this.start('idle');
  }

  say(topic: VoiceTopic): void {
    const busy = this.topic !== 'idle' && !this.finished;
    if (busy && WEIGHT[topic] <= WEIGHT[this.topic]) {
      if (!this.next || WEIGHT[topic] > WEIGHT[this.next]) this.next = topic;
      return;
    }
    this.start(topic);
  }

  get finished(): boolean {
    return (
      this.shown >= this.tokens.length && this.timeS >= tuning.modelVoice.holdS
    );
  }

  update(dt: number): void {
    const t = tuning.modelVoice;
    this.timeS += dt;
    if (this.shown < this.tokens.length) {
      while (
        this.timeS >= t.tokenS &&
        this.shown < this.tokens.length &&
        t.tokenS > 0
      ) {
        this.timeS -= t.tokenS;
        this.shown++;
        this.revision++;
      }
      if (this.shown >= this.tokens.length) this.timeS = 0;
      return;
    }
    if (this.next && this.finished) {
      const topic = this.next;
      this.next = null;
      this.start(topic);
    } else if (this.timeS >= t.holdS + t.idleGapS) this.start('idle');
  }

  private start(topic: VoiceTopic): void {
    const lines: readonly string[] = VOICE_TEXTS[this.speaker].lines[topic];
    const used = this.used.get(topic) ?? [];
    const free = lines.map((_, i) => i).filter((i) => !used.includes(i));
    const index = this.rng.pick(free);
    used.push(index);
    if (used.length >= lines.length) used.splice(0, used.length - 1);
    this.used.set(topic, used);
    this.topic = topic;
    this.tokens = tokenize(lines[index]!);
    this.shown = 0;
    this.timeS = 0;
    this.spoken++;
    this.revision++;
  }
}

/** Zdarzenia pokoju → tematy wypowiedzi. Zwraca funkcje wypisujące. */
export function bindModelVoice(
  bus: EventBus,
  player: EntityId,
  say: (topic: VoiceTopic) => void,
): (() => void)[] {
  let low = false;
  return [
    bus.on('enemy_killed', ({ killer, headshot }) => {
      if (killer === player) say(headshot ? 'headshot' : 'kill');
    }),
    bus.on('damage_dealt', ({ target, amount, source }) => {
      if (target === player && amount > 0 && source !== player) say('hurt');
    }),
    bus.on('health_changed', ({ id, current, max }) => {
      if (id !== player) return;
      const now = current > 0 && current / max <= tuning.modelVoice.lowHpShare;
      if (now && !low) say('lowHp');
      low = now;
    }),
    bus.on('parry_success', ({ defender }) => {
      if (defender === player) say('parry');
    }),
    bus.on('power_used', ({ user }) => {
      if (user === player) say('power');
    }),
    bus.on('wave_started', () => say('wave')),
    bus.on('mechanism_used', ({ by }) => {
      if (by === player) say('mechanism');
    }),
    bus.on('room_cleared', () => say('cleared')),
    bus.on('player_died', ({ id }) => {
      if (id === player) say('died');
    }),
  ];
}
