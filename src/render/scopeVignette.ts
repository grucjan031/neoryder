import type { Tuning } from '../core/tuning';

type VignetteTuning = Tuning['player']['aim']['scopeVignette'];

/** Krycie winiety: 0 poniżej progu powiększenia, potem rośnie z postępem celowania. */
export function scopeVignetteOpacity(
  aim: number,
  magnification: number | undefined,
  tune: VignetteTuning,
): number {
  if (magnification === undefined || magnification < tune.minMagnification)
    return 0;
  const t = Math.min(
    1,
    Math.max(0, (aim - tune.fadeFrom) / Math.max(1e-6, 1 - tune.fadeFrom)),
  );
  return tune.opacity * t * t * (3 - 2 * t);
}

/**
 * Winieta wokół okularu lunety (≥ 4×): czarny pierścień z okrągłym otworem, żeby obraz nie był
 * płaskim zoomem. Nakładka DOM pod HUD-em, bez przechwytywania myszy.
 */
export class ScopeVignette {
  private readonly node: HTMLDivElement | null;

  constructor(private readonly tune: VignetteTuning) {
    if (typeof document === 'undefined') {
      this.node = null;
      return;
    }
    const node = document.createElement('div');
    node.className = 'scope-vignette';
    const inner = Math.round(tune.innerRadius * 100);
    const outer = Math.round((tune.innerRadius + tune.softness) * 100);
    Object.assign(node.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '90',
      pointerEvents: 'none',
      opacity: '0',
      background: `radial-gradient(circle closest-side at 50% 50%, transparent ${inner}%, #05070b ${outer}%)`,
    });
    node.setAttribute('aria-hidden', 'true');
    document.body.append(node);
    this.node = node;
  }

  update(aim: number, magnification: number | undefined): void {
    if (!this.node) return;
    const opacity = scopeVignetteOpacity(aim, magnification, this.tune);
    this.node.style.opacity = opacity.toFixed(3);
  }

  dispose(): void {
    this.node?.remove();
  }
}
