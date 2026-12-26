import { readFile } from 'node:fs/promises';
import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import bounds from '../../src/data/render/mapModelBounds.json';
import { isCityModelFile } from '../../src/render/cityModels';
import { applyStyle } from '../../src/render/materials';

/** Zapas na lica wysunięte przez `separateModelSeams.mjs`: 2–4 mm z każdej strony ponad wymiar nominalny. */
const SEAM_M = 0.008;
const expectNear = (value: number, nominal: number) =>
  expect(Math.abs(value - nominal)).toBeLessThan(SEAM_M);

const sizes = {
  bw_stn_ticket_gate: [1.3, 1.1, 1.6],
  bw_stn_ticket_machine: [0.9, 1.9, 0.7],
  bw_stn_ticket_window: [2.4, 2.6, 0.5],
  bw_stn_departure_board: [6, 2.4, 0.4],
  bw_stn_hall_clock: [1.8, 2.6, 1.8],
  bw_stn_bench: [2.4, 0.95, 0.7],
  bw_stn_platform_bench: [3, 2.3, 0.9],
  bw_stn_kiosk: [2.6, 2.7, 1.8],
  bw_stn_milk_bar_counter: [3.6, 2.3, 1.1],
  bw_stn_bar_table: [1.6, 1.05, 1.6],
  bw_stn_vending: [1, 1.95, 0.8],
  bw_stn_locker_wall: [3, 2.4, 0.6],
  bw_stn_luggage_cart: [1.5, 1.5, 0.8],
  bw_stn_suitcase_pile: [1.4, 1, 1],
  bw_stn_lost_found_shelf: [2.4, 2.2, 0.6],
  bw_stn_scanner_arch: [1.4, 2.5, 1],
  bw_stn_queue_post_set: [2.4, 1, 0.5],
  bw_stn_screening_booth: [2, 2.4, 2],
  bw_stn_sleep_pods: [2.4, 2.6, 2.2],
  bw_stn_waiting_seats: [2.6, 0.95, 0.7],
  bw_stn_platform_pylon: [0.9, 3.4, 0.5],
  bw_stn_seat_row: [2, 1.25, 0.6],
  bw_stn_handrail_set: [0.5, 2.3, 2],
  bw_stn_pendant_lamp: [0.9, 1.4, 0.9],
  bw_stn_pendant_lamp_amber: [0.9, 1.4, 0.9],
  bw_stn_wet_floor_set: [1.6, 0.7, 1.2],
  bw_stn_info_totem: [0.8, 2.4, 0.4],
  bw_elevator_cab: [2.6, 2.9, 2.6],
  bw_elevator_shaft_door: [3, 3.2, 0.35],
  bw_elevator_call_panel: [0.45, 1.45, 0.22],
  bw_targ_gate: [8, 6, 1],
  bw_targ_noodle_cart: [2.6, 2.5, 1.5],
  bw_targ_wok_station: [1.8, 2.1, 0.9],
  bw_targ_stool_set: [1.6, 0.5, 1.6],
  bw_targ_tarp_canopy: [4, 3.6, 3],
  bw_targ_fish_table: [2.4, 1.1, 1.2],
  bw_targ_hanging_rack: [2.4, 1.6, 0.3],
  bw_targ_cold_door: [2.4, 2.6, 0.3],
  bw_targ_parts_stall: [3, 2.6, 1.4],
  bw_targ_drawer_wall: [3, 2.8, 0.5],
  bw_targ_implant_chair: [1.2, 2.3, 2.1],
  bw_targ_curtain_screen: [2.4, 2.1, 0.3],
  bw_targ_tea_table: [1.8, 0.7, 1.8],
  bw_targ_tea_counter: [3.6, 2.4, 1],
  bw_targ_paper_lantern: [0.5, 0.9, 0.5],
  bw_targ_paper_lantern_amber: [0.5, 0.9, 0.5],
  bw_targ_crate_stack: [1.2, 1.5, 0.9],
  bw_targ_stage: [8, 5.2, 5],
  bw_targ_neon_totem: [1, 6, 0.6],
  bw_targ_shrine: [1, 1.6, 0.7],
  bw_reception_counter: [4, 1.15, 0.95],
  bw_waiting_seats: [2.8, 0.95, 0.75],
  bw_entry_scanner: [3.8, 3.1, 0.8],
  bw_treatment_screen: [2.8, 1.55, 0.14],
  bw_treatment_bed: [0.85, 1.05, 2],
  bw_sample_fridge: [1.2, 2.15, 0.95],
  bw_freight_lift_frame: [5, 4.2, 1.1],
  bw_door_portal: [4.6, 3.7, 0.6],
  bw_curtain_wall_frame: [4, 5, 0.3],
  bw_glass_balustrade: [4, 1.1, 0.12],
  bw_ceiling_panel: [2.4, 0.3, 1.2],
  bw_operating_table: [0.9, 1, 2.2],
  bw_surgical_robot: [2.4, 2.9, 1.6],
  bw_resonance_scanner: [2.8, 2.5, 3.4],
  bw_regen_pod: [1.3, 2.5, 1.3],
  bw_regen_pod_open: [1.3, 2.5, 1.6],
  bw_calibration_chair: [1.1, 2.2, 2],
  bw_kamerton_cradle: [2.6, 3.3, 2.6],
  bw_pharmacy_dispenser: [2.4, 2.4, 0.9],
  bw_implant_showcase: [1, 2.1, 1],
  bw_lab_analyzer_bench: [2.4, 1.5, 0.8],
  bw_med_cart: [0.6, 1, 0.9],
  bw_info_totem: [0.8, 2.2, 0.3],
  bw_planter_bio: [2.4, 1.9, 2.4],
  bw_helix_sculpture: [3, 8, 3],
} as const;

