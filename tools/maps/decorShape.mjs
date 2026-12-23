/**
 * Kształt kolizji modelu: zbiór prostopadłościanów dopasowanych do siatki.
 * Woksele powierzchni → scalanie zachłanne → łączenie, dopóki sylwetka prawie się nie powiększa.
 */
const MIN_VOXEL_M = 0.03;
const MAX_VOXEL_M = 0.2;
const VOXELS_PER_SIDE = 48;
/** Granica dla wielkich brył tła (chłodnia, dźwig): inaczej siatka rośnie do milionów komórek. */
const MAX_VOXELS_PER_SIDE = 140;
/** Dopuszczalny przyrost sylwetki przy łączeniu dwóch pudełek (m²). */
const SILHOUETTE_SLACK_M2 = 0.004;
/** Zamknięte wnętrze cieńsze od tego wypełniamy (szafa), grubsze zostaje puste (wagon). */
const FILL_CAVITY_M = 1;

/** Zwraca listę wariantów, po jednym na budżet (malejąco dokładność rośnie z budżetem). */
export function decorBoxes(tri, budgets = [40], fine = false) {
  if (!tri.length) return budgets.map(() => []);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i++) {
    const k = i % 3;
    if (tri[i] < min[k]) min[k] = tri[i];
    if (tri[i] > max[k]) max[k] = tri[i];
  }
  const longest = Math.max(...max.map((v, k) => v - min[k]));
  const detail = fine ? 2.5 : 1;
  const h = Math.max(
    longest / MAX_VOXELS_PER_SIDE,
    Math.min(MAX_VOXEL_M, Math.max(MIN_VOXEL_M, longest / VOXELS_PER_SIDE)) /
      detail,
  );
  const slack =
    Math.min(SILHOUETTE_SLACK_M2, longest * longest * 0.002) / detail;
  // Pół woksela zapasu: ściany modelu nie leżą na granicach siatki.
  const origin = min.map((v) => v - h * 0.5);
  const dims = max.map((v, k) => Math.floor((v - origin[k]) / h) + 1);
  const [nx, ny, nz] = dims;
  const at = (x, y, z) => x + nx * (y + ny * z);
  const total = nx * ny * nz;
  const filled = new Uint8Array(total);
  const lo = new Float32Array(total * 3).fill(Infinity);
  const hi = new Float32Array(total * 3).fill(-Infinity);
  const cell = (v, k) =>
    Math.min(dims[k] - 1, Math.max(0, Math.floor((v - origin[k]) / h)));
  const step = h / 2.5;
  for (let t = 0; t < tri.length; t += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.subarray(t, t + 9);
    const ab = Math.hypot(bx - ax, by - ay, bz - az);
    const ac = Math.hypot(cx - ax, cy - ay, cz - az);
    const bc = Math.hypot(cx - bx, cy - by, cz - bz);
    const n = Math.max(1, Math.ceil(Math.max(ab, ac, bc) / step));
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const u = i / n;
        const w = j / n;
        const px = ax + (bx - ax) * u + (cx - ax) * w;
        const py = ay + (by - ay) * u + (cy - ay) * w;
        const pz = az + (bz - az) * u + (cz - az) * w;
        const c = at(cell(px, 0), cell(py, 1), cell(pz, 2));
        filled[c] = 1;
        const o = c * 3;
        if (px < lo[o]) lo[o] = px;
        if (py < lo[o + 1]) lo[o + 1] = py;
        if (pz < lo[o + 2]) lo[o + 2] = pz;
        if (px > hi[o]) hi[o] = px;
        if (py > hi[o + 1]) hi[o + 1] = py;
        if (pz > hi[o + 2]) hi[o + 2] = pz;
      }
  }
  const strides = [1, nx, nx * ny];
  const coords = (c) => [
    c % nx,
    Math.floor(c / nx) % ny,
    Math.floor(c / nx / ny),
  ];
  // Zamknięte wnętrza: wypełnienie od zewnątrz zostawia tylko jamy.
  const state = new Uint8Array(total); // 1 = zewnątrz albo już rozpatrzone
  const flood = (seeds) => {
    const list = [...seeds];
    for (const s of seeds) state[s] = 1;
    for (let head = 0; head < list.length; head++) {
      const c = list[head];
      const p = coords(c);
      for (let k = 0; k < 3; k++)
        for (const d of [-1, 1]) {
          if (p[k] + d < 0 || p[k] + d >= dims[k]) continue;
          const q = c + d * strides[k];
          if (filled[q] || state[q]) continue;
          state[q] = 1;
          list.push(q);
        }
    }
    return list;
  };
  const border = [];
  for (let c = 0; c < total; c++) {
    const p = coords(c);
    if (!filled[c] && p.some((v, k) => v === 0 || v === dims[k] - 1))
      border.push(c);
  }
  flood(border);
  for (let c = 0; c < total; c++) {
    if (filled[c] || state[c]) continue;
    const cavity = flood([c]);
    const a = [Infinity, Infinity, Infinity];
    const b = [-1, -1, -1];
    for (const q of cavity)
      coords(q).forEach((v, k) => {
        a[k] = Math.min(a[k], v);
        b[k] = Math.max(b[k], v);
      });
    if (Math.min(...b.map((v, k) => (v - a[k] + 1) * h)) > FILL_CAVITY_M)
      continue;
    for (const q of cavity) {
      filled[q] = 1;
      coords(q).forEach((v, k) => {
        lo[q * 3 + k] = origin[k] + v * h;
        hi[q * 3 + k] = origin[k] + (v + 1) * h;
      });
    }
  }
  // Od strony zajętego sąsiada pudełko sięga granicy woksela, żeby nie było szczelin.
  const face = (c, p, k, side) => {
    const n = p[k] + side;
    const joined = n >= 0 && n < dims[k] && filled[c + side * strides[k]];
    if (side < 0)
      return joined ? origin[k] + p[k] * h : Math.max(lo[c * 3 + k], min[k]);
    return joined
      ? origin[k] + (p[k] + 1) * h
      : Math.min(hi[c * 3 + k], max[k]);
  };
  const orders = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  let best;
  for (const order of orders) {
    const used = new Uint8Array(total);
    const list = [];
    for (let c = 0; c < total; c++) {
      if (!filled[c] || used[c]) continue;
      const from = coords(c);
      const to = [...from];
      const free = () => {
        for (let z = from[2]; z <= to[2]; z++)
          for (let y = from[1]; y <= to[1]; y++)
            for (let x = from[0]; x <= to[0]; x++)
              if (!filled[at(x, y, z)] || used[at(x, y, z)]) return false;
        return true;
      };
      for (const k of order)
        while (to[k] + 1 < dims[k]) {
          const keep = from[k];
          to[k]++;
          from[k] = to[k];
          const ok = free();
          from[k] = keep;
          if (!ok) {
            to[k]--;
            break;
          }
        }
      const a = [Infinity, Infinity, Infinity];
      const b = [-Infinity, -Infinity, -Infinity];
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let x = from[0]; x <= to[0]; x++) {
            const q = at(x, y, z);
            used[q] = 1;
            const p = [x, y, z];
            for (let k = 0; k < 3; k++) {
              if (p[k] === from[k]) a[k] = Math.min(a[k], face(q, p, k, -1));
              if (p[k] === to[k]) b[k] = Math.max(b[k], face(q, p, k, 1));
            }
          }
      list.push([...a, ...b]);
      if (best && list.length >= best.length) break;
    }
    if (!best || list.length < best.length) best = list;
  }
  // Od największego budżetu w dół: kolejne scalanie zaczyna od wyniku poprzedniego.
  const out = [];
  let live = best;
  for (const budget of [...budgets].sort((p, q) => q - p)) {
    live = merge(live, budget, slack);
    out.unshift(live.filter(worthHitting));
  }
  return out;
}
/** Druty i drobiazgi, w które nikt świadomie nie celuje, odpadają. */
function worthHitting(b) {
  const s = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((p, q) => p - q);
  return s[1] >= 0.012 && s[2] >= 0.04;
}

