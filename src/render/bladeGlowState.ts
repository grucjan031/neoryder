import { Color, Vector3 } from 'three';
import { palette } from './palette';

/**
 * Stan delikatnej poświaty ostrza plazmowego FPP przekazywany co klatkę z `FppBlade` /
 * `FppViewModel` do materiałów dłoni (`fppMaterials.ts`) oraz kompozycji świata (`outline.ts`).
 * Bez dodatkowych świateł punktowych w scenie (limit 8 z ADR 0006 i brak rekompilacji shaderów).
 */
export interface BladeGlowState {
  active: boolean;
  /** Środek klingi w przestrzeni świata (poświata na pobliskich ścianach i posadzce). */
  readonly worldPosition: Vector3;
  /** Pozycja klingi w przestrzeni widoku kamery (poświata na dłoni i rękojeści). */
  readonly viewPosition: Vector3;
  /** Barwa poświaty (domyślnie cyjan gracza, podąża za skórką i żywiołem ostrza). */
  readonly color: Color;
  /** Mnożnik aktywności (1 w spoczynku, mocniejszy w cięciu / bloku). */
  intensityScale: number;
}

const state: BladeGlowState = {
  active: false,
  worldPosition: new Vector3(),
  viewPosition: new Vector3(0.22, -0.1, -0.5),
  color: new Color(palette.cyan),
  intensityScale: 0,
};

export function setBladeGlowState(
  worldPosition: Vector3,
  viewPosition: Vector3,
  color: Color,
  intensityScale = 1,
): void {
  state.active = intensityScale > 0;
  state.worldPosition.copy(worldPosition);
  state.viewPosition.copy(viewPosition);
  state.color.copy(color);
  state.intensityScale = Math.max(0, intensityScale);
}

export function clearBladeGlowState(): void {
  state.active = false;
  state.intensityScale = 0;
}

export function getBladeGlowState(): Readonly<BladeGlowState> {
  return state;
}
