import {
  AdditiveBlending,
  Color,
  DoubleSide,
  FrontSide,
  NormalBlending,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';

/** Rodzina barw Rezonansu; bursztyn tylko w ogniu. Czerwień i cyan są zarezerwowane. */
export const SPELL_COLOR = {
  hot: new Color('#ff2bd6'),
  pale: new Color('#ffe1f8'),
  deep: new Color('#7a24ff'),
  flame: new Color('#ff9a3c'),
  spark: new Color('#ffd9a0'),
} as const;

/** Wariant rysunku powłoki i pierścienia; jeden program, wybór uniformem. */
export const LOOK = {
  smooth: 0,
  electric: 1,
  fire: 2,
  time: 3,
  burning: 4,
  spiral: 5,
} as const;
export type Look = (typeof LOOK)[keyof typeof LOOK];

const noise = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float ridge(vec3 p) {
    float a = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    float b = 1.0 - abs(vnoise(p * 2.3 + 7.1) * 2.0 - 1.0);
    return a * a * 0.65 + b * b * 0.35;
  }
`;

/** Efekt tuż przy oku blednie, zamiast zalewać ekran kolorem (`d` = odległość fragmentu w metrach). */
const nearFade = /* glsl */ `
  float nearFade(float d, float floorValue) {
    return mix(floorValue, 1.0, smoothstep(0.7, 2.6, d));
  }
`;

const palette = {
  uHot: { value: SPELL_COLOR.hot },
  uPale: { value: SPELL_COLOR.pale },
  uDeep: { value: SPELL_COLOR.deep },
  uFlame: { value: SPELL_COLOR.flame },
};
const paletteGlsl = 'uniform vec3 uHot, uPale, uDeep, uFlame;';

function glow(options: ConstructorParameters<typeof ShaderMaterial>[0]) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    ...options,
    uniforms: { ...palette, ...options?.uniforms },
  });
  material.userData.bloom = true;
  return material;
}

/** Widmowe ciało: wilk, rezonanci, odbicia i sztylety. Kolor wierzchołka R to żar run i oczu. */
export function spectralMaterial(): ShaderMaterial {
  return glow({
    side: FrontSide,
    depthWrite: true,
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 1 },
      /** 1 = cały widoczny, 0 = rozsypany. */
      uForm: { value: 1 },
      /** 0 = pełna istota, 1 = blade odbicie bez twarzy. */
      uEcho: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN, vV, vRest;
      varying float vGlow, vDepth;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vRest = position;
        vGlow = 0.0;
        #if defined(USE_COLOR_ALPHA) || defined(USE_COLOR)
          vGlow = color.r;
        #endif
        vec4 local = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          objectNormal = mat3(instanceMatrix) * objectNormal;
        #endif
        vec4 mv = modelViewMatrix * local;
        vN = normalize(normalMatrix * objectNormal);
        vV = normalize(-mv.xyz);
        vDepth = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uAlpha, uForm, uEcho, uFlash;
      varying vec3 vN, vV, vRest;
      varying float vGlow, vDepth;
      ${noise}
      ${nearFade}
      void main() {
        float body = vnoise(vRest * 9.0 + vec3(0.0, -uTime * 0.8, uTime * 0.3));
        float edge = uForm * 1.25 - 0.12 - body * 0.55 - fract(vRest.y * 0.37) * 0.35;
        if (edge < 0.0) discard;
        float rim = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 2.1);
        float flow = smoothstep(0.62, 0.9, ridge(vRest * 3.2 + vec3(0.0, -uTime * 0.55, 0.0)));
        // Jasna krawędź rozsypywania się i składania ze szczeliny.
        float burn = (1.0 - smoothstep(0.0, 0.14, edge)) * step(uForm, 0.985);
        vec3 c = mix(uDeep * 0.16, uDeep * 0.5, body) + uHot * (rim * 1.5 + flow * 0.35 * (1.0 - uEcho));
        c = mix(c, uPale * 1.5, clamp(vGlow * vGlow * (1.0 - uEcho * 0.6) + burn + rim * rim * 0.45, 0.0, 1.0));
        c += uPale * uFlash * 0.7;
        float a = mix(0.74 + rim * 0.26, rim * 0.85 + 0.05, uEcho);
        a = max(a, max(vGlow * (1.0 - uEcho), burn));
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * uAlpha * nearFade(vDepth, 0.22));
      }
    `,
  });
}

