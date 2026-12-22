// Ożywienie bloku run21 (XII 2026): kolor mieszkań, mural na klatce, zaplecze i elementy interaktywne.
import { COLOR, vec } from './_runKit.mjs';
import { box } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const H = 2.9;
const overhead = { ceiling: true, walkable: false };
const TONE = {
  gamer: 'blue',
  elders: 'amber',
  family: 'green',
  smart: 'violet',
};

export function life(k, { apartments, put, decal }) {
  for (const a of apartments) {
    const tone = TONE[a.id];
    // Listwa nad drzwiami w kolorze lokatora i jej poświata na korytarzu.
    box(k, a.x, 2.52, a.s * 1.26, 2.1, 0.05, 0.05, `neon_${tone}`, overhead);
    k.light(a.x, 2.36, a.s * 0.95, COLOR[tone], 5, 4.5, {
      floorY: 0,
      groundGlow: false,
    });
    // Taśma pod stropem nad oknem barwi sypialnię i widać ją z salonu.
    box(
      k,
      a.x - 2,
      H - 0.07,
      a.s * 8.2,
      3,
      0.05,
      0.05,
      `neon_${tone}`,
      overhead,
    );
    k.light(a.x - 2, 2.55, a.s * 7.85, COLOR[tone], 7, 5, {
      floorY: 0,
      groundGlow: false,
    });
  }
  // 71: ściana sprzętu z niebieską taśmą; 73: girlanda nad kanapą.
  box(k, -4.24, 2.35, -4.05, 0.04, 0.05, 2.6, 'neon_blue', overhead);
  k.light(-4.6, 2.2, -4.05, COLOR.blue, 6, 4.5, {
    floorY: 0,
    groundGlow: false,
  });

  // Klatka: mural dziedzińca, skrzynki na listy i donice sąsiadów.
  decal(k, 'run21_mural_courtyard', -12.215, 1.42, 5.2, 1.5, 2.66, -Q);
  box(k, -12.24, 2.8, 5.2, 0.05, 0.05, 1.6, 'neon_blue', overhead);
  k.light(-12.65, 2.6, 5.2, COLOR.blue, 6, 4.6, {
    floorY: 0,
    groundGlow: false,
  });
  put(k, 'kz_mail_rack', -12.5, 0, 7.5, -Q);
  put(k, 'blk_plant', -12.65, 0, 3.1, 0);
  k.deco('blk_noticeboard', -15.78, 1.45, 7.1, Q);
  k.deco('blk_mat', -14, 0, 7.4);
  k.deco('blk_papers', -13.3, 0, 6.6, 0.4);

  // Wyjście: mural, rzeczy wystawione przy przeprowadzce i kuchenka z butlą.
  decal(k, 'run21_mural_courtyard', 12.215, 1.42, -5, 1.5, 2.66, Q);
  box(k, 12.24, 2.8, -5, 0.05, 0.05, 1.6, 'neon_green', overhead);
  k.light(12.65, 2.6, -5, COLOR.green, 5, 4.6, {
    floorY: 0,
    groundGlow: false,
  });
  put(k, 'blk_armchair', -15.2, 0, 7.1, Q);
  put(k, 'blk_plant', 15.45, 0, -7.85, 0);
  k.deco('blk_bags', 15.2, 0, -6.6, 0.5);
  k.deco('blk_radiator', 15.75, 0.18, -2.5, -Q);

  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'moved-stove',
        prompt: 'detonate',
        mode: 'once',
        triggers: [
          {
            kind: 'target',
            position: vec(15.4, 0.57, -5),
            size: vec(1.2, 1.13, 0.68),
            model: 'pst_stove',
            yaw: -Q,
          },
        ],
        effects: [
          { kind: 'blast', position: vec(15, 0.8, -5), radiusM: 3.6 },
          {
            kind: 'zone',
            element: 'fire',
            position: vec(14.2, 0.6, -5),
            size: vec(3, 1.2, 3),
            durationS: 6,
          },
        ],
      },
      {
        id: 'corridor-heating',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 18,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(-4.6, 1.3, 1.27),
            yaw: PI,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-5.6, 1.2, 0),
            size: vec(5, 2.4, 2.4),
            durationS: 6,
          },
        ],
      },
      {
        id: 'floor-fuses',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(3.95, 1.45, -1.27),
            yaw: 0,
          },
        ],
        effects: [
          { kind: 'lights', area: { x0: -16, x1: 16, z0: -8.5, z1: 8.5 } },
        ],
      },
      {
        id: 'smart-floor',
        prompt: 'power',
        mode: 'repeat',
        cooldownS: 20,
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(11.7, 1.6, 2.65),
            yaw: -Q,
            size: vec(0.9, 0.9, 0.4),
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(8, 0.6, 3.6),
            size: vec(5, 1.2, 3),
            durationS: 5,
          },
        ],
      },
      {
        id: 'fridge',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(4.7, 1, -5.05),
            yaw: Q,
            size: vec(0.9, 1.8, 0.9),
          },
        ],
        effects: [{ kind: 'supply', heal: true }],
      },
    ],
  });
}
