import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Color,
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type {
  WebGLProgramParametersWithUniforms,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { tuning } from '../../src/core/tuning';
import { loadSettings, saveSettings } from '../../src/core/save';
import {
  acesToneMap,
  agxToneMap,
  toneMapAmount,
  applySplitTone,
  enemyRedMask,
  normalRibKeep,
} from '../../src/render/colorGrading';
import { createRenderPipeline } from '../../src/render/outline';
import { applyLookPreset } from '../../src/render/lookPresets';
import { applyTheme, resolveTheme } from '../../src/render/themes';
import { applyQuality } from '../../src/render/quality';
import {
  AtmosphericCones,
  buildAtmosphericConeDefs,
} from '../../src/render/city/lamps';
import {
  clearBladeGlowState,
  getBladeGlowState,
  setBladeGlowState,
} from '../../src/render/bladeGlowState';
import { fppMaterial, syncFppBladeGlow } from '../../src/render/fppMaterials';
import { FppBlade } from '../../src/render/fppBlade';
import {
  createBuildingMaterial,
  createSkyUniforms,
} from '../../src/render/skyMaterials';
import type { BladeView } from '../../src/combat/melee/plasmaBlade';

const defaultRender = { ...tuning.render };
const defaultGrading = { ...tuning.grading };
const defaultPuddles = { ...tuning.puddles };
const defaultVfx = { ...tuning.vfx };

afterEach(() => {
  Object.assign(tuning.render, defaultRender);
  Object.assign(tuning.grading, defaultGrading);
  Object.assign(tuning.puddles, defaultPuddles);
  Object.assign(tuning.vfx, defaultVfx);
  applyLookPreset('?look=off');
  applyQuality('high');
  clearBladeGlowState();
  syncFppBladeGlow();
});

function mockPipeline() {
  let target: WebGLRenderTarget | null = null;
  const rendered: Scene[] = [];
  const renderer = {
    autoClear: false,
    clippingPlanes: [],
    getSize: (out: Vector2) => out.set(320, 180),
    getPixelRatio: () => 1,
    getDrawingBufferSize: (out: Vector2) => out.set(320, 180),
    getRenderTarget: () => target,
    setRenderTarget: (value: WebGLRenderTarget | null) => {
      target = value;
    },
    getClearColor: (out: Color) => out.set('#000000'),
    getClearAlpha: () => 1,
    setOpaqueSort: vi.fn(),
    setClearColor: vi.fn(),
    render: vi.fn((scene: Scene) => {
      rendered.push(scene);
    }),
  };
  const pipeline = createRenderPipeline(renderer as unknown as WebGLRenderer);
  return { renderer, pipeline, rendered };
}

describe('filmowy tonemapping (AgX/ACES) i split-toning', () => {
  it('AgX i ACES są monotoniczne, kompresują HDR do [0,1] i zachowują szarość', () => {
    for (const fn of [agxToneMap, acesToneMap]) {
      const zero = fn(0, 0, 0, 1);
      expect(zero[0]).toBeLessThan(0.01);
      const low = fn(0.05, 0.05, 0.05, 1.2);
      const mid = fn(0.3, 0.3, 0.3, 1.2);
      const high = fn(1.5, 1.5, 1.5, 1.2);
      const hdr = fn(6, 6, 6, 1.2);
      expect(low[0]).toBeLessThan(mid[0]);
      expect(mid[0]).toBeLessThan(high[0]);
      expect(high[0]).toBeLessThan(hdr[0]);
      expect(hdr[0]).toBeLessThanOrEqual(1);
      // Szarość pozostaje neutralna.
      expect(mid[0]).toBeCloseTo(mid[1], 2);
      expect(mid[1]).toBeCloseTo(mid[2], 2);
    }
  });

  it('tonemapping omija czerwień wrogów, barwy gracza i neony, a działa na szarościach i cieniach', () => {
    const { tonemapStrength, saturatedKeep, tonemapExposure } = tuning.grading;
    const amount = (r: number, g: number, b: number) =>
      toneMapAmount(r, g, b, tonemapStrength, saturatedKeep);
    expect(amount(0.4, 0.4, 0.4)).toBeCloseTo(tonemapStrength);
    expect(amount(0.02, 0.001, 0.001)).toBeCloseTo(tonemapStrength);
    for (const hex of ['#ff2a2a', '#00e5ff', '#ff2bd6', '#ffae1a']) {
      const { r, g, b } = new Color(hex);
      const a = amount(r, g, b);
      expect(a).toBeLessThan(tonemapStrength * 0.3);
      const mapped = agxToneMap(r, g, b, tonemapExposure);
      const out = [r, g, b].map((v, i) => v + (mapped[i]! - v) * a);
      const saturation = 1 - Math.min(...out) / Math.max(...out);
      expect(saturation).toBeGreaterThan(0.75);
    }
  });

  it('split-toning przy zerowej sile nie zmienia barwy; chłodzi cienie i ociepla światła', () => {
    const off = applySplitTone(0.2, 0.2, 0.2, {
      shadowTint: [0.1, 0.2, 0.5],
      shadowStrength: 0,
      highlightTint: [1, 0.9, 0.7],
      highlightStrength: 0,
      balance: 0.25,
    });
    expect(off).toEqual([0.2, 0.2, 0.2]);

    const params = {
      shadowTint: [0.1, 0.22, 0.55] as const,
      shadowStrength: 0.25,
      highlightTint: [1, 0.88, 0.65] as const,
      highlightStrength: 0.2,
      balance: 0.25,
    };
    const dark = applySplitTone(0.06, 0.06, 0.06, params);
    expect(dark[2]).toBeGreaterThan(dark[0]);
    const bright = applySplitTone(0.75, 0.75, 0.75, params);
    expect(bright[0]).toBeGreaterThan(bright[2]);
  });

  it('enemyRedMask wykrywa zarezerwowaną czerwień wroga i odrzuca bursztyn oraz ciepłe powierzchnie', () => {
    const lin = (hex: string): [number, number, number] => {
      const c = new Color(hex);
      return [c.r, c.g, c.b];
    };
    const [er, eg, eb] = lin('#e0262b');
    expect(enemyRedMask(er, eg, eb)).toBeGreaterThan(0.95);
    expect(enemyRedMask(er * 0.55, eg * 0.55, eb * 0.55)).toBeGreaterThan(0.95);
    expect(enemyRedMask(...lin('#ff5050'))).toBeGreaterThan(0.75);
    // Wróg w chłodnym niebieskim świetle z krawędziowym rimem nadal się łapie.
    expect(enemyRedMask(0.59, 0.018, 0.042)).toBeGreaterThan(0.8);
    // Neony bursztynowe, pomarańcz, rdza w bursztynowym świetle, magenta i cyan odpadają.
    expect(enemyRedMask(...lin('#ffae1a'))).toBe(0);
    expect(enemyRedMask(...lin('#ff7a1a'))).toBe(0);
    expect(enemyRedMask(0.15, 0.012, 0.0002)).toBe(0);
    expect(enemyRedMask(...lin('#ff2bd6'))).toBe(0);
    expect(enemyRedMask(...lin('#00e5ff'))).toBe(0);
    expect(enemyRedMask(0.5, 0.5, 0.5)).toBe(0);
  });
});

describe('osłabienie normalEdge na gęstych żebrowaniach (rolety/kraty)', () => {
  const A = [0, 0, 1] as const;
  const B = [0, 1, 0] as const;
  const curve = (angle: number) =>
    [Math.sin(angle), 0, Math.cos(angle)] as const;

  it('nie tłumi płaskiej ściany, czystego narożnika 90° ani gładkiego łuku', () => {
    expect(normalRibKeep(A, A, A, A, A, A, A, A, A, 0.35, 0.75)).toBe(1);
    // Czysty pionowy narożnik A A A | B B B
    expect(normalRibKeep(A, A, A, B, B, A, A, A, A, 0.35, 0.75)).toBe(1);
    // Gładki walec (mały obrót normalnej na piksel)
    expect(
      normalRibKeep(
        curve(0),
        curve(-0.2),
        curve(-0.1),
        curve(0.1),
        curve(0.2),
        A,
        A,
        A,
        A,
        0.35,
        0.75,
      ),
    ).toBe(1);
  });

  it('mocno tłumi naprzemienne żebrowania 1 px i 2 px (rolety, kraty)', () => {
    // Co 1 px: A B A B A
    const rib1 = normalRibKeep(A, A, B, B, A, A, A, A, A, 0.35, 0.75);
    expect(rib1).toBeLessThan(0.35);
    // Co 2 px w pionie (poziome listwy rolety): B A A B B
    const rib2 = normalRibKeep(A, A, A, A, A, B, A, B, B, 0.35, 0.75);
    expect(rib2).toBeLessThan(0.35);
  });
});

describe('barwiony ciemnogranatowy tusz per motyw i pipeline kompozycji', () => {
  it('zachowuje barwiony ciemnogranatowy tusz motywów Neon Noir nawet przy aktywnym ?look=b', () => {
    applyLookPreset('?look=b');
    const restoreNeon = applyTheme(resolveTheme('neonStreet', ''));
    expect(tuning.render.outlineColor).not.toBe('#050507');
    const neonInk = new Color(tuning.render.outlineColor);
    expect(neonInk.b).toBeGreaterThan(neonInk.r);
    restoreNeon();

    const restoreClub = applyTheme(resolveTheme('pulsClub', ''));
    expect(tuning.render.outlineColor).not.toBe('#050507');
    restoreClub();

    const restoreWhite = applyTheme(resolveTheme('white', ''));
    expect(tuning.render.outlineColor).toBe('#050507');
    restoreWhite();
  });

  it('motyw white wyłącza tonemapping, split-toning, karmazynowy tusz i poświatę ostrza; neonStreet je włącza', () => {
    const { pipeline } = mockPipeline();
    const composite = Reflect.get(pipeline, 'composite') as {
      material: ShaderMaterial;
    };
    const u = composite.material.uniforms;
    setBladeGlowState(
      new Vector3(1, 1, 1),
      new Vector3(0.2, -0.1, -0.5),
      new Color('#00e5ff'),
      1,
    );

    const scene = new Scene();
    scene.userData.rainRippleAmount = 0.6;
    const camera = new PerspectiveCamera();
    camera.position.y = 2;

    // Motyw white (domyślny)
    pipeline.render(scene, camera, 0.016);
    expect(u.tonemapStrength!.value).toBe(0);
    expect(u.splitShadowStrength!.value).toBe(0);
    expect(u.enemyInkStrength!.value).toBe(0);
    expect(u.bladeLightStrength!.value).toBe(0);
    expect(u.inkEdgeSoftness!.value).toBe(0);
    expect(u.normalRibSuppress!.value).toBe(0);
    expect(u.rainRippleAmount!.value).toBe(0);

    // Motyw neonStreet
    const restore = applyTheme(resolveTheme('neonStreet', ''));
    pipeline.render(scene, camera, 0.016);
    expect(u.tonemapMode!.value).toBe(1);
    expect(u.tonemapStrength!.value).toBeGreaterThan(0);
    expect(u.splitShadowStrength!.value).toBeGreaterThan(0);
    expect(u.enemyInkStrength!.value).toBeGreaterThan(0);
    expect(u.bladeLightStrength!.value).toBeGreaterThan(0);
    expect(u.inkEdgeSoftness!.value).toBeGreaterThan(0);
    expect(u.normalRibSuppress!.value).toBeGreaterThan(0);
    expect(u.rainRippleAmount!.value).toBeCloseTo(0.6);
    expect(u.skyFlashFogNearM!.value).toBeGreaterThan(10);
    expect(u.skyFlashFogScale!.value).toBeLessThan(0.5);
    restore();
    pipeline.dispose();
  });

  it('opcjonalne FXAA jest wyłączone domyślnie i dokłada dokładnie jeden przebieg po włączeniu', () => {
    const { renderer, pipeline } = mockPipeline();
    tuning.render.bloom = 0;
    tuning.render.postFx = 0;
    const scene = new Scene();
    const camera = new PerspectiveCamera();

    pipeline.render(scene, camera, 0.016);
    expect(renderer.render).toHaveBeenCalledTimes(3);

    renderer.render.mockClear();
    tuning.grading.fxaa = 1;
    pipeline.render(scene, camera, 0.016);
    expect(renderer.render).toHaveBeenCalledTimes(4);

    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    } as unknown as Storage;
    const saved = loadSettings(storage);
    expect(saved.fxaa).toBe(false);
    saveSettings({ ...saved, fxaa: true }, storage);
    expect(loadSettings(storage).fxaa).toBe(true);
    pipeline.dispose();
  });
});