function union(a, b) {
  return [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.max(a[3], b[3]),
    Math.max(a[4], b[4]),
    Math.max(a[5], b[5]),
  ];
}
/** O ile największa z trzech sylwetek pary urośnie po połączeniu w jedno pudełko (m²). */
function growth(a, b) {
  let worst = 0;
  for (let k = 0; k < 3; k++) {
    const u = (k + 1) % 3;
    const v = (k + 2) % 3;
    const area = (p) => (p[u + 3] - p[u]) * (p[v + 3] - p[v]);
    const cross =
      Math.max(0, Math.min(a[u + 3], b[u + 3]) - Math.max(a[u], b[u])) *
      Math.max(0, Math.min(a[v + 3], b[v + 3]) - Math.max(a[v], b[v]));
    const g = area(union(a, b)) - area(a) - area(b) + cross;
    if (g > worst) worst = g;
  }
  return worst;
}
function merge(boxes, maxBoxes, slack) {
  const live = [...boxes];
  const cost = [];
  const mate = [];
  const scan = (i) => {
    cost[i] = Infinity;
    mate[i] = -1;
    for (let j = 0; j < live.length; j++) {
      if (j === i) continue;
      const g = growth(live[i], live[j]);
      if (g < cost[i]) [cost[i], mate[i]] = [g, j];
    }
  };
  for (let i = 0; i < live.length; i++) scan(i);
  while (live.length > 1) {
    let i = 0;
    for (let k = 1; k < live.length; k++) if (cost[k] < cost[i]) i = k;
    if (cost[i] > slack && live.length <= maxBoxes) break;
    const j = mate[i];
    const [keep, drop] = i < j ? [i, j] : [j, i];
    live[keep] = union(live[i], live[j]);
    const last = live.length - 1;
    live[drop] = live[last];
    cost[drop] = cost[last];
    mate[drop] = mate[last];
    live.pop();
    cost.pop();
    mate.pop();
    const stale = [];
    for (let k = 0; k < live.length; k++) {
      if (k === keep || mate[k] === keep || mate[k] === drop) stale.push(k);
      else if (mate[k] === last) mate[k] = drop;
    }
    for (const k of stale) scan(k);
    for (let k = 0; k < live.length; k++) {
      if (k === keep) continue;
      const g = growth(live[k], live[keep]);
      if (g < cost[k]) [cost[k], mate[k]] = [g, keep];
    }
  }
  return live;
}
