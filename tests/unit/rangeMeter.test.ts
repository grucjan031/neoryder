import { expect, it, vi } from 'vitest';
import { RangeMeter, ttkTable } from '../../src/progression/rangeMeter';
import gunner from '../../src/data/enemies/gunner.json';

it('usuwa obrażenia na lewej granicy okna i zachowuje szczyt między odczytami', () => {
  const meter = new RangeMeter(3);
  meter.record(3, 10, { crit: true });
  meter.record(5, 20, { weakpoint: true });
  expect(meter.snapshot(6)).toEqual({
    dpsWindow: 20,
    dpsPeak: 15,
    total: 30,
    hits: 2,
    critShare: 0.5,
    weakpointShare: 0.5,
    sinceFirstHitS: 3,
  });
  expect(meter.snapshot(9).dpsWindow).toBe(0);
  meter.reset();
  expect(meter.snapshot(10)).toEqual(new RangeMeter(3).snapshot(10));
});

it('mierzy tempo krótkiej serii w pięciosekundowym oknie', () => {
  const meter = new RangeMeter(5);
  for (let shot = 0; shot < 12; shot++) meter.record(8 + shot / 6, 20);
  expect(meter.snapshot(10).dpsWindow).toBeCloseTo(120);
});

it('szczyt nie rośnie od pojedynczej salwy krótszej niż próg serii', () => {
  const meter = new RangeMeter(5);
  for (let shot = 0; shot < 12; shot++) meter.record(8 + shot / 6, 20);
  const { dpsPeak } = meter.snapshot(10);
  expect(dpsPeak).toBeGreaterThan(100);
  expect(dpsPeak).toBeLessThanOrEqual(130);
});

it('liczy TTK z danych wroga, również przy zerowym DPS, bez losowania', () => {
  const random = vi.spyOn(Math, 'random');
  try {
    const meter = new RangeMeter(1);
    meter.record(0, 3);
    expect(ttkTable(meter.snapshot(0).dpsWindow, [gunner.id])).toEqual([
      { id: gunner.id, seconds: gunner.maxHealth / 6 },
    ]);
    expect(ttkTable(0, [gunner.id])[0]?.seconds).toBe(Infinity);
    expect(random).not.toHaveBeenCalled();
  } finally {
    random.mockRestore();
  }
});
