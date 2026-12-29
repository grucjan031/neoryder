import {
  AdditiveBlending,
  LineSegments,
  LineBasicMaterial,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { getLiteFx } from './fxMode';
import type { BladeDefinition } from '../combat/melee/bladeSchema';
import type { Object3D } from 'three';
import { loadSettings } from '../core/save';
import type { Settings } from '../core/save';
import { tuning as defaultTuning } from '../core/tuning';
import type { Tuning } from '../core/tuning';
import bladeGlow from '../data/render/bladeGlow.json';
import { fppGlowMaterial, fppGlowTexture, markGlow } from './fppMaterials';

/** Szerokość poświaty wokół rdzenia ostrza (m) i jej pulsowanie. */
const GLOW_WIDTH_M = 0.12;
const GLOW_PULSE = 0.07;
const EMITTER_FLARE_M = 0.1;
/** Rdzeń modelu jest mocno zwężany: wąska biała nić w środku, nasycony cyjan daje klinga. */
const CORE_THIN = 0.35;
/** Smuga cięcia: czas życia próbki (s), maks. liczba próbek, punkt startu wzdłuż ostrza. */
const TRAIL_LIFE_S = 0.13;
const TRAIL_SAMPLES = 24;
const TRAIL_INNER = 0.35;
/**
 * Próbka smugi tylko z przodu kamery (oś -Z układu kamery). Ciężki cios startuje z czubkiem
 * ponad i za kamerą; takie próbki rozciągały smugę w perspektywie w stożek do górnej krawędzi.
 */
const TRAIL_MIN_DEPTH_M = 0.35;

/** Rdzeń modelu: biały-gorący; cyjan dają płaskie strefy poświaty. */
const CORE_COLOR = bladeGlow.core;
/** Strefy klingi (komiks): jasny cyjan wokół rdzenia i ciemniejsza, półprzezroczysta otoczka. */
const BLADE_INNER_COLOR = '#1ef2ff';
const BLADE_OUTER_COLOR = bladeGlow.outer;
/** Zaokrąglenie końców klingi: ułamek długości quada przy czubku i przy emiterze. */
const BLADE_TIP_ROUND = 0.07;
const BLADE_BASE_ROUND = 0.03;

export interface BladeEdge {
  base: Object3D;
  tip: Object3D;
}

/** Krawędzie ostrza modelu: przednie (blade → blade_tip) i tylne w kiju. */
export function bladeEdges(model: Object3D): BladeEdge[] {
  const edges: BladeEdge[] = [];
  for (const [base, tip] of [
    ['blade', 'blade_tip'],
    ['blade_back', 'blade_back_tip'],
  ] as const) {
    const b = model.getObjectByName(base);
    const t = model.getObjectByName(tip);
    if (b && t) edges.push({ base: b, tip: t });
  }
  return edges;
}

/** Uniformy klingi wspólne dla wszystkich quadów (i wariantu maski bloomu). */
interface BladeUniforms {
  mistTime: { value: number };
  mistDensity: { value: number };
  bladePhase: { value: number };
  bladeCore: { value: number };
  bladeInner: { value: number };
  bladeOuter: { value: number };
  bladeOuterAlpha: { value: number };
  bladeBands: { value: number };
  bladeBandWidth: { value: number };
  bladeBandSwell: { value: number };
  bladeCoreColor: { value: Color };
  bladeBandTint: { value: Color };
  bladeInnerColor: { value: Color };
  bladeOuterColor: { value: Color };
}

const bladeVertexHead = /* glsl */ `#include <common>
varying vec2 vBladeUv;`;

const bladeFragmentHead = /* glsl */ `#include <common>
varying vec2 vBladeUv;
uniform float bladePhase;
uniform float bladeCore;
uniform float bladeInner;
uniform float bladeOuter;
uniform float bladeOuterAlpha;
uniform float bladeBands;
uniform float bladeBandWidth;
uniform float bladeBandSwell;
uniform vec3 bladeCoreColor;
uniform vec3 bladeBandTint;
uniform vec3 bladeInnerColor;
uniform vec3 bladeOuterColor;`;

/**
 * Profil klingi: zamiast gładkiego gradientu trzy płaskie strefy z twardą (1 px AA) granicą —
 * biały rdzeń, jasny cyjan, ciemniejsza otoczka. Płaskie pasma (bladeBands na klingę) płyną od
 * emitera do czubka: poszerzają rdzeń i rozjaśniają cyjan. Końce zaokrąglone zwężeniem profilu.
 */
const bladeFragment = /* glsl */ `#include <map_fragment>
{
  float bladeV = vBladeUv.y;
  float bladeTaper = sqrt(clamp(min((1.0 - bladeV) / ${BLADE_TIP_ROUND.toFixed(3)}, bladeV / ${BLADE_BASE_ROUND.toFixed(3)}), 0.0, 1.0));
  float bladeU = abs(vBladeUv.x - 0.5) * 2.0 / max(bladeTaper, 1e-3);
  float bladeAa = fwidth(bladeU) + 1e-4;
  float bladeRun = bladeV * bladeBands - bladePhase;
  float bladeBandAa = fwidth(bladeRun) + 1e-4;
  float bladeBand = 1.0 - smoothstep(bladeBandWidth * 0.5 - bladeBandAa, bladeBandWidth * 0.5 + bladeBandAa, abs(fract(bladeRun) - 0.5));
  float bladeCoreEdge = bladeCore + bladeBand * bladeBandSwell;
  float bladeCoreZone = 1.0 - smoothstep(bladeCoreEdge - bladeAa, bladeCoreEdge + bladeAa, bladeU);
  float bladeInnerZone = 1.0 - smoothstep(bladeInner - bladeAa, bladeInner + bladeAa, bladeU);
  float bladeOuterZone = 1.0 - smoothstep(bladeOuter - bladeAa, bladeOuter + bladeAa, bladeU);
  // Pasmo: jaśniejszy cyjan (#7ff8ff w sRGB; tu w przestrzeni liniowej), nie biel.
  vec3 bladeInnerTint = mix(bladeInnerColor, bladeBandTint, bladeBand * 0.6);
  vec3 bladeColor = mix(mix(bladeOuterColor, bladeInnerTint, bladeInnerZone), bladeCoreColor, bladeCoreZone);
#ifdef BLADE_SOLID
  // Rdzeń i jasny cyjan: nieprzezroczyste, z zapisem głębi (mgła kompozycji ich nie przygasza).
  if (bladeInnerZone < 0.5) discard;
  diffuseColor.rgb *= bladeColor;
#else
  diffuseColor *= vec4(bladeOuterColor, bladeOuterZone * (1.0 - bladeInnerZone) * bladeOuterAlpha);
#endif
}`;

/**
 * Materiał klingi: `solid` = rdzeń i jasny cyjan (nieprzezroczyste, zapis głębi, reszta odrzucona),
 * inaczej półprzezroczysta otoczka. Dwa stałe programy (klucz cache), zmienne tylko w uniformach.
 */
function plasmaBladeMaterial(
  uniforms: BladeUniforms,
  solid: boolean,
): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color: '#ffffff',
    transparent: !solid,
    depthWrite: solid,
    toneMapped: false,
    fog: false,
  });
  if (solid) material.defines = { BLADE_SOLID: '' };
  material.name = solid ? 'fpp_plasma_blade' : 'fpp_plasma_blade_halo';
  material.userData.bloom = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', bladeVertexHead)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvBladeUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', bladeFragmentHead)
      .replace('#include <map_fragment>', bladeFragment);
  };
  const key = solid ? 'fppPlasmaBlade:solid' : 'fppPlasmaBlade:halo';
  material.customProgramCacheKey = () => key;
  return material;
}

