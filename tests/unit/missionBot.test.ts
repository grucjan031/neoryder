import { expect, it } from 'vitest';
import { MissionBot, type BotView } from '../../src/bot/missionBot';
import { tuning } from '../../src/core/tuning';
import { SIM_DT } from '../../src/core/loop';
const start = { x: 0, y: 0, z: 0 };
const end = { x: 0, y: 0, z: -20 };
const view: BotView = {
  position: start,
  yaw: 0,
  pitch: 0,
  hp: 100,
  maxHp: 100,
  objectives: { a: 'active' },
  state: 'playing',
  enemies: [],
};
it('podczas jazdy windą odpiera bliskiego przeciwnika bez tarczy', () => {
  const bot = new MissionBot(
    [{ id: 'a', point: start, ride: true, kind: 'reach' }],
    undefined,
    true,
  );
  const input = bot.next({
    ...view,
    enemies: [
      {
        x: 0,
        y: tuning.player.eyeHeight - tuning.player.capsuleHeight / 2,
        z: -3,
      },
    ],
  });
  expect(input.held.has('attack')).toBe(true);
  expect(input.held.has('power')).toBe(true);
});
it('na podejściu do rampy M09 idzie do celu pod ostrzałem', () => {
  const bot = new MissionBot(
    [{ id: 'cp-rampa', point: end }],
    undefined,
    false,
    true,
    undefined,
    'm09-brat',
    true,
  );
  expect(
    bot
      .next({ ...view, enemies: [{ x: 0, y: 1, z: -3 }] })
      .held.has('moveForward'),
  ).toBe(true);
});
it('skręca do węzła grafu z ograniczoną prędkością', () => {
  const bot = new MissionBot([{ id: 'a', point: end }], {
    path: () => [start, { x: 10, y: 0, z: 0 }, end],
  });
  expect(
    bot.next(view).lookDelta.x * tuning.player.lookSensitivity,
  ).toBeCloseTo(tuning.bot.turnRadS * SIM_DT);
});
it('M13 podchodzi bliżej na skrzydle w assist, zachowując dystans na Normalnym', () => {
  const approach = (assist: boolean) =>
    new MissionBot(
      [{ id: 'a', point: end }],
      undefined,
      false,
      true,
      undefined,
      'm13-kamerton',
      assist,
    ).next({ ...view, enemies: [{ x: 0, y: 1, z: -15 }] }).held;
  expect(approach(false).has('moveBack')).toBe(true);
  expect(approach(true).has('moveBack')).toBe(false);
});
it('M18 w assist skraca dystans, a na normalnym prowadzi ostrzał z dystansu', () => {
  const approach = (assist: boolean) =>
    new MissionBot(
      [{ id: 'wezel', point: end }],
      undefined,
      false,
      true,
      undefined,
      'm18-strojenie',
      assist,
    ).next({ ...view, enemies: [end] }).held;
  expect(approach(true).has('moveForward')).toBe(true);
  expect(approach(false).has('moveForward')).toBe(false);
});
it('M20 utrzymuje interakcję i porusza się w obronie konsoli pod ostrzałem', () => {
  const bot = new MissionBot(
    [{ id: 'a', kind: 'defend', point: start, guardRadius: 2 }],
    undefined,
    false,
    true,
    undefined,
    'm20-cisza',
  );
  const held = bot.next({ ...view, enemies: [{ x: 0, y: 1, z: -4 }] }).held;
  expect(held.has('power2')).toBe(true);
  expect(held.has('moveRight')).toBe(true);
});
it('M20 okrąża odsłonięty rdzeń i ponawia skok dopiero po lądowaniu', () => {
  const bot = new MissionBot(
    [{ id: 'rdzen', point: end, shoot: end }],
    undefined,
    false,
    true,
    undefined,
    'm20-cisza',
  );
  const input = bot.next({ ...view, grounded: true });
  expect(input.held.has('moveForward')).toBe(false);
  expect(input.held.has('moveLeft')).toBe(true);
  expect(input.held.has('attack')).toBe(true);
  expect(input.pressed.has('jump')).toBe(true);
  expect(bot.next({ ...view, grounded: false }).released.has('jump')).toBe(
    true,
  );
  expect(bot.next({ ...view, grounded: true }).pressed.has('jump')).toBe(true);
});
it('wybiera bliższego widocznego przeciwnika i pomija zaliczony cel', () => {
  const bot = new MissionBot([
    { id: 'a', point: end },
    { id: 'b', point: start },
  ]);
  const shot = bot.next({
    ...view,
    objectives: { a: 'done', b: 'active' },
    enemies: [
      { x: 10, y: 0, z: 0 },
      {
        x: 0,
        y: tuning.player.eyeHeight - tuning.player.capsuleHeight / 2,
        z: -4,
      },
    ],
  });
  expect(bot.target).toBe('b');
  expect(shot.held.has('attack')).toBe(true);
});
it('omija zasłonięty cel i rusza dalej, gdy nie ma linii strzału', () => {
  const bot = new MissionBot([{ id: 'a', point: end }]);
  const y = tuning.player.eyeHeight - tuning.player.capsuleHeight / 2;
  const front = { x: 0, y, z: -4 };
  const side = { x: 8, y, z: 0 };
  const blocked = bot.next({
    ...view,
    enemies: [front],
    obstructed: () => true,
  });
  expect(blocked.held.has('attack')).toBe(false);
  expect(blocked.held.has('moveForward')).toBe(true);
  const clear = bot.next({
    ...view,
    yaw: -Math.PI / 2,
    enemies: [front, side],
    obstructed: (target) => target === front,
  });
  expect(clear.pressed.has('attack')).toBe(true);
  expect(clear.lookDelta.x).toBeCloseTo(0);
});
it('próbuje skoku i obejścia przed zgłoszeniem utknięcia', () => {
  const bot = new MissionBot([{ id: 'a', point: end }]);
  const actions = new Set<string>();
  for (let i = 0; i <= Math.ceil(tuning.bot.stuckS / SIM_DT); i++)
    for (const action of bot.next(view).pressed) actions.add(action);
  expect(actions.has('jump')).toBe(true);
  expect(actions.has('moveLeft') || actions.has('moveRight')).toBe(true);
  expect(bot.stuck).toBe(true);
});
it('czeka na otwarcie zastawki przez pełne odliczanie bez fałszywego utknięcia', () => {
  const bot = new MissionBot([
    { id: 'a', point: end, kind: 'killBoss', waitForClock: true },
  ]);
  for (let i = 0; i < 72 / SIM_DT; i++) bot.next(view);
  expect(bot.stuck).toBe(false);
});
