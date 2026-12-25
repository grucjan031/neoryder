import { expect, it } from 'vitest';
import {
  STATION_SOUNDS,
  renderStationSound,
} from '../../src/audio/stationSounds';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';

const RATE = 16_000;
const render = (kind: (typeof STATION_SOUNDS)[number], seed = 'stacja') => {
  const data = new Float32Array(RATE * 8);
  const steps = renderStationSound(
    kind,
    data,
    RATE,
    tuning.audio.ambienceStation,
    new Rng(seed),
  );
  while (!steps.next().done);
  return data;
};

it.each(STATION_SOUNDS)(
  '%s: pętla bez trzasku, z ustalonym poziomem i bez ciszy',
  (kind) => {
    const data = render(kind);
    const peak = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    expect(peak).toBeCloseTo(tuning.audio.ambienceStation.peak, 3);
    // Spoina pętli nie skacze bardziej niż sygnał w środku.
    let jump = 0;
    for (let i = 1; i < data.length; i++)
      jump = Math.max(jump, Math.abs(data[i]! - data[i - 1]!));
    expect(Math.abs(data[0]! - data.at(-1)!)).toBeLessThanOrEqual(jump);
    // W każdych dwóch sekundach coś słychać.
    for (let from = 0; from < data.length; from += RATE * 2) {
      const part = data.subarray(from, from + RATE * 2);
      const rms = Math.sqrt(part.reduce((n, v) => n + v * v, 0) / part.length);
      expect(rms).toBeGreaterThan(0.005);
    }
    expect(render(kind)).toEqual(data);
  },
);
