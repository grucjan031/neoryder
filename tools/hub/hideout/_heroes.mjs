// Duże akcenty kryjówki (§9.8 docs/maps/hideout.md): szyld z zegarem i girlandy w hali, łódka na torze T2,
// mozaika pod ogniskiem, mural nad tunelem oraz centralne bryły sal bocznych.
import {
  C,
  PI,
  Q,
  Y,
  box,
  collider,
  decal,
  decor,
  furn,
  glow,
  panel,
} from './_kit.mjs';
import { FIRE } from './_hall.mjs';

export function buildHeroes(L) {
  hall(L);
  canal(L);
  rooms(L);
}

function hall(L) {
  // Szyld „KAMIENNA” z zegarem: pierwszy obraz po wejściu, na wprost spawnu nad składem.
  const sign = { x: 3, y: 6.1, z: -4.4 };
  decor(L, 'met_hero_sign', sign.x, sign.y, sign.z);
  for (const x of [-5, 5])
    box(
      L,
      sign.x + x - 0.03,
      sign.x + x + 0.03,
      sign.y + 4.9,
      13.8,
      sign.z - 0.03,
      sign.z + 0.03,
      'metal',
      { ceiling: true },
    );
  // Girlandy lampionów w poprzek hali (po dwa zwisy, środek na lince od zwornika); odbijają się w wodzie.
  for (const x of [-20, -13, 13, 20, 29]) {
    for (const z of [-5.25, 5.25])
      decor(L, 'met_lantern_garland', x, 6.0, z, Q, { scale: 0.875 });
    box(L, x - 0.015, x + 0.015, 7.55, 14.2, -0.015, 0.015, 'metal', {
      ceiling: true,
    });
  }
  // Mozaika z błyskawicą wokół ogniska.
  decal(L, 'met_floor_medallion', FIRE.x, 0.012, 9.75, 5.4, 5.4, PI, 'floor');
}

function canal(L) {
  // Łódka serwisowa na rozlewisku; po zalaniu z M15 pływa wyżej i dalej (`_campaign.mjs`, FURNITURE).
  decor(L, 'met_rowboat', 9.6, Y.water - 0.12, 3.6, 0.16, {
    until: 'm15-kamienna',
  });
  collider(L, 7.9, 11.3, Y.pit, Y.water + 0.7, 2.9, 4.3);
}

function rooms(L) {
  // Korytarz C-N: obrazy na długiej ścianie od strony hali.
  for (const [texture, x, y, w, h] of [
    ['mural_spark', 11.6, 1.95, 3.6, 1.9],
    ['met_iskra_nie_gasniemy', -4.6, 1.8, 1.3, 1.3],
    ['poster_iskra_recruit', -6.4, 1.8, 1.0, 1.5],
    ['met_iskra_metro_jest_nasze', -26.6, 1.8, 1.3, 1.3],
  ])
    panel(L, 'poster', texture, x, y, -14.03, w, h, PI, { glow: 0.25 });
  // Jadłodajnia: lampiony nad stołami, bursztynowy pas nad okładziną i ciepłe plamy na kaflach.
  for (const z of [-23.4, -18.9])
    decor(L, 'met_lantern_garland', -26, 2.75, z, 0, { scale: 0.95 });
  box(L, -33.99, -33.95, 1.5, 1.6, -29.95, -17.45, 'hivis');
  for (const z of [-26, -20.5])
    glow(L, 'radial', -33.94, 2.8, z, 5.5, 3.4, Q, C.amber, 0.3);
  glow(L, 'up', -26, 3.2, -29.93, 13, 2.6, 0, C.amber, 0.22);
  // Targ: girlandy nad wyspą i przejściem.
  for (const z of [18.8, 25.6])
    decor(L, 'met_lantern_garland', -25, 3.9, z, 0, { scale: 1.1 });
  // Rozdzielnia: turbogenerator na osi drzwi.
  furn(L, 'met_power_turbine', 20.35, 0, -22.4);
  glow(L, 'radial', 20, 2.2, -27.985, 9, 3.6, 0, C.amber, 0.2);
  // Radio: kabina nagraniowa w rogu i dywan pod stołem z hologramem.
  furn(L, 'met_radio_booth', 12.2, 0, -18.85, PI);
  decal(L, 'met_rug_deco', 9.2, 0.012, -22.6, 5.4, 3.6, 0, 'floor');
  // Kwatery: dywan w przejściu między boksami.
  for (const x of [-14.2, -5.2])
    decal(L, 'met_rug_deco', x, 0.012, -24.25, 5.4, 1.7, 0, 'floor');
  decor(L, 'met_lantern_garland', -8.4, 2.12, -24.25, 0, { scale: 0.8 });
  // Serwerownia: rdzeń naprzeciw wejścia.
  furn(L, 'met_server_core', 11.6, 0, 18.7, 0, { inset: 0.15 });
  // Targ: mozaika w przejściu i okrągła wyspa zamiast dwóch przednich straganów.
  decal(L, 'met_floor_medallion', -19.4, 0.012, 22.8, 4.6, 4.6, PI, 'floor');
  furn(L, 'met_market_island', -26.9, 0, 23.3, 0, { inset: 0.2, h: 1.2 });
  // Bar: scena z pianinem po lewej od wejścia z hali.
  decal(L, 'met_rug_deco', -4.4, 0.012, 20.6, 4.8, 3.2, 0, 'floor');
  furn(L, 'met_bar_stage', -10.4, 0, 15.2, 0, { h: 0.3 });
  collider(L, -12.3, -8.5, 0.3, 2.6, 14.1, 14.8);
}
