import { describe, expect, it } from 'vitest';
import {
  analyzeAct,
  lowReserve,
  measureWave,
  renderMissionReport,
  severity,
  trend,
} from '../../src/balance/missionBalance';
import { runBalance } from '../../src/balance/simulator';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { missionCatalog } from '../../src/world/missionCatalog';

const balance = runBalance();
const act = analyzeAct(balance);

describe('raport balansu misji', () => {
  it('odwzorowuje każde spotkanie poziomu raz, w kolejności sekcji', () => {
    expect(act.map((m) => m.number)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    expect(act.map((m) => m.id)).toEqual(
      [...missionCatalog.values()]
        .filter((m) => m.kind !== 'side')
        .sort((a, b) => a.number - b.number)
        .map((m) => m.id),
    );
    for (const mission of act) {
      const definition = missionCatalog.get(mission.id)!;
      const level = levelDefinitions.get(definition.level!)!;
      expect(mission.rows.length + mission.peaceful.length).toBeGreaterThan(0);
      expect(mission.rows.map((r) => r.id).sort()).toEqual(
        level.encounters.map((e) => e.id).sort(),
      );
      const sections = mission.rows.map((r) => r.section);
      expect(sections).toEqual([...sections].sort((a, b) => a - b));
      expect(mission.escorts.map((e) => e.id)).toEqual(
        definition.objectives
          .filter((o) => o.kind === 'escortPayload')
          .map((o) => o.id),
      );
      for (const row of mission.rows) {
        expect(row.times).toHaveLength(3);
        expect(row.pressure).toHaveLength(3);
        for (const value of [...row.times, ...row.pressure])
          expect(value > 0 && Number.isFinite(value)).toBe(true);
      }
    }
    expect(
      act[2]!.rows
        .filter((r) => r.trigger.includes('terminal:'))
        .map((r) => r.trigger),
    ).toEqual([
      'terminal:0 przy 25%',
      'terminal:1 przy 55%',
      'terminal:2 przy 85%',
    ]);
    expect(act[3]!.escorts[0]).toMatchObject({
      length: 228,
      health: 400,
      attackers: 6,
    });
    expect(act[3]!.escorts[0]!.reserve).toBeGreaterThanOrEqual(40);
    expect(act[3]!.escorts[0]!.reserve).toBeLessThanOrEqual(60);
    expect(
      act[0]!.rows
        .filter((r) => r.trigger.startsWith('wybuch '))
        .map((r) => r.id),
    ).toEqual(['reinforce-mast-1', 'reinforce-mast-2', 'reinforce-mast-3']);
  });

  it('wiąże ekspozycję z czasem celu i aktualizuje średnią krzywej', () => {
    const surge = act[14]!.rows.find((r) => r.id === 'napor')!;
    expect(surge.times).toEqual([72, 72, 72]);
    expect(surge.shorter!.percent).toBeLessThan(surge.percent);
    const port = act[19]!.rows.find((r) => r.id === 'port')!;
    expect(port.times).toEqual([28, 28, 28]);
    expect(port.percent).toBeCloseTo(port.peakDps * 28);
    expect(port.shorter!.percent).toBeCloseTo(
      port.peakDps * port.shorter!.duration,
    );
    expect(port.clearTimes[1]).not.toBe(port.unrestrictedPowerS);
    const drops = act[19]!.rows.find((r) => r.id === 'desant')!;
    expect(drops.suppressed).toBe(true);
    expect(drops.overlapS).toBeCloseTo(5.6);
    expect(act[19]!.peaceful).toContain('biuro');
    for (const m of act)
      for (const r of m.rows)
        expect(r.percent).toBeCloseTo(r.pressure.reduce((a, b) => a + b) / 3);
  });

  it('ogranicza DPS wyłącznie członkom Chóru i uwzględnia piesze eskorty', () => {
    const m18 = act[17]!;
    const circle = m18.rows.find((r) => r.id === 'tymon')!;
    expect(circle.percent).toBeCloseTo((circle.ungated * 0.35) / 2.4);
    const mixed = m18.rows.find((r) => r.id === 'wezel')!;
    expect(mixed.percent).toBeGreaterThan(mixed.ungated * mixed.duty);
    const passage = m18.rows.find((r) => r.id === 'pasaz')!;
    expect(passage.percent).toBe(passage.ungated);
    expect(act[15]!.escortNpc?.id).toBe('bajt');
    expect(act[15]!.rows.find((r) => r.id === 'wartaPolnocna')?.sectionId).toBe(
      'przedpole',
    );
    expect(m18.escortNpc?.id).toBe('tymon');
  });

  it('rozlicza osobno tury, HP, limit żywych i czas ekspozycji', () => {
    const base = levelWaves.get('missionPatrol')!;
    const turn = { spawnIntervalS: 1, groups: [{ enemy: 'gunner', count: 2 }] };
    const wave = { ...base, maxAlive: 3, waves: [turn, turn] };
    const row = measureWave(wave, 1, balance);
    const one = measureWave({ ...wave, waves: [turn] }, 2, balance);
    expect(row.peak).toBe(1);
    expect(one.peak).toBe(2);
    expect(row.health).toBe(180);
    expect(row.composition).toEqual(['gunner ×2', 'gunner ×2']);
    expect(row.peakDps).toBeCloseTo((0.35 * 36) / (0.5 + 0.44 + 1.6));
    const single = balance.singlePaths.find((r) => r.enemy === 'gunner')!.ttkS;
    const pack = balance.paths.find((r) => r.enemy === 'gunner')!.ttkS;
    row.times.forEach((s, i) => {
      expect(one.times[i]).toBeCloseTo(
        3 + single[i]! + (pack[i]! - single[i]!) / 4,
      );
      expect(s).toBeCloseTo(2 * one.times[i]!);
      expect(row.pressure[i]).toBeCloseTo(row.peakDps * s);
    });
  });

  it('stosuje ostre progi przed zaokrągleniem', () => {
    expect([60, 60.001, 100, 100.001].map(severity)).toEqual([
      '—',
      'ciężkie',
      'ciężkie',
      'zabójcze',
    ]);
    expect([24.99, 25].map(lowReserve)).toEqual([true, false]);
    expect([9, 10, 20, 20.001].map((n) => trend(10, n))).toEqual([
      'spadek',
      '',
      '',
      'skok',
    ]);
  });

  it('dwa niezależne przebiegi generują identyczny tekst', () => {
    const report = renderMissionReport(act, '2026-11-24');
    expect(renderMissionReport(analyzeAct(), '2026-11-24')).toBe(report);
    for (const mission of missionCatalog.values())
      if (mission.kind === 'side') expect(report).not.toContain(mission.id);
  });
});
