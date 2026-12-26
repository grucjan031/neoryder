import type { Material } from 'three';

/**
 * Ściska sumę świateł do `max` z zachowaniem barwy. Kilka mocnych lamp naraz (albo jedna tuż nad głową
 * wysokiego bossa) dawało jasnym postaciom wartości dużo powyżej 1, czyli płaską białą sylwetkę bez cieni.
 */
export function softenLight(material: Material, max: number): void {
  const limit = max.toFixed(3);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float softPeak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      outgoingLight *= ${limit} * (1.0 - exp(-softPeak / ${limit})) / max(softPeak, 1e-4);
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `soft-light:${limit}`;
}
