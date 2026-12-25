import { describe, expect, it } from 'vitest';
import englishTexts from '../../src/data/i18n/en/hub/crowd.pl.json';
import hideoutData from '../../src/data/hub/hideout.json';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import {
  HubCrowd,
  crowdHeight,
  hubCrowd,
  hubCrowdTexts,
  type CrowdPerson,
  type HubCrowdDef,
} from '../../src/world/hubCrowd';
import { hubMovement, movementHeadcount } from '../../src/world/hubMovement';
import { loadHubLayout } from '../../src/world/hubSchema';

const DT = 1 / 30;
/** Koniec gry: najwyższy poziom gracza i kryjówki, cała kampania. */
const FULL = movementHeadcount({
  playerLevel: 30,
  hideoutLevel: 10,
  missions: 20,
});
const FAR = { x: 500, y: 0, z: 500 };
const crowdAt = (headcount: number, def: HubCrowdDef = hubCrowd) =>
  new HubCrowd(def, headcount, new Rng('tlum'), tuning.hub);
const layout = loadHubLayout(hideoutData);
const named = layout.npcs!.filter(({ position: p }) => (p.y ?? 0) < -3);
const others = named.map(({ position: p }) => ({ x: p.x, y: p.y!, z: p.z }));
const place = (p: CrowdPerson) =>
  `${p.cast}@${p.position.x.toFixed(2)},${p.position.z.toFixed(2)}`;

describe('kto jest w Kamiennej Dolnej', () => {
  const stages = hubMovement.stages.map(({ from }) =>
    Math.max(from, hubMovement.base),
  );

  it('na każdym etapie przybywa ludzi i nikt nie znika', () => {
    let before = new Set<string>();
    for (const headcount of stages) {
      const now = new Set(crowdAt(headcount).people.map(place));
      expect(now.size).toBeGreaterThan(before.size);
      for (const p of before) expect(now.has(p), p).toBe(true);
      before = now;
    }
    expect(crowdAt(hubMovement.base).people.length).toBeGreaterThan(30);
    expect(crowdAt(FULL).people.length).toBeGreaterThan(200);
    // Każdy wpis tłumu jest osiągalny w grze.
    const last = Math.max(...hubCrowd.figures.map(({ from }) => from));
    expect(last).toBeLessThanOrEqual(FULL);
    // Tablica nie kłamie w dół: widać najwyżej tylu, ilu liczy ruch.
    for (const headcount of [...stages, FULL])
      expect(crowdAt(headcount).people.length + named.length).toBeLessThan(
        headcount + 20,
      );
  });

  it('obok siebie nie stoją dwie te same sylwetki', () => {
    const people = crowdAt(FULL).people.filter(({ walker }) => !walker);
    for (const a of people)
      for (const b of people)
        if (a.id < b.id && a.cast === b.cast)
          expect(
            Math.hypot(
              a.position.x - b.position.x,
              a.position.y - b.position.y,
              a.position.z - b.position.z,
            ),
            `${place(a)} i ${place(b)}`,
          ).toBeGreaterThan(1.6);
  });

  it('nikt nie stoi w nikim ani w mieszkańcu z imieniem', () => {
    const people = crowdAt(FULL).people.filter(({ walker }) => !walker);
    const spots = [...people.map(({ position }) => position), ...others];
    spots.forEach((a, i) =>
      spots.slice(i + 1).forEach((b) => {
        if (Math.abs(a.y - b.y) < 0.6)
          expect(
            Math.hypot(a.x - b.x, a.z - b.z),
            `${a.x},${a.z} i ${b.x},${b.z}`,
          ).toBeGreaterThan(0.5);
      }),
    );
  });
});

