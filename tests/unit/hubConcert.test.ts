import { expect, it } from 'vitest';
import { concertSong } from '../../src/audio/concertSong';
import { LoopLibrary, loadLoops } from '../../src/audio/loops';
import type { AudioBackend } from '../../src/audio/synth';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { HubConcert } from '../../src/world/hubConcert';

const STAGE = { x: -12, y: 1.3, z: -17.7 };
const FAR = { x: 30, y: 0, z: 0 };
const setup = () => {
  const bus = new EventBus();
  const phases: string[] = [];
  bus.on('hub_concert', ({ phase }) => phases.push(phase));
  const concert = new HubConcert(STAGE, 10, tuning.hub, new Rng('k'), bus);
  return { concert, phases };
};
const run = (c: HubConcert, seconds: number, at = STAGE) => {
  const out: string[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const event = c.step(1 / 60, at);
    if (event) out.push(event);
  }
  return out;
};

it('koncert czeka na słuchacza, gra całą piosenkę i robi przerwę', () => {
  const { concert, phases } = setup();
  run(concert, 60, FAR);
  expect(concert.playing).toBe(false);
  expect(run(concert, 1)).toEqual(['start']);
  expect(run(concert, 10)).toEqual(['end']);
  expect(run(concert, tuning.hub.concertGapS.min - 2)).toEqual([]);
  expect(phases).toEqual(['start', 'end']);
});

it('wyjście z baru oddaje głos szafie, powrót ją ucisza; koniec z daleka nie ma komentarza', () => {
  const { concert, phases } = setup();
  concert.force();
  run(concert, 1);
  run(concert, 1, FAR);
  run(concert, 1);
  expect(run(concert, 9, FAR)).toEqual([]);
  expect(phases).toEqual(['start', 'near', 'far', 'near', 'far', 'end']);
});

it('koncert to nagranie grane raz od miejsca, w którym jest piosenka', async () => {
  const param = () => ({ value: 0, setValueAtTime: () => {} });
  const node = () => ({ connect: () => {}, disconnect: () => {} });
  const starts: number[] = [];
  const source = {
    ...node(),
    loop: true,
    start: (_at: number, offset: number) => starts.push(offset),
    stop: () => {},
  };
  const ctx = {
    currentTime: 0,
    createGain: () => ({ ...node(), gain: param() }),
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createBufferSource: () => source,
    decodeAudioData: async () => ({}),
  } as unknown as AudioBackend;
  const loops = loadLoops();
  expect(loops.ambience.concert!.lengthS).toBe(concertSong.durationS);
  const library = new LoopLibrary(
    ctx,
    loops,
    tuning.audio,
    async () => new ArrayBuffer(1),
  );
  const out = ctx.createGain();
  expect(library.create('concert', out, new Rng('k'), 12)).toBeNull();
  await library.request('concert');
  library.create('concert', out, new Rng('k'), 12);
  expect(source.loop).toBe(false);
  expect(starts).toEqual([12]);
});
