import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Dźwięki dużej hali: gwar głosów, musztra, maszyna drukarska i kowalstwo przy składzie. */
export const STATION_SOUNDS = ['murmur', 'drill', 'press', 'hammer'] as const;
export type StationSound = (typeof STATION_SOUNDS)[number];
export const isStationSound = (kind: string): kind is StationSound =>
  (STATION_SOUNDS as readonly string[]).includes(kind);

type Rules = Tuning['audio']['ambienceStation'];

/** Zapis kołowy: dźwięk wychodzący poza koniec pętli wraca na jej początek, więc nie słychać spoiny. */
function* tone(
  data: Float32Array,
  rate: number,
  at: number,
  span: number,
  sample: (age: number) => number,
): Generator<void> {
  const start = Math.floor(at * rate);
  const count = Math.floor(span * rate);
  for (let j = 0; j < count; j++) {
    if (j % 2048 === 0) yield;
    data[(start + j) % data.length]! += sample(j / rate);
  }
}

/** Sylaby kilku rozmów naraz: ton krtaniowy z dwoma formantami, bez zrozumiałych słów. */
function* murmur(
  data: Float32Array,
  rate: number,
  s: Rules,
  rng: Rng,
): Generator<void> {
  const loopS = data.length / rate;
  for (let voice = 0; voice < s.voices; voice++) {
    const pitch = rng.float(s.pitchMinHz, s.pitchMaxHz);
    const level = rng.float(s.softest, 1);
    let at = rng.float(0, s.pauseMaxS);
    while (at < loopS) {
      for (let n = rng.int(s.syllablesMin, s.syllablesMax); n > 0; n--) {
        const span = rng.float(s.syllableMinS, s.syllableMaxS);
        const hz = pitch * rng.float(1 - s.pitchDrift, 1 + s.pitchDrift);
        const first = rng.float(s.formant1MinHz, s.formant1MaxHz);
        const second = rng.float(s.formant2MinHz, s.formant2MaxHz);
        const partials: [number, number][] = [];
        for (let k = 1; k <= s.partials; k++) {
          const near = (f: number) =>
            Math.exp(-(((k * hz - f) / s.formantWidthHz) ** 2));
          partials.push([
            2 * Math.PI * k * hz,
            (near(first) + near(second) * s.formant2Gain + s.partialFloor) / k,
          ]);
        }
        yield* tone(data, rate, at, span, (age) => {
          let v = 0;
          for (const [w, g] of partials) v += Math.sin(w * age) * g;
          return v * level * Math.sin((Math.PI * age) / span) ** 2;
        });
        at += span * s.syllableStep;
      }
      at += rng.float(s.pauseMinS, s.pauseMaxS);
    }
  }
}

/** Szereg uderza stopami równo; pierwszy krok z pary jest mocniejszy. */
function* drill(
  data: Float32Array,
  rate: number,
  s: Rules,
  rng: Rng,
): Generator<void> {
  const beats = Math.round(data.length / rate / s.drillBeatS / 2) * 2;
  const beatS = data.length / rate / beats;
  for (let beat = 0; beat < beats; beat++)
    for (let man = 0; man < s.drillFeet; man++) {
      const level = (beat % 2 ? s.drillWeak : 1) * rng.float(s.softest, 1);
      const hz = s.drillHz * rng.float(1 - s.pitchDrift, 1 + s.pitchDrift);
      yield* tone(
        data,
        rate,
        beat * beatS + rng.float(0, s.drillSpreadS),
        s.drillStepS,
        (age) =>
          level *
          Math.exp(-age / s.drillDecayS) *
          (Math.sin(2 * Math.PI * hz * age) +
            (rng.next() * 2 - 1) * s.drillScuff),
      );
    }
}

/** Maszyna rotacyjna: dwa stuki na obrót i szelest papieru między nimi. */
function* press(
  data: Float32Array,
  rate: number,
  s: Rules,
  rng: Rng,
): Generator<void> {
  const turns = Math.round(data.length / rate / s.pressTurnS);
  const turnS = data.length / rate / turns;
  for (let turn = 0; turn < turns; turn++) {
    for (const [offset, hz, level] of [
      [0, s.pressLowHz, 1],
      [s.pressSecondAt, s.pressHighHz, s.pressSecondGain],
    ] as const)
      yield* tone(
        data,
        rate,
        (turn + offset) * turnS,
        s.pressKnockS,
        (age) =>
          level *
          Math.exp(-age / s.pressDecayS) *
          (Math.sin(2 * Math.PI * hz * age) +
            (rng.next() * 2 - 1) * s.pressRattle),
      );
    const span = turnS * s.pressPaperShare;
    yield* tone(
      data,
      rate,
      (turn + s.pressSecondAt / 2) * turnS,
      span,
      (age) =>
        (rng.next() * 2 - 1) *
        s.pressPaperGain *
        Math.sin((Math.PI * age) / span) ** 2,
    );
  }
}

/** Młotek na pancerzu: krótkie serie, metal dzwoni nieharmonicznie. */
function* hammer(
  data: Float32Array,
  rate: number,
  s: Rules,
  rng: Rng,
): Generator<void> {
  const loopS = data.length / rate;
  let at = rng.float(0, s.hammerPauseMinS);
  while (at < loopS) {
    const base = s.hammerHz * rng.float(1 - s.pitchDrift, 1 + s.pitchDrift);
    for (let n = rng.int(s.hammerMin, s.hammerMax); n > 0; n--) {
      const level = rng.float(s.softest, 1);
      yield* tone(data, rate, at, s.hammerRingS, (age) => {
        let v = 0;
        for (const [ratio, gain] of s.hammerPartials)
          v +=
            Math.sin(2 * Math.PI * base * ratio! * age) *
            gain! *
            Math.exp((-age * ratio!) / s.hammerDecayS);
        return v * level;
      });
      at += s.hammerGapS * rng.float(1 - s.pitchDrift, 1 + s.pitchDrift);
    }
    at += rng.float(s.hammerPauseMinS, s.hammerPauseMaxS);
  }
}

const RENDER = { murmur, drill, press, hammer };

/** Pogłos sklepienia: odbicia liczone kołowo, więc ogon ostatniej sylaby słychać na początku pętli. */
function* vault(data: Float32Array, rate: number, s: Rules): Generator<void> {
  for (const [delayS, gain] of s.echoes) {
    const lag = Math.floor(delayS! * rate);
    if (lag <= 0 || lag >= data.length) continue;
    // Drugi obieg domyka pętlę sprzężenia.
    for (let i = 0; i < data.length; i++) {
      if (i % 4096 === 0) yield;
      data[i]! += data[(i - lag + data.length) % data.length]! * gain!;
    }
  }
}

/** Renderuje pętlę do `data`; poziom szczytowy zawsze ten sam. */
export function* renderStationSound(
  kind: StationSound,
  data: Float32Array,
  rate: number,
  rules: Rules,
  rng: Rng,
): Generator<void> {
  yield* RENDER[kind](data, rate, rules, rng);
  yield* vault(data, rate, rules);
  let peak = 0;
  for (let i = 0; i < data.length; i++)
    peak = Math.max(peak, Math.abs(data[i]!));
  if (peak > 0)
    for (let i = 0; i < data.length; i++) data[i]! *= rules.peak / peak;
}
