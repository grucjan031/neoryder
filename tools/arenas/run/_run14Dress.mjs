import { box, cellZ, floors, panel } from './_run14Kit.mjs';

export function dress(k) {
  panel(k, 'pr_identity', 0, 7.55, 23.24, 11.6, 2.94, 2);
  panel(k, 'pr_rules', -8, 2.4, 23.26, 3.6, 2.3, 2);
  panel(k, 'pr_exit', 0, 3.9, -23.25, 4.2, 1.1);
  panel(k, 'pr_rules', 8, 2.4, -23.26, 3.6, 2.3);
  for (const [level, y] of floors.entries())
    for (const s of [-1, 1]) {
      for (const z of cellZ) {
        const alarm = level === 1 && s === 1 && z === -15;
        k.light(s * 19.2, y + 3.89, z, '#dce8ff', alarm ? 30 : 40, 8, {
          floorY:y, groundGlow:false,
          ...(alarm ? {flicker:{pattern:'pulse',strength:0.31,periodS:2.4}} : {}),
        });
      }
      for (const z of [-12, 0, 12]) {
        k.light(s*17.53,y+4.05,z,'#d7e3fa',27,8,{floorY:y,groundGlow:false});
      }
    }
  for (const s of [-1,1]) {
    k.light(0,8.3,s*3.9,'#ffd397',26,9,{floorY:4.8,groundGlow:false});
    for (const z of [-7.1,10.9]) {
      k.light(s*7,14.05,z,'#fff1d6',70,24,{floorY:0,groundGlow:false});
    }
    for (const z of [-13,-5,5,13]) k.decal('pr_floor_lane',s*4.05,0.008,z,1.2,4.6,s>0?0:Math.PI,'floor',0.92);
  }
  // Floor grid, drains and queue lanes remain flush and traversable.
  for (const x of [-11.9, 11.9])
    box(k, x, 0.015, 0, 0.045, 0.02, 35, 'hivis', { walkable: false });
  for (let z = -20; z <= 20; z += 4)
    for (const s of [-1, 1]) {
      box(k, s * 15, 0.015, z, 1.1, 0.025, 0.32, 'steel_grating', {
        walkable: false,
      });
    }
  panel(k, 'pr_academy', -17.61, 7.45, -11.25, 1.75, 0.94, 1);
  panel(k, 'pr_nereida', 17.6, 12.22, 12.72, 1.65, 1.16, -1);
  panel(k, 'pr_19', 17.64, 7.1, -17.9, 1.45, 0.72, -1);
}

function view(name, x, y, z, tx, ty, tz, timeS = 12, fov = 75) {
  const deg = 180 / Math.PI;
  return {
    name,
    x,
    z,
    floorY: y,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - y - 1.65, Math.hypot(tx - x, tz - z)) * deg,
    timeS,
    fov,
  };
}
export const shots = [
  view('atrium-parter', 0, 0, 20.9, 13.5, 6, 0, 12, 84),
  view('atrium-gora', -13.1, 9.6, 13.5, 5, 2.3, -1, 12, 81),
  view('galeria-cele', 13.5, 4.8, 9.9, 20.6, 6.5, 5.1, 12, 72),
  view('wiezien', -16.8, 0, -8.8, -20.6, 1.25, -9.3, 12, 60),
  view('martwy-galeria', 13.4, 4.8, -13.8, 20.95, 5.42, -15.1, 12, 60),
  view('martwy-blisko', 17.05, 4.8, -15.3, 20.95, 5.22, -15.05, 12, 60),
  view('drzwi', 0, 0, 15, 0, 4.6, 24, 12, 80),
  view('dyzurka', -12.9, 4.8, 6.5, 0, 4.2, 0, 12, 60),
  view('eg-akademia', -15.7, 4.8, -12.8, -17.61, 7.45, -11.25, 12, 60),
  view('eg-nereida', 15.4, 9.6, 12.8, 17.6, 12.22, 12.72, 12, 60),
  view('eg-cela19', 15.8, 4.8, -18.3, 17.64, 7.1, -17.9, 12, 60),
];
