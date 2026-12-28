import type { Settings } from '../core/save';
import { tuning } from '../core/tuning';
import { LITE_PIXEL_RATIO, getLiteFx } from './fxMode';

type Quality = Settings['quality'];
interface QualityTargets {
  renderer: {
    setPixelRatio(ratio: number): void;
    shadowMap: { enabled: boolean };
  };
  pipeline: { setSize(width: number, height: number): void };
  width: number;
  height: number;
  devicePixelRatio: number;
  /** Telefon: budżet pikseli zamiast mnożnika jakości liczonego dla monitora. */
  touch?: boolean;
}

// Bez uruchomienia aplikacji zachowujemy dotychczasowe ustawienia scen debug.
let active: Quality = 'high';

export function getQuality(): Readonly<(typeof tuning.quality)[Quality]> {
  if (getLiteFx()) return liteQuality;
  return tuning.quality[active];
}

// Osobne ograniczenia debug: GUI i zapis jakości nie mogą przywrócić kosztownych efektów.
const liteQuality = Object.freeze({
  ...tuning.quality.low,
  pixelRatio: LITE_PIXEL_RATIO,
  rainDensity: 0,
  particleDensity: 0,
});

// Skala automatycznej rozdzielczości: mnoży pixelRatio profilu, szerokość tuszu idzie za nią.
let resolutionScale = 1;

export function getResolutionScale(): number {
  return resolutionScale;
}

export function setResolutionScale(scale: number): void {
  resolutionScale = scale;
}

/** Mały ekran o dużej gęstości: tyle pikseli, ile mieści budżet, nie więcej niż ma ekran. */
export function touchPixelRatio(
  profile: Quality,
  screen: Pick<QualityTargets, 'width' | 'height' | 'devicePixelRatio'>,
): number {
  const area = Math.max(1, screen.width * screen.height);
  return Math.min(
    screen.devicePixelRatio,
    Math.sqrt(tuning.touch.maxPixels[profile] / area),
  );
}

/** Motywy zachowują własne wartości; render odczytuje ograniczenia osobno. */
export function applyQuality(profile: Quality, targets?: QualityTargets): void {
  active = profile;
  if (!targets) return;
  const quality = getQuality();
  const ratio =
    targets.touch && !getLiteFx()
      ? touchPixelRatio(profile, targets)
      : quality.pixelRatio || targets.devicePixelRatio;
  targets.renderer.setPixelRatio(ratio * resolutionScale);
  targets.renderer.shadowMap.enabled = quality.shadows > 0;
  targets.pipeline.setSize(targets.width, targets.height);
}
