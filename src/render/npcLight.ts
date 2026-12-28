/** Jaka część barwy światła zostaje na twarzy; reszta to sama jasność, żeby skóra nie robiła się zielona. */
const LIGHT_TINT = 0.45;

/** Wyrównanie barwy: postać przejmuje jasność światła, a w `LIGHT_TINT` także jego kolor. */
export const KEEP_HUE_GLSL = `const vec3 npcLuma = vec3(0.2126, 0.7152, 0.0722);
      float npcLight = dot(outgoingLight, npcLuma) / max(dot(diffuseColor.rgb, npcLuma), 0.004);
      npcLight = npcLight / (1.0 + 0.32 * npcLight);
      outgoingLight = mix(diffuseColor.rgb * npcLight, outgoingLight, ${LIGHT_TINT.toFixed(2)});`;