describe('tanie addytywne stożki pod lampami i neonami', () => {
  it('buduje jedną wspólną pulę InstancedMesh dla świateł i neonów z poprawnym filtrowaniem', () => {
    const lights = [
      {
        position: { x: 0, y: 4, z: 0 },
        color: '#ffae1a',
        intensity: 16,
        range: 10,
      },
      {
        position: { x: 2, y: 1.2, z: 0 },
        color: '#3d7bff',
        intensity: 16,
        range: 8,
      },
      {
        position: { x: -2, y: 4, z: 0 },
        color: '#6dff4a',
        intensity: 16,
        range: 8,
        cone: false,
      },
      {
        position: { x: 4, y: 3.5, z: 0 },
        color: '#8a5cff',
        intensity: 4,
        range: 8,
        cone: true,
      },
    ];
    const signs = [
      {
        kind: 'neon' as const,
        texture: 'ramen',
        position: { x: -3, y: 3.4, z: 0 },
        size: { w: 2.4, h: 1.2 },
        yaw: Math.PI / 2,
        tint: '#ffae1a',
      },
      {
        kind: 'holo' as const,
        texture: 'holo_android',
        position: { x: 3, y: 3, z: 0 },
        size: { w: 1.2, h: 2.4 },
        yaw: -Math.PI / 2,
      },
    ];
    const defs = buildAtmosphericConeDefs(lights, [0, 0, 0, 0], signs, 0, 0);
    // 1 autoLight (y=4) + 1 explicit (cone:true) + 1 neon sign (holo, niska lampa i cone:false odpadają)
    expect(defs).toHaveLength(3);
    expect(defs.map((d) => d.kind)).toEqual(['autoLight', 'explicit', 'sign']);
    const cones = new AtmosphericCones(defs, 'test');
    expect(cones.root.children).toHaveLength(1);
    const mesh = cones.root.children[0] as InstancedMesh;
    expect(mesh.count).toBe(3);
    expect(mesh.userData.noOutline).toBe(true);
    expect((mesh.material as ShaderMaterial).userData.bloom).toBe(false);
    cones.update(0.016, 0.016, new PerspectiveCamera());
    const glow = mesh.geometry.getAttribute('coneGlow');
    expect(glow.getW(0)).toBeGreaterThan(0);
    expect(glow.getW(1)).toBeGreaterThan(0);
    expect(glow.getW(2)).toBeGreaterThan(0);
    // W jakości low znikają automatyczne stożki, zostaje tylko jawny cone:true.
    applyQuality('low');
    cones.update(0.016, 0.016, new PerspectiveCamera());
    expect(glow.getW(0)).toBe(0);
    expect(glow.getW(1)).toBeGreaterThan(0);
    expect(glow.getW(2)).toBe(0);
    cones.dispose();
  });
});

