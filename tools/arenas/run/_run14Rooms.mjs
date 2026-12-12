import { box, vec, floors, cellZ, panel } from './_run14Kit.mjs';

export function furnish(k) {
  const inmates = [];
  for (const [level, y] of floors.entries())
    for (const s of [-1, 1])
      for (const [i, z] of cellZ.entries()) {
        const cell = level * 12 + (s < 0 ? 0 : 6) + i + 1;
        const dead = cell === 19;
        const poses = ['sit', 'pace', 'glass', 'rest', 'exercise', 'lean'];
        const pose = dead ? 'dead' : poses[(i + level + (s > 0 ? 2 : 0)) % 6];
        const occupiedBunk = pose === 'sit' || pose === 'rest';
        const bx = s * (occupiedBunk ? 19.44 : 22.4);
        const bz = z + (occupiedBunk ? -0.5 : 1.35);
        k.deco(dead ? 'pr_bunk_broken' : 'pr_bunk', bx, y, bz);
        // Cells are inaccessible scenery; furniture still has physical volumes.
        box(k, bx, y + 0.5, bz, 1.4, 1, 2.4, 'metal', {
          visible: false,
          walkable: false,
        });
        const turn = s < 0 ? 1 : -1;
        const yaw = turn * Math.PI / 2;
        k.deco('pr_sanitary_unit', s * 23.34, y, z - 1.65, yaw);
        box(k, s * 23.19, y + 0.63, z - 1.65, 0.88, 1.26, 0.72, 'metal', {visible:false,walkable:false});
        k.decal('pr_cell_lining', s * 23.78, y + 2.12, z, 5.74, 4.12, yaw, 'wall', dead ? 0.63 : 1);
        for (const end of [-1, 1]) {
          k.decal('pr_cell_return', s * 21, y + 2.12, z + end * 2.865, 5.68, 4.12, end < 0 ? 0 : Math.PI, 'wall', dead ? 0.49 : 0.74);
        }
        k.decal('pr_cell_floor', s * 21, y + 0.001, z, 5.65, 5.7, yaw, 'floor', dead ? 0.78 : 0.84);
        k.decal('pr_laminate', s * 17.915, y + 2.07, z, 5.54, 3.78, yaw, 'wall', 0.78);
        // Locker, folded linen, cup and personal paperwork.
        box(k, s * 23, y + 1.4, z + 2.25, 1.1, 0.13, 0.55, 'metal', {
          walkable: false,
        });
        box(k, s * 23, y + 1.53, z + 2.25, 0.65, 0.14, 0.4, 'fabric', {
          walkable: false,
        });
        box(k, s * 20.8, y + 0.64, z - 2.1, 1.2, 0.12, 0.5, 'trim', {
          walkable: false,
        });
        box(k, s * 20.8, y + 0.75, z - 2.1, 0.3, 0.08, 0.23, 'light_panel', {
          walkable: false,
        });
        box(k, s * 23, y + 1.65, z + 2.22, 0.42, 0.1, 0.32, 'plaster', { walkable: false });
        box(k, s * 20.48, y + 0.81, z - 2.1, 0.14, 0.22, 0.15, 'fabric', { walkable: false });
        panel(
          k,
          `pr_cell_${String(cell).padStart(2, '0')}`,
          s * 17.67,
          y + 3.71,
          z + 1.7,
          1.85,
          0.46,
          s < 0 ? 1 : -1,
        );
        if (!dead) panel(
          k,
          'pr_status',
          s * 17.64,
          y + 2.15,
          z + 2.39,
          0.75,
          0.62,
          s < 0 ? 1 : -1,
        );
        const position = vec(s * 20.7, y, z - 0.3);
        if (pose === 'glass') {
          position.x = s * 18.9;
          position.z = z - 0.72;
        }
        if (pose === 'sit') {
          position.x = bx - s * 0.43;
          position.y = y + 0.7;
          position.z = bz + 0.05;
        }
        if (pose === 'rest') {
          position.x = bx;
          position.y = y + 0.98;
          position.z = bz + 0.75;
        }
        if (pose === 'lean') {
          position.x = s * 19.27;
          position.z = z - 2.56;
        }
        if (pose === 'exercise') {
          position.x = s * 19.45;
          position.z = z - 2.16;
        }
        if (dead) {
          position.x = s * 20.95;
          position.y = y + 0.29;
          position.z = z + 0.9;
        }
        inmates.push({
          id: `prisoner-${cell}`,
          cell,
          position,
          yaw:
            pose === 'rest'
              ? 0
              : dead
                ? 0.14
                : pose === 'exercise'
                  ? Math.PI
                  : pose === 'lean' ? 0 : yaw,
          pose,
          seed: 1400 + cell,
          outfit: ['slate', 'olive', 'sand'][cell % 3],
          paceRadiusM: pose === 'pace' ? 0.7 : 0,
          speed: pose === 'exercise' ? 0.55 : 0.75,
        });
        if (dead) {
          // Disrupted composition, no gore. White papers fan away from the tipped bed.
          for (let j = 0; j < 7; j++)
            box(
              k,
              19.5 + (j % 3) * 0.65,
              y + 0.018,
              z - 1.8 + Math.floor(j / 3) * 0.55,
              0.42,
              0.014,
              0.3,
              'lab_cleanroom_wall',
              { rotation: vec(0, j * 0.63, 0), walkable: false },
            );
          k.deco('pr_tipped_stool', 20.2, y, z + 1.47, 0.52);
          box(k, 17.85, y + 2.25, z + 2.35, 0.23, 0.78, 1.25, 'metal', {walkable:false});
          k.signs.push({
            kind: 'neon',
            texture: 'pr_alarm',
            position: vec(17.715, y + 2.25, z + 2.35),
            size: { w: 1.18, h: 0.68 },
            yaw: -Math.PI / 2,
            tint: '#ffae1a',
            flicker: { pattern: 'pulse', strength: 0.25, periodS: 2.2 },
          });
        }
      }
  k.arena.roomMeta({ inmates });

  // Central control tower: solid core, armoured clerestory, four console faces.
  box(k, 0, 1.4, 0, 5.6, 2.8, 5.6, 'container_graphite', { walkable: false });
  box(k, 0, 3, 0, 6.2, 0.28, 6.2, 'metal', { walkable: false });
  for (const s of [-1, 1]) {
    box(k, s * 2.7, 4.2, 0, 0.12, 2.1, 5.4, 'glass_clear', { walkable: false });
    box(k, 0, 4.2, s * 2.7, 5.4, 2.1, 0.12, 'glass_clear', { walkable: false });
    for (const z of [-2.8, 2.8])
      box(k, s * 2.8, 4.15, z, 0.18, 2.5, 0.18, 'trim', { walkable: false });
    k.deco('pr_console', 0, 3.16, s * 1.88, s > 0 ? Math.PI : 0);
    box(k, 0, 3.85, s * 1.6, 2.5, 1.4, 1.1, 'metal', {
      visible: false,
      walkable: false,
    });
    k.deco('pr_console', s * 1.88, 3.16, 0, -s * Math.PI / 2);
    box(k, s * 1.88, 3.85, 0, 1.1, 1.4, 2.5, 'metal', { visible:false, walkable:false });
    for (const x of [-2.4,2.4])
      box(k, x, 5.49, s * 3.1, 0.88, 0.08, 0.12, 'neon_amber', { walkable:false });
  }
  box(k, 0, 5.34, 0, 6.7, 0.35, 6.7, 'metal', { walkable: false });
  box(k, 0, 6.6, 0, 0.24, 2.2, 0.24, 'trim', { walkable: false });
  k.setPieces.push({ kind: 'searchlight', position: vec(0,7.72,0), yaw: 0.08, sweepRad: 1.02, tiltRad: 0.49, periodS: 15 });

  for (const [x, z] of [
    [-5.8, -8],
    [5.8, 8],
    [-5.8, 8],
    [5.8, -8],
  ]) {
    k.deco('pr_mess_table', x, 0, z);
    box(k, x, 0.5, z, 4, 1, 2.7, 'metal', { visible: false, walkable: false });
  }
  // Full-height and waist-high cover on every combat level.
  for (const y of floors)
    for (const s of [-1, 1])
      for (const z of [-18.8, 12.35]) {
        // Zamykane skrzynie zaopatrzenia zamiast gołych prostopadłościanów.
        k.arena.block({
          model: 'trm_crate_secure',
          size: vec(1.71, 1.03, 1.04),
          position: vec(s * 13.35, y + 0.515, z),
          rotation: vec(0, s * Math.PI / 2, 0),
          material: 'metal',
          instance: true,
          walkable: false,
        });
      }
  for (const s of [-1, 1]) {
    box(k, s * 15.7, 1.25, 18.7, 2.6, 2.5, 1.3, 'machine', { walkable: false });
    box(k, s * 15.7, 2.55, 18.7, 2.75, 0.1, 1.45, 'trim', { walkable: false });
  }
  // Short cantilevered catch panels alongside the landing beams.
  for (const y of [4.52, 9.32])
    for (const s of [-1, 1])
      for (const z of [-15, 15]) {
        k.deco('pr_safety_net', s * 11.02, y, z);
        k.decals.push({texture:'pr_catch_mesh', position:vec(s*11.02,y+0.015,z), size:{w:1.88,h:3.04}, surface:'floor',yaw:0,lit:true});
      }
  for (const y of floors)
    for (const s of [-1, 1])
      for (const z of [-18, 0, 18])
        k.deco(
          'pr_camera',
          s * 17.7,
          y + 3.8,
          z,
          s < 0 ? Math.PI / 2 : -Math.PI / 2,
        );
  for (const [x, y, z] of [
    [-4, 10.8, -7],
    [6, 7.4, 12],
    [4, 12.3, 1],
  ])
    k.deco('pr_drone', x, y, z, 0.6);
}