describe('ruch po trasach', () => {
  it('przez dziesięć minut wszyscy krążą, nikt nie utyka i nie wchodzi w drugiego', () => {
    const crowd = crowdAt(FULL);
    const still = new Map<number, number>();
    const walked = new Map<number, number>();
    let clash = 0;
    for (let t = 0; t < 600; t += DT) {
      crowd.step(DT, FAR, 0, others);
      crowd.walkers.forEach((w, i) => {
        const p = w.people[0]!;
        const moved = Math.hypot(
          p.position.x - p.previous.x,
          p.position.z - p.previous.z,
        );
        walked.set(i, (walked.get(i) ?? 0) + moved);
        still.set(i, w.moving ? 0 : (still.get(i) ?? 0) + DT);
        expect(still.get(i), `trasa ${w.lane}, idący ${i}`).toBeLessThan(75);
      });
      for (const a of crowd.walkers)
        for (const b of crowd.walkers)
          if (
            a !== b &&
            !a.people[0]!.hidden &&
            !b.people[0]!.hidden &&
            Math.abs(a.position.y - b.position.y) < 1 &&
            Math.hypot(
              a.position.x - b.position.x,
              a.position.z - b.position.z,
            ) < 0.4
          )
            clash += DT;
    }
    for (const [i, m] of walked) expect(m, `idący ${i}`).toBeGreaterThan(60);
    // Mijanka na skrzyżowaniu może się otrzeć, ale nikt nie idzie w kimś.
    expect(clash / 2 / crowd.walkers.length).toBeLessThan(1);
  }, 60_000);

  it('idący staje przed graczem i rusza, gdy ten zejdzie z drogi', () => {
    const crowd = crowdAt(hubMovement.base);
    const walker = crowd.walkers.find(({ moving, def }) => {
      return moving && def.team.length === 1;
    })!;
    crowd.step(DT, FAR, 0);
    const { position, yaw } = walker;
    const player = {
      x: position.x + Math.sin(yaw) * 1.4,
      y: position.y + 0.9,
      z: position.z + Math.cos(yaw) * 1.4,
    };
    for (let t = 0; t < 4; t += DT) crowd.step(DT, player, position.y);
    expect(walker.moving).toBe(false);
    expect(
      Math.hypot(player.x - position.x, player.z - position.z),
    ).toBeGreaterThan(0.6);
    for (let t = 0; t < 2; t += DT) crowd.step(DT, FAR, 0);
    expect(walker.moving || walker.pauseS > 0).toBe(true);
  });

  it('ładunek znika z rąk po odłożeniu i wraca po podniesieniu', () => {
    const lane = hubCrowd.lanes.findIndex(({ points }) =>
      points.some(({ stop }) => stop?.cargo === 'unload'),
    );
    expect(lane).toBeGreaterThanOrEqual(0);
    const crowd = crowdAt(FULL);
    const walker = crowd.walkers.find((w) => w.lane === lane)!;
    const seen = new Set<boolean>();
    for (let t = 0; t < 400; t += DT) {
      crowd.step(DT, FAR, 0, others);
      seen.add(walker.loaded);
    }
    expect([...seen].sort()).toEqual([false, true]);
  }, 30_000);
});

describe('reakcja na gracza', () => {
  it('stojący obraca głowę, a zajęty ćwiczeniem nie', () => {
    const crowd = crowdAt(FULL);
    const free = crowd.people.find((p) => p.clip === 'talk' && !p.walker)!;
    const busy = crowd.people.find((p) => p.clip === 'jab')!;
    for (const [p, turns] of [
      [free, true],
      [busy, false],
    ] as const) {
      const player = {
        x: p.position.x + Math.sin(p.baseYaw + 1) * 1.5,
        y: p.position.y + 0.9,
        z: p.position.z + Math.cos(p.baseYaw + 1) * 1.5,
      };
      for (let t = 0; t < 1.5; t += DT) crowd.step(DT, player, p.position.y);
      expect(Math.abs(p.headYaw) > 0.3).toBe(turns);
    }
  });

  it('kwestie grupy nie powtarzają się, dopóki są inne, a późne czekają na etap', () => {
    const crowd = crowdAt(FULL);
    const group = hubCrowdTexts.groups.find(({ late }) => late)!;
    const person = crowd.people.find((p) => p.group === group.id)!;
    const lines = (stage: number, count: number) =>
      Array.from(
        { length: count },
        () => crowd.say(person, stage, () => 1)!.text,
      );
    const early = lines(1, group.lines.length);
    expect(new Set(early)).toEqual(new Set(group.lines));
    const all = [...group.lines, ...group.late!.lines];
    expect(new Set(lines(5, all.length))).toEqual(new Set(all));
  });
});

describe('dane i teksty', () => {
  it('każda grupa z tłumu ma podpis i kwestie, a każdy tekst swoich ludzi', () => {
    const used = new Set([
      ...hubCrowd.figures.map(({ group }) => group),
      ...hubCrowd.lanes.map(({ group }) => group),
    ]);
    expect([...used].sort()).toEqual(
      hubCrowdTexts.groups.map(({ id }) => id).sort(),
    );
  });

  it('angielski ma tyle samo kwestii co polski', () => {
    for (const group of hubCrowdTexts.groups) {
      const en = englishTexts.groups.find(({ id }) => id === group.id) as
        { lines: string[]; late?: { lines: string[] } } | undefined;
      expect(en?.lines.length, group.id).toBe(group.lines.length);
      expect(en?.late?.lines.length, group.id).toBe(group.late?.lines.length);
    }
    expect(englishTexts.megaphone.lines).toHaveLength(
      hubCrowdTexts.megaphone.lines.length,
    );
  });

  it('siedzący i leżący są niżsi od stojących', () => {
    expect(crowdHeight('lie')).toBeLessThan(crowdHeight('sit'));
    expect(crowdHeight('sit')).toBeLessThan(crowdHeight('idle'));
  });
});
