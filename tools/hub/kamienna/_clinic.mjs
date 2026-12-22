// Lecznica Zofii (peron 2): stół zabiegowy, trzy prycze, warsztat protez, kartoteka.
import {
  C,
  PI,
  Q,
  collider,
  decor,
  furn,
  glow,
  hangLamp,
  light,
  neonText,
  panel,
} from './_kit.mjs';
import { CLINIC, CLINIC_DOOR } from './_shell.mjs';

/** Prycze wezgłowiem do ściany południowej. */
export const BEDS = [-14.2, -12, -9.8];
export const BED_Z = 19.9;

export function buildClinic(L) {
  const r = CLINIC;
  // Stół pod lampą pośrodku; dookoła zostaje przejście na dwie osoby.
  furn(L, 'kz_clinic_table', -10.6, 0, 16.5, Q, { h: 0.95, inset: 0.1 });
  decor(L, 'kz_clinic_lamp', -10.6, 1.8, 16.5, 0.4);
  light(L, -10.6, 2.05, 16.5, C.white, 11, 8, {
    cone: true,
    groundGlow: false,
  });
  for (const x of BEDS) {
    furn(L, 'kz_clinic_bed', x, 0, BED_Z, PI, { h: 0.55 });
    collider(L, x - 0.5, x + 0.5, 0.55, 1.05, 20.7, 21);
    // Lampka nad wezgłowiem: sama poświata, bez światła punktowego.
    decor(L, 'kz_lamp_amber', x, 1.95, r.z1 - 0.37, PI, { scale: 0.6 });
    glow(L, 'down', x, 1.45, r.z1 - 0.05, 2, 1.7, PI, C.amber, 0.5);
  }
  for (const x of [-13.1, -10.9, -8.7])
    furn(L, 'kz_clinic_curtain', x, 0, 19.75, Q, { h: 2.2 });
  furn(L, 'kz_clinic_leeches', -7.9, 0, 20.55, PI, { h: 1 });
  // Ściana zachodnia: warsztat protez, obok umywalka.
  furn(L, 'kz_clinic_limbs', r.x0 + 0.42, 0, 15.9, Q, { h: 0.95 });
  furn(L, 'kz_clinic_sink', -12.75, 0, r.z0 + 0.34, 0, { h: 0.95 });
  decor(L, 'kz_clinic_xray', -10.4, 1.4, r.z0 + 0.01, 0);
  glow(L, 'soft', -10.4, 1.9, r.z0 + 0.16, 3, 2, 0, C.blue, 0.3);
  furn(L, 'kz_clinic_cabinet', -8, 0, r.z0 + 0.26, 0, { h: 2.1 });
  decor(L, 'kz_clinic_growth', -6.85, 0.05, r.z0 + 0.01, 0);
  // Biurko przodem do drzwi: Zofia widzi, kto wchodzi i jak stawia stopę.
  furn(L, 'kz_clinic_desk', -5.4, 0, 19.1, 0, { h: 0.78 });
  furn(L, 'kz_crate_seat', -5.4, 0, 19.98, PI, { h: 0.45 });
  hangLamp(L, -5.4, 2.4, 19, 'amber', 3.4, 0.6);
  light(L, -5.4, 2.3, 18.7, C.amber, 9, 6, { cone: true });
  furn(L, 'kz_clinic_gurney', r.x1 - 0.5, 0, 16.2, 0, { h: 0.85, inset: 0.06 });
  // Poczekalnia: ławka z wagonów, wózek Olka, Pan Czesław i zapłaty w naturze.
  furn(L, 'kz_clinic_bench', r.x1 - 0.36, 0, 18.15, -Q, { h: 0.5 });
  furn(L, 'kz_clinic_wheelchair', -6.85, 0, 20.3, PI + 0.3, {
    h: 0.9,
    scale: 0.92,
  });
  furn(L, 'kz_clinic_skeleton', -3.85, 0, 20.45, PI + 0.35, { h: 1.8 });
  decor(L, 'kz_clinic_thanks', r.x0 + 0.005, 1.15, 18.9, Q);
  // Strop: rury grzewcze i korytko z kablami do sterylizatora.
  for (const x of [-13, -9]) decor(L, 'kz_pipe_run', x, 2.68, 18.2, 0);
  decor(L, 'kz_cable_tray', -7.2, 2.6, 16, Q);
  // Plansza za plecami Zofii, zasady przy samym wejściu.
  const poster = (texture, x, y, z, w, h, yaw) =>
    panel(L, 'poster', texture, x, y, z, w, h, yaw);
  poster('kz_poster_anatomy', -5.4, 1.95, r.z1 - 0.02, 1.2, 1.8, PI);
  poster('kz_clinic_rules', r.x1 - 0.02, 1.95, 18.6, 1.65, 1.1, -Q);
  // Wejście od peronu.
  const door = (CLINIC_DOOR.x0 + CLINIC_DOOR.x1) / 2;
  neonText(L, 'LECZNICA', door, 3.08, 12.96, 1.9, 0.34, PI, C.green);
  decor(L, 'kz_clinic_sign', CLINIC_DOOR.x0 - 0.2, 2.2, 12.99, PI);
  glow(L, 'radial', door, 2.9, 12.93, 4.2, 3, PI, C.green, 0.3);
}