it.each(Object.keys(sizes) as (keyof typeof sizes)[])(
  '%s ładuje się z właściwą obwiednią i materiałami gry',
  async (id) => {
    expect(isCityModelFile(id)).toBe(true);
    const bytes = await readFile(`public/assets/models/city/${id}.glb`);
    const { scene } = await new GLTFLoader().parseAsync(
      Uint8Array.from(bytes).buffer,
      '',
    );
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(scene, true);
    expectNear(box.min.y, id === 'bw_elevator_cab' ? -0.08 : 0);
    const center = box.getCenter(new Vector3());
    expect(Math.hypot(center.x, center.z)).toBeLessThan(0.003);
    const size = box.getSize(new Vector3()).toArray();
    sizes[id].forEach((target, axis) => {
      expect(Math.abs(size[axis]! / target - 1)).toBeLessThanOrEqual(0.03);
      expectNear(box.min.toArray()[axis]!, bounds[id].min[axis]!);
      expectNear(box.max.toArray()[axis]!, bounds[id].max[axis]!);
    });
    applyStyle(scene);
    const names = new Set<string>();
    scene.traverse((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      for (const mat of [mesh.material].flat()) {
        names.add(mat.name);
        if (mat.name === 'mat_clinic_glass') {
          expect(mat.transparent).toBe(true);
          expect(mat.opacity).toBeGreaterThan(0);
          expect(mat.opacity).toBeLessThan(1);
        }
      }
    });
    expect(names.has('mat_world')).toBe(false);
    expect([...names].sort()).toEqual(bounds[id].materials);
    if (id === 'bw_elevator_shaft_door') {
      for (const [name, x] of [
        ['door_left', -0.55],
        ['door_right', 0.55],
      ] as const) {
        const leaf = scene.getObjectByName(name)!;
        expect(leaf.parent?.name).toBe(id);
        expect(leaf.position.x).toBeCloseTo(x, 6);
        expect(leaf.position.y).toBe(0);
        expect(leaf.position.z).toBe(0);
        const leafBox = new Box3().setFromObject(leaf, true);
        expect(leafBox.min.x).toBeCloseTo(x - 0.55, 6);
        expect(leafBox.max.x).toBeCloseTo(x + 0.55, 6);
        leaf.removeFromParent();
      }
      for (const x of [-1.099, -0.55, 0, 0.55, 1.099])
        for (const y of [0.001, 1.35, 2.699])
          expect(
            new Raycaster(
              new Vector3(x, y, 1),
              new Vector3(0, 0, -1),
            ).intersectObject(scene),
          ).toHaveLength(0);
    }
    if (id === 'bw_elevator_cab') {
      for (const x of [-1.099, 0, 1.099]) {
        const down = new Raycaster(
          new Vector3(x, 0.5, -1.28),
          new Vector3(0, -1, 0),
        );
        expect(down.intersectObject(scene)[0]?.point.y).toBeCloseTo(0, 6);
        for (const y of [0.001, 1.35, 2.599]) {
          const intoCab = new Raycaster(
            new Vector3(x, y, -1.5),
            new Vector3(0, 0, 1),
            0,
            0.29,
          );
          expect(intoCab.intersectObject(scene)).toHaveLength(0);
        }
      }
      for (const [height, material] of [
        [1.55, 'mat_neon_green'],
        [1.16, 'mat_neon_amber'],
      ] as const) {
        const hit = new Raycaster(
          new Vector3(0, height, -0.96),
          new Vector3(1, 0, 0),
        ).intersectObject(scene)[0];
        expect(hit?.point.x).toBeCloseTo(1.041, 4);
        expect([(hit?.object as Mesh).material].flat()[0]?.name).toBe(material);
      }
    }
    if (
      [
        'bw_treatment_screen',
        'bw_targ_parts_stall',
        'bw_sample_fridge',
        'bw_door_portal',
        'bw_glass_balustrade',
        'bw_regen_pod',
        'bw_regen_pod_open',
        'bw_implant_showcase',
        'bw_pharmacy_dispenser',
        'bw_lab_analyzer_bench',
        'bw_med_cart',
      ].includes(id)
    )
      expect(names.has('mat_clinic_glass')).toBe(true);
    if (id === 'bw_regen_pod' || id === 'bw_regen_pod_open')
      expect(names.has('mat_neon_green')).toBe(id === 'bw_regen_pod');
    if (id === 'bw_targ_gate') {
      for (const x of [-2.999, -1, 0, 1, 2.999]) {
        for (const y of [0.01, 0.2, 2, 4.199]) {
          const ray = new Raycaster(
            new Vector3(x, y, 2),
            new Vector3(0, 0, -1),
          );
          expect(
            ray.intersectObject(scene),
            `prześwit ${x}, ${y}`,
          ).toHaveLength(0);
        }
      }
    }
    if (
      id === 'bw_entry_scanner' ||
      id === 'bw_freight_lift_frame' ||
      id === 'bw_door_portal'
    ) {
      const half = id === 'bw_entry_scanner' ? 1.5 : 2;
      const height = id === 'bw_door_portal' ? 3.4 : 3;
      const hit = (x: number, y: number) =>
        new Raycaster(
          new Vector3(x, y, 2),
          new Vector3(0, 0, -1),
        ).intersectObject(scene).length;
      for (const x of [0, half - 0.001, -half + 0.001])
        for (const y of [0.002, 1.5, height - 0.001]) expect(hit(x, y)).toBe(0);
      for (const x of [half + 0.12, -half - 0.12])
        expect(hit(x, 1.5)).toBeGreaterThan(0);
      expect(hit(0, height + 0.05)).toBeGreaterThan(0);
    }
  },
);
