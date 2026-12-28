import { DoubleSide } from 'three';
import type { BufferGeometry, Material, Object3D, WebGLRenderer } from 'three';
import { staticPoolOf, takeRun } from './staticPool';
import type { RunGroup } from './staticPool';

/** Pozycja listy rysowania renderera (Three.js nie eksportuje tego typu). */
export interface DrawItem {
  object: Object3D;
  geometry: BufferGeometry;
  material: Material;
  group: { start: number; count: number; materialIndex?: number } | null;
}
interface DrawList {
  opaque: DrawItem[];
  transparent: DrawItem[];
  sort: (...order: unknown[]) => void;
}
interface DrawLists {
  get(scene: Object3D, depth: number): DrawList;
}
interface MultiDraw {
  multiDrawElementsWEBGL(
    mode: number,
    counts: Int32Array,
    countsOffset: number,
    type: number,
    offsets: Int32Array,
    offsetsOffset: number,
    drawCount: number,
  ): void;
}

const INDEX_BYTES = 4;

/** Przezroczysty materiał dwustronny bez jednego przebiegu rysuje tyły i przody każdego obiektu osobno. */
const sidesApart = (material: Material): boolean =>
  material.transparent &&
  material.side === DoubleSide &&
  !material.forceSinglePass;

/**
 * Łączy sąsiadów na posortowanej liście: siatki z jednej puli (`poolStaticMeshes`) z tym samym
 * materiałem rysuje jedno `multiDraw`. Kolejność trójkątów zostaje, więc obraz jest ten sam,
 * a przeglądarka dostaje jedno wywołanie zamiast kilkudziesięciu.
 */
export class DrawRuns {
  private counts = new Int32Array(1024);
  private offsets = new Int32Array(1024);
  private used = 0;
  private readonly groups: RunGroup[] = [];
  private groupsUsed = 0;

  /** Łączy listę w miejscu. */
  join(items: DrawItem[]): void {
    let kept = 0;
    let first: DrawItem | null = null;
    let pool: object | undefined;
    let run: RunGroup | null = null;
    let end = 0;
    for (const item of items) {
      const own = staticPoolOf(item.geometry);
      const { start, count } = item.group ?? item.geometry.drawRange;
      if (
        first &&
        own &&
        own === pool &&
        item.material === first.material &&
        item.object.layers.mask === first.object.layers.mask
      ) {
        run ??= this.open(first);
        // Kawałki leżące w indeksie jeden za drugim to jeden kawałek.
        if (start === end) this.counts[this.used - 1]! += count;
        else {
          this.push(start, count);
          run.multi.parts++;
        }
        run.multi.skipped += count;
        end = start + count;
        continue;
      }
      items[kept++] = item;
      first = own && !sidesApart(item.material) ? item : null;
      pool = own;
      run = null;
      end = start + count;
    }
    items.length = kept;
  }

  /** Początek passa: zakresy poprzedniego są już narysowane. */
  reset(): void {
    this.used = this.groupsUsed = 0;
  }

  /** Zakresy połączonej pozycji: liczby indeksów i przesunięcia w bajtach. */
  parts(run: RunGroup['multi']): { counts: Int32Array; offsets: Int32Array } {
    const to = run.from + run.parts;
    return {
      counts: this.counts.subarray(run.from, to),
      offsets: this.offsets.subarray(run.from, to),
    };
  }

  private open(first: DrawItem): RunGroup {
    const { start, count } = first.group ?? first.geometry.drawRange;
    const run = (this.groups[this.groupsUsed] ??= {
      start: 0,
      count: 0,
      materialIndex: 0,
      multi: { from: 0, parts: 0, skipped: 0 },
    });
    this.groupsUsed++;
    run.start = start;
    run.count = count;
    run.multi.from = this.used;
    run.multi.parts = 1;
    run.multi.skipped = 0;
    this.push(start, count);
    first.group = run;
    return run;
  }

  private push(start: number, count: number): void {
    if (this.used === this.counts.length) {
      const grow = (from: Int32Array) => {
        const to = new Int32Array(from.length * 2);
        to.set(from);
        return to;
      };
      this.counts = grow(this.counts);
      this.offsets = grow(this.offsets);
    }
    this.counts[this.used] = count;
    this.offsets[this.used] = start * INDEX_BYTES;
    this.used++;
  }

  /** Podpina się pod renderer; bez `WEBGL_multi_draw` siatki rysują się osobno. Zwraca odpięcie. */
  attach(renderer: WebGLRenderer): () => void {
    const lists = renderer.renderLists as unknown as DrawLists | undefined;
    const gl = renderer.getContext?.() as WebGL2RenderingContext | undefined;
    const multi = gl?.getExtension?.('WEBGL_multi_draw') as MultiDraw | null;
    if (!lists?.get || !gl || !multi) return () => {};
    const { get } = lists;
    const patched = new WeakSet<DrawList>();
    lists.get = (scene, depth) => {
      const list = get(scene, depth);
      if (patched.has(list)) return list;
      patched.add(list);
      const { sort } = list;
      list.sort = (...order) => {
        sort(...order);
        if (depth === 0) this.reset();
        this.join(list.opaque);
        this.join(list.transparent);
      };
      return list;
    };
    const draw = gl.drawElements.bind(gl);
    gl.drawElements = (mode, count, type, offset) => {
      const run = takeRun();
      if (!run) {
        draw(mode, count, type, offset);
        return;
      }
      multi.multiDrawElementsWEBGL(
        mode,
        this.counts,
        run.from,
        type,
        this.offsets,
        run.from,
        run.parts,
      );
      renderer.info.render.triangles += run.skipped / 3;
    };
    return () => {
      lists.get = get;
      delete (gl as { drawElements?: unknown }).drawElements;
    };
  }
}
