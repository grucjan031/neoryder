/** Wspólny szum i barwy ognia (Infernex, kałuże ognia, zainfekowana symulacja). */
export const fireGlsl = /* glsl */ `
  float fHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float fNoise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(fHash(i), fHash(i + vec3(1,0,0)), f.x), mix(fHash(i + vec3(0,1,0)), fHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(fHash(i + vec3(0,0,1)), fHash(i + vec3(1,0,1)), f.x), mix(fHash(i + vec3(0,1,1)), fHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fFbm(vec3 p) { return 0.55 * fNoise(p) + 0.3 * fNoise(p * 2.1) + 0.15 * fNoise(p * 4.3); }
  /** 0 = ciemny żar, 1 = biały płomień; bez czystej czerwieni. */
  vec3 fireRamp(float k) {
    vec3 c = mix(vec3(0.32, 0.07, 0.01), vec3(1.0, 0.36, 0.03), smoothstep(0.0, 0.45, k));
    c = mix(c, vec3(1.0, 0.72, 0.16), smoothstep(0.4, 0.75, k));
    return mix(c, vec3(1.0, 0.95, 0.78), smoothstep(0.75, 1.0, k));
  }
`;
