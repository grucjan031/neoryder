import { afterEach, describe, expect, it } from 'vitest';
import { ShaderChunk, ShaderLib, UniformsUtils } from 'three';
import { tuning } from '../../src/core/tuning';
import {
  installLightShaping,
  lightShapingValues,
  softKnee,
  softenedFalloff,
  specularCap,
  surfaceBrightness,
  syncLightShaping,
} from '../../src/render/lightShaping';
import { applyTheme, resolveTheme } from '../../src/render/themes';

const render = { ...tuning.render };
const surfaceLight = { ...tuning.surfaceLight };
afterEach(() => {
  Object.assign(tuning.render, render);
  Object.assign(tuning.surfaceLight, surfaceLight);
  syncLightShaping();
});

describe('tłumienie światła', () => {
  it('lampa 10 cm od sufitu nie wypala plamy, a z 3 m świeci jak wcześniej', () => {
    const { minDistanceM } = tuning.surfaceLight;
    const decay = tuning.city.lightDecay;
    const old = (d: number) => 1 / Math.max(d ** decay, 0.01);
    expect(softenedFalloff(0.1, decay, minDistanceM)).toBeLessThan(
      old(0.1) / 6,
    );
    expect(softenedFalloff(3, decay, minDistanceM) / old(3)).toBeGreaterThan(
      0.95,
    );
    expect(softenedFalloff(0.1, decay, 0)).toBeCloseTo(old(0.1));
  });
});

describe('kolano jasności', () => {
  it('nie zmienia ciemnych powierzchni, jest rosnące i nie przekracza granicy', () => {
    expect(softKnee(0.3, 0.4, 0.8)).toBe(0.3);
    expect(softKnee(5, 0.4, 0)).toBe(5);
    let previous = 0;
    for (let value = 0; value < 6; value += 0.05) {
      const out = softKnee(value, 0.4, 0.8);
      expect(out).toBeGreaterThanOrEqual(previous);
      expect(out).toBeLessThanOrEqual(0.8);
      previous = out;
    }
    // Styczne w punkcie początku: bez widocznego progu na gradiencie.
    expect(softKnee(0.41, 0.4, 0.8)).toBeCloseTo(0.41, 3);
  });

  it('granica powierzchni leży poniżej progu emisji cienia otoczenia', () => {
    expect(tuning.surfaceLight.kneeLimit).toBeLessThan(tuning.ao.emissiveStart);
  });
});

describe('połysk i jasność', () => {
  it('połysk nie przekracza granicy, słaby zostaje prawie bez zmian, a 0 wyłącza wzór', () => {
    const { specularLimit } = tuning.surfaceLight;
    expect(specularCap(50, specularLimit)).toBeLessThan(specularLimit);
    expect(specularCap(2, specularLimit)).toBeGreaterThan(
      specularCap(1, specularLimit),
    );
    expect(specularCap(0.01, specularLimit)).toBeGreaterThan(0.009);
    expect(specularCap(50, 0)).toBe(50);
  });

  it('kolorowa plama jest ograniczana słabiej niż biała o tym samym szczycie', () => {
    expect(surfaceBrightness(1, 1, 1)).toBeCloseTo(1);
    expect(surfaceBrightness(1, 0.6, 0.1)).toBeLessThan(0.9);
    expect(surfaceBrightness(0.1, 0.3, 1)).toBeLessThan(
      surfaceBrightness(1, 0.6, 0.1),
    );
  });
});

describe('wpięcie w Three.js', () => {
  it('chunki są zmienione raz, a uniform współdzielą wszystkie oświetlane materiały', () => {
    const before = ShaderChunk.lights_fragment_end;
    installLightShaping();
    expect(ShaderChunk.lights_fragment_end).toBe(before);
    expect(ShaderChunk.lights_pars_begin).toContain('surfaceLight.x');
    expect(ShaderChunk.lights_pars_begin).not.toContain(
      'pow( lightDistance, decayExponent )',
    );
    for (const id of ['toon', 'physical', 'lambert'])
      expect(
        UniformsUtils.clone(ShaderLib[id]!.uniforms).surfaceLight!.value,
      ).toBe(lightShapingValues);
    // Emisja i materiały Basic (neony) nie przechodzą przez kolano.
    expect(ShaderChunk.lights_fragment_end).not.toContain('Emissive');
    expect(ShaderLib.basic.fragmentShader).not.toContain('lights_fragment_end');
  });

  it('kryjówka zachowuje blask lamp i ogniska w posadzce', () => {
    const restore = applyTheme(resolveTheme('hideout', ''));
    syncLightShaping();
    expect([...lightShapingValues]).toEqual([0, 0, 0, 0]);
    restore();
    applyTheme(resolveTheme('neonStreet', ''));
    syncLightShaping();
    expect(lightShapingValues[3]).toBeGreaterThan(0);
  });

  it('white zostawia wzory Three.js, neonStreet bierze wartości z tuningu', () => {
    applyTheme(resolveTheme('white', ''));
    syncLightShaping();
    expect([...lightShapingValues]).toEqual([0, 0, 0, 0]);
    applyTheme(resolveTheme('neonStreet', ''));
    syncLightShaping();
    const s = tuning.surfaceLight;
    [s.minDistanceM, s.kneeStart, s.kneeLimit, s.specularLimit].forEach(
      (value, i) => expect(lightShapingValues[i]).toBeCloseTo(value),
    );
  });
});

it('lampa poza zasięgiem lub zgaszona nie liczy połysku, a wszystkie pętle świateł są osłonięte', () => {
  const loop = ShaderChunk.lights_fragment_begin;
  const calls = loop.match(/RE_Direct\( directLight/g) ?? [];
  const guarded =
    loop.match(/if \( directLight\.visible \) \{ RE_Direct\( directLight/g) ??
    [];
  expect(calls.length).toBeGreaterThan(0);
  expect(guarded).toHaveLength(calls.length);
  expect(ShaderChunk.lights_pars_begin).toContain('light.visible = false;');
});
