import { describe, expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { AutoResolution } from '../../src/render/autoResolution';

const t = tuning.autoResolution;

/** Symuluje `seconds` gry; `cost` daje czas klatki przy skali, monitor zaokrągla go do odświeżania. */
function play(
  auto: AutoResolution,
  seconds: number,
  cost: (scale: number) => number,
  vsyncMs = 1000 / 60,
): number[] {
  const scales: number[] = [];
  for (let ms = 0; ms < seconds * 1000;) {
    const frame = Math.ceil(cost(auto.scale) / vsyncMs - 1e-6) * vsyncMs;
    if (auto.frame(frame)) scales.push(auto.scale);
    ms += frame;
  }
  return scales;
}

describe('AutoResolution', () => {
  it('nie rusza rozdzielczości, gdy gra trzyma 60 kl./s, mimo pojedynczych zacięć', () => {
    const auto = new AutoResolution(t);
    let frame = 0;
    expect(play(auto, 60, () => (frame++ % 30 === 0 ? 90 : 12))).toEqual([]);
    expect(auto.scale).toBe(1);
  });

  it('przy zbyt wolnej karcie schodzi do skali, przy której klatka mieści się w budżecie', () => {
    const auto = new AutoResolution(t);
    play(auto, 12, (scale) => 4 + 22 * scale ** 2);
    expect(4 + 22 * auto.scale ** 2).toBeLessThanOrEqual(1000 / 60);
    expect(auto.scale).toBeGreaterThanOrEqual(0.6);
  });

  it('nie schodzi poniżej dolnej granicy', () => {
    const auto = new AutoResolution(t);
    play(auto, 40, (scale) => 10 + 120 * scale ** 2);
    expect(auto.scale).toBe(t.minScale);
  });

  it('gdy ogranicza procesor, wraca do pełnej rozdzielczości i długo nie próbuje', () => {
    const auto = new AutoResolution(t);
    const changes = play(auto, 30, () => 40);
    expect(changes).toHaveLength(3);
    expect(auto.scale).toBe(1);
  });

  it('na monitorze 50 Hz nie obniża na stałe', () => {
    const auto = new AutoResolution(t);
    play(auto, 30, () => 8, 20);
    expect(auto.scale).toBe(1);
  });

  it('po lżejszym miejscu wraca do pełnej rozdzielczości, a nieudane próby są coraz rzadsze', () => {
    const auto = new AutoResolution(t);
    const heavy = (scale: number) => 30 * scale ** 2;
    const early = play(auto, 60, heavy).length;
    const late = play(auto, 60, heavy).length;
    expect(auto.scale).toBeLessThan(1);
    expect(late).toBeLessThan(early);
    play(auto, 1200, () => 6);
    expect(auto.scale).toBe(1);
  });

  it('przerwa (pauza) odrzuca zebrane klatki, a bardzo długa klatka nie jest próbką', () => {
    const auto = new AutoResolution(t);
    play(auto, t.startDelayS + 0.8, () => 50);
    auto.interrupt();
    expect(auto.frame(5000)).toBe(false);
    expect(play(auto, 5, () => 8)).toEqual([]);
  });
});
