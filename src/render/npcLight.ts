import { tuning } from '../core/tuning';

const { npcLightTint, npcLightFloor } = tuning.hub;

/**
 * Światło na postaciach neutralnych: przejmują jasność lamp, a tylko w `npcLightTint` także ich kolor,
 * żeby skóra nie robiła się zielona ani fioletowa. `npcLightFloor` to stałe doświetlenie: w ciemnym kącie
 * twarz dalej widać, a cieniowanie zostaje, bo doświetlenie dodaje się do lamp.
 */
export const KEEP_HUE_GLSL = `const vec3 npcLuma = vec3(0.2126, 0.7152, 0.0722);
      float npcLight = dot(outgoingLight, npcLuma) / max(dot(diffuseColor.rgb, npcLuma), 0.004);
      npcLight = npcLight / (1.0 + 0.32 * npcLight) + ${npcLightFloor.toFixed(3)};
      outgoingLight = mix(diffuseColor.rgb * npcLight, outgoingLight, ${npcLightTint.toFixed(3)});`;
