import { powerDefinitions } from '../combat/powers/definitions';
import './powerIcon.css';

/** Lista z `vite.config.ts`: które pliki `public/assets/ui/powers/<id>.webp` istnieją. */
declare const __POWER_ICONS__: readonly string[] | undefined;
const delivered: readonly string[] =
  typeof __POWER_ICONS__ === 'undefined' ? [] : __POWER_ICONS__;

/**
 * Znaki zastępcze spelli (24×24, sama kreska). Obrazek z `public/assets/ui/<icon>.webp`
 * zastępuje je sam przy następnym uruchomieniu serwera albo buildzie.
 */
const GLYPHS: Record<string, string> = {
  push: 'M4 12h5M11 7q4 5 0 10M15 5q6 7 0 14M8 9l3 3-3 3',
  chain: 'M13 2 6 13h5l-2 9 9-13h-6l2-7Z',
  shockwave:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 1v2M12 21v2M1 12h2M21 12h2',
  focus: 'M12 3a9 9 0 1 0 9 9M12 7v5l4 2M17 3l4 1-1 4',
  grab: 'M6 11V7M10 11V4M14 11V5M18 12V8M6 11q-2 7 4 10h4q5-2 4-9M10 15h4',
  barrier: 'M3 18a9 9 0 0 1 18 0ZM12 9v9M7.5 11v7M16.5 11v7M5 14h14',
  fireball:
    'M14 3q1 4 4 6 4 5 0 10-6 4-11-1-3-5 1-9 0 3 2 3 3-4 4-9ZM3 6l3 2M2 11h2',
  timeRewind: 'M4 12a8 8 0 1 0 3-6M7 2v4h4M12 8v4l-3 3',
  heal: 'M12 20Q3 14 4 8q3-6 8-1 5-5 8 1 1 6-8 12ZM12 9v6M9 12h6',
  quantumAllies:
    'M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM8 20v-6q4-6 8 0v6M5 7v3M3 18v-4q1-2 3-2M19 7v3M21 18v-4q-1-2-3-2',
  stun: 'M12 2l2 6 6-2-4 5 5 4-6 1 1 6-4-4-5 4 1-6-6-2 5-3-3-5 6 2Z',
  spectralArmor:
    'M5 4l7-2 7 2v7q0 7-7 11Q5 18 5 11ZM5 9h14M12 2v20M8 13l4 2 4-2',
  spectralDaggers:
    'M12 2v13M9 15h6M12 15v5M5 6l3 9M5.5 16l5-1.5M19 6l-3 9M18.5 16l-5-1.5',
  spectralWolf:
    'M3 4l5 3h8l5-3-1 8-4 4-2 5h-4l-2-5-4-4ZM8 11l2 1M16 11l-2 1M11 17h2',
  gravityWell:
    'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 3q9 1 8 9M21 12q-1 9-9 8M12 21q-9-1-8-9M3 12q1-9 9-8',
  phaseStep: 'M5 4v16M9 7v10M12 12h9M17 8l4 4-4 4',
  soulBind:
    'M5 5a2 2 0 1 0 0 .1M19 7a2 2 0 1 0 0 .1M12 19a2 2 0 1 0 0 .1M7 6l10 1.5M6 7l5 10M18 9l-5 8',
};
const FALLBACK = 'M12 3 21 12 12 21 3 12ZM12 8v8M8 12h8';

/** Ikona mocy do HUD i paneli: gotowy obrazek albo czytelny znak zastępczy. */
export function createPowerIcon(id: string, className = ''): HTMLElement {
  const node = document.createElement('span');
  node.className = `power-icon ${className}`.trim();
  node.setAttribute('aria-hidden', 'true');
  const icon = powerDefinitions.get(id)?.icon;
  const image = icon !== undefined && delivered.includes(id);
  node.dataset.kind = image ? 'image' : 'glyph';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='${GLYPHS[id] ?? FALLBACK}'/></svg>`;
  node.style.setProperty(
    '--icon',
    image
      ? `url("/assets/ui/${icon}.webp")`
      : `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
  );
  return node;
}

export const POWER_GLYPH_IDS: readonly string[] = Object.keys(GLYPHS);
