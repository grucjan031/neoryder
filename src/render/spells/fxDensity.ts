import type { Tuning } from '../../core/tuning';
import type { Vec3 } from '../../core/math';

/** Połowa pionowego pola widzenia, wobec której liczy się pokrycie ekranu. */
const HALF_VIEW_RAD = 0.7;

/**
 * Zagęszczenie efektów na ekranie. Powłoki i wybuchy spelli dodają światło, więc kilka naraz albo jedna
 * tuż przy oku zasłania walkę kolorem. Każdy efekt zgłasza swój rozmiar, a gdy suma pokrycia przekracza
 * budżet, wszystkie bledną proporcjonalnie: kształt i krawędzie zostają czytelne, a wrogowie widoczni.
 */
export class FxDensity {
  private readonly eye = { x: 0, y: 0, z: 0 };
  private load = 0;
  private previous = 0;

  constructor(private readonly tuning: Tuning) {}

  /**
   * Raz na klatkę. Udział liczy się z poprzedniej klatki, więc kolejność rysowania nie ma znaczenia;
   * efekty, które dopiero się pojawiły, dolicza suma z bieżącej.
   */
  begin(eye: Vec3): void {
    this.previous = this.load;
    this.load = 0;
    this.eye.x = eye.x;
    this.eye.y = eye.y;
    this.eye.z = eye.z;
  }

  /** Mnożnik krycia kuli o tym środku i promieniu. */
  sphere(at: Vec3, radiusM: number, opacity: number): number {
    const distance = Math.hypot(
      at.x - this.eye.x,
      at.y - this.eye.y,
      at.z - this.eye.z,
    );
    const ratio = radiusM / Math.max(distance, 1e-3);
    // Oko w środku kuli widzi ją z każdej strony.
    const angle = ratio >= 1 ? HALF_VIEW_RAD : Math.asin(ratio);
    const cover = Math.min(1, (angle / HALF_VIEW_RAD) ** 2);
    const inside = smooth(1.35, 0.95, 1 / Math.max(ratio, 1e-3));
    const own = 1 - inside * (1 - this.tuning.vfx.spellInsideOpacity);
    this.load += cover * opacity * own;
    const total = Math.max(this.previous, this.load);
    return own * Math.min(1, this.tuning.vfx.spellScreenBudget / total);
  }
}

/** Gładkie przejście 0 → 1 dla `x` od `from` do `to` (także malejąco). */
function smooth(from: number, to: number, x: number): number {
  const k = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
}
