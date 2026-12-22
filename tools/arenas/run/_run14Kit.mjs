import { R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';
export { R, vec, box, deck };
export const floors = [0, 4.8, 9.6];
export const cellZ = [-15, -9, -3, 3, 9, 15];
const overhead = { ceiling: true, walkable: false };

export function panel(k, texture, x, y, z, w, h, turn = 0, row) {
  const yaw = (turn * Math.PI) / 2;
  const nx = Math.round(Math.sin(yaw)),
    nz = Math.round(Math.cos(yaw));
  box(
    k,
    x - nx * 0.07,
    y,
    z - nz * 0.07,
    nx ? 0.13 : w + 0.1,
    h + 0.1,
    nz ? 0.13 : w + 0.1,
    'container_graphite',
    { walkable: false },
  );
  k.decals.push({
    texture,
    position: vec(x, y, z),
    size: { w, h },
    yaw,
    surface: 'wall',
    opacity: 1,
    ...(row === undefined ? {} : { textureBand: [row / 8, (row + 1) / 8] }),
  });
}

export function rail(k, axis, at, a, b, y) {
  const alongX = axis === 'x';
  const p = (t, h) => (alongX ? [t, y + h, at] : [at, y + h, t]);
  for (const [h, thick, mat] of [
    [1.15, 0.09, 'trim'],
  ])
    box(
      k,
      ...p((a + b) / 2, h),
      alongX ? b - a : thick,
      thick,
      alongX ? thick : b - a,
      mat,
      { walkable: false },
    );
  // Transparent collider preserves shooting over a waist-high railing.
  box(
    k,
    ...p((a + b) / 2, 0.59),
    alongX ? b - a - 0.08 : 0.06,
    1.05,
    alongX ? 0.06 : b - a - 0.08,
    'glass_clear',
    { walkable: false },
  );
  for (let t = a + (alongX ? 1 : 0); t <= b + 0.01; t += 2)
    box(k, ...p(t, 0.6), 0.07, 1.2, 0.07, 'metal', { walkable: false });
}

function stairs(k, s) {
  const x = s * 10.1;
  for (const [y, z0, z1] of [
    [0, 12, 2],
    [4.8, 0, -10],
  ]) {
    k.p.ramp({
      from: vec(x, y, z0),
      to: vec(x, y + 4.8, z1),
      width: 3.2,
      material: 'tread_plate',
      visible: false,
    });
    k.deco('pr_stair_flight', x, y, z0);
    const rx = Math.atan2(4.8, 10),
      len = Math.hypot(10, 4.8);
    for (const side of [-1, 1]) {
      const rxp = x + side * 1.52;
      for (const [h, hh, mat] of [
        [0.14, 0.2, 'metal'],
        [1.12, 0.08, 'trim'],
      ])
        box(k, rxp, y + 2.4 + h, (z0 + z1) / 2, 0.09, hh, len, mat, {
          rotation: vec(rx, 0, 0),
          walkable: false,
        });
      box(k, rxp, y + 3, (z0 + z1) / 2, 0.05, 1, len, 'glass_clear', {
        rotation: vec(rx, 0, 0),
        walkable: false,
      });
    }
    const landing = R(s < 0 ? -12 : 8.5, s < 0 ? -8.5 : 12, z1 - 2, z1);
    deck(k, landing, y + 4.8, 'tread_plate', 0.3);
    if (y > 0) rail(k, 'x', z1 - 2, landing.minX, landing.maxX, y + 4.8);
  }
}

export function shell(k) {
  deck(k, R(-24, 24, -24, 24), 0, 'pr_floor', 0.45);
  for (const y of floors) {
    if (y) {
      for (const s of [-1, 1]) {
        const span = (lo, hi) => R(s < 0 ? -hi : lo, s < 0 ? -lo : hi, -24, 24);
        deck(k, span(12, 17.45), y, 'glass_clear', 0.12);
        deck(k, span(17.45, 24), y, 'met_rubber_floor', 0.3);
        for (const z of [-18, -12, -6, 0, 6, 12, 18])
          box(k, s * 14.72, y - 0.22, z, 5.44, 0.18, 0.12, 'metal');
      }
      deck(k, R(-12, 12, -24, -18), y, 'met_rubber_floor', 0.3);
      deck(k, R(-12, 12, 21.8, 24), y, 'met_rubber_floor', 0.3);
      for (const s of [-1, 1]) {
        const spans =
          y < 6
            ? [
                [-18, -0.1],
                [2.1, 18],
              ]
            : [
                [-18, -12.1],
                [-9.9, 18],
              ];
        for (const [a, b] of spans) rail(k, 'z', s * 12, a, b, y);
        if (y < 6 && s < 0) {
          rail(k, 'x', -18, -12, -1, y);
          rail(k, 'x', -18, 1, 11.9, y);
        } else rail(k, 'x', s < 0 ? -18 : 21.8, -12, 12, y);
        if (s > 0) for (const side of [-1, 1]) rail(k, 'z', side * 12, 18.1, 21.8, y);
        box(k, s * 12, y - 0.075, 0, 0.13, 0.085, 36, 'container_graphite');
        for (const z of [-12, 0, 12])
          box(k, s * 11.92, y - 0.075, z, 0.04, 0.08, 0.68, 'neon_amber');
      }
    }
    for (const s of [-1, 1]) {
      box(k, s * 24, y + 2.2, 0, 0.4, 4.4, 48, 'pr_wall');
      for (let z = -18; z <= 18; z += 6) {
        box(k, s * 21, y + 2.2, z, 6, 4.4, 0.22, 'pr_wall');
        box(k, s * 18, y + 2.2, z, 0.42, 4.4, 0.42, ['pr_green', 'pr_ochre', 'pr_violet'][floors.indexOf(y)]);
        box(k, s * 17.76, y + 2.1, z, 0.06, 3.8, 0.12, 'hivis');
      }
      for (const z of cellZ) {
        box(k, s * 18, y + 2.04, z, 0.16, 3.95, 5.6, 'glass_clear', {
          walkable: false,
        });
        for (const yy of [0.1, 4.1]) {
          box(k, s * 18, y + yy, z, 0.44, 0.2, 5.8, 'metal', {
            walkable: false,
          });
          box(k, s * 17.74, y + yy, z + 2.26, 0.035, 0.05, 0.78, 'light_panel', {
            walkable: false,
          });
        }
        // Steel jambs, transom and the armoured tray slot, no bars.
        box(k, s * 18, y + 2.05, z + 2.35, 0.3, 4, 0.12, 'metal', {
          walkable: false,
        });
        box(k, s * 17.86, y + 1.44, z + 2.36, 0.35, 0.2, 0.82, 'container_graphite', {
          walkable: false,
        });
        box(k, s * 17.64, y + 1.45, z + 2.36, 0.03, 0.065, 0.68, 'trim', {
          walkable: false,
        });
      }
      box(k, s * 21, y + 4.47, 0, 6, 0.22, 36, 'pr_ceiling', overhead);
      for (const z of cellZ) {
        box(k, s * 20.8, y + 4.25, z, 1.1, 0.09, 3.6, 'light_panel', overhead);
        box(k, s * 17.52, y + 4.2, z, 0.35, 0.08, 1.4, 'light_panel', overhead);
      }
    }
  }
  for (const s of [-1, 1]) {
    segmentedWall(
      k,
      'x',
      s * 24,
      -24,
      24,
      0,
      14.4,
      'pr_wall',
      [[-2, 2, 0, 3]],
      0.6,
    );
    for (const x of [-18, -12, -6, 6, 12, 18]) {
      box(k, x, 7.2, s * 23.63, 0.32, 14.4, 0.4, 'metal');
      box(k, x, 7.2, s * 23.37, 0.06, 14, 0.04, 'hivis');
    }
    for (const y of floors) {
      for (const x of [-9, 0, 9]) box(k, x, y + 4.25, s * 23.58, 1.8, 0.12, 0.16, 'light_panel', overhead);
    }
    for (const xx of [-1, 1]) {
      box(k, xx * 2.26, 1.75, s * 23.62, 0.42, 3.5, 0.65, 'container_graphite');
      box(k, xx * 2.02, 1.6, s * 23.25, 0.04, 3.05, 0.05, 'neon_amber');
    }
    box(k, 0, 3.4, s * 23.6, 4.9, 0.45, 0.6, 'container_graphite');
    box(k, 0, 3.2, s * 23.24, 4.4, 0.04, 0.05, 'neon_amber');
  }
  // A sealed entry airlock behind the contract doorway.
  for (const s of [-1, 1]) {
    box(k, s * 1, 1.5, 24.45, 1.96, 2.95, 0.15, 'container_navy');
    box(k, s * 0.07, 1.5, 24.35, 0.05, 2.8, 0.04, 'neon_amber');
    box(k, s * 1, 1.8, 24.34, 1.6, 0.24, 0.04, 'machine');
  }
  stairs(k, -1);
  stairs(k, 1);
  // Deep roof trusses, coffers and narrow strip lights above the void.
  box(k, 0, 14.65, 0, 48, 0.5, 48, 'pr_ceiling', overhead);
  for (const z of [-18, -9, 0, 9, 18]) {
    box(k, 0, 14.05, z, 36, 0.65, 0.38, 'metal', overhead);
    for (const x of [-7, 7]) {
      box(k, x, 14.36, z + 1.9, 2.8, 0.12, 3.4, 'light_white', overhead);
      for (const dz of [1, 2.6]) box(k, x, 14.23, z + dz, 2.92, 0.16, 0.09, 'metal', overhead);
    }
  }
  k.rainShelters.push({ position: vec(0, 7, 0), size: vec(48, 15, 48) });
}