describe('urozmaicona siatka okien panoramy i poświata ostrza na dłoni', () => {
  it('shader wieżowców ma 4 archetypy elewacji, piętra techniczne i gradient wnętrza', () => {
    const mat = createBuildingMaterial(createSkyUniforms());
    expect(mat.fragmentShader).toContain('archRoll');
    expect(mat.fragmentShader).toContain('isMechFloor');
    expect(mat.fragmentShader).toContain('isLobby');
    expect(mat.fragmentShader).toContain('interiorGrad');
    mat.dispose();
  });

  it('FppBlade zasila stan poświaty dłoni i ścian, a ukrycie lub lot ostrza go wygasza', () => {
    const blade = new FppBlade();
    const cam = new Matrix4().makeTranslation(1, 1.7, 2);
    const idle: BladeView = {
      state: 'idle',
      stage: 0,
      phase: null,
      phaseT: 0,
      charge: 0,
      blockAgeS: 0,
      guardBrokenS: 0,
      flight: null,
    };
    blade.place(cam, idle, 1 / 60, true);
    expect(getBladeGlowState().active).toBe(true);
    expect(getBladeGlowState().color.getHexString()).toBe(
      new Color(tuning.render.player).getHexString(),
    );

    const armor = fppMaterial('armor');
    const shader = {
      uniforms: {},
      vertexShader: '',
      fragmentShader: '#include <common>\n#include <opaque_fragment>',
    } as unknown as WebGLProgramParametersWithUniforms;
    armor.onBeforeCompile(shader, {} as WebGLRenderer);
    syncFppBladeGlow();
    expect(shader.uniforms.fppBladeGlowStrength!.value).toBeGreaterThan(0);
    expect(shader.fragmentShader).toContain('fppBladeGlowStrength');

    blade.place(cam, idle, 1 / 60, false);
    expect(getBladeGlowState().active).toBe(false);
    syncFppBladeGlow();
    expect(shader.uniforms.fppBladeGlowStrength!.value).toBe(0);

    blade.dispose();
  });
});
