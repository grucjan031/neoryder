import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Color,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three';
import type { WebGLRenderer, WebGLRenderTarget } from 'three';
import { tuning } from '../../src/core/tuning';
import {
  AO_MAX_SAMPLES,
  aoFalloff,
  aoStrength,
} from '../../src/render/ambientOcclusion';
import { createRenderPipeline } from '../../src/render/outline';
import { applyQuality } from '../../src/render/quality';
import { applyTheme, resolveTheme } from '../../src/render/themes';

const render = { ...tuning.render };
const ao = { ...tuning.ao };
afterEach(() => {
  applyQuality('high');
  Object.assign(tuning.render, render);
  Object.assign(tuning.ao, ao);
});

function fixture() {
  let target: WebGLRenderTarget | null = null;
  const passes: { width: number; material: ShaderMaterial | undefined }[] = [];
  const renderer = {
    autoClear: false,
    setOpaqueSort: vi.fn(),
    getPixelRatio: () => 1,
    getSize: (out: Vector2) => out.set(321, 181),
    getDrawingBufferSize: (out: Vector2) => out.set(321, 181),
    getRenderTarget: () => target,
    setRenderTarget: (value: WebGLRenderTarget | null) => {
      target = value;
    },
    getClearColor: (out: Color) => out.set('#000000'),
    getClearAlpha: () => 1,
    setClearColor: vi.fn(),
    render: (scene: Scene) => {
      const quad = scene.children[0];
      passes.push({
        width: target?.width ?? 0,
        material:
          quad instanceof Mesh && quad.material instanceof ShaderMaterial
            ? quad.material
            : undefined,
      });
    },
  };
  const pipeline = createRenderPipeline(renderer as unknown as WebGLRenderer);
  const aoPasses = () =>
    passes.filter((p) => p.material && 'aoScales' in p.material.uniforms);
  // Po złożeniu obrazu może iść jeszcze wygładzanie krawędzi.
  const composite = () =>
    passes.filter((pass) => pass.material?.uniforms.aoAmount).at(-1)!;
  return { pipeline, passes, aoPasses, composite };
}

describe('warunki cienia otoczenia', () => {
  it('low wyłącza cień, medium liczy mniej próbek niż high', () => {
    expect(tuning.quality.low.aoSamples).toBe(0);
    expect(tuning.quality.medium.aoSamples).toBeGreaterThan(0);
    expect(tuning.quality.medium.aoSamples).toBeLessThan(
      tuning.quality.high.aoSamples,
    );
    expect(tuning.quality.high.aoSamples).toBeLessThanOrEqual(AO_MAX_SAMPLES);
    applyTheme(resolveTheme('neonStreet', ''));
    applyQuality('low');
    expect(aoStrength()).toBe(0);
    applyQuality('medium');
    expect(aoStrength()).toBe(tuning.ao.strength);
  });

  it('motyw kryjówki osłabia cień, nie wyłączając go', () => {
    applyQuality('high');
    applyTheme(resolveTheme('hideout', ''));
    expect(aoStrength()).toBeGreaterThan(0);
    expect(aoStrength()).toBeLessThan(tuning.ao.strength * 0.75);
  });

  it('white, wyłącznik i kamera ortograficzna nie dostają cienia', () => {
    applyTheme(resolveTheme('white', ''));
    expect(aoStrength()).toBe(0);
    applyTheme(resolveTheme('neonStreet', ''));
    expect(aoStrength(false)).toBe(0);
    tuning.ao.enabled = 0;
    expect(aoStrength()).toBe(0);
  });

  it('siła w kącie i zasięgi mieszczą się w zamówionych granicach', () => {
    expect(tuning.ao.strength).toBeGreaterThanOrEqual(0.45);
    expect(tuning.ao.strength).toBeLessThanOrEqual(0.6);
    expect(tuning.ao.contactRadiusM).toBeGreaterThanOrEqual(0.3);
    expect(tuning.ao.contactRadiusM).toBeLessThan(tuning.ao.roomRadiusM);
    // Chłodny granat, nie czerń.
    const { r, g, b } = new Color(tuning.ao.color);
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
    expect(r).toBeGreaterThan(0);
  });

  it('okluzja próbki maleje do zera na granicy zasięgu (brak aureoli dalej)', () => {
    expect(aoFalloff(0, 0.8)).toBe(1);
    expect(aoFalloff(0.4, 0.8)).toBeCloseTo(0.75);
    expect(aoFalloff(0.8, 0.8)).toBe(0);
    expect(aoFalloff(3, 0.8)).toBe(0);
  });
});

describe('przebiegi cienia', () => {
  it('trzy przebiegi w połowie rozdzielczości, bez drugiego renderu sceny', () => {
    applyTheme(resolveTheme('neonStreet', ''));
    applyQuality('medium');
    const f = fixture();
    f.pipeline.render(new Scene(), new PerspectiveCamera(), 0);
    expect(f.aoPasses().map((p) => p.width)).toEqual([160, 160, 160]);
    const composite = f.composite().material!;
    expect(composite.uniforms.aoAmount!.value).toBe(tuning.ao.strength);
    expect(composite.uniforms.aoEnemy!.value).toBe(tuning.ao.enemyShare);
    expect(f.aoPasses()[0]!.material!.uniforms.aoSamples!.value).toBe(
      tuning.quality.medium.aoSamples,
    );
    // Wspólne uniformy bufora normalnych: bez kopii i bez własnej synchronizacji.
    for (const name of ['normalMap', 'depthMap', 'inverseProjection'])
      expect(f.aoPasses()[0]!.material!.uniforms[name]).toBe(
        composite.uniforms[name],
      );
    f.pipeline.dispose();
  });

  it('motyw white i kamera ortograficzna pomijają przebiegi', () => {
    const f = fixture();
    applyTheme(resolveTheme('white', ''));
    f.pipeline.render(new Scene(), new PerspectiveCamera(), 0);
    applyTheme(resolveTheme('neonStreet', ''));
    f.pipeline.render(new Scene(), new OrthographicCamera(), 0);
    expect(f.aoPasses()).toHaveLength(0);
    expect(f.composite().material!.uniforms.aoAmount!.value).toBe(0);
    f.pipeline.dispose();
  });

  it('cień wchodzi po pasmach, a przed mgłą, tuszem i bloomem', () => {
    applyTheme(resolveTheme('neonStreet', ''));
    const f = fixture();
    f.pipeline.render(new Scene(), new PerspectiveCamera(), 0);
    const shader = f.composite().material!.fragmentShader;
    const main = shader.slice(shader.indexOf('void main()'));
    const order = [
      'celStrength * plain',
      'applyAo(',
      'mix(rgb, flashedFog, fog)',
      'mix(rgb, line, edge)',
      'glow.rgb * bloomStrength',
    ].map((code) => main.indexOf(code));
    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Ręce, listowie i obiekty bez konturu są wykluczone.
    expect(main).toContain('!viewmodelColor &&\n      metricDepth(texture2D(');
    f.pipeline.dispose();
  });
});
