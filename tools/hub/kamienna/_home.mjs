// Wagon Tea: pierwszy skład przy peronie 2 ma wnętrze. Mieszkanie, rzeczy znalezione, makieta i nastawnik („Ostatni kurs”).
import {
  box,
  C,
  PI,
  Q,
  Y,
  collider,
  decor,
  furn,
  glow,
  light,
  panel,
} from './_kit.mjs';
import { TRAIN_X, TRAIN_Z } from './_shell.mjs';

/** Wierzch podłogi 0,95 m nad szyną: 35 cm poniżej peronu i 33 cm nad wodą po obławie. */
export const HOME = {
  x: TRAIN_X[0],
  y: Y.rail + 0.95,
  z: TRAIN_Z,
  /** Drzwi od peronu 2. */
  door: { x0: TRAIN_X[0] - 1.85, x1: TRAIN_X[0] - 0.45 },
};
const HALF = { x: 6.75, z: 1.4 };
const ROOF = 2.3;
/** Pulpit; nastawnik to `RIDE_LEVER` w `hubRideView.ts` względem środka podłogi. */
const DESK_X = HOME.x - 5.85;
export const LEVER = {
  x: DESK_X + 0.12,
  y: HOME.y + 0.98,
  z: HOME.z - 0.3,
};

export function buildHome(L) {
  const { x, y, z, door } = HOME;
  const [x0, x1] = [x - HALF.x, x + HALF.x];
  const [z0, z1] = [z - HALF.z, z + HALF.z];
  decor(L, 'kz_home_wagon', x, Y.rail, z, PI);
  // Bryła: podłoga, dach do chodzenia, ściany z jednym otworem.
  collider(L, x0, x1, Y.rail, y, z0, z1, { walkable: true });
  // Strop cienki: wejście na peron unosi głowę gracza o wysokość kroku.
  collider(L, x0, x1, 2.16, ROOF, z0, z1);
  collider(L, x0, x1, y, 2.16, z0, z0 + 0.26);
  collider(L, x0, door.x0, y, 2.16, z1 - 0.26, z1);
  collider(L, door.x1, x1, y, 2.16, z1 - 0.26, z1);
  collider(L, x0, x0 + 0.4, y, 2.16, z0, z1);
  collider(L, x1 - 0.4, x1, y, 2.16, z0, z1);
  // Stopień w drzwiach dzieli zejście na dwa.
  box(L, door.x0, door.x1, y, y + 0.17, z1 - 0.5, z1 - 0.02, 'tread_plate');

  // Przednia szyba patrzy w kabinę sąsiedniego składu, więc Teo zasłonił ją malowanym morzem.
  panel(L, 'poster', 'kz_home_panorama', x0 + 0.03, 1.13, z, 1.9, 1.07, Q);

  const back = z0 + 0.3;
  const front = z1 - 0.3;
  furn(L, 'kz_home_desk', DESK_X, y, z, PI, { h: 1 });
  furn(L, 'kz_home_stool', DESK_X + 0.95, y, z, -Q, { h: 0.48, inset: 0.06 });
  furn(L, 'kz_home_booth', x - 4, y, back + 0.42, 0, { h: 0.72 });
  furn(L, 'kz_home_kitchen', x - 2, y, back + 0.3, 0, { h: 0.9 });
  furn(L, 'kz_home_stove', x - 2.5, y, front - 0.32, PI, { h: 1.1 });
  furn(L, 'kz_home_lost', x + 0.15, y, back + 0.24, 0);
  furn(L, 'kz_home_bunk', x + 1.45, y, front - 0.42, PI, { fit: true });
  furn(L, 'kz_home_diorama', x + 4.2, y, back + 0.42, 0, { h: 0.85 });
  decor(L, 'kz_rug', x + 3.9, y + 0.005, z + 0.55, 0, { scale: 0.42 });
  decor(L, 'kz_plant', x + 6, y, front - 0.3, 0.8, { scale: 0.8 });
  furn(L, 'kz_crate_seat', x + 4.6, y, front - 0.32, PI, { h: 0.45 });

  // Dwa słabe światła widać dopiero z hali; resztę robią klosze i poświaty.
  for (const dx of [-3.1, 3.6])
    light(L, x + dx, y + 1.85, z, C.amber, 7, 6, {
      floorY: y,
      visibleFrom: { x0: -20, x1: dx < 0 ? -1 : 8, z0: -13.5, z1: 13.5 },
    });
  for (const [dx, power] of [
    [-5.4, 0.13],
    [-3.2, 0.12],
    [3.2, 0.13],
    [5.3, 0.15],
  ])
    for (const s of [-1, 1])
      glow(
        L,
        'soft',
        x + dx,
        y + 1.4,
        z + s * 1.46,
        2.6,
        1.7,
        s < 0 ? PI : 0,
        C.amber,
        power,
      );
}
