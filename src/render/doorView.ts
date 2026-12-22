import { BoxGeometry, CylinderGeometry, Group, Mesh } from 'three';
import type { BufferGeometry, Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';
import type { DoorLook } from '../world/dressingSchema';
import { getMaterial } from './materials';

type Kind = Parameters<typeof getMaterial>[0];

interface DoorStyle {
  frame: Kind;
  leaf: Kind;
  rib: Kind;
  accent: Kind;
  /** Skrzydła rozsuwają się na boki albo cała brama jedzie w górę. */
  motion: 'slide' | 'lift';
}

const STYLES: Record<Exclude<DoorLook, 'none'>, DoorStyle> = {
  blast: {
    frame: 'machine',
    leaf: 'metal',
    rib: 'trim',
    accent: 'hazard',
    motion: 'slide',
  },
  elevator: {
    frame: 'mtr_steel',
    leaf: 'roof_hvac_metal',
    rib: 'mtr_steel',
    accent: 'trim',
    motion: 'slide',
  },
  wood: {
    frame: 'res_dark_walnut',
    leaf: 'lux_oak_light',
    rib: 'res_dark_walnut',
    accent: 'vlt_brass',
    motion: 'slide',
  },
  shutter: {
    frame: 'rust',
    leaf: 'corrugated',
    rib: 'metal',
    accent: 'hazard',
    motion: 'lift',
  },
  vault: {
    frame: 'vlt_dark',
    leaf: 'vlt_steel_vault',
    rib: 'vlt_dark',
    accent: 'vlt_brass',
    motion: 'slide',
  },
  clean: {
    frame: 'med_wall_panel',
    leaf: 'lab_cleanroom_wall',
    rib: 'mtr_steel',
    accent: 'machine',
    motion: 'slide',
  },
};

const FRAME_M = 0.18;
const LEAF_DEPTH_M = 0.24;
const RECESS_M = 1.6;

/**
 * Drzwi pokoju (tylko obraz; collider należy do RoomScene). Zamknięte mają bursztynową lampkę, po oczyszczeniu
 * pokoju skrzydła się rozsuwają, lampka zielenieje, a za progiem widać wnękę zamiast pustki poza mapą.
 */
export class DoorView {
  readonly root = new Group();
  private readonly leaves: { node: Group; x: number; y: number }[] = [];
  private readonly locked = new Group();
  private readonly unlocked = new Group();
  private readonly recess = new Group();
  private readonly geometries = new Set<BufferGeometry>();
  /** Bryły czekające na scalenie: jedno wywołanie rysowania na część i materiał. */
  private readonly pending = new Map<Group, Map<Kind, BufferGeometry[]>>();
  private open = false;
  private t = 0;

  /** `outward`: znak osi Z, po której stronie drzwi kończy się mapa. */
  constructor(
    id: string,
    position: Vec3,
    size: Vec3,
    look: DoorLook,
    outward: 1 | -1,
  ) {
    this.root.name = `door:${id}`;
    this.root.position.set(position.x, position.y, position.z);
    if (look === 'none') return;
    const style = STYLES[look];
    // Drzwi w ścianie wzdłuż Z: rysujemy je w osi X i obracamy.
    const along = size.z > size.x;
    const w = along ? size.z : size.x;
    const depth = along ? size.x : size.z;
    const h = size.y;
    if (along) this.root.rotation.y = Math.PI / 2;
    const face = depth / 2;
    // Ościeże na całą grubość ściany.
    for (const side of [-1, 1])
      this.box(
        this.root,
        style.frame,
        [FRAME_M, h, depth],
        [side * (w / 2 - FRAME_M / 2), 0, 0],
      );
    this.box(
      this.root,
      style.frame,
      [w, FRAME_M, depth],
      [0, h / 2 - FRAME_M / 2, 0],
    );
    const inner = w - FRAME_M * 2;
    const innerH = h - FRAME_M;
    const y0 = -h / 2 + innerH / 2;
    if (style.motion === 'lift') {
      const leaf = this.leaf(0, innerH);
      this.box(leaf, style.leaf, [inner, innerH, LEAF_DEPTH_M / 2], [0, y0, 0]);
      const slats = Math.round(innerH / 0.24);
      for (let i = 0; i < slats; i++)
        this.both((z) =>
          this.box(
            leaf,
            style.rib,
            [inner, 0.05, 0.05],
            [0, -h / 2 + 0.24 * (i + 0.5), z * (LEAF_DEPTH_M / 4)],
          ),
        );
      this.both((z) => {
        this.box(
          leaf,
          style.accent,
          [inner, 0.2, 0.06],
          [0, -h / 2 + 0.12, z * (LEAF_DEPTH_M / 4 + 0.02)],
        );
        this.box(
          leaf,
          style.rib,
          [0.5, 0.07, 0.1],
          [0, -h / 2 + 0.95, z * (LEAF_DEPTH_M / 4 + 0.05)],
        );
      });
    } else
      for (const side of [-1, 1]) {
        const lw = inner / 2;
        const leaf = this.leaf(side * lw, 0);
        const cx = (side * lw) / 2;
        this.box(leaf, style.leaf, [lw, innerH, LEAF_DEPTH_M], [cx, y0, 0]);
        this.both((z) => {
          const zf = z * (LEAF_DEPTH_M / 2);
          // Wypukłe panele i poprzeczki: skrzydło czyta się jako drzwi także z daleka.
          for (const [dy, ph] of [
            [-0.33, 0.24],
            [0, 0.26],
            [0.33, 0.24],
          ] as const)
            this.box(
              leaf,
              style.rib,
              [lw * 0.72, innerH * ph, 0.05],
              [cx, y0 + innerH * dy, zf],
            );
          for (const dy of [-0.33, 0, 0.33])
            this.box(
              leaf,
              style.leaf,
              [lw * 0.6, innerH * 0.17, 0.05],
              [cx, y0 + innerH * dy, zf + z * 0.02],
            );
          this.box(
            leaf,
            style.accent,
            [0.12, innerH, 0.05],
            [side * 0.065, y0, zf + z * 0.005],
          );
          if (look === 'wood' || look === 'elevator')
            this.box(
              leaf,
              style.accent,
              [0.05, 0.7, 0.07],
              [side * 0.24, -h / 2 + 1.15, zf + z * 0.06],
            );
        });
        if (look === 'vault' && side === 1)
          this.add(
            leaf,
            style.accent,
            new CylinderGeometry(0.42, 0.42, LEAF_DEPTH_M + 0.18, 20)
              .rotateX(Math.PI / 2)
              .translate(lw * 0.5, 0, 0),
          );
      }
    // Lampka stanu nad skrzydłami, po obu stronach.
    this.both((z) => {
      const at: [number, number, number] = [
        0,
        h / 2 - FRAME_M / 2,
        z * (face + 0.012),
      ];
      const size3: [number, number, number] = [
        Math.min(1.1, inner * 0.5),
        0.06,
        0.03,
      ];
      this.box(this.locked, 'neon_amber', size3, at);
      this.box(this.unlocked, 'neon_green', size3, at);
    });
    // Wnęka za progiem zamyka widok na pustkę poza mapą.
    const zr = outward * (face + RECESS_M / 2);
    this.box(
      this.recess,
      'gol_dark',
      [w, h, 0.05],
      [0, 0, outward * (face + RECESS_M)],
    );
    for (const side of [-1, 1])
      this.box(
        this.recess,
        style.frame,
        [0.05, h, RECESS_M],
        [side * (w / 2), 0, zr],
      );
    this.box(this.recess, style.frame, [w, 0.05, RECESS_M], [0, h / 2, zr]);
    this.box(
      this.recess,
      'tread_plate',
      [w, 0.05, RECESS_M],
      [0, -h / 2 - 0.02, zr],
    );
    for (const side of [-1, 1])
      this.box(
        this.recess,
        'neon_green',
        [0.05, h * 0.8, 0.04],
        [side * (w / 2 - 0.12), 0, outward * (face + RECESS_M - 0.06)],
      );
    this.root.add(this.recess, this.locked, this.unlocked);
    this.merge();
    this.apply();
  }

  private leaf(x: number, y: number): Group {
    const node = new Group();
    this.root.add(node);
    this.leaves.push({ node, x, y });
    return node;
  }
  private both(draw: (z: 1 | -1) => void): void {
    draw(1);
    draw(-1);
  }
  private box(
    parent: Group,
    kind: Kind,
    size: [number, number, number],
    at: [number, number, number],
  ): void {
    this.add(parent, kind, new BoxGeometry(...size).translate(...at));
  }
  private add(parent: Group, kind: Kind, geometry: BufferGeometry): void {
    const kinds = this.pending.get(parent) ?? new Map<Kind, BufferGeometry[]>();
    this.pending.set(parent, kinds);
    kinds.set(kind, [...(kinds.get(kind) ?? []), geometry]);
  }
  private merge(): void {
    for (const [parent, kinds] of this.pending)
      for (const [kind, parts] of kinds) {
        const geometry = mergeGeometries(parts);
        for (const part of parts) part.dispose();
        this.geometries.add(geometry);
        parent.add(new Mesh(geometry, getMaterial(kind) as Material));
      }
    this.pending.clear();
  }

  /** `instant`: bez animacji (reset pokoju). */
  setOpen(open: boolean, instant = false): void {
    this.open = open;
    if (instant) this.t = open ? 1 : 0;
    this.apply();
  }
  get isOpen(): boolean {
    return this.open;
  }

  update(dt: number): void {
    const target = this.open ? 1 : 0;
    if (this.t === target) return;
    const step = dt / tuning.render.doorSlideS;
    this.t =
      target > this.t ? Math.min(1, this.t + step) : Math.max(0, this.t - step);
    this.apply();
  }

  private apply(): void {
    const eased = this.t * this.t * (3 - 2 * this.t);
    for (const { node, x, y } of this.leaves) {
      node.position.set(x * eased, y * eased, 0);
      // Skrzydło schowane w ścianie nie wystaje po drugiej stronie.
      node.visible = this.t < 1;
    }
    this.locked.visible = !this.open;
    this.unlocked.visible = this.open;
    this.recess.visible = this.open || this.t > 0;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.clear();
  }
}
