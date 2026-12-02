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
it('skręca do węzła grafu z ograniczoną prędkością', () => {
  const bot = new MissionBot([{ id: 'a', point: end }], {
    path: () => [start, { x: 10, y: 0, z: 0 }, end],
  });
  expect(
    bot.next(view).lookDelta.x * tuning.player.lookSensitivity,
  ).toBeCloseTo(tuning.bot.turnRadS * SIM_DT);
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
it('próbuje skoku i obejścia przed zgłoszeniem utknięcia', () => {
  const bot = new MissionBot([{ id: 'a', point: end }]);
  const actions = new Set<string>();
  for (let i = 0; i <= Math.ceil(tuning.bot.stuckS / SIM_DT); i++)
    for (const action of bot.next(view).pressed) actions.add(action);
  expect(actions.has('jump')).toBe(true);
  expect(actions.has('moveLeft') || actions.has('moveRight')).toBe(true);
  expect(bot.stuck).toBe(true);
});
