import {
  AdditiveBlending,
  BufferAttribute,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Camera,
  type Material,
  type Object3D,
} from 'three';
import { Rng } from '../core/rng';
import { tuning } from '../core/tuning';
import { addBlockVisual, blockQuaternion } from '../scenes/staticBlocks';
import type { CityLightDef } from '../world/dressingSchema';
import type {
  MechanismState,
  MechanismSystem,
  MoverState,
} from '../world/mechanisms';
import {
  moverHalf,
  type MechanismDefinition,
  type MechanismTrigger,
  type ZoneEffect,
} from '../world/mechanismSchema';
import { mechanismLightScale } from './city/lights';
import { CityParticleBatch } from './city/particles';
import { cloneCityModel } from './cityModels';
import { getMaterial } from './materials';

type Look = Exclude<
  Extract<MechanismTrigger, { kind: 'switch' }>['look'],
  'none'
>;

/** Oś uchwytu i ruch względem płyty; modele: tools/blender/sets/mechanisms.py. */
const HANDLES: Record<
  Look,
  {
    pivot: [number, number, number];
    lamp: [number, number, number];
    pose: (handle: Object3D, used: number) => void;
  }
> = {
  lever: {
    pivot: [0, 0, 0.1],
    lamp: [0.1, 0.17, 0.05],
    pose: (h, k) => (h.rotation.x = 0.45 + 1.95 * k),
  },
  button: {
    pivot: [0, -0.015, 0.14],
    lamp: [0, 0.105, 0.105],
    pose: (h, k) => (h.position.z = 0.14 - 0.024 * k),
  },
  valve: {
    pivot: [0, 0, 0.25],
    lamp: [0, 0.35, 0.175],
    pose: (h, k) => (h.rotation.z = -Math.PI * 1.5 * k),
  },
  breaker: {
    pivot: [0, -0.3, 0.18],
    lamp: [0.22, 0.405, 0.145],
    pose: (h, k) => (h.rotation.x = 0.95 * k),
  },
};

const AMBER = new Color('#ffae1a');
const GREEN = new Color('#6dff4a');
const FROST = 0xb9c8ff;
/** Barwa podłogi działającej strefy; zapowiedź jest zawsze bursztynowa. */
const ZONE_COLOR: Record<ZoneEffect['element'], Color> = {
  steam: new Color('#e6e2d6'),
  electric: new Color('#8f7dff'),
  fire: new Color('#ff8a1a'),
  frost: new Color('#9fb2ff'),
};
/** Wierzchołki jednej wstęgi wyładowania: odcinki × 6 × dwie płaszczyzny. */
const ARC_SEGMENTS = 7;
const ARC_VERTICES = ARC_SEGMENTS * 12;

interface SwitchView {
  look?: Look;
  handle?: Object3D;
  lamp?: Mesh<SphereGeometry, MeshBasicMaterial>;
  used: number;
}
interface Marker {
  root: Group;
  materials: { material: MeshBasicMaterial; opacity: number }[];
  /** Strefa świeci także w czasie działania; ładunek i wybuch tylko w zapowiedzi. */
  zone?: number;
  color?: Color;
}
interface ArcView {
  mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  effect: ZoneEffect;
  zone: number;
  nextS: number;
}
interface MoverView {
  root: Group;
  rope?: Mesh;
  landed: boolean;
}
interface View {
  def: MechanismDefinition;
  switches: SwitchView[];
  targets: { trigger: MechanismTrigger; root: Group }[];
  markers: Marker[];
  movers: MoverView[];
  emit: number[];
  arcs: ArcView[];
}

/** Rysuje stan `MechanismSystem`; niczego nie symuluje. */
export class MechanismView {
  readonly root = new Group();
  private readonly views = new Map<string, View>();
  private readonly geometries = new Set<BufferGeometry>();
  private readonly owned: Material[] = [];
  private readonly rng = new Rng('mechanism-view');
  private readonly dark = new Map<CityLightDef, number>();
  private readonly batches;
  private readonly moverViews: MoverView[] = [];
  private timeS = 0;
  private disposed = false;

