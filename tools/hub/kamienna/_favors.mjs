// Drobne sprawy: kąt szewca, ławka Ireny, poczta Olka oraz przedmioty i ślady spraw (teksty: src/data/hub/favors.pl.json).
import { C, PI, decor, furn, glow } from './_kit.mjs';

const Q = PI / 2;
const COBBLER = { x: -16.6, z: 12.7 };
export const BENCH = { x: -19.4, z: -10.29 };
const CAT_BED = { x: -14.35, z: 12.4 };
/** Skrytki poczty: przy ścianie kuriera, za rowerem. */
const MAIL = { x: -27.78, z: 10.6 };
/** Skrzynka pod wieszakiem w Kuźni, na niej ląduje zeszyt Wiesi. */
const STAND = { x: -47.5, z: -8.45 };

export function buildFavors(L) {
  furn(L, 'kz_cobbler', COBBLER.x, 0, COBBLER.z, PI, { h: 2.05 });
  glow(L, 'radial', COBBLER.x, 1.35, 12.96, 5.4, 4.2, PI, C.amber, 0.26);
  decor(L, 'kz_brown_boots', -15.75, 0, 11.75, PI - 0.3, {
    until: 'm18-strojenie',
  });
  decor(L, 'kz_cat_bed', CAT_BED.x, 0, CAT_BED.z, PI);
  furn(L, 'kz_mail_rack', MAIL.x, 0, MAIL.z, Q, { h: 2 });
  furn(L, 'kz_oak_bench', BENCH.x, 0, BENCH.z, Q, { h: 0.48, scale: 1.04 });
  furn(L, 'kz_crate_seat', STAND.x, 0, STAND.z, 0, { h: 0.48 });

  const focus = (x, y, z, sx, sy, sz) => ({
    position: { x, y, z },
    size: { x: sx, y: sy, z: sz },
  });
  const model = (name, x, y, z, yaw = 0, scale = 1) => ({
    model: `kz_${name}`,
    position: { x, y, z },
    ...(yaw && { yaw }),
    ...(scale !== 1 && { scale }),
  });
  const boot = (x, z, yaw) => ({
    ...model('fav_boot', x, -0.14, z, yaw, 1.7),
    floats: true,
  });
  L.favors = {
    spots: [
      {
        id: 'but_lewy',
        focus: focus(-22.6, -0.85, -4.9, 0.8, 0.9, 0.8),
        item: boot(-22.6, -4.9, 0.6),
      },
      {
        id: 'but_prawy',
        focus: focus(21.2, -0.85, -4.75, 0.8, 0.9, 0.8),
        item: boot(21.2, -4.75, -1.2),
      },
      {
        id: 'zab',
        focus: focus(17.4, 0.12, 6.75, 0.5, 0.3, 0.5),
        item: model('fav_tooth', 17.4, 0.005, 6.75, 0.4, 2.2),
      },
      {
        id: 'termos',
        focus: focus(-49, 0.15, -1.3, 0.6, 0.4, 0.6),
        item: model('fav_thermos', -49, 0, -1.3, 1.1, 1.1),
      },
      { id: 'dzwonek', focus: focus(-49.55, 1.75, -2.75, 0.5, 0.9, 0.6) },
      { id: 'szafa', focus: focus(-12.45, 0.9, -15.2, 0.85, 1.85, 1.05) },
      {
        id: 'lawka',
        focus: focus(BENCH.x, 0.55, BENCH.z + 0.52, 0.6, 0.3, 0.5),
      },
      {
        id: 'legowisko',
        focus: focus(CAT_BED.x, 0.2, CAT_BED.z, 0.8, 0.45, 0.65),
        item: model('hoard', CAT_BED.x + 0.05, 0.12, CAT_BED.z, 0.4, 1.4),
      },
      { id: 'linia', focus: focus(-39.75, 0.1, 4.2, 0.8, 0.3, 2.2) },
      { id: 'zeszyt', focus: focus(STAND.x, 0.5, STAND.z, 0.6, 0.6, 0.6) },
    ],
    traces: [
      {
        favor: 'kolano',
        step: 2,
        attach: 'bag',
        ...model('fav_bandage', 0, -0.42, 0),
      },
      {
        favor: 'buty',
        step: 4,
        ...model(
          'fav_boots',
          COBBLER.x + 0.49,
          1.63,
          COBBLER.z + 0.11,
          PI,
          0.72,
        ),
      },
      {
        favor: 'buty',
        ...model('fav_lasts', 14.6, 0, 10.35, 0.5, 1.6),
        focus: focus(14.6, 0.25, 10.3, 0.7, 0.6, 0.6),
      },
      {
        favor: 'zab',
        ...model('fav_tooth_jar', 11.45, 0, 10.5, 2.8, 1.3),
        focus: focus(11.45, 0.15, 10.5, 0.4, 0.4, 0.4),
      },
      {
        favor: 'miska',
        ...model('fav_cup', MAIL.x + 0.03, 1.18, MAIL.z - 0.765, Q),
        focus: focus(MAIL.x + 0.05, 1.32, MAIL.z - 0.77, 0.35, 0.5, 0.3),
      },
      {
        favor: 'zdjecie',
        ...model('fav_photo', -27.7, 0.68, -9.5, Q, 1.1),
        focus: focus(-27.45, 0.8, -9.5, 0.7, 0.42, 0.45),
      },
      {
        favor: 'pukanie',
        step: 4,
        ...model('fav_bell', -49.75, 1.45, -2.75, Q, 1.15),
        focus: focus(-49.55, 1.75, -2.75, 0.5, 0.9, 0.5),
      },
      {
        favor: 'walc',
        step: 3,
        ...model('fav_record', 8.95, 0, 14.3, -0.2, 1.1),
        focus: focus(8.95, 0.2, 14.3, 0.5, 0.45, 0.3),
      },
      {
        favor: 'lawka',
        step: 2,
        ...model('fav_plate', BENCH.x + 0.05, 0.48, BENCH.z + 0.52, Q, 1.3),
        focus: focus(BENCH.x, 0.5, BENCH.z + 0.52, 0.45, 0.2, 0.45),
      },
      {
        favor: 'srubka',
        ...model('fav_dish', -45.05, 0, -5.1, 0, 1.4),
        focus: focus(-45.05, 0.05, -5.1, 0.35, 0.2, 0.35),
      },
      {
        favor: 'kreda',
        step: 3,
        ...model('fav_chalk', -39.75, 0.004, 4.2, 0, 1.3),
        focus: focus(-39.75, 0.08, 4.2, 0.5, 0.2, 2.6),
      },
      {
        favor: 'kalosz',
        ...model('fav_wellies', BENCH.x - 0.02, 0.48, BENCH.z - 0.62, Q, 1.2),
        focus: focus(BENCH.x, 0.65, BENCH.z - 0.62, 0.4, 0.5, 0.35),
      },
      {
        favor: 'zeszyt',
        ...model('fav_notebook', STAND.x, 0.48, STAND.z, 0.25, 1.15),
        focus: focus(STAND.x, 0.55, STAND.z, 0.5, 0.3, 0.45),
      },
    ],
  };
}