/** Rozszerzająca się powłoka wybuchu, stożek impulsu i soczewka studni. */
export function shellMaterial(): ShaderMaterial {
  return glow({
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uProgress: { value: 0 },
      uLook: { value: 0 },
      uDir: { value: new Vector3(0, 0, 1) },
      /** Cosinus połowy stożka; −1 = pełna kula. */
      uCos: { value: -1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vP, vN, vV;
      varying float vDepth;
      void main() {
        vP = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vDepth = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uOpacity, uProgress, uLook, uCos;
      uniform vec3 uDir;
      varying vec3 vP, vN, vV;
      varying float vDepth;
      ${noise}
      ${nearFade}
      void main() {
        vec3 n = normalize(vP);
        float along = dot(n, uDir);
        float cone = uCos <= -0.999 ? 1.0 : smoothstep(uCos, uCos + 0.05, along);
        if (cone <= 0.0) discard;
        float lip = uCos <= -0.999 ? 0.0 : 1.0 - smoothstep(uCos, uCos + 0.07, along);
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
        float a;
        vec3 c;
        if (uLook < 0.5) {
          float s = pow(vnoise(n * 7.0 + uTime * 0.6), 3.0);
          a = rim * 0.75 + s * 0.35;
          c = mix(uHot, uPale, rim * 0.55 + s * 0.3);
        } else if (uLook < 1.5) {
          float r = ridge(n * 4.5 + floor(uTime * 24.0) * 0.37);
          float bolt = smoothstep(0.76, 0.93, r);
          a = bolt * 1.1 + rim * 0.3;
          c = mix(uHot, uPale, bolt);
        } else if (uLook < 2.5) {
          float f = ridge(n * 3.0 + vec3(0.0, -uTime * 1.6, 0.0));
          float cut = smoothstep(0.3 + uProgress * 0.65, 0.5 + uProgress * 0.65, f);
          a = cut * 0.55 + rim * 0.3;
          c = mix(uHot, uFlame, clamp(f * 1.5 - uProgress * 0.5, 0.0, 1.0));
          c = mix(c, uPale, smoothstep(0.7, 1.0, f) * (1.0 - uProgress));
        } else if (uLook < 3.5) {
          float m = abs(fract((atan(n.z, n.x) / 6.2831853) * 24.0 + uTime * 0.7) - 0.5);
          float ticks = smoothstep(0.05, 0.015, m) * smoothstep(0.9, 0.2, abs(n.y));
          a = rim * 0.6 + ticks * 0.75;
          c = mix(uHot, uPale, ticks);
        } else {
          // Soczewka studni: smugi zapadające się do środka.
          float m = vnoise(vec3(n.xz * 9.0, n.y * 3.0 + uTime * 2.4));
          a = rim * 0.38 + smoothstep(0.72, 0.95, m) * 0.18;
          c = mix(uDeep, uHot, rim);
        }
        gl_FragColor = vec4(c, clamp((a + lip * 0.55) * cone * uOpacity * nearFade(vDepth, 0.15), 0.0, 1.0));
      }
    `,
  });
}

/** Płaski rysunek przy podłodze (−1..1): czoło fali, zegar, płonąca plama, dysk studni. */
export function floorMaterial(): ShaderMaterial {
  return glow({
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uProgress: { value: 0 },
      uLook: { value: 0 },
      uDir: { value: new Vector3(0, 0, 1) },
      uCos: { value: -1 },
      uRadius: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      varying float vDepth;
      void main() {
        vP = position.xz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uOpacity, uProgress, uLook, uCos, uRadius;
      uniform vec3 uDir;
      varying vec2 vP;
      varying float vDepth;
      ${noise}
      ${nearFade}
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float ang = atan(vP.y, vP.x);
        float cone = 1.0;
        if (uCos > -0.999) {
          vec2 d = normalize(uDir.xz + 1e-5);
          cone = smoothstep(uCos, uCos + 0.05, dot(vP / max(r, 1e-4), d));
        }
        float a;
        vec3 c;
        if (uLook < 0.5) {
          float front = smoothstep(0.72, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
          a = front + smoothstep(0.3, 1.0, r) * 0.12;
          c = mix(uHot, uPale, front * 0.7);
        } else if (uLook < 1.5) {
          float jag = 0.9 + 0.08 * (vnoise(vec3(cos(ang), sin(ang), floor(uTime * 20.0) * 0.3) * 9.0) * 2.0 - 1.0);
          float line = 1.0 - smoothstep(0.0, 0.035, abs(r - jag));
          float web = smoothstep(0.86, 0.97, ridge(vec3(vP * uRadius * 0.9, floor(uTime * 18.0) * 0.41)));
          a = line + web * (0.5 * r);
          c = mix(uHot, uPale, max(line, web));
        } else if (uLook < 2.5) {
          float front = smoothstep(0.6, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
          float f = ridge(vec3(vP * uRadius * 1.4, uTime));
          a = front * (0.5 + f * 0.7);
          c = mix(uFlame, uPale, front * 0.5);
        } else if (uLook < 3.5) {
          // Tarcza zegara, która biegnie wstecz.
          float sector = fract(ang / 6.2831853 * 12.0);
          float tick = smoothstep(0.06, 0.02, min(sector, 1.0 - sector)) * smoothstep(0.7, 0.74, r) * (1.0 - smoothstep(0.88, 0.92, r));
          float hand = fract((ang + uTime * 9.0) / 6.2831853);
          float sweep = pow(1.0 - hand, 5.0) * smoothstep(0.12, 0.3, r) * (1.0 - smoothstep(0.86, 0.9, r));
          float ring = 1.0 - smoothstep(0.0, 0.018, abs(r - 0.95));
          float inner = 1.0 - smoothstep(0.0, 0.012, abs(r - 0.66));
          a = tick + ring * 0.9 + inner * 0.4 + sweep * 0.55;
          c = mix(uHot, uPale, max(tick, ring));
        } else if (uLook < 4.5) {
          vec2 w = vP * uRadius;
          float f = ridge(vec3(w * 1.5, uTime * 0.35));
          float g = vnoise(vec3(w * 3.1, uTime * 0.8));
          float edge = 1.0 - smoothstep(0.72 + g * 0.2, 0.98, r);
          a = edge * (0.16 + f * 0.55);
          c = mix(uHot, uFlame, smoothstep(0.25, 0.7, f));
          c = mix(c, uPale, smoothstep(0.9, 1.0, f) * 0.6);
        } else {
          // Dysk studni: spirala zwija się do środka.
          float s = ang * 3.0 / 6.2831853 + log(r + 0.02) * 1.9 + uTime * 1.7;
          float arm = pow(abs(fract(s) - 0.5) * 2.0, 3.0);
          float grain = vnoise(vec3(ang * 4.0, r * 14.0 + uTime * 3.0, 0.0));
          float hole = smoothstep(0.08, 0.15, r);
          a = (arm * 0.75 + grain * 0.3) * hole * pow(1.0 - r, 0.75) * 1.5;
          a += (1.0 - smoothstep(0.0, 0.03, abs(r - 0.14))) * 0.9;
          c = mix(uDeep, uHot, clamp(1.2 - r, 0.0, 1.0));
          c = mix(c, uPale, smoothstep(0.35, 0.12, r));
        }
        gl_FragColor = vec4(c, clamp(a * cone * uOpacity * (uLook > 3.5 && uLook < 4.5 ? nearFade(vDepth * 0.5, 0.35) : nearFade(vDepth, 0.35)), 0.0, 1.0));
      }
    `,
  });
}

/** Instancjonowane kule płomienia z drżącą powierzchnią. */
export function fireballMaterial(): ShaderMaterial {
  return glow({
    side: FrontSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vP, vN, vV;
      varying float vDepth;
      ${noise}
      void main() {
        vP = position;
        vec4 centre = instanceMatrix[3];
        float lift = vnoise(position * 5.0 + vec3(centre.x, centre.y - uTime * 7.0, centre.z));
        vec4 local = instanceMatrix * vec4(position * (0.82 + lift * 0.5), 1.0);
        vec4 mv = modelViewMatrix * local;
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vV = normalize(-mv.xyz);
        vDepth = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime;
      varying vec3 vP, vN, vV;
      varying float vDepth;
      ${noise}
      ${nearFade}
      void main() {
        float f = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        float n = ridge(vP * 3.6 + vec3(0.0, -uTime * 3.0, uTime));
        vec3 c = mix(uHot, uFlame, smoothstep(0.1, 0.62, f + n * 0.25));
        c = mix(c, uPale, smoothstep(0.86, 1.12, f * 0.8 + n * 0.35));
        gl_FragColor = vec4(c * 1.1, smoothstep(0.02, 0.4, f + n * 0.3) * nearFade(vDepth, 0.12));
      }
    `,
  });
}

/** Instancjonowane języki ognia obracane ku kamerze wokół osi Y. */
export function flameMaterial(): ShaderMaterial {
  return glow({
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed, vDepth;
      void main() {
        vUv = uv;
        vec4 centre = instanceMatrix[3];
        vSeed = fract(centre.x * 3.17 + centre.z * 5.31);
        vec3 toEye = cameraPosition - centre.xyz;
        vec2 side = normalize(vec2(toEye.z, -toEye.x) + 1e-5);
        vec3 p = centre.xyz;
        p.xz += side * position.x * length(instanceMatrix[0].xyz);
        p.y += (position.y + 0.5) * length(instanceMatrix[1].xyz);
        vDepth = distance(cameraPosition, p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed, vDepth;
      ${noise}
      ${nearFade}
      void main() {
        // Język ognia: brzuch przy ziemi, wijący się czubek i poszarpany brzeg.
        float y = vUv.y;
        float sway = vnoise(vec3(y * 2.2 - uTime * 1.9, vSeed * 40.0, uTime * 0.6)) - 0.5;
        float x = (vUv.x - 0.5) * 2.0 + sway * y * 1.5;
        float lick = vnoise(vec3(x * 3.0, y * 3.4 - uTime * 2.8, vSeed * 17.0)) - 0.5;
        float width = 0.6 * pow(1.0 - y, 0.8) * smoothstep(-0.15, 0.25, y);
        float d = abs(x) - width + lick * (0.2 + y * 0.5);
        float body = smoothstep(0.1, -0.08, d);
        float core = smoothstep(-0.12, -0.42, d) * (1.0 - y);
        vec3 c = mix(uHot, uFlame, smoothstep(0.04, -0.1, d));
        c = mix(c, uPale, core * 0.75);
        body *= smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.8, y);
        // Ogień pod nogami gracza prześwituje: widać podłogę i wrogów za nim.
        gl_FragColor = vec4(c, body * 0.8 * nearFade(vDepth * 0.5, 0.2));
      }
    `,
  });
}

/** Szczelina wymiaru: pionowe rozdarcie z ciemnym wnętrzem i jasną krawędzią. */
export function riftMaterial(): ShaderMaterial {
  return glow({
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uOpen, uSeed;
      varying vec2 vP;
      ${noise}
      void main() {
        float h = abs(vP.y) / max(0.05, 0.35 + uOpen * 0.6);
        if (h > 1.0) discard;
        float jag = (vnoise(vec3(vP.y * 6.0, uSeed * 9.0, uTime * 1.4)) - 0.5) * 0.3
          + (vnoise(vec3(vP.y * 19.0, uSeed * 5.0, uTime * 3.0)) - 0.5) * 0.13;
        float half_ = uOpen * 0.62 * pow(1.0 - h, 0.6);
        float d = abs(vP.x + jag * uOpen) - half_;
        float edge = exp(-abs(d) * 26.0);
        float halo = exp(-max(d, 0.0) * 7.0) * 0.4 * (1.0 - h);
        float inside = step(d, 0.0);
        float stars = smoothstep(0.86, 0.98, vnoise(vec3(vP * 26.0, uTime * 0.5)));
        float haze = vnoise(vec3(vP * 3.5 + vec2(0.0, uTime * 0.6), uSeed));
        vec3 c = mix(uDeep * (0.12 + haze * 0.5), uPale, stars * 0.8) * inside;
        c = mix(c, mix(uHot, uPale, edge * edge) * 1.4, clamp(edge + halo * (1.0 - inside), 0.0, 1.0));
        float a = max(inside * 0.93, max(edge, halo)) * smoothstep(1.0, 0.86, h);
        gl_FragColor = vec4(c, a * smoothstep(0.0, 0.12, uOpen));
      }
    `,
  });
}

/** Wstęga zwrócona do kamery: ślad czasu i więzi dusz. `aFade` steruje kryciem na końcach. */
export function ribbonMaterial(): ShaderMaterial {
  return glow({
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      /** 0 = ślad czasu (kreski), 1 = więź (biegnące impulsy). */
      uLook: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aData;
      varying vec3 vData;
      void main() {
        vData = aData;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uOpacity, uLook;
      varying vec3 vData;
      void main() {
        // vData: droga (m), bok −1..1, krycie.
        float side = abs(vData.y);
        float core = 1.0 - smoothstep(0.0, 0.22, side);
        float soft = pow(1.0 - side, 2.0);
        float a;
        float hot;
        if (uLook < 0.5) {
          float dash = smoothstep(0.42, 0.5, abs(fract(vData.x * 1.6 + uTime * 1.2) - 0.5));
          a = core * 0.55 + soft * 0.25 + dash * (1.0 - smoothstep(0.55, 0.8, side)) * 0.8;
          hot = max(core * 0.4, dash);
        } else {
          float pulse = pow(0.5 + 0.5 * sin(vData.x * 5.0 - uTime * 11.0), 8.0);
          a = core * (0.6 + pulse) + soft * (0.22 + pulse * 0.5);
          hot = core * (0.45 + pulse * 0.55);
        }
        gl_FragColor = vec4(mix(uHot, uPale, hot), clamp(a * vData.z * uOpacity, 0.0, 1.0));
      }
    `,
  });
}

/** Iskry: instancjonowane kwadraty rozciągane wzdłuż prędkości. */
export function particleMaterial(): ShaderMaterial {
  return glow({
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 iPosition;
      attribute vec4 iVelocity;
      attribute vec4 iColor;
      varying vec2 vP;
      varying vec4 vColor;
      void main() {
        vP = position.xy * 2.0;
        vColor = iColor;
        vec4 mv = viewMatrix * vec4(iPosition.xyz, 1.0);
        vec2 v = (viewMatrix * vec4(iVelocity.xyz, 0.0)).xy;
        float speed = length(v);
        vec2 along = speed > 1e-3 ? v / speed : vec2(0.0, 1.0);
        vec2 across = vec2(-along.y, along.x);
        float stretch = 1.0 + min(speed * iVelocity.w, 16.0);
        // Iskra tuż przy oku maleje, żeby nie zasłaniała celu.
        float size = iPosition.w * clamp(-mv.z / 3.0, 0.12, 1.0);
        mv.xy += (along * position.y * stretch + across * position.x) * size;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      varying vec4 vColor;
      void main() {
        float d = dot(vP, vP);
        if (d > 1.0) discard;
        float soft = (1.0 - d) * (1.0 - d);
        gl_FragColor = vec4(vColor.rgb * (1.0 + soft), vColor.a * soft);
      }
    `,
  });
}

/** Kopuła Bariery: siatka heksów, która jaśnieje przy krawędziach i tam, gdzie uderzył pocisk. */
export const DOME_RIPPLES = 6;
export function domeMaterial(): ShaderMaterial {
  return glow({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uGrow: { value: 0 },
      uRadius: { value: 1 },
      uCells: { value: 2.6 },
      uReflect: { value: 0 },
      uEnding: { value: 0 },
      uDir: { value: new Vector3(0, 0, -1) },
      uCos: { value: -1 },
      uRipples: {
        value: Array.from({ length: DOME_RIPPLES }, () => new Vector4()),
      },
    },
    vertexShader: /* glsl */ `
      varying vec3 vP, vN, vV;
      void main() {
        vP = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uOpacity, uGrow, uRadius, uCells, uReflect, uEnding, uCos;
      uniform vec3 uDir;
      uniform vec4 uRipples[${DOME_RIPPLES}];
      varying vec3 vP, vN, vV;
      ${noise}
      float hexLine(vec2 p) {
        const vec2 s = vec2(1.0, 1.7320508);
        vec2 a = mod(p, s) - s * 0.5;
        vec2 b = mod(p - s * 0.5, s) - s * 0.5;
        vec2 h = abs(dot(a, a) < dot(b, b) ? a : b);
        float d = max(dot(h, vec2(0.5, 0.8660254)), h.x);
        float w = max(fwidth(d), 1e-4);
        return smoothstep(0.455 - w, 0.5, d);
      }
      void main() {
        vec3 n = normalize(vP);
        float cone = uCos <= -0.999 ? 1.0 : smoothstep(uCos, uCos + 0.04, dot(n, uDir));
        // Kopuła wyrasta od podłogi ku górze.
        float rise = smoothstep(uGrow * 2.3 - 1.35, uGrow * 2.3 - 1.15, n.y);
        if (rise > 0.99 || cone <= 0.0) discard;
        vec3 w = abs(n);
        w = pow(w, vec3(6.0));
        w /= w.x + w.y + w.z;
        vec3 m = n * uRadius * uCells;
        float lines = hexLine(m.zy) * w.x + hexLine(m.xz) * w.y + hexLine(m.xy) * w.z;
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float foot = smoothstep(-0.12, -0.45, n.y);
        float sweep = pow(1.0 - abs(fract(n.y * 0.5 - uTime * 0.22) - 0.5) * 2.0, 18.0);
        float hit = 0.0;
        for (int i = 0; i < ${DOME_RIPPLES}; i++) {
          vec4 r = uRipples[i];
          if (r.w <= 0.0) continue;
          float age = 1.0 - r.w;
          float d = acos(clamp(dot(n, r.xyz), -1.0, 1.0));
          float wave = 1.0 - smoothstep(0.0, 0.14, abs(d - age * 1.1));
          hit += (wave * 0.9 + (1.0 - smoothstep(0.0, 0.28, d)) * r.w * 1.4) * r.w;
        }
        float lead = exp(-abs(rise - 0.5) * 6.0) * step(uGrow, 0.99);
        float a = 0.012 + lines * (0.1 + hit * 0.85 + sweep * 0.25 + foot * 0.4) + rim * 0.03 + foot * 0.1
          + hit * 0.24 + lead * 0.6;
        // Odbijająca kopuła ma drugą, drobniejszą siatkę.
        a += uReflect * hexLine(m.xz * 2.0 + m.yy) * 0.05;
        a *= 1.0 - uEnding * 0.65 * step(0.5, fract(uTime * 9.0));
        vec3 c = mix(uHot, uPale, clamp(hit * 0.8 + foot * 0.25 + lead, 0.0, 1.0));
        gl_FragColor = vec4(c, clamp(a * cone * (1.0 - rise) * uOpacity, 0.0, 1.0));
      }
    `,
  });
}

/** Zasłona ekranu: tunel cofania, ciepło leczenia, smuga skoku. Zawsze przy krawędziach kadru. */
export const VEIL = { rewind: 0, heal: 1, phase: 2, break: 3 } as const;
export function veilMaterial(): ShaderMaterial {
  return glow({
    blending: AdditiveBlending,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uLook: { value: 0 },
      uAspect: { value: 1.78 },
      uMotion: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy * 2.0;
        gl_Position = vec4(vP, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uAmount, uLook, uAspect, uMotion;
      varying vec2 vP;
      ${noise}
      void main() {
        vec2 p = vP * vec2(min(uAspect, 1.9) / 1.78, 1.0);
        float r = length(p);
        float ang = atan(p.y, p.x);
        float edge = smoothstep(0.62, 1.35, r);
        float a;
        vec3 c;
        if (uLook < 0.5) {
          float t = uTime * uMotion;
          float streak = pow(vnoise(vec3(ang * 9.0, log(r + 0.05) * 2.5 + t * 5.0, 0.0)), 4.0);
          float ring = pow(0.5 + 0.5 * sin(log(r + 0.03) * 9.0 + t * 16.0), 14.0);
          a = (streak * 0.95 + ring * 0.22) * smoothstep(0.5, 1.25, r) + edge * 0.16;
          c = mix(uHot, uPale, streak);
        } else if (uLook < 1.5) {
          float drift = vnoise(vec3(p.x * 4.0, p.y * 2.2 - uTime * 1.6 * uMotion, uTime * 0.3 * uMotion));
          a = edge * (0.12 + 0.42 * smoothstep(0.35, 0.8, drift));
          c = mix(uPale, uHot, 0.55);
        } else if (uLook < 2.5) {
          float streak = pow(vnoise(vec3(ang * 14.0, 2.0, floor(uTime * 30.0) * uMotion)), 5.0);
          a = streak * smoothstep(0.55, 1.3, r) * 1.3 + edge * 0.12;
          c = mix(uHot, uPale, 0.55);
        } else {
          float crack = smoothstep(0.88, 0.97, ridge(vec3(p * 2.6, 3.0)));
          a = crack * smoothstep(0.35, 0.9, r) + edge * 0.5;
          c = mix(uHot, uPale, crack);
        }
        gl_FragColor = vec4(c, clamp(a * uAmount, 0.0, 0.85));
      }
    `,
  });
}

/** Płyty Widmowego pancerza na obrzeżu widoku. */
export function plateMaterial(): ShaderMaterial {
  return glow({
    depthTest: false,
    blending: NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      varying float vSeed;
      void main() {
        vP = position.xy;
        vSeed = fract(instanceMatrix[3].x * 7.3 + instanceMatrix[3].y * 3.1);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${paletteGlsl}
      uniform float uTime, uAmount, uFlash;
      varying vec2 vP;
      varying float vSeed;
      ${noise}
      void main() {
        vec2 h = abs(vP);
        float d = max(h.x * 0.8660254 + h.y * 0.5, h.y);
        float edge = smoothstep(0.70, 0.83, d);
        float inner = 1.0 - smoothstep(0.0, 0.03, abs(d - 0.56));
        float sheen = pow(1.0 - abs(fract((vP.x + vP.y) * 0.35 - uTime * 0.35 + vSeed) - 0.5) * 2.0, 10.0);
        float crack = smoothstep(0.86, 0.97, ridge(vec3(vP * 2.2, vSeed * 9.0))) * uFlash;
        vec3 c = mix(uDeep * 0.6, uHot, edge + inner * 0.5 + sheen * 0.4);
        c = mix(c, uPale, clamp(edge * 0.45 + crack + uFlash * 0.4, 0.0, 1.0));
        float a = 0.13 + edge * 0.6 + inner * 0.25 + sheen * 0.16 + crack * 0.7 + uFlash * 0.22;
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * uAmount);
      }
    `,
  });
}