  constructor(
    private readonly system: MechanismSystem,
    definitions: readonly MechanismDefinition[],
    private readonly lights: readonly CityLightDef[] = [],
  ) {
    this.root.name = 'mechanisms';
    const t = tuning.mechanisms.view;
    this.batches = {
      steam: new CityParticleBatch(t.steamMax, 'steam', t.steamOpacity),
      spark: new CityParticleBatch(t.sparkMax, 'spark', 1),
      flame: new CityParticleBatch(t.flameMax, 'flame', 1),
      dust: new CityParticleBatch(t.dustMax, 'smoke', t.dustOpacity),
    };
    for (const batch of Object.values(this.batches)) {
      batch.mesh.userData.noOutline = true;
      this.root.add(batch.mesh);
    }
    const sphere = this.geometry(new SphereGeometry(0.021, 10, 8));
    for (const def of definitions) {
      const view: View = {
        def,
        switches: [],
        targets: [],
        markers: [],
        movers: [],
        emit: [],
        arcs: [],
      };
      this.views.set(def.id, view);
      for (const trigger of def.triggers) {
        const root = new Group();
        root.name = `mechanism:${def.id}`;
        root.position.copy(trigger.position);
        root.rotation.y = trigger.yaw ?? 0;
        this.root.add(root);
        if (trigger.kind === 'target') {
          view.targets.push({ trigger, root });
          continue;
        }
        const part: SwitchView = { used: 0 };
        view.switches.push(part);
        if (trigger.look === 'none') continue;
        part.look = trigger.look;
        part.lamp = new Mesh(sphere, this.glow(AMBER, 1));
        part.lamp.position.set(...HANDLES[trigger.look].lamp);
        root.add(part.lamp);
      }
      for (const effect of def.effects) {
        if (effect.kind === 'zone') {
          const zone = view.emit.length;
          view.markers.push(
            this.areaMarker(
              effect.position,
              effect.size,
              zone,
              ZONE_COLOR[effect.element],
            ),
          );
          if (effect.element === 'electric')
            view.arcs.push(this.arcs(effect, zone));
          view.emit.push(0);
        }
        if (effect.kind === 'blast')
          view.markers.push(
            this.circleMarker(
              effect.position,
              effect.radiusM ?? tuning.mechanisms.blastRadiusM,
            ),
          );
        if (effect.kind !== 'mover') continue;
        const root = new Group();
        root.position.copy(effect.from);
        this.root.add(root);
        const mover: MoverView = { root, landed: false };
        view.movers.push(mover);
        this.moverViews.push(mover);
        const half = moverHalf(effect);
        const shock = effect.shockM ?? tuning.mechanisms.dropMarginM;
        if (effect.motion === 'drop')
          view.markers.push(
            this.areaMarker(effect.to, {
              x: 2 * (half.x + shock / 2),
              y: 2 * half.y,
              z: 2 * (half.z + shock / 2),
            }),
          );
        const top = effect.from.y + half.y;
        if (effect.ropeTopY !== undefined && effect.ropeTopY > top) {
          const length = effect.ropeTopY - top;
          mover.rope = new Mesh(
            this.geometry(new CylinderGeometry(0.03, 0.03, length, 8)),
            getMaterial('rubber'),
          );
          mover.rope.position.set(
            effect.from.x,
            top + length / 2,
            effect.from.z,
          );
          this.root.add(mover.rope);
        }
      }
    }
  }