const flameFragment = /* glsl */ `
  float along = vBladeUv.y;
  float side = vBladeUv.x - 0.5;
  float phase = bladePhase * 6.2831853;
  float taper = smoothstep(0.0, 0.10, along) * (1.0 - smoothstep(0.75, 1.0, along));
  float r = abs(side) * 2.0;
  // W miarę oddalania od krawędzi strugi zawijają się w stronę szpica.
  float lane = along - r * 0.235 + sign(side) * 0.067;
  float drift = sin(27.0 * lane - phase + 3.0 * r);
  float flow = 55.0 * lane - phase + drift * 1.6 + 0.8 * sin(38.0 * along + side * 11.0 - phase);
  float curl = 0.5 + 0.5 * sin(flow + 0.45 * sin(11.0 * r - phase));
  float fine = sin(157.0 * lane - phase * 3.0 + drift);
  float reach = 0.30 + 0.13 * sin(23.0 * along - phase + side * 4.0);
  float rim = (0.39 + curl * curl * reach + fine * 0.055) * taper;
  float heat = 1.0 - smoothstep(rim - 0.11, rim + 0.02, r);
  float inner = 1.0 - smoothstep(0.33 * taper, 0.54 * taper + 0.001, r);
  float filament = smoothstep(0.63, 1.0, fine) * heat * curl;
  vec3 fire = mix(bladeOuterColor * vec3(1.0,0.52,0.17), bladeCoreColor, inner * 0.15 + filament * 0.60);
  diffuseColor *= vec4(fire, heat * taper * (0.62 + 0.28 * inner));
`;

