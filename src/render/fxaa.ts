import {
  LinearFilter,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
} from 'three';
import type { WebGLRenderer } from 'three';
import { tuning } from '../core/tuning';
import { FullscreenPass, fullscreenVertex } from './fullscreen';

/**
 * Opcjonalny przebieg FXAA 3.11 na liniowym buforze po kompozycji (i ewentualnym PostFx).
 * Percepcja luminancji przez `sqrt` daje spójne progi kontrastu w przestrzeni liniowej przed
 * końcową konwersją do sRGB (`#include <colorspace_fragment>`).
 */
const fragmentShader = /* glsl */ `
  uniform sampler2D colorMap;
  uniform vec2 texelSize;
  uniform float contrastThreshold;
  uniform float relativeThreshold;
  uniform float subpixelQuality;
  varying vec2 vUv;

  float fxaaLuma(vec3 rgb) {
    vec3 s = sqrt(clamp(rgb, 0.0, 1.0));
    return dot(s, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    vec4 center = texture2D(colorMap, vUv);
    float lM = fxaaLuma(center.rgb);
    float lN = fxaaLuma(texture2D(colorMap, vUv + vec2(0.0, texelSize.y)).rgb);
    float lS = fxaaLuma(texture2D(colorMap, vUv - vec2(0.0, texelSize.y)).rgb);
    float lE = fxaaLuma(texture2D(colorMap, vUv + vec2(texelSize.x, 0.0)).rgb);
    float lW = fxaaLuma(texture2D(colorMap, vUv - vec2(texelSize.x, 0.0)).rgb);
    float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
    float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
    float contrast = lMax - lMin;
    if (contrast < max(contrastThreshold, lMax * relativeThreshold)) {
      gl_FragColor = center;
      #include <colorspace_fragment>
      return;
    }
    float lNE = fxaaLuma(texture2D(colorMap, vUv + texelSize).rgb);
    float lNW = fxaaLuma(texture2D(colorMap, vUv + vec2(-texelSize.x, texelSize.y)).rgb);
    float lSE = fxaaLuma(texture2D(colorMap, vUv + vec2(texelSize.x, -texelSize.y)).rgb);
    float lSW = fxaaLuma(texture2D(colorMap, vUv - texelSize).rgb);

    float avg = (2.0 * (lN + lS + lE + lW) + lNE + lNW + lSE + lSW) / 12.0;
    float sub = smoothstep(0.0, 1.0, clamp(abs(avg - lM) / max(contrast, 1e-4), 0.0, 1.0));
    float subBlend = sub * sub * subpixelQuality;

    float edgeH = abs(lN + lS - 2.0 * lM) * 2.0 + abs(lNE + lSE - 2.0 * lE) + abs(lNW + lSW - 2.0 * lW);
    float edgeV = abs(lE + lW - 2.0 * lM) * 2.0 + abs(lNE + lNW - 2.0 * lN) + abs(lSE + lSW - 2.0 * lS);
    bool horizontal = edgeH >= edgeV;

    float lPos = horizontal ? lN : lE;
    float lNeg = horizontal ? lS : lW;
    float gPos = abs(lPos - lM);
    float gNeg = abs(lNeg - lM);
    float stepSign = gPos >= gNeg ? 1.0 : -1.0;
    float lOther = gPos >= gNeg ? lPos : lNeg;
    float grad = max(gPos, gNeg) * 0.25;

    vec2 stepNormal = horizontal ? vec2(0.0, texelSize.y * stepSign) : vec2(texelSize.x * stepSign, 0.0);
    vec2 stepTangent = horizontal ? vec2(texelSize.x, 0.0) : vec2(0.0, texelSize.y);
    vec2 edgeUv = vUv + stepNormal * 0.5;
    float edgeLuma = 0.5 * (lM + lOther);

    vec2 uvP = edgeUv + stepTangent;
    vec2 uvN = edgeUv - stepTangent;
    float dP = fxaaLuma(texture2D(colorMap, uvP).rgb) - edgeLuma;
    float dN = fxaaLuma(texture2D(colorMap, uvN).rgb) - edgeLuma;
    bool doneP = abs(dP) >= grad;
    bool doneN = abs(dN) >= grad;
    for (int i = 0; i < 5; i++) {
      if (doneP && doneN) break;
      float stride = i < 2 ? 1.0 : (i < 4 ? 1.5 : 2.0);
      if (!doneP) {
        uvP += stepTangent * stride;
        dP = fxaaLuma(texture2D(colorMap, uvP).rgb) - edgeLuma;
        doneP = abs(dP) >= grad;
      }
      if (!doneN) {
        uvN -= stepTangent * stride;
        dN = fxaaLuma(texture2D(colorMap, uvN).rgb) - edgeLuma;
        doneN = abs(dN) >= grad;
      }
    }
    float distP = horizontal ? (uvP.x - vUv.x) : (uvP.y - vUv.y);
    float distN = horizontal ? (vUv.x - uvN.x) : (vUv.y - uvN.y);
    float nearDist = min(distP, distN);
    float span = max(distP + distN, 1e-5);
    bool goodEnd = (distP < distN ? dP : dN) < 0.0 != (lM - edgeLuma < 0.0);
    float edgeBlend = goodEnd ? (0.5 - nearDist / span) : 0.0;
    float blend = max(edgeBlend, subBlend);

    vec3 outRgb = texture2D(colorMap, vUv + stepNormal * blend).rgb;
    gl_FragColor = vec4(outRgb, center.a);
    #include <colorspace_fragment>
  }
`;

export class FxaaPass {
  private readonly target = new WebGLRenderTarget(1, 1, {
    // Obraz po kompozycji ma już zakres ekranu: 8 bitów sRGB to połowa przepustowości bufora 16-bitowego.
    colorSpace: SRGBColorSpace,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  private readonly uniforms = {
    colorMap: { value: this.target.texture },
    texelSize: { value: new Vector2(1, 1) },
    contrastThreshold: { value: 0.04 },
    relativeThreshold: { value: 0.125 },
    subpixelQuality: { value: 0.75 },
  };
  private readonly pass = new FullscreenPass(
    new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: fullscreenVertex,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  get input(): WebGLRenderTarget {
    return this.target;
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.target.setSize(w, h);
    this.uniforms.texelSize.value.set(1 / w, 1 / h);
  }

  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null): void {
    const g = tuning.grading;
    this.uniforms.contrastThreshold.value = g.fxaaContrastThreshold;
    this.uniforms.relativeThreshold.value = g.fxaaRelativeThreshold;
    this.uniforms.subpixelQuality.value = g.fxaaSubpixelQuality;
    this.pass.render(renderer, target, 'fxaa');
  }

  dispose(): void {
    this.target.dispose();
    this.pass.dispose();
  }
}
