// Dwa końce peronu 2: kąt kurierów przy zachodniej ścianie i szkoła peronowa przy wschodniej.
import { C, Q, collider, decor, furn, glow, light, neonText } from './_kit.mjs';

const WEST = -27.98;
const EAST = 27.98;
export const COURIER = { x: -27.78, z: 8.4 };
export const SCHOOL = { x: 24.1, z: 8.6, desks: [7.45, 9.25] };

export function buildCorners(L) {
  furn(L, 'kz_courier_wall', COURIER.x, 0, COURIER.z, Q, { h: 2.2 });
  furn(L, 'kz_cargo_bike', -26.05, 0.02, 10.55, 0, { h: 1.1 });
  neonText(L, 'POCZTA', WEST, 2.75, 7.3, 1.5, 0.42, Q, C.amber);
  glow(L, 'radial', WEST, 1.6, 7.6, 8, 5.6, Q, C.amber, 0.24);

  furn(L, 'kz_blackboard', 27.55, 0, SCHOOL.z, -Q, { h: 2.1 });
  for (const z of SCHOOL.desks) {
    decor(L, 'kz_school_desk', SCHOOL.x, 0, z, Q);
    const part = (from, to, h) =>
      collider(L, SCHOOL.x + from, SCHOOL.x + to, 0, h, z - 0.6, z + 0.6);
    part(-0.25, 0.1, 0.36);
    part(0.25, 0.8, 0.66);
  }
  furn(L, 'kz_globe_shelf', 27.75, 0, 6.6, -Q, { h: 1.8 });
  decor(L, 'kz_alphabet', EAST, 2.75, SCHOOL.z, -Q);
  decor(L, 'kz_lamp_white', EAST - 0.55, 4, SCHOOL.z, -Q);
  light(L, EAST - 1.25, 3.7, SCHOOL.z, C.white, 12, 7.5, { cone: true });
  glow(L, 'radial', EAST, 1.8, SCHOOL.z, 7, 5, -Q, C.white, 0.14);
}