const mistHead = /* glsl */ `
uniform float mistTime;
uniform float mistDensity;
float mistHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031,0.1030,0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float mistNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(mistHash(i),mistHash(i+vec2(1,0)),f.x),
             mix(mistHash(i+vec2(0,1)),mistHash(i+vec2(1,1)),f.x), f.y);
}
`;

// Dwa pasma szumu odkształcają się wzajemnie, tworząc jasne wiry na brzegu mgły.
const mistFragment = /* glsl */ `
  float side = vBladeUv.x * 2.0 - 1.0;
  float along = vBladeUv.y;
  float t = mistTime;
  vec2 p = vec2(side * 1.75, along * 5.2 - t);
  vec2 warp = vec2(mistNoise(p + vec2(0.0, t * 0.45)), mistNoise(p + vec2(5.2, 1.3)));
  p += (warp - 0.5) * 1.65;
  float body = mistNoise(p + vec2(t * 0.25, 0.0));
  float detail = mistNoise(p * 2.6 - t * 0.35);
  float veil = body * 0.67 + detail * 0.33;
  float thread = sin(veil * 23.0 + warp.x * 5.0 + along * 9.0 - t);
  float wisp = 1.0 - smoothstep(0.0, 0.095, abs(veil - 0.51));
  float edge = smoothstep(0.0, 0.12, along) * (1.0 - smoothstep(0.78,1.0,along));
  float falloff = 1.0 - smoothstep(0.18, 0.86 + 0.13 * warp.x, abs(side));
  float density = (0.065 + veil * veil * 0.78 + 0.34 * wisp + 0.21 * smoothstep(0.45, 1.0, thread)) * edge * falloff;
  vec3 fogTint = mix(bladeOuterColor,bladeCoreColor,0.06 + 0.47 * wisp);
  diffuseColor *= vec4(fogTint, density * mistDensity);
`;

// Łuki mają wspólne końce przy elektrodach. Załamania są liniowe pomiędzy próbkami.
const arcHead = /* glsl */ `
float arcNoise(float p, float t) {
  vec2 ends = floor(p) + vec2(0.0,1.0);
  vec2 v = sin(ends * 139.7 + t) * 0.62 + sin(ends * 71.2 - 2.0 * t) * 0.38;
  return mix(v.x,v.y,fract(p));
}
float bolt(float d, float width) {
  float aa = max(fwidth(d),0.002);
  return 1.0-smoothstep(width-aa,width+aa,abs(d));
}
`;
const arcFragment = /* glsl */ `
  float y = vBladeUv.y;
  float x = 2.0 * vBladeUv.x - 1.0;
  float phase = bladePhase * 6.2831853;
  float t = clamp((y-0.085)/0.82,0.0,1.0);
  float mask = smoothstep(0.08,0.14,y)*(1.0-smoothstep(0.85,0.94,y));
  float spark = 0.5 + 0.5 * sin(21.0*t - phase);
  float wave = arcNoise(t*26.0,phase) + 0.37 * arcNoise(t*73.0,-phase);
  float d = x - 0.17 * wave;
  float core = bolt(d,0.019 + spark * 0.015);
  float aura = exp(-abs(d)*8.0) + 0.49 * exp(-abs(x)*3.2);
  for(int i=0;i<2;i++){
    float s = i==0 ? -1.0 : 1.0;
    float lift = abs(sin(12.56637*t));
    float path = 0.29 + lift * (0.32 + 0.22 * arcNoise(36.0*t,phase+s) + 0.1 * arcNoise(84.0*t,-phase));
    float delta = x - s*path;
    float strength = 0.30 + 0.67 * (0.5 + 0.5*sin(25.0*t + s*2.7-phase));
    core += strength * bolt(delta,0.017);
    aura += strength * 0.74 * exp(-abs(delta)*24.0);
    float fork = delta - s*lift*0.19*arcNoise(47.0*t,phase);
    core += bolt(fork,0.009)*lift*strength*0.55;
  }
  diffuseColor *= vec4(bladeCoreColor*core + bladeOuterColor*aura,mask * (1.0-smoothstep(0.82,1.0,abs(x))));
`;