  /** Modele przełączników, celów i ruchomych brył; bez nich zostają bryły zastępcze. */
  async load(loadModels: boolean): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (const view of this.views.values()) {
      const roots = this.root.children.filter(
        (o) => o.name === `mechanism:${view.def.id}`,
      );
      view.def.triggers.forEach((trigger, i) => {
        const root = roots[i]!;
        if (trigger.kind === 'target') {
          if (trigger.model)
            jobs.push(
              this.place(loadModels, trigger.model, root, -trigger.size.y / 2),
            );
          return;
        }
        if (trigger.look === 'none') return;
        const { look } = trigger;
        const part = view.switches.find((s) => s.look === look && !s.handle)!;
        const handle = new Group();
        handle.position.set(...HANDLES[look].pivot);
        root.add(handle);
        part.handle = handle;
        jobs.push(
          this.place(loadModels, `mech_${look}`, root, 0),
          this.place(loadModels, `mech_${look}_handle`, handle, 0),
        );
      });
      const movers = view.def.effects.filter((e) => e.kind === 'mover');
      movers.forEach((effect, i) => {
        if (effect.visible === false) return;
        const { root } = view.movers[i]!;
        jobs.push(
          addBlockVisual(
            {
              size: effect.size,
              position: { x: 0, y: 0, z: 0 },
              model: effect.model,
              rotation: blockQuaternion({ x: 0, y: effect.yaw ?? 0, z: 0 }),
              surface: effect.material ?? 'metal',
              modelMaterial: effect.material,
            },
            root,
            root,
            this.geometries,
            loadModels,
            () => this.disposed,
          ),
        );
      });
    }
    await Promise.all(jobs);
  }

  private async place(
    loadModels: boolean,
    model: string,
    root: Object3D,
    y: number,
  ): Promise<void> {
    if (!loadModels) return;
    const object = await cloneCityModel(model);
    if (!object || this.disposed) return;
    object.position.y = y;
    if (model.startsWith('mech_')) this.brighten(object);
    root.add(object);
  }

  /** Kopie materiałów z własnym blaskiem; szablon modelu jest wspólny i zostaje bez zmian. */
  private brighten(object: Object3D): void {
    const copies = new Map<Material, Material>();
    object.traverse((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const source = mesh.material as Material;
      if (!(source instanceof MeshToonMaterial) || source.userData.bloom)
        return;
      let copy = copies.get(source) as MeshToonMaterial | undefined;
      if (!copy) {
        copy = source.clone();
        copy.emissive.copy(source.color);
        copy.emissiveMap = source.map;
        copy.emissiveIntensity = tuning.mechanisms.view.plateGlow;
        copies.set(source, copy);
        this.owned.push(copy);
      }
      mesh.material = copy;
    });
  }

  private geometry<T extends BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  private glow(color: Color, opacity: number): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color,
      opacity,
      transparent: opacity < 1,
      toneMapped: false,
      ...(opacity < 1
        ? { blending: AdditiveBlending, depthWrite: false, side: DoubleSide }
        : {}),
    });
    material.userData.bloom = opacity >= 1;
    this.owned.push(material);
    return material;
  }

  private marker(root: Group, zone?: number, color?: Color): Marker {
    root.visible = false;
    this.root.add(root);
    const materials = root.children.flatMap((o) =>
      o instanceof Mesh && o.material instanceof MeshBasicMaterial
        ? [{ material: o.material, opacity: o.material.opacity }]
        : [],
    );
    for (const child of root.children) child.userData.noOutline = true;
    return {
      root,
      materials,
      ...(zone === undefined ? {} : { zone }),
      ...(color ? { color } : {}),
    };
  }

  /** Prostokąt na podłodze pod strefą: ramka i delikatne wypełnienie. */
  private areaMarker(
    at: { x: number; y: number; z: number },
    size: { x: number; y: number; z: number },
    zone?: number,
    color?: Color,
  ): Marker {
    const root = new Group();
    root.position.set(at.x, at.y - size.y / 2 + 0.03, at.z);
    const line = this.glow(AMBER, 0.9);
    for (const s of [-1, 1]) {
      const a = new Mesh(
        this.geometry(new BoxGeometry(size.x, 0.02, 0.07)),
        line,
      );
      a.position.z = (s * size.z) / 2;
      const b = new Mesh(
        this.geometry(new BoxGeometry(0.07, 0.02, size.z)),
        line,
      );
      b.position.x = (s * size.x) / 2;
      root.add(a, b);
    }
    const fill = new Mesh(
      this.geometry(new PlaneGeometry(size.x, size.z)),
      this.glow(AMBER, 0.14),
    );
    fill.rotation.x = -Math.PI / 2;
    root.add(fill);
    return this.marker(root, zone, color);
  }

  private circleMarker(
    at: { x: number; y: number; z: number },
    radius: number,
  ): Marker {
    const root = new Group();
    root.position.set(at.x, at.y + 0.03, at.z);
    const fill = new Mesh(
      this.geometry(new CircleGeometry(radius, 40)),
      this.glow(AMBER, 0.14),
    );
    fill.rotation.x = -Math.PI / 2;
    root.add(fill);
    return this.marker(root);
  }

  update(
    frameDt: number,
    alpha: number,
    camera: Camera | undefined,
    focused?: string,
  ): void {
    if (this.disposed) return;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    this.timeS += dt;
    const pulse = 0.5 + 0.5 * Math.sin(this.timeS * 9);
    for (const state of this.system.state()) {
      const view = this.views.get(state.id);
      if (view) this.updateView(view, state, dt, pulse, focused === state.id);
    }
    let i = 0;
    this.system.forEachMover((mover) => {
      const view = this.moverViews[i++];
      if (view) this.updateMover(view, mover, alpha);
    });
    this.updateLights(dt);
    const { steam, spark, flame, dust } = this.batches;
    steam.pool.step(dt);
    spark.pool.step(dt, tuning.city.sparkGravity);
    flame.pool.step(dt);
    dust.pool.step(dt);
    if (!camera) return;
    steam.render(camera, 1.6, 0.8);
    spark.render(camera);
    flame.render(camera, 0.3, 0.8);
    dust.render(camera, 1.8, 0.8);
  }

  private updateView(
    view: View,
    state: MechanismState,
    dt: number,
    pulse: number,
    focused: boolean,
  ): void {
    const pressed = state.on || state.phase === 'warn' ? 1 : 0;
    for (const part of view.switches) {
      const step = dt * 4;
      part.used += Math.max(-step, Math.min(step, pressed - part.used));
      if (part.look && part.handle)
        HANDLES[part.look].pose(
          part.handle,
          part.used * part.used * (3 - 2 * part.used),
        );
      if (!part.lamp) continue;
      const { material } = part.lamp;
      if (state.phase === 'spent')
        material.color.copy(GREEN).multiplyScalar(0.12);
      else if (state.phase === 'cooldown')
        material.color.copy(AMBER).multiplyScalar(0.08 + 0.3 * state.phaseT);
      else if (state.phase === 'ready' && !state.on)
        material.color
          .copy(AMBER)
          .multiplyScalar(focused ? 1.6 : 0.7 + 0.5 * pulse);
      else material.color.copy(GREEN).multiplyScalar(1.1);
    }
    for (const { trigger, root } of view.targets)
      root.visible = this.system.targetAlive(trigger);
    for (const marker of view.markers) {
      const warn = state.phase === 'warn';
      const active =
        marker.zone !== undefined && (state.zones[marker.zone] ?? false);
      marker.root.visible = warn || active;
      for (const { material, opacity } of marker.materials) {
        material.opacity = opacity * (warn ? 0.35 + 0.65 * pulse : 0.7);
        if (marker.color) material.color.copy(warn ? AMBER : marker.color);
      }
    }
    for (const arc of view.arcs) {
      arc.mesh.visible = state.zones[arc.zone] ?? false;
      if (arc.mesh.visible && this.timeS >= arc.nextS) this.strike(arc);
    }
    let zone = 0;
    for (const effect of view.def.effects) {
      if (effect.kind !== 'zone') continue;
      const index = zone++;
      if (state.zones[index]) this.emit(effect, view.emit, index, dt);
    }
  }

  /** Nowe łuki wyładowania nad całą strefą. */
  private strike(arc: ArcView): void {
    const t = tuning.mechanisms.view;
    arc.nextS = this.timeS + t.arcPeriodS;
    const { position: c, size } = arc.effect;
    const at = arc.mesh.geometry.getAttribute('position') as BufferAttribute;
    const floor = c.y - size.y / 2;
    let v = 0;
    const put = (x: number, y: number, z: number) => at.setXYZ(v++, x, y, z);
    for (let i = 0; i < at.count / ARC_VERTICES; i++) {
      const angle = this.rng.float(0, Math.PI * 2);
      const length = this.rng.float(0.5, 1) * t.arcLengthM;
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      const reach = (half: number, d: number) =>
        Math.max(0, half - (Math.abs(d) * length) / 2);
      const x0 =
        c.x + this.rng.float(-1, 1) * reach(size.x / 2, dx) - (dx * length) / 2;
      const z0 =
        c.z + this.rng.float(-1, 1) * reach(size.z / 2, dz) - (dz * length) / 2;
      const rise = this.rng.float(0.15, 1) * Math.min(size.y, t.arcRiseM);
      const w = t.arcWidthM * this.rng.float(0.5, 1);
      let a = [x0, floor + 0.06, z0];
      for (let j = 1; j <= ARC_SEGMENTS; j++) {
        const u = j / ARC_SEGMENTS;
        const side = j < ARC_SEGMENTS ? this.rng.float(-0.28, 0.28) : 0;
        const b = [
          x0 + dx * length * u - dz * side,
          floor + 0.06 + Math.sin(u * Math.PI) * rise,
          z0 + dz * length * u + dx * side,
        ];
        for (const [ox, oy, oz] of [
          [-dz * w, 0, dx * w],
          [0, w, 0],
        ] as const) {
          const [p, q] = [a, b] as [number[], number[]];
          const corner = (k: number[], s: number) =>
            put(k[0]! + ox * s, k[1]! + oy * s, k[2]! + oz * s);
          corner(p, -1);
          corner(p, 1);
          corner(q, 1);
          corner(p, -1);
          corner(q, 1);
          corner(q, -1);
        }
        a = b;
      }
    }
    at.needsUpdate = true;
  }

  private arcs(effect: ZoneEffect, zone: number): ArcView {
    const t = tuning.mechanisms.view;
    const count = Math.round(
      Math.max(
        3,
        Math.min(t.arcMax, effect.size.x * effect.size.z * t.arcPerM2),
      ),
    );
    const geometry = this.geometry(new BufferGeometry());
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(count * ARC_VERTICES * 3), 3),
    );
    const material = this.glow(new Color('#d8ccff'), 0.95);
    material.userData.bloom = true;
    const mesh = new Mesh(geometry, material);
    mesh.userData.noOutline = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.root.add(mesh);
    return { mesh, effect, zone, nextS: 0 };
  }

  private emit(
    effect: ZoneEffect,
    clock: number[],
    index: number,
    dt: number,
  ): void {
    const t = tuning.mechanisms.view;
    const { position: c, size, element } = effect;
    const rate = Math.min(
      t.emitMaxPerS,
      size.x * size.z * t.emitPerM2S * (element === 'electric' ? 0.6 : 1),
    );
    clock[index] = (clock[index] ?? 0) + dt * rate;
    while (clock[index]! >= 1) {
      clock[index]! -= 1;
      const batch =
        element === 'fire'
          ? this.batches.flame
          : element === 'electric'
            ? this.batches.spark
            : this.batches.steam;
      const p = batch.pool.spawn(
        element === 'fire'
          ? t.flameLifeS
          : element === 'electric'
            ? t.sparkLifeS
            : t.steamLifeS,
      );
      const floor = c.y - size.y / 2;
      p.x = c.x + this.rng.float(-0.5, 0.5) * size.x;
      p.z = c.z + this.rng.float(-0.5, 0.5) * size.z;
      p.vx = this.rng.float(-0.4, 0.4);
      p.vz = this.rng.float(-0.4, 0.4);
      if (element === 'electric') {
        p.y = floor + this.rng.float(0.05, 0.4);
        p.vx *= 5;
        p.vz *= 5;
        p.vy = this.rng.float(1, 4);
        p.size = 0.05;
        p.color = this.rng.next() < 0.5 ? 0xffae1a : 0xfff1d6;
      } else if (element === 'fire') {
        p.y = floor + 0.1;
        p.vy = this.rng.float(0.8, 1.8);
        p.size = this.rng.float(0.35, 0.7);
        p.color = 0xffae1a;
      } else {
        p.y = floor + this.rng.float(0, 0.6) * size.y * 0.5;
        p.vy = element === 'frost' ? 0.25 : this.rng.float(0.8, 1.9);
        p.size = this.rng.float(0.7, 1.3) * t.vapourScale;
        p.color = element === 'frost' ? FROST : 0xd9dde3;
      }
    }
  }

  private updateMover(
    view: MoverView,
    { effect, previous, position, level }: MoverState,
    alpha: number,
  ): void {
    const k = Math.max(0, Math.min(1, alpha));
    view.root.position.set(
      previous.x + (position.x - previous.x) * k,
      previous.y + (position.y - previous.y) * k,
      previous.z + (position.z - previous.z) * k,
    );
    if (view.rope) view.rope.visible = level < 0.01;
    if (effect.motion !== 'drop' || level < 1 || view.landed) return;
    view.landed = true;
    const h = moverHalf(effect);
    const t = tuning.mechanisms.view;
    for (let i = 0; i < t.impactPuffs; i++) {
      const a = (i / t.impactPuffs) * Math.PI * 2;
      const p = this.batches.dust.pool.spawn(t.dustLifeS);
      p.x = effect.to.x + Math.cos(a) * (h.x + 0.2);
      p.z = effect.to.z + Math.sin(a) * (h.z + 0.2);
      p.y = effect.to.y - h.y + 0.25;
      p.vx = Math.cos(a) * 2.2;
      p.vz = Math.sin(a) * 2.2;
      p.vy = 0.5;
      p.size = 1.1;
      p.color = 0x8a91a0;
    }
  }

  private updateLights(dt: number): void {
    const areas = this.system.darkAreas();
    if (!areas.length && !this.dark.size) return;
    const fade = dt * tuning.mechanisms.view.lightFadePerS;
    for (const light of this.lights) {
      const p = light.position;
      const dark = areas.some(
        ({ area: a, y0 = -Infinity, y1 = Infinity }) =>
          p.x >= a.x0 &&
          p.x <= a.x1 &&
          p.z >= a.z0 &&
          p.z <= a.z1 &&
          p.y >= y0 &&
          p.y <= y1,
      );
      const now = this.dark.get(light) ?? 1;
      const next = Math.max(0, Math.min(1, now + (dark ? -fade : fade)));
      if (next >= 1) {
        this.dark.delete(light);
        mechanismLightScale.delete(light);
      } else {
        this.dark.set(light, next);
        mechanismLightScale.set(light, next);
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const light of this.dark.keys()) mechanismLightScale.delete(light);
    this.dark.clear();
    for (const batch of Object.values(this.batches)) {
      batch.mesh.geometry.dispose();
      for (const m of [batch.mesh.material].flat()) m.dispose();
      batch.mesh.dispose();
    }
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.clear();
    for (const material of this.owned) material.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
