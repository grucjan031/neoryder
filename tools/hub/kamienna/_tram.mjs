// Tramwaj „zero”: wagon podwieszony nad kanałem przy kładce, a w nim kronika stacji (`tools/blender/sets/kz_tram.py`).
import {
  C,
  PI,
  Q,
  Y,
  collider,
  decor,
  furn,
  glow,
  light,
  neonText,
} from './_kit.mjs';
import { FOOTBRIDGE } from './_shell.mjs';

/** Środek wagonu; podłoga leży na wysokości kładki, drzwi są w zachodnim czole. */
export const TRAM = { x: 12.3, z: -2.65, half: 4.6, door: 0.6 };
const FLOOR = 0.75;
const ROOF = 3.35;
export const DESK = { x: TRAM.x + 2.95, z: TRAM.z - 0.72 };

export function buildTram(L) {
  const y = Y.gallery;
  const base = y - FLOOR;
  const { x, z, half, door } = TRAM;
  const [x0, x1] = [x - half, x + half];
  decor(L, 'kz_tram_zero', x, base, z);
  decor(L, 'kz_tram_rig', x, base + ROOF, z);
  decor(L, 'kz_tram_gangway', x0 - 0.35, y + 0.012, z);
  // Podłoga razem z mostkiem to jedna płaszczyzna; ściany z czterech brył i nadproże.
  collider(L, FOOTBRIDGE.x1, x1, y - 0.25, y, z - 1.25, z + 1.25, {
    walkable: true,
  });
  for (const s of [-1, 1]) {
    const [a, b] = [z + s * 1.08, z + s * 1.25].sort((p, q) => p - q);
    collider(L, x0, x1, y, base + ROOF, a, b);
    const [c, d] = [z + s * door, z + s * 1.25].sort((p, q) => p - q);
    collider(L, x0, x0 + 0.2, y, base + ROOF, c, d);
    // Poręcze mostka.
    const rail = z + s * 0.6;
    collider(L, FOOTBRIDGE.x1, x0, y, y + 1.1, rail - 0.04, rail + 0.04);
  }
  collider(L, x1 - 0.2, x1, y, base + ROOF, z - 1.25, z + 1.25);
  collider(L, x0, x1, base + 2.95, base + ROOF, z - 1.25, z + 1.25);
  // Ława i pulpit motorniczego należą do modelu wagonu.
  collider(L, x - 1.6, x + 2.6, y, y + 0.45, z + 0.63, z + 1.08);
  collider(L, x + 3.6, x + 4.4, y, y + 1.05, z - 1.08, z + 1.08);

  furn(L, 'kz_chronicle_desk', DESK.x, y, DESK.z, 0, { h: 1.1 });
  furn(L, 'kz_relic_cabinet', x - 2.1, y, z - 0.86, 0, { h: 0.98 });
  decor(L, 'kz_conductor_dummy', x + 3.75, y, z, Q);

  light(L, x + 0.4, y + 1.35, z, C.amber, 7, 7, {
    floorY: y,
    visibleFrom: { x0: -24, x1: 40, z0: -13.5, z1: 13.5 },
  });
  // Ciepłe okna widać z peronów i z bramy.
  for (const s of [-1, 1])
    glow(
      L,
      'radial',
      x,
      y + 1.3,
      z + s * 1.27,
      10,
      3,
      s < 0 ? PI : 0,
      C.amber,
      0.34,
    );
  neonText(L, 'KRONIKA', x0 - 0.05, y + 2.3, z, 1.3, 0.34, -Q, C.amber);
}