const edgeShaders = {
  flame: { head: '', fragment: flameFragment },
  mist: { head: mistHead, fragment: mistFragment },
  arc: { head: arcHead, fragment: arcFragment },
};
function edgeMaterial(uniforms: BladeUniforms, kind: keyof typeof edgeShaders) {
  const material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
  material.name = 'fpp_' + kind + '_edge';
  if (kind === 'arc') material.userData.bloom = true;
  material.customProgramCacheKey = () => material.name;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', bladeVertexHead)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvBladeUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', bladeFragmentHead + edgeShaders[kind].head)
      .replace('#include <map_fragment>', edgeShaders[kind].fragment);
  };
  return material;
}

/** Quad klingi razem z dzieckiem-otoczką (widoczność obu flag, także dla testów i zrzutów). */
function showQuad(mesh: Mesh, visible: boolean): void {
  mesh.visible = visible;
  for (const child of mesh.children) child.visible = visible;
}

export interface FppBladeFxOptions {
  /** Ustawienia gracza (testy); domyślnie loadSettings() co klatkę. */
  settings?: Pick<Settings, 'flashes'> &
    Partial<Pick<Settings, 'reduceMotion'>>;
  tuning?: Pick<Tuning, 'vfx'>;
}

interface TrailSample {
  base: Vector3;
  tip: Vector3;
  age: number;
}

/** Smuga: stała pula próbek jako bufor pierścieniowy (`start` = najstarsza). */
interface Trail {
  mesh: Mesh;
  geometry: BufferGeometry;
  ring: TrailSample[];
  start: number;
  count: number;
}

/** Krawędzie modelu liczone raz na model (model ostrza nie zmienia hierarchii). */
const edgeCache = new WeakMap<Object3D, BladeEdge[]>();
function cachedEdges(model: Object3D): BladeEdge[] {
  let edges = edgeCache.get(model);
  if (!edges) {
    edges = bladeEdges(model);
    edgeCache.set(model, edges);
  }
  return edges;
}

export interface BladeFxItem {
  key: 'main' | 'off';
  model: Object3D | null;
  visible: boolean;
  /** Aktywna faza cięcia: dopisuje próbki smugi. */
  slashing: boolean;
  concealed?: boolean;
}

/**
 * Efekty ostrza FPP (czysto wizualne): biały rdzeń, poświata zwrócona do kamery wzdłuż ostrza,
 * rozbłysk emitera i smuga cięcia w układzie kamery. Bez świateł punktowych (limit ADR 0006).
 */
