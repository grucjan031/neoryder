import { afterEach, expect, it } from 'vitest';
import { Mesh } from 'three';
import { tuning } from '../../src/core/tuning';
import { applyLookPreset, LOOK_PRESETS } from '../../src/render/lookPresets';
import { applyTheme, resolveTheme } from '../../src/render/themes';
import { WaterSurface } from '../../src/render/city/waterSurface';
import { loadHubLayout } from '../../src/world/hubSchema';
import hideout from '../../src/data/hub/hideout.json';

const defaults = { ...tuning.render };
afterEach(() => {
  applyLookPreset('?look=off');
  Object.assign(tuning.render, defaults);
});

it('cieńszy tusz działa tylko w motywie kryjówki, inne motywy trzymają wariant b', () => {
  applyLookPreset('?look=b');
  applyTheme(resolveTheme('hideout'));
  expect(tuning.render.inkWidth).toBeLessThan(LOOK_PRESETS.b.inkWidth!);
  // Kryjówka zostaje przy dawnych pasmach cienia, reszta gry ma płynne przejście (plamy lamp bez twardego brzegu).
  expect(tuning.render.celSoftness).toBe(0);
  applyTheme(resolveTheme('street'));
  expect(tuning.render.inkWidth).toBe(LOOK_PRESETS.b.inkWidth);
  expect(tuning.render.outlineNormalThreshold).toBe(
    LOOK_PRESETS.b.outlineNormalThreshold,
  );
  expect(tuning.render.celStrength).toBe(LOOK_PRESETS.b.celStrength);
  expect(tuning.render.celSoftness).toBe(1);
});

it('rozlewisko na torze ma nieregularny brzeg, a tafla po M15 wypełnia nieckę pod krawędzią peronu', () => {
  const waters = loadHubLayout(hideout).setPieces!.filter(
    (p) => p.kind === 'waterSurface',
  );
  const [puddle, flood] = waters as [
    (typeof waters)[number],
    (typeof waters)[number],
  ];
  expect([puddle.until, flood.after]).toEqual(['m15-kamienna', 'm15-kamienna']);
  for (const def of waters) {
    const water = new WaterSurface(def);
    const mesh = water.root.children.find((c) => c instanceof Mesh) as Mesh;
    const at = mesh.geometry.getAttribute('position');
    let corner = 0;
    for (let i = 0; i < at.count; i++) {
      const x = Math.abs(at.getX(i)) / (def.size.x / 2),
        z = Math.abs(at.getZ(i)) / (def.size.z / 2);
      expect(Math.max(x, z)).toBeLessThanOrEqual(1.0001);
      corner = Math.max(corner, Math.min(x, z));
    }
    if (def.shoreM) expect(corner).toBeLessThan(0.9);
    else expect(corner).toBeCloseTo(1);
    water.dispose();
  }
  // Tafla po M15 sięga ścian niecki (z ±6) i końców tuneli.
  expect(flood.size.z).toBe(12);
  expect(flood.position.y).toBeLessThan(-0.4);
});
