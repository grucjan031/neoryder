import {
  AdditiveBlending,
  ConeGeometry,
  DoubleSide,
  Mesh,
  ShaderMaterial,
} from 'three';
import { tuning } from '../../core/tuning';
import { cityColor } from './resources';

/** Hologram bez własnej barwy (biały `tint`, kolory w teksturze) świeci chłodnym błękitem. */
const NEUTRAL_BEAM = '#7fa2ff';

/**
 * Stożek światła projektora pod hologramem: najjaśniejszy przy emiterze, gaśnie ku górze i ku brzegom.
 * Jednolicie wypełniony stożek od dołu wyglądał jak szary, twardo ucięty dysk za obrazem.
 */
export class HoloBeam extends Mesh<ConeGeometry, ShaderMaterial> {
  constructor(tint: string | undefined, width: number, height: number) {
    const color = cityColor(tint ?? '#8a5cff');
    const { s } = color.getHSL({ h: 0, s: 0, l: 0 });
    super(
      new ConeGeometry(width / 2, height, 40, 1, true),
      new ShaderMaterial({
        name: 'holo_beam',
        uniforms: {
          tint: { value: s < 0.05 ? cityColor(NEUTRAL_BEAM) : color },
          opacity: { value: tuning.city.holoProjectorOpacity },
        },
        vertexShader: /* glsl */ `
          varying float vRise;
          varying vec3 vNormalView;
          varying vec3 vToEye;
          void main() {
            vRise = 1.0 - uv.y;
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalMatrix * normal;
            vToEye = -view.xyz;
            gl_Position = projectionMatrix * view;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 tint;
          uniform float opacity;
          varying float vRise;
          varying vec3 vNormalView;
          varying vec3 vToEye;
          void main() {
            float facing = abs(dot(normalize(vNormalView), normalize(vToEye)));
            float fall = 1.0 - smoothstep(0.0, 0.92, vRise);
            gl_FragColor = vec4(tint, opacity * fall * facing * facing);
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        // Otwarty stożek projektora jest widoczny również od środka.
        side: DoubleSide,
        toneMapped: false,
      }),
    );
    this.rotation.z = Math.PI;
    this.position.y = -height / 2;
    this.material.userData.bloom = false;
    this.userData.noOutline = true;
    this.renderOrder = tuning.city.glowRenderOrder;
  }

  set opacity(value: number) {
    this.material.uniforms.opacity!.value = value;
  }
}