export class FppBladeFx {
  readonly root = new Group();
  private readonly trailRoot = new Group();
  private readonly quadGeometry = new PlaneGeometry(1, 1);
  private readonly bladeUniforms: BladeUniforms = {
    mistTime: { value: 0 },
    mistDensity: { value: 0 },
    bladePhase: { value: 0 },
    bladeCore: { value: 0.07 },
    bladeInner: { value: 0.3 },
    bladeOuter: { value: 0.44 },
    bladeOuterAlpha: { value: 0.85 },
    bladeBands: { value: 4 },
    bladeBandWidth: { value: 0.35 },
    bladeBandSwell: { value: 0.02 },
    bladeCoreColor: { value: new Color(0xffffff) },
    bladeBandTint: { value: new Color(0.212, 0.94, 1) },
    bladeInnerColor: { value: new Color(BLADE_INNER_COLOR) },
    bladeOuterColor: { value: new Color(BLADE_OUTER_COLOR) },
  };
  private readonly glowMaterial = plasmaBladeMaterial(this.bladeUniforms, true);
  private readonly haloMaterial = plasmaBladeMaterial(
    this.bladeUniforms,
    false,
  );
  private readonly edges: Partial<
    Record<keyof typeof edgeShaders, MeshBasicMaterial>
  > = {};
  private hasMist = false;
  private readonly flareMaterial = fppGlowMaterial(
    '#7ff4ff',
    0.9,
    fppGlowTexture(),
  );
  private readonly coreMaterial = new MeshBasicMaterial({
    color: CORE_COLOR,
    toneMapped: false,
  });
  private readonly trailMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  private readonly glows: Mesh[] = [];
  private readonly flares: Mesh[] = [];
  private readonly trails = new Map<'main' | 'off', Trail>();
  private time = 0;
  private readonly settings: FppBladeFxOptions['settings'];
  private readonly tuning: Pick<Tuning, 'vfx'>;
  private readonly tmp = {
    a: new Vector3(),
    b: new Vector3(),
    cam: new Vector3(),
    axis: new Vector3(),
    side: new Vector3(),
    normal: new Vector3(),
    mid: new Vector3(),
    sx: new Vector3(),
    ax: new Vector3(),
    base: new Vector3(),
    tip: new Vector3(),
    m: new Matrix4(),
    inv: new Matrix4(),
    camInv: new Matrix4(),
  };

  constructor(options: FppBladeFxOptions = {}) {
    this.settings = options.settings;
    this.tuning = options.tuning ?? defaultTuning;
    this.coreMaterial.userData.bloom = true;
    this.trailMaterial.userData.bloom = true;
    this.root.name = 'blade_fx';
    this.root.matrixAutoUpdate = false;
    this.trailRoot.matrixAutoUpdate = false;
    this.sparks.geometry.setAttribute('position', this.segments);
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;
    this.root.add(this.trailRoot, this.sparks);
    markGlow(this.root);
  }

