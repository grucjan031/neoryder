import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import enData from '../../src/data/i18n/en/hub/puppets.pl.json';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import {
  HubPuppets,
  PUPPETS,
  currentPlay,
  hubPuppets,
  puppetsSchema,
} from '../../src/world/hubPuppets';

const t = tuning.hub;
const DT = 1 / 60;
const stage = { x: 0, y: 1, z: 0 };
const open = (id = 'start') => {
  const bus = new EventBus();
  const sounds: string[] = [];
  bus.on('hub_toy', ({ kind }) => sounds.push(kind));
  const play = hubPuppets.plays.find((p) => p.id === id)!;
  return { sim: new HubPuppets(play, stage, t, bus), sounds, play };
};

describe('teatrzyk na korbę', () => {
  it('repertuar idzie za kampanią', () => {
    const done = new Set<string>();
    expect(currentPlay(hubPuppets.plays, done).id).toBe('start');
    for (const { id, after } of hubPuppets.plays.slice(1)) {
      done.add(after!);
      expect(currentPlay(hubPuppets.plays, done).id).toBe(id);
    }
  });

  it('angielska wersja ma tę samą obsadę i ruchy', () => {
    const en = puppetsSchema.parse(enData);
    const shape = ({ plays }: typeof en) =>
      plays.map(({ id, after, cast, lines }) => ({
        id,
        after,
        cast,
        lines: lines.map(({ who, move }) => [who, move]),
      }));
    expect(shape(en)).toEqual(shape(hubPuppets));
    for (const who of PUPPETS) {
      expect(en.names[who]).toBeTruthy();
      expect(existsSync(`public/assets/models/city/kz_puppet_${who}.glb`)).toBe(
        true,
      );
    }
  });

  it('gra kwestie po kolei i kończy oklaskami', () => {
    const { sim, sounds, play } = open();
    const spoken = [sim.start()!.text];
    expect(sim.start()).toBeNull();
    let end = false;
    for (let s = 0; s < 90 && !end; s += DT) {
      const step = sim.step(DT, stage);
      if (step === 'end') end = true;
      else if (step && step !== 'left') spoken.push(step.text);
    }
    expect(end).toBe(true);
    expect(sim.playing).toBe(false);
    expect(spoken).toEqual(play.lines.map(({ text }) => text));
    expect(sounds.at(0)).toBe('crank');
    expect(sounds.at(-1)).toBe('clap');
    expect(sounds.filter((s) => s === 'puppetFall')).toHaveLength(1);
  });

  it('przerywa bez oklasków, gdy widownia odejdzie', () => {
    const { sim, sounds } = open();
    sim.start();
    const far = { ...stage, x: t.puppetLeaveM + 1 };
    expect(sim.step(DT, far)).toBe('left');
    expect(sim.playing).toBe(false);
    expect(sounds).not.toContain('clap');
  });

  it('lalki nie wychodzą poza scenę, a przewrócony Maszt już nie wstaje', () => {
    for (const { id, cast, lines } of hubPuppets.plays) {
      const { sim } = open(id);
      sim.start();
      let fell = false;
      for (let s = 0; s < 90 && sim.playing; s += DT) {
        for (const { who } of cast) {
          const pose = sim.pose(who);
          expect(Math.abs(pose.x)).toBeLessThanOrEqual(0.5);
          expect(pose.y).toBeGreaterThanOrEqual(0);
          expect(pose.y).toBeLessThan(0.2);
        }
        if (sim.line !== null && lines[sim.line - 1]?.move === 'fall')
          fell = true;
        if (fell) expect(sim.pose('maszt').tilt).toBe(t.puppetFallRad);
        sim.step(DT, stage);
      }
    }
  });
});