  private element?: BladeDefinition['element'];
  private readonly trailBase = new Color(0, 0.55, 0.7);
  private readonly trailTip = new Color(0.6, 0.97, 1);
  private readonly segments = new BufferAttribute(
    new Float32Array(3 * 6 * 2 * 3),
    3,
  );
  private readonly sparks = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private readonly sparkA = new Vector3();
  private readonly sparkB = new Vector3();
  private updateSparks(a: Vector3, b: Vector3, inv: Matrix4) {
    const fire = this.element?.kind === 'fire';
    const count = fire ? 14 : 3;
    const steps = fire ? 1 : 6;
    const tick = Math.floor(this.time / 0.06);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const phase = (i * 0.618 + (fire ? this.time * 1.8 : tick * 0.173)) % 1;
      const start = fire ? (i * 0.37) % 1 : phase * 0.76;
      const v = this.sparkA.copy(a).lerp(b, start);
      if (fire) v.y += phase * 0.12;
      v.applyMatrix4(inv);
      for (let j = 1; j <= steps; j++) {
        this.segments.setXYZ(n++, v.x, v.y, v.z);
        const w = this.sparkB.copy(a).lerp(b, start + (fire ? 0 : j * 0.04));
        if (fire) {
          w.y += phase * 0.12 + 0.014;
          w.x += 0.004 * Math.sin(i);
        } else if (j < steps) {
          const angle = tick * 13 + i * 17 + j * 41;
          w.x += 0.026 * Math.sin(angle);
          w.y += 0.026 * Math.cos(angle);
        }
        v.copy(w).applyMatrix4(inv);
        this.segments.setXYZ(n++, v.x, v.y, v.z);
      }
    }
    this.segments.needsUpdate = true;
    this.sparks.geometry.setDrawRange(0, n);
    this.sparks.visible = true;
  }
  setColors(
    glow?: string,
    core?: string,
    element?: BladeDefinition['element'],
    mist?: BladeDefinition['mist'],
  ): void {
    this.element = element;
    this.hasMist = !!mist;
    glow = mist?.glow ?? glow ?? element?.glow;
    core = mist?.core ?? core ?? element?.core;
    if (mist) {
      this.trailBase.set(mist.glow);
      this.trailTip.set(mist.core);
      this.bladeUniforms.bladeBandTint.value.set(mist.core);
    } else if (element) {
      this.trailBase.set(element.glow);
      this.trailTip.set(element.core);
      this.sparks.material.color.set(element.glow);
      this.bladeUniforms.bladeBandTint.value.set(core ?? element.core);
    } else {
      this.trailBase.setRGB(0, 0.55, 0.7);
      this.trailTip.setRGB(0.6, 0.97, 1);
      this.bladeUniforms.bladeBandTint.value.setRGB(0.212, 0.94, 1);
    }

    this.coreMaterial.color.set(core ?? CORE_COLOR);
    this.bladeUniforms.bladeCoreColor.value.set(core ?? 0xffffff);
    this.bladeUniforms.bladeInnerColor.value.set(glow ?? BLADE_INNER_COLOR);
    this.bladeUniforms.bladeOuterColor.value.set(glow ?? BLADE_OUTER_COLOR);
    this.flareMaterial.color.set(element?.glow ?? glow ?? '#7ff4ff');
  }

  /** Zwęża rdzeń i nadaje mu biało-gorący materiał; rdzeń nie dostaje konturu. */
  styleModel(model: Object3D): void {
    model.traverse((node) => {
      if (
        node instanceof Mesh &&
        (node.name === 'blade_core' || node.name === 'blade_back_core')
      ) {
        node.material = this.coreMaterial;
        node.scale.x = CORE_THIN;
        node.scale.y = CORE_THIN;
        node.userData.noOutline = true;
      }
    });
  }

  private quad(list: Mesh[], index: number, flare: boolean): Mesh {
    let mesh = list[index];
    if (!mesh) {
      mesh = new Mesh(
        this.quadGeometry,
        flare ? this.flareMaterial : this.glowMaterial,
      );
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.userData.noOutline = true;
      mesh.renderOrder = 2;
      if (!flare) {
        // Otoczka klingi: ten sam quad (dziecko z macierzą jednostkową), osobny materiał.
        const halo = new Mesh(this.quadGeometry, this.haloMaterial);
        halo.matrixAutoUpdate = false;
        halo.frustumCulled = false;
        halo.userData.noOutline = true;
        halo.renderOrder = 2;
        mesh.add(halo);
      }
      list.push(mesh);
      this.root.add(mesh);
    }
    showQuad(mesh, true);
    return mesh;
  }

  private trail(key: 'main' | 'off'): Trail {
    let trail = this.trails.get(key);
    if (!trail) {
      const geometry = new BufferGeometry();
      const n = TRAIL_SAMPLES * 2;
      geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(n * 3), 3),
      );
      geometry.setAttribute(
        'color',
        // RGBA: alfa wierzchołka = zanik (maska bloomu liczy pokrycie z alfy, nie z koloru).
        new BufferAttribute(new Float32Array(n * 4), 4),
      );
      const index: number[] = [];
      for (let i = 0; i < TRAIL_SAMPLES - 1; i++) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      geometry.setIndex(index);
      const mesh = new Mesh(geometry, this.trailMaterial);
      mesh.frustumCulled = false;
      mesh.userData.noOutline = true;
      mesh.renderOrder = 1;
      this.trailRoot.add(mesh);
      const ring = Array.from({ length: TRAIL_SAMPLES }, () => ({
        base: new Vector3(),
        tip: new Vector3(),
        age: 0,
      }));
      trail = { mesh, geometry, ring, start: 0, count: 0 };
      this.trails.set(key, trail);
    }
    return trail;
  }

  /** Ukrywa wszystkie efekty i czyści smugi (ostrze niewidoczne — bez liczenia). */
  hide(): void {
    this.sparks.visible = false;
    for (const mesh of this.glows) showQuad(mesh, false);
    for (const mesh of this.flares) mesh.visible = false;
    for (const trail of this.trails.values()) {
      trail.count = 0;
      trail.mesh.visible = false;
    }
  }

  private sample(trail: Trail, i: number): TrailSample {
    return trail.ring[(trail.start + i) % TRAIL_SAMPLES]!;
  }

  update(cameraMatrix: Matrix4, dt: number, items: BladeFxItem[]): void {
    const t = this.tmp;
    this.time += dt;
    this.root.updateWorldMatrix(true, false);
    t.inv.copy(this.root.matrixWorld).invert();
    t.cam.setFromMatrixPosition(cameraMatrix);
    t.camInv.copy(cameraMatrix).invert();
    this.trailRoot.matrix.copy(t.inv).multiply(cameraMatrix);
    this.trailRoot.matrixWorldNeedsUpdate = true;
    let glow = 0;
    let flare = 0;
    const settings = this.settings ?? loadSettings();
    const flashes = settings.flashes;
    this.sparks.visible = false;
    const moving = !getLiteFx() && !settings.reduceMotion;
    const particles = this.element && moving;
    if (this.hasMist && moving)
      this.bladeUniforms.mistTime.value += dt * this.tuning.vfx.bladeBandSpeed;
    // Bez błysków: szerokość stała (bez migotania), pasma tylko powoli dryfują.
    const staticEdge = !!this.element && !moving;
    const pulse =
      flashes && !staticEdge && !this.hasMist
        ? 1 +
          GLOW_PULSE *
            (Math.sin(this.time * 37) * 0.6 +
              Math.sin(this.time * 91 + 1.3) * 0.4)
        : 1;
    this.updateBlade(
      staticEdge ? 0 : dt,
      flashes && !staticEdge,
      items.some((item) => item.visible && item.slashing),
    );
    for (const item of items) {
      const trail = this.trail(item.key);
      for (let i = 0; i < trail.count; i++) this.sample(trail, i).age += dt;
      while (trail.count && this.sample(trail, 0).age > TRAIL_LIFE_S) {
        trail.start = (trail.start + 1) % TRAIL_SAMPLES;
        trail.count--;
      }
      if (!item.visible || !item.model) {
        trail.count = 0;
        this.writeTrail(trail);
        continue;
      }
      item.model.updateWorldMatrix(true, true);
      const edges = cachedEdges(item.model);
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e]!;
        t.a.setFromMatrixPosition(edge.base.matrixWorld);
        t.b.setFromMatrixPosition(edge.tip.matrixWorld);
        t.axis.subVectors(t.b, t.a);
        const length = t.axis.length();
        if (length < 1e-4) continue;
        // Koniec ostrza przy/za kamerą (tył kija w obrocie): billboard rozciągnąłby się na pół kadru.
        if (
          -t.mid.copy(t.a).applyMatrix4(t.camInv).z < 0.12 ||
          -t.mid.copy(t.b).applyMatrix4(t.camInv).z < 0.12
        )
          continue;
        t.axis.divideScalar(length);
        t.mid.addVectors(t.a, t.b).multiplyScalar(0.5);
        t.normal.subVectors(t.cam, t.mid).normalize();
        t.side.crossVectors(t.axis, t.normal);
        if (t.side.lengthSq() < 1e-8) t.side.set(1, 0, 0);
        t.side.normalize();
        t.normal.crossVectors(t.side, t.axis);
        const kind = this.hasMist
          ? 'mist'
          : edge.base.userData.arcEdge
            ? 'arc'
            : edge.base.userData.flameEdge
              ? 'flame'
              : null;
        const quad = this.quad(this.glows, glow++, false);
        let width = GLOW_WIDTH_M * pulse;
        if (kind) {
          quad.material = this.edges[kind] ??= edgeMaterial(
            this.bladeUniforms,
            kind,
          );
          if (kind === 'mist') {
            this.bladeUniforms.mistDensity.value = item.concealed ? 0.95 : 0.62;
            width = GLOW_WIDTH_M * (item.concealed ? 3.6 : 2.9);
          } else width = kind === 'arc' ? GLOW_WIDTH_M * 1.9 : width * 2;
        } else quad.material = this.glowMaterial;
        quad.children[0]!.visible = !kind;
        t.m.makeBasis(
          t.sx.copy(t.side).multiplyScalar(width),
          t.ax
            .copy(t.axis)
            .multiplyScalar(kind ? length : length + width * 0.5),
          t.normal,
        );
        t.m.setPosition(t.mid);
        quad.matrix.multiplyMatrices(t.inv, t.m);
        // Rozbłysk emitera: kwadrat zwrócony do kamery u nasady ostrza.
        const f = this.quad(this.flares, flare++, true);
        t.normal.subVectors(t.cam, t.a).normalize();
        t.side.set(0, 1, 0).cross(t.normal);
        if (t.side.lengthSq() < 1e-8) t.side.set(1, 0, 0);
        t.side.normalize();
        t.mid.crossVectors(t.normal, t.side);
        const size = EMITTER_FLARE_M * pulse;
        t.m.makeBasis(
          t.side.multiplyScalar(size),
          t.mid.multiplyScalar(size),
          t.normal,
        );
        t.m.setPosition(t.a);
        f.matrix.multiplyMatrices(t.inv, t.m);
        if (particles && kind !== 'arc' && e === 0)
          this.updateSparks(t.a, t.b, t.inv);
        if (item.slashing && e === 0) {
          const base = t.base.copy(t.a).lerp(t.b, TRAIL_INNER);
          base.applyMatrix4(t.camInv);
          const tip = t.tip.copy(t.b).applyMatrix4(t.camInv);
          const last = trail.count ? this.sample(trail, trail.count - 1) : null;
          if (
            -tip.z > TRAIL_MIN_DEPTH_M &&
            -base.z > TRAIL_MIN_DEPTH_M &&
            (!last ||
              last.base.distanceToSquared(base) > 1e-8 ||
              last.tip.distanceToSquared(tip) > 1e-8)
          ) {
            if (trail.count === TRAIL_SAMPLES)
              trail.start = (trail.start + 1) % TRAIL_SAMPLES;
            else trail.count++;
            const slot = this.sample(trail, trail.count - 1);
            slot.base.copy(base);
            slot.tip.copy(tip);
            slot.age = 0;
          }
        }
      }
      this.writeTrail(trail);
    }
    for (let i = glow; i < this.glows.length; i++)
      showQuad(this.glows[i]!, false);
    for (let i = flare; i < this.flares.length; i++)
      this.flares[i]!.visible = false;
  }

  /** Uniformy klingi z tuningu; faza pasm narasta płynnie (zmiana prędkości bez skoku). */
  private updateBlade(dt: number, flashes: boolean, slashing: boolean): void {
    const vfx = this.tuning.vfx;
    const u = this.bladeUniforms;
    const speed =
      (flashes ? vfx.bladeBandSpeed : vfx.bladeBandSpeedCalm) *
      (slashing && flashes ? vfx.bladeBandSlashBoost : 1);
    u.bladePhase.value = (u.bladePhase.value + dt * speed) % 1;
    u.bladeCore.value = vfx.bladeCoreFrac;
    u.bladeInner.value = vfx.bladeInnerFrac;
    u.bladeOuter.value = vfx.bladeOuterFrac;
    u.bladeOuterAlpha.value = vfx.bladeOuterOpacity;
    u.bladeBands.value = vfx.bladeBands;
    u.bladeBandWidth.value = vfx.bladeBandWidth;
    u.bladeBandSwell.value = vfx.bladeBandSwell;
  }

  private writeTrail(trail: Trail): void {
    trail.mesh.visible = trail.count >= 2;
    if (!trail.mesh.visible) return;
    const position = trail.geometry.getAttribute('position') as BufferAttribute;
    const color = trail.geometry.getAttribute('color') as BufferAttribute;
    const last = trail.count - 1;
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      const s = this.sample(trail, Math.min(i, last));
      const k = Math.max(0, 1 - s.age / TRAIL_LIFE_S) * (i <= last ? 1 : 0);
      const fade = k * k;
      position.setXYZ(i * 2, s.base.x, s.base.y, s.base.z);
      position.setXYZ(i * 2 + 1, s.tip.x, s.tip.y, s.tip.z);
      // Wnętrze smugi słabsze, krawędź przy czubku biało-cyjanowa.
      color.setXYZW(
        i * 2,
        this.trailBase.r,
        this.trailBase.g,
        this.trailBase.b,
        0.45 * fade,
      );
      color.setXYZW(
        i * 2 + 1,
        this.trailTip.r,
        this.trailTip.g,
        this.trailTip.b,
        fade,
      );
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  }

  dispose(): void {
    this.sparks.geometry.dispose();
    this.sparks.material.dispose();
    this.quadGeometry.dispose();
    this.glowMaterial.dispose();
    this.haloMaterial.dispose();
    for (const material of Object.values(this.edges)) material.dispose();
    this.flareMaterial.dispose();
    this.coreMaterial.dispose();
    this.trailMaterial.dispose();
    for (const trail of this.trails.values()) trail.geometry.dispose();
    this.root.removeFromParent();
  }
}
