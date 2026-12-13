import { z } from 'zod';
import { vec3, type Vec3 } from '../core/math';
import measured from '../data/render/mapModelBounds.json';
import facingJson from '../data/render/modelFacing.json';
import {
  contains,
  inBlock,
  intersects,
  modelPoint,
  orientedBox,
  surfaceDistance,
  surfaceY,
  type Box,
} from './mapAuditGeometry';

/**
 * QA „bezsensów” na mapach, których nie łapie `mapAudit`: orientacja mebli,
 * krzesła przy biurkach, przechylone i rozciągnięte modele, schody w drzwiach,
 * klocki zamiast mebli, puste sale i kopiuj-wklej. Progi to parametry narzędzia
 * QA (metry, radiany), nie liczby „feel” gry.
 */
export const qaThresholds = {
  /** Przód modelu bliżej ściany niż tyle = wciśnięty. */
  frontGap: 0.35,
  /** Tył wolny co najmniej na tyle = model dałoby się po prostu obrócić. */
  backFree: 1.2,
  /** Ściana do sprawdzania orientacji: minimalna wysokość bryły. */
  wallHeight: 1.8,
  /** Modele głębsze lub niższe nie mają czytelnego frontu (hale, płyty). */
  facingMaxDepth: 4,
  facingMinHeight: 0.4,
  /** Krzesło należy do biurka, jeśli stoi bliżej jego obwiedni niż tyle. */
  seatRadius: 1.3,
  /** Krzesło za końcem blatu (wzdłuż lokalnego X) nie jest „po stronie”. */
  seatSideSlack: 0.3,
  seatLevel: 0.5,
  /** Kosinus kąta między przodem krzesła a kierunkiem do biurka: poniżej = tyłem. */
  seatAwayCos: -0.5,
  /** Przechył w osi X/Z: ostrzeżenie i błąd (rad). */
  tiltWarn: 0.05,
  tiltError: 0.2,
  /** Pas przed i za drzwiami bez stopni (m). */
  doorApron: 1.2,
  doorBand: 1.8,
  doorMinWidth: 0.7,
  doorMaxWidth: 3.3,
  wallMaxThickness: 0.8,
  wallMinLength: 0.8,
  /** Rampa o mniejszym przewyższeniu to podjazd na podest, nie schody. */
  minRise: 0.6,
  /** Minimalne wejście modelu schodów w pas przed drzwiami (m). */
  stairOverlap: 0.15,
  /** Zasięg sondy za końcem biegu schodów. */
  landingProbe: 0.9,
  /** Niejednorodna skala: stosunek osi. Jednorodna: zakres dla detali. */
  axisRatio: 1.6,
  maxScale: 2.5,
  minScale: 0.4,
  /** Detal = najdłuższy bok modelu w skali 1 nie większy niż tyle. */
  detailSize: 3,
  /** Siatka obszarów do ocen umeblowania (m) i próbkowanie podłogi. */
  cell: 8,
  floorSample: 1,
  placeholderBlocks: 4,
  bareArea: 30,
  bareItems: 3,
  propMaxSize: 3,
  propMinHeight: 0.3,
  propMaxHeight: 1.8,
  ceilingMin: 2,
  ceilingMax: 8,
  /** Kopiuj-wklej: liczba, promień, odchyłka od prostej, zgodność yaw. */
  repeatCount: 5,
  repeatRadius: 4,
  repeatLine: 0.3,
  repeatYaw: 0.05,
  /** Przenikanie modeli: część wspólna względem mniejszego albo głębokość w obu osiach (m). */
  overlapFraction: 0.15,
  overlapDepth: 0.15,
  /** Luźne obwiednie: styk poniżej tylu procent i cieńszy niż tyle to nie przenikanie. */
  overlapMinFraction: 0.05,
  overlapMinSpan: 0.05,
  /** Styk „położony na” i wspólny zakres wysokości mniejszy niż tyle to nie przenikanie (m). */
  overlapRest: 0.05,
  /** Modele niższe niż tyle to płaskie elementy podłogi (dywany, maty). */
  overlapFlat: 0.05,
  /** Tylko rekwizyty: większe modele to architektura i konstrukcje (sprawdza je audyt). */
  overlapMaxSize: 3,
  overlapMaxHeight: 3,
  /** Pas przed i za otworem przejścia sprawdzany pod kątem mebli (m). */
  passageApron: 0.8,
  /** Minimalna wolna szerokość przejścia i dopuszczalne zwężenie otworu (m). */
  passageMin: 1.2,
  passageSlack: 0.2,
  /** Przeszkoda niższa niż tyle albo wisząca wyżej niż tyle nad progiem nie blokuje (m). */
  passageLow: 0.15,
  passageHead: 2.1,
  /** Model bez kolizji niższy niż tyle można przekroczyć (m). */
  passageLowDecor: 0.4,
  /** Cieńsze przeszkody to okładziny i plakaty na ścianie przy otworze (m). */
  passageThin: 0.12,
  /** Rekwizyt zawieszony na ścianie wyżej niż tyle nad progiem (tablice, szafki hydrantowe) nie zastawia przejścia (m). */
  passageMounted: 0.5,
  /** Otwór jest przejściem tylko wtedy, gdy pod progiem jest podłoga (tolerancja, m). */
  passageFloor: 0.15,
};
const T = qaThresholds;

const patterns = z.array(z.string().min(1));
export const modelFacingSchema = z
  .object({
    $comment: z.string().optional(),
    frontPatterns: patterns,
    noFrontPatterns: patterns,
    deskPatterns: patterns,
    deskExcludePatterns: patterns,
    seatPatterns: patterns,
    seatExcludePatterns: patterns,
    tiltAllowedPatterns: patterns,
    repeatAllowedPatterns: patterns,
    stairPatterns: patterns,
    doorPatterns: patterns,
    /** Nośniki i pojemniki (stoły, blaty, półki, regały): inne modele mogą w nich stać. */
    overlapCarrierPatterns: patterns,
    /** Pary celowo złożonych modeli (fragmenty nazw, `*` = dowolny), bez zgłoszeń modelOverlap. */
    overlapAllowedPairs: z.array(z.tuple([z.string().min(1), z.string().min(1)])),
    /** Modele, które same są skrzydłem, bramą lub obudową przejścia (nie przeszkody). */
    passageIgnorePatterns: patterns,
    /** Wymiary GLB modeli rozciąganych do bloku (staticBlocks STRETCH_MODELS). */
    stretchModels: z.record(
      z.string(),
      z.tuple([
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
      ]),
    ),
    models: z.record(
      z.string(),
      z
        .object({
          /** Strona, która musi patrzeć do sali (lico, napis, ekran). */
          front: z.enum(['+z', '-z', 'none']).optional(),
          /** Strona siedzącego/obsługi, gdy inna niż front (lady, recepcje). */
          user: z.enum(['+z', '-z']).optional(),
          tiltAllowed: z.boolean().optional(),
          repeatAllowed: z.boolean().optional(),
          scaleAllowed: z.boolean().optional(),
        })
        .strict(),
    ),
  })
  .strict();
export type ModelFacing = z.infer<typeof modelFacingSchema>;
const facing = modelFacingSchema.parse(facingJson);
const regex = (list: readonly string[]) =>
  list.length ? new RegExp(list.join('|')) : /(?!)/;
const R = {
  front: regex(facing.frontPatterns),
  noFront: regex(facing.noFrontPatterns),
  desk: regex(facing.deskPatterns),
  deskExclude: regex(facing.deskExcludePatterns),
  seat: regex(facing.seatPatterns),
  seatExclude: regex(facing.seatExcludePatterns),
  tilt: regex(facing.tiltAllowedPatterns),
  repeat: regex(facing.repeatAllowedPatterns),
  stair: regex(facing.stairPatterns),
  door: regex(facing.doorPatterns),
  carrier: regex(facing.overlapCarrierPatterns),
  passageIgnore: regex(facing.passageIgnorePatterns),
};

export const qaRules = {
  modelFacingWall: 'Model frontem wciśnięty w ścianę, tył wolny.',
  seatWrongSide: 'Krzesło po złej stronie biurka lub tyłem do niego.',
  tiltedModel: 'Mebel lub urządzenie przechylone w osi X/Z.',
  stairsInDoorway:
    'Schody w drzwiach, tuż przed nimi lub kończące się w ścianie.',
  stretchedModel:
    'Model rozciągnięty niejednorodnie lub w skali nienaturalnej dla detalu.',
  placeholderDressing: 'Obszar umeblowany gołymi bryłami zamiast modeli.',
  bareRoom: 'Duży obszar z podłogą prawie bez modeli i dekoracji.',
  repeatedModel: 'Ten sam model w tej samej orientacji powtórzony w linii.',
  modelOverlap: 'Modele głęboko przenikają się nawzajem.',
  modelInPassage: 'Model albo mebel zastawia drzwi lub przejście.',
} as const;
export type QaRule = keyof typeof qaRules;

export interface QaFinding {
  rule: QaRule;
  severity: 'error' | 'warn' | 'info';
  path: string;
  mapId: string;
  position: Vec3;
  message: string;
}

interface QaBlock {
  position: Vec3;
  size: Vec3;
  rotation?: Vec3 | undefined;
  model?: string | undefined;
  material?: string | undefined;
  modelYaw?: number | undefined;
  walkable?: boolean | undefined;
  visible?: boolean | undefined;
  ceiling?: boolean | undefined;
}
interface QaPlaced {
  model?: string | undefined;
  position: Vec3;
  yaw?: number | undefined;
  scale?: number | undefined;
}
export interface QaMapData {
  id?: string | undefined;
  playerSpawn: Vec3;
  blocks: readonly QaBlock[];
  decor?: readonly QaPlaced[] | undefined;
  lights?: readonly QaPlaced[] | undefined;
  doors?: readonly QaBlock[] | undefined;
  gates?: readonly { block: QaBlock }[] | undefined;
  /**
   * Świadome wyjątki zapisane w danych mapy (wspólne z `mapAudit`). Wpis z regułą
   * QA wycisza zgłoszenie o tej samej regule i ścieżce; powód jest obowiązkowy.
   */
  auditIgnore?:
    | readonly { rule: string; path: string; reason: string }[]
    | undefined;
}

interface Bounds {
  min: readonly number[];
  max: readonly number[];
}
const bounds: Readonly<Record<string, Bounds>> = measured;

interface Item {
  path: string;
  model: string;
  base: Vec3;
  yaw: number;
  scale: number;
  bounds: Bounds;
  box: Box;
  tilt: number;
  /** Ścieżka kolidera, gdy model siedzi na bloku. */
  block?: string;
}
interface Solid {
  path: string;
  def: QaBlock;
  box: Box;
}

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const extent = (b: Bounds, i: number) => b.max[i]! - b.min[i]!;
const round = (n: number) => Math.round(n * 100) / 100;
const fmt = (p: Vec3) => `(${round(p.x)}, ${round(p.y)}, ${round(p.z)})`;
const settings = (model: string) => facing.models[model] ?? {};

function frontSign(model: string): number {
  const front = settings(model).front;
  if (front) return front === '+z' ? 1 : front === '-z' ? -1 : 0;
  return R.front.test(model) && !R.noFront.test(model) ? 1 : 0;
}
function userSign(model: string): number {
  const user = settings(model).user;
  return user ? (user === '+z' ? 1 : -1) : frontSign(model);
}

function placedBox(
  position: Vec3,
  yaw: number,
  factor: number,
  b: Bounds,
): Box {
  const size = [0, 1, 2].map((i) => extent(b, i) * factor);
  const center = modelPoint(
    position,
    yaw,
    factor,
    [0, 1, 2].map((i) => (b.max[i]! + b.min[i]!) / 2),
  );
  return orientedBox(
    center,
    vec3(size[0]!, size[1]!, size[2]!),
    vec3(0, yaw, 0),
  );
}

/** Siatka kubełków XZ do szybkich zapytań o bryły w punkcie. */
function grid<T extends { box: Box }>(items: readonly T[], size = 2) {
  const bins = new Map<string, T[]>();
  for (const item of items)
    for (
      let x = Math.floor(item.box.min.x / size);
      x <= Math.floor(item.box.max.x / size);
      x++
    )
      for (
        let z = Math.floor(item.box.min.z / size);
        z <= Math.floor(item.box.max.z / size);
        z++
      ) {
        const key = x + ',' + z;
        const bin = bins.get(key);
        if (bin) bin.push(item);
        else bins.set(key, [item]);
      }
  return (p: { x: number; z: number }) =>
    bins.get(Math.floor(p.x / size) + ',' + Math.floor(p.z / size)) ?? [];
}

function collectItems(map: QaMapData): Item[] {
  const items: Item[] = [];
  const placed = (def: QaPlaced, path: string) => {
    if (!def.model) return;
    const b = bounds[def.model];
    if (!b) return;
    const yaw = def.yaw ?? 0,
      factor = def.scale ?? 1;
    items.push({
      path,
      model: def.model,
      base: def.position,
      yaw,
      scale: factor,
      bounds: b,
      box: placedBox(def.position, yaw, factor, b),
      tilt: 0,
    });
  };
  (map.decor ?? []).forEach((d, i) => placed(d, `decor[${i}]`));
  (map.lights ?? []).forEach((d, i) => placed(d, `lights[${i}]`));
  map.blocks.forEach((def, i) => {
    if (!def.model || def.visible === false) return;
    const b = bounds[def.model];
    if (!b) return;
    const path = `blocks[${i}]`;
    const collider = orientedBox(def.position, def.size, def.rotation);
    const local = placedBox(
      vec3(0, -def.size.y / 2, 0),
      def.modelYaw ?? 0,
      1,
      b,
    );
    items.push({
      path,
      model: def.model,
      base: vec3(
        def.position.x,
        def.position.y - def.size.y / 2,
        def.position.z,
      ),
      yaw: (def.rotation?.y ?? 0) + (def.modelYaw ?? 0),
      scale: 1,
      bounds: b,
      box: inBlock(local, collider),
      // Kąt między osią Y modelu a pionem (obrót XYZ (0, a, π) to też odwrócenie).
      tilt: Math.acos(Math.min(1, Math.max(-1, collider.axes[1]!.y))),
      block: path,
    });
  });
  return items;
}

export interface QaOptions {
  mapId?: string;
}

export function qaMap(map: QaMapData, opts: QaOptions = {}): QaFinding[] {
  const mapId = opts.mapId ?? map.id ?? 'map';
  const findings: QaFinding[] = [];
  const add = (
    rule: QaRule,
    severity: QaFinding['severity'],
    path: string,
    position: Vec3,
    detail: string,
  ) =>
    findings.push({
      rule,
      severity,
      path,
      mapId,
      position: vec3(round(position.x), round(position.y), round(position.z)),
      message: `${qaRules[rule]} ${detail}`,
    });

  const items = collectItems(map);
  const blocks: Solid[] = map.blocks.map((def, i) => ({
    path: `blocks[${i}]`,
    def,
    box: orientedBox(def.position, def.size, def.rotation),
  }));
  const visible = blocks.filter((b) => b.def.visible !== false);
  const solids = visible.filter(
    (b) => b.def.walkable !== true && !b.def.ceiling,
  );
  const walls = solids.filter((b) => b.def.size.y >= T.wallHeight);
  const wallsAt = grid(walls);
  const solidsAt = grid(solids);

  checkFacing(items, wallsAt, add);
  checkSeats(items, add);
  checkTilt(items, add);
  checkStretch(map, items, add);
  checkStairs(map, blocks, items, walls, solidsAt, add);
  checkDressing(map, blocks, items, add);
  checkRepeats(items, add);
  checkOverlap(items, add);
  checkPassages(map, blocks, items, walls, solidsAt, add);
  const ignored = (map.auditIgnore ?? []).filter((entry) =>
    Object.hasOwn(qaRules, entry.rule),
  );
  for (const entry of ignored)
    if (!entry.reason?.trim() || !entry.path?.trim())
      throw new Error(`${mapId}: wyjątek QA wymaga ścieżki i powodu`);
  return findings.filter(
    (f) => !ignored.some((i) => i.rule === f.rule && i.path === f.path),
  );
}

type Add = (
  rule: QaRule,
  severity: QaFinding['severity'],
  path: string,
  position: Vec3,
  detail: string,
) => void;
type Query = (p: { x: number; z: number }) => Solid[];

function checkFacing(items: Item[], wallsAt: Query, add: Add) {
  for (const item of items) {
    const sign = frontSign(item.model);
    if (!sign || item.tilt > T.tiltWarn) continue;
    const b = item.bounds,
      f = item.scale;
    if (
      extent(b, 2) * f > T.facingMaxDepth ||
      extent(b, 1) * f < T.facingMinHeight
    )
      continue;
    // Bloki kolizji i dodatki w obrysie samego modelu nie są ścianą.
    const radius = (Math.hypot(extent(b, 0), extent(b, 2)) * f) / 2 + 0.15;
    const own = (w: Solid) =>
      w.path === item.block ||
      (Math.hypot(
        w.def.position.x - item.base.x,
        w.def.position.z - item.base.z,
      ) < radius &&
        Math.max(w.def.size.x, w.def.size.z) < 2 * radius);
    const s = Math.sin(item.yaw),
      c = Math.cos(item.yaw);
    const h = item.base.y + Math.min(1, (extent(b, 1) * f) / 2);
    const clearance = (side: number, max: number) => {
      const face = side > 0 ? b.max[2]! * f : -b.min[2]! * f;
      let worst = max;
      for (const t of [-0.35, 0, 0.35]) {
        const lx = ((b.min[0]! + b.max[0]!) / 2 + t * extent(b, 0)) * f;
        for (let d = 0.02; d <= max; d += 0.05) {
          const lz = side * (face + d);
          const p = vec3(
            item.base.x + lx * c + lz * s,
            h,
            item.base.z - lx * s + lz * c,
          );
          if (wallsAt(p).some((w) => !own(w) && contains(w.box, p, 0))) {
            worst = Math.min(worst, d);
            break;
          }
        }
      }
      return worst;
    };
    const front = clearance(sign, 1);
    const user = userSign(item.model);
    if (user !== sign) {
      // Lada lub recepcja: front do sali, ale obsługa też potrzebuje miejsca.
      const seat = clearance(user, 1);
      if (seat <= T.frontGap)
        add(
          'modelFacingWall',
          'warn',
          item.path,
          item.box.center,
          `${item.model} yaw ${Math.round((item.yaw * 180) / Math.PI)}°: strona obsługi ${seat.toFixed(2)} m od ściany, brak miejsca dla użytkownika.`,
        );
    }
    if (front > T.frontGap) continue;
    const back = clearance(-sign, T.backFree);
    if (back < T.backFree) continue;
    add(
      'modelFacingWall',
      'error',
      item.path,
      item.box.center,
      `${item.model} yaw ${Math.round((item.yaw * 180) / Math.PI)}°: przód ${front.toFixed(2)} m od ściany, tył wolny ≥ ${T.backFree} m.`,
    );
  }
}

function checkSeats(items: Item[], add: Add) {
  const desks = items.filter(
    (i) =>
      R.desk.test(i.model) &&
      !R.deskExclude.test(i.model) &&
      userSign(i.model) !== 0,
  );
  const seats = items.filter(
    (i) =>
      R.seat.test(i.model) &&
      !R.seatExclude.test(i.model) &&
      i.tilt <= T.tiltWarn,
  );
  for (const seat of seats) {
    let best: { desk: Item; gap: number } | undefined;
    for (const desk of desks) {
      if (Math.abs(seat.base.y - desk.base.y) > T.seatLevel) continue;
      const gap = surfaceDistance(desk.box, {
        ...seat.base,
        y: desk.box.center.y,
      });
      if (gap <= T.seatRadius && (!best || gap < best.gap))
        best = { desk, gap };
    }
    if (!best) continue;
    const { desk } = best;
    const s = Math.sin(desk.yaw),
      c = Math.cos(desk.yaw);
    const dx = seat.base.x - desk.box.center.x,
      dz = seat.base.z - desk.box.center.z;
    const lx = dx * c - dz * s,
      lz = dx * s + dz * c;
    if (Math.abs(lx) > desk.box.half[0]! + T.seatSideSlack) continue;
    const user = userSign(desk.model);
    if (lz * user < 0) {
      add(
        'seatWrongSide',
        'error',
        seat.path,
        seat.base,
        `${seat.model} przy ${desk.model} (${desk.path}) stoi po stronie bez użytkownika (lokalne z ${lz.toFixed(2)}).`,
      );
      continue;
    }
    const len = Math.hypot(dx, dz) || 1;
    const facingDesk =
      (Math.sin(seat.yaw) * -dx + Math.cos(seat.yaw) * -dz) / len;
    if (facingDesk < T.seatAwayCos)
      add(
        'seatWrongSide',
        'error',
        seat.path,
        seat.base,
        `${seat.model} obrócone tyłem do ${desk.model} (${desk.path}).`,
      );
  }
}

function checkTilt(items: Item[], add: Add) {
  for (const item of items) {
    if (item.tilt <= T.tiltWarn) continue;
    if (R.tilt.test(item.model) || settings(item.model).tiltAllowed) continue;
    add(
      'tiltedModel',
      item.tilt > T.tiltError ? 'error' : 'warn',
      item.path,
      item.box.center,
      `${item.model}: przechył ${Math.round((item.tilt * 180) / Math.PI)}°.`,
    );
  }
}

function checkStretch(map: QaMapData, items: Item[], add: Add) {
  for (const item of items) {
    if (item.block || settings(item.model).scaleAllowed) continue;
    const longest = Math.max(
      extent(item.bounds, 0),
      extent(item.bounds, 1),
      extent(item.bounds, 2),
    );
    if (longest > T.detailSize) continue;
    if (item.scale > T.maxScale || item.scale < T.minScale)
      add(
        'stretchedModel',
        'warn',
        item.path,
        item.box.center,
        `${item.model}: skala ${item.scale} poza ${T.minScale}–${T.maxScale}.`,
      );
  }
  map.blocks.forEach((def, i) => {
    const size = def.model ? facing.stretchModels[def.model] : undefined;
    if (!size || def.visible === false) return;
    const [ex, ey, ez] = size;
    const turn =
      ex !== ez &&
      def.size.x !== def.size.z &&
      ex > ez !== def.size.x > def.size.z;
    const factors = [
      (turn ? def.size.z : def.size.x) / ex,
      def.size.y / ey,
      (turn ? def.size.x : def.size.z) / ez,
    ];
    const ratio = Math.max(...factors) / Math.min(...factors);
    if (ratio > T.axisRatio)
      add(
        'stretchedModel',
        'warn',
        `blocks[${i}]`,
        def.position,
        `${def.model}: skala osi ${factors.map((n) => n.toFixed(2)).join(' × ')} (stosunek ${ratio.toFixed(2)}).`,
      );
  });
}

interface Opening {
  path: string;
  center: Vec3;
  /** Oś normalna przejścia (grubość ściany). */
  normal: 'x' | 'z';
  width: number;
  depth: number;
  sill: number;
}

function openings(
  map: QaMapData,
  items: Item[],
  walls: Solid[],
  solidsAt: Query,
) {
  const list: Opening[] = [];
  const fromBox = (path: string, def: QaBlock) => {
    const normal = def.size.x < def.size.z ? 'x' : 'z';
    const turned = Math.abs(Math.sin(def.rotation?.y ?? 0)) > 0.7;
    const n: 'x' | 'z' = turned ? (normal === 'x' ? 'z' : 'x') : normal;
    list.push({
      path,
      center: def.position,
      normal: n,
      width: Math.max(def.size.x, def.size.z),
      depth: Math.min(def.size.x, def.size.z),
      sill: def.position.y - def.size.y / 2,
    });
  };
  (map.doors ?? []).forEach((d, i) => fromBox(`doors[${i}]`, d));
  (map.gates ?? []).forEach((g, i) => fromBox(`gates[${i}].block`, g.block));
  for (const item of items) {
    if (!R.door.test(item.model)) continue;
    const along = Math.abs(Math.cos(item.yaw)) > 0.7 ? 'x' : 'z';
    list.push({
      path: item.path,
      center: vec3(item.box.center.x, item.base.y, item.box.center.z),
      normal: along === 'x' ? 'z' : 'x',
      width: Math.max(0.9, extent(item.bounds, 0) * item.scale * 0.6),
      depth: extent(item.bounds, 2) * item.scale,
      sill: item.base.y,
    });
  }
  // Otwory między współliniowymi odcinkami ścian.
  const straight = walls.filter(
    (w) =>
      // Przeszklenia to zwykle balustrady antresol, nie przegrody z drzwiami.
      !/glass/.test(w.def.material ?? '') &&
      !w.def.rotation?.x &&
      !w.def.rotation?.z &&
      Math.abs(Math.sin(2 * (w.def.rotation?.y ?? 0))) < 1e-3 &&
      Math.min(w.box.max.x - w.box.min.x, w.box.max.z - w.box.min.z) <=
        T.wallMaxThickness,
  );
  const long = (b: Box) =>
    Math.max(b.max.x - b.min.x, b.max.z - b.min.z) >= T.wallMinLength;
  for (let i = 0; i < straight.length; i++)
    for (let j = 0; j < i; j++) {
      const a = straight[i]!.box,
        b = straight[j]!.box;
      // Dwa słupki nie tworzą ściany z otworem; ściana i węgarek już tak.
      if (!long(a) && !long(b)) continue;
      const ref = long(a) ? a : b;
      const normal = ref.max.x - ref.min.x < ref.max.z - ref.min.z ? 'x' : 'z';
      const along = normal === 'x' ? 'z' : 'x';
      if (
        [a, b].some(
          (w) =>
            w.max[normal] - w.min[normal] > w.max[along] - w.min[along] + 1e-6,
        )
      )
        continue;
      if (Math.abs(a.center[normal] - b.center[normal]) > 0.1) continue;
      if (Math.abs(a.min.y - b.min.y) > 0.3) continue;
      const [first, second] =
        a.center[along] < b.center[along] ? [a, b] : [b, a];
      const gap = second.min[along] - first.max[along];
      if (gap < T.doorMinWidth || gap > T.doorMaxWidth) continue;
      const sill = Math.max(a.min.y, b.min.y);
      const center = vec3(0, sill, 0);
      center[normal] = (a.center[normal] + b.center[normal]) / 2;
      center[along] = (first.max[along] + second.min[along]) / 2;
      const probe = { ...center, y: sill + 1 };
      if (solidsAt(probe).some((s) => contains(s.box, probe, 0))) continue;
      list.push({
        path: `${straight[j]!.path}|${straight[i]!.path}`,
        center,
        normal,
        width: gap,
        depth: Math.min(
          a.max[normal] - a.min[normal],
          b.max[normal] - b.min[normal],
        ),
        sill,
      });
    }
  const unique: Opening[] = [];
  for (const o of list)
    if (
      !unique.some(
        (u) =>
          Math.hypot(u.center.x - o.center.x, u.center.z - o.center.z) < 0.6 &&
          Math.abs(u.sill - o.sill) < 0.5,
      )
    )
      unique.push(o);
  return unique;
}

function checkStairs(
  map: QaMapData,
  blocks: Solid[],
  items: Item[],
  walls: Solid[],
  solidsAt: Query,
  add: Add,
) {
  const ramps = blocks.filter(
    (b) =>
      b.def.walkable === true &&
      (Math.abs(angle(b.def.rotation?.x ?? 0)) > T.tiltWarn ||
        Math.abs(angle(b.def.rotation?.z ?? 0)) > T.tiltWarn) &&
      // Niski podjazd na podest to nie bieg schodów.
      b.box.max.y - b.box.min.y - b.def.size.y >= T.minRise,
  );
  const flights = items.filter((i) => R.stair.test(i.model));
  for (const o of openings(map, items, walls, solidsAt)) {
    const along = o.normal === 'x' ? 'z' : 'x';
    const reach = o.depth / 2 + T.doorApron;
    const size = vec3(0, T.doorBand + 0.3, 0);
    size[o.normal] = 2 * reach;
    size[along] = Math.max(0.2, o.width - 0.2);
    const zone = orientedBox(
      vec3(o.center.x, o.sill - 0.3 + size.y / 2, o.center.z),
      size,
    );
    const hits = new Set<string>();
    for (const f of flights)
      if (intersects(f.box, zone, -T.stairOverlap))
        hits.add(`${f.model} (${f.path})`);
    for (const r of ramps) {
      if (!intersects(r.box, zone, 0)) continue;
      for (let t = -reach; t <= reach && !hits.has(r.path); t += 0.3)
        for (const u of [-0.4, 0, 0.4]) {
          const p = vec3(o.center.x, o.sill, o.center.z);
          p[o.normal] += t;
          p[along] += u * Math.max(0, o.width - 0.4);
          const y = surfaceY(r.box, p, 0);
          if (
            y !== undefined &&
            y - o.sill > -0.4 &&
            y - o.sill < T.doorBand &&
            Math.abs(y - o.sill) > 0.1
          ) {
            hits.add(r.path);
            break;
          }
        }
    }
    if (hits.size)
      add(
        'stairsInDoorway',
        'error',
        o.path,
        vec3(o.center.x, o.sill, o.center.z),
        `Przejście szer. ${o.width.toFixed(2)} m, w pasie ${T.doorApron} m: ${[...hits].join(', ')}.`,
      );
  }
  // Bieg schodów kończący się ścianą: sonda za oboma końcami rampy na wysokości głowy.
  for (const r of ramps) {
    const slope: 'x' | 'z' =
      Math.abs(angle(r.def.rotation?.z ?? 0)) >
      Math.abs(angle(r.def.rotation?.x ?? 0))
        ? 'x'
        : 'z';
    const axis = r.box.axes[slope === 'x' ? 0 : 2]!;
    const flat = Math.hypot(axis.x, axis.z) || 1;
    const dir = { x: axis.x / flat, z: axis.z / flat };
    const half = r.box.half[slope === 'x' ? 0 : 2]! * flat;
    for (const side of [-1, 1]) {
      const end = {
        x: r.box.center.x + dir.x * side * (half - 0.05),
        z: r.box.center.z + dir.z * side * (half - 0.05),
      };
      const top = surfaceY(r.box, vec3(end.x, 0, end.z), 0.1);
      if (top === undefined) continue;
      const blockers = new Set<string>();
      let blocked = 0;
      for (let d = 0.15; d <= T.landingProbe; d += 0.25) {
        const p = vec3(
          end.x + dir.x * side * d,
          top + 1.4,
          end.z + dir.z * side * d,
        );
        const q = vec3(p.x, top + 0.6, p.z);
        const head = solidsAt(p).find((s) => s !== r && contains(s.box, p, 0));
        const knee = solidsAt(q).find((s) => s !== r && contains(s.box, q, 0));
        if (head && knee) {
          blocked++;
          blockers.add(head.path);
        }
      }
      const other = surfaceY(
        r.box,
        vec3(
          r.box.center.x - dir.x * side * (half - 0.05),
          0,
          r.box.center.z - dir.z * side * (half - 0.05),
        ),
        0.1,
      );
      // Dolny koniec przy ścianie zwykle ma zejście w bok; liczy się górny.
      const upper = other === undefined || other < top;
      if (upper && blocked >= 2)
        add(
          'stairsInDoorway',
          'error',
          r.path,
          vec3(end.x, top, end.z),
          `Bieg kończy się ścianą: za górnym końcem ${[...blockers].join(', ')} w ${T.landingProbe} m na wysokości głowy.`,
        );
    }
  }
}

function checkDressing(
  map: QaMapData,
  blocks: Solid[],
  items: Item[],
  add: Add,
) {
  const floors = blocks.filter(
    (b) =>
      !b.def.ceiling &&
      !b.def.model &&
      b.box.axes[1]!.y > 0.999 &&
      (b.def.walkable === true ||
        (b.def.walkable !== false &&
          b.def.size.y <= Math.max(b.def.size.x, b.def.size.z) &&
          Math.abs(b.box.max.y - map.playerSpawn.y) < 0.2)) &&
      Math.min(b.def.size.x, b.def.size.z) >= 1,
  );
  if (!floors.length) return;
  const floorsAt = grid(floors, T.cell);
  const visible = blocks.filter((b) => b.def.visible !== false);
  const walls = visible.filter(
    (b) => !b.def.ceiling && b.def.size.y >= T.wallHeight,
  );
  const visibleAt = grid(visible, T.cell);
  const inside = (p: Vec3) => visibleAt(p).some((b) => contains(b.box, p, 0));
  const props = blocks.filter(
    (b) =>
      b.def.visible !== false &&
      !b.def.model &&
      b.def.walkable !== true &&
      !b.def.ceiling &&
      b.def.size.y >= T.propMinHeight &&
      b.def.size.y <= T.propMaxHeight &&
      Math.max(b.def.size.x, b.def.size.z) <= T.propMaxSize &&
      Math.min(b.def.size.x, b.def.size.z) >= 0.25 &&
      // Cokoły, pilastry i parapety przy ścianie to detal architektury.
      !walls.some((w) => w !== b && intersects(w.box, b.box, 0.05)),
  );
  const dressing = items.filter(
    (i) => !['wall', 'wall_segment', 'pillar', 'cover_low'].includes(i.model),
  );
  const step = T.floorSample;
  const x0 = Math.floor(Math.min(...floors.map((f) => f.box.min.x)) / T.cell);
  const x1 = Math.ceil(Math.max(...floors.map((f) => f.box.max.x)) / T.cell);
  const z0 = Math.floor(Math.min(...floors.map((f) => f.box.min.z)) / T.cell);
  const z1 = Math.ceil(Math.max(...floors.map((f) => f.box.max.z)) / T.cell);
  /** Puste komórki: klucz „i,j,y” → powierzchnia i zadaszenie. */
  const bare = new Map<
    string,
    { i: number; j: number; y: number; area: number; roofed: boolean }
  >();
  for (let i = x0; i < x1; i++)
    for (let j = z0; j < z1; j++) {
      const cx = i * T.cell,
        cz = j * T.cell;
      const levels = new Map<number, { area: number; roof: number }>();
      for (let x = cx + step / 2; x < cx + T.cell; x += step)
        for (let z = cz + step / 2; z < cz + T.cell; z += step) {
          const tops = new Set<number>();
          for (const f of floorsAt({ x, z })) {
            const y = surfaceY(f.box, vec3(x, 0, z), 0);
            if (y !== undefined) tops.add(Math.round(y * 4) / 4);
          }
          for (const y of tops) {
            // Podłoga zajęta bryłą (np. pod podestem) nie jest wolną powierzchnią.
            if (inside(vec3(x, y + 1, z))) continue;
            const level = levels.get(y) ?? { area: 0, roof: 0 };
            level.area += step * step;
            for (let h = y + T.ceilingMin; h <= y + T.ceilingMax; h += 0.5)
              if (inside(vec3(x, h, z))) {
                level.roof += step * step;
                break;
              }
            levels.set(y, level);
          }
        }
      for (const [y, { area, roof }] of levels) {
        if (area < T.bareArea) continue;
        const overlaps = (box: Box, top: number) =>
          box.max.x > cx &&
          box.min.x < cx + T.cell &&
          box.max.z > cz &&
          box.min.z < cz + T.cell &&
          box.min.y >= y - 0.3 &&
          box.min.y <= top;
        const cellProps = props.filter((b) => overlaps(b.box, y + 0.3));
        const cellItems = dressing.filter((it) =>
          overlaps(it.box, y + T.ceilingMin),
        );
        const center = vec3(cx + T.cell / 2, y, cz + T.cell / 2);
        if (
          cellProps.length >= T.placeholderBlocks &&
          cellItems.length < cellProps.length
        )
          add(
            'placeholderDressing',
            'error',
            cellProps[0]!.path,
            center,
            `Obszar ${T.cell}×${T.cell} m na y ${y}: ${cellProps.length} gołych brył (${cellProps
              .slice(0, 4)
              .map((b) => b.path)
              .join(', ')}), ${cellItems.length} modeli.`,
          );
        if (cellItems.length + cellProps.length < T.bareItems)
          bare.set(`${i},${j},${y}`, {
            i,
            j,
            y,
            area,
            roofed: roof >= area / 2,
          });
      }
    }
  // Sąsiednie puste komórki na tym samym poziomie = jedno zgłoszenie.
  const seen = new Set<string>();
  for (const [key, start] of bare) {
    if (seen.has(key)) continue;
    seen.add(key);
    const group = [start];
    for (let k = 0; k < group.length; k++) {
      const c = group[k]!;
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const next = `${c.i + di},${c.j + dj},${c.y}`;
        const cell = bare.get(next);
        if (cell && !seen.has(next)) {
          seen.add(next);
          group.push(cell);
        }
      }
    }
    const area = group.reduce((s, c) => s + c.area, 0);
    const roofed = group.filter((c) => c.roofed).length;
    const center = vec3(
      (group.reduce((s, c) => s + c.i, 0) / group.length + 0.5) * T.cell,
      start.y,
      (group.reduce((s, c) => s + c.j, 0) / group.length + 0.5) * T.cell,
    );
    add(
      'bareRoom',
      roofed * 2 >= group.length ? 'warn' : 'info',
      `cell(${start.i * T.cell},${start.j * T.cell})`,
      center,
      `${group.length} komór. ${T.cell}×${T.cell} m (${area} m² podłogi na y ${start.y}${roofed ? `, ${roofed} pod dachem` : ''}) z mniej niż ${T.bareItems} modelami każda.`,
    );
  }
}

function checkRepeats(items: Item[], add: Add) {
  const candidates = items.filter(
    (i) =>
      !R.repeat.test(i.model) &&
      !settings(i.model).repeatAllowed &&
      !['wall', 'wall_segment', 'pillar', 'cover_low'].includes(i.model),
  );
  const byModel = new Map<string, Item[]>();
  for (const i of candidates) {
    const list = byModel.get(i.model) ?? [];
    list.push(i);
    byModel.set(i.model, list);
  }
  for (const [model, list] of byModel) {
    if (list.length < T.repeatCount) continue;
    const marked = new Set<Item>();
    for (const item of list) {
      const group = list.filter(
        (o) =>
          Math.abs(angle(o.yaw - item.yaw)) <= T.repeatYaw &&
          Math.abs(o.base.y - item.base.y) < 0.5 &&
          Math.hypot(o.base.x - item.base.x, o.base.z - item.base.z) <=
            T.repeatRadius,
      );
      if (group.length < T.repeatCount) continue;
      // Odchyłka od prostej: mniejsza oś główna rozrzutu XZ.
      const mx = group.reduce((s, o) => s + o.base.x, 0) / group.length,
        mz = group.reduce((s, o) => s + o.base.z, 0) / group.length;
      let sxx = 0,
        szz = 0,
        sxz = 0;
      for (const o of group) {
        sxx += (o.base.x - mx) ** 2;
        szz += (o.base.z - mz) ** 2;
        sxz += (o.base.x - mx) * (o.base.z - mz);
      }
      const tr = (sxx + szz) / group.length,
        det = (sxx * szz - sxz * sxz) / group.length ** 2;
      const minor = Math.sqrt(
        Math.max(0, tr / 2 - Math.sqrt(Math.max(0, (tr * tr) / 4 - det))),
      );
      if (minor > T.repeatLine) continue;
      group.forEach((o) => marked.add(o));
    }
    // Jedno zgłoszenie na spójną grupę.
    const seen = new Set<Item>();
    for (const start of marked) {
      if (seen.has(start)) continue;
      const cluster = [start];
      seen.add(start);
      for (let k = 0; k < cluster.length; k++)
        for (const o of marked)
          if (
            !seen.has(o) &&
            Math.hypot(
              o.base.x - cluster[k]!.base.x,
              o.base.z - cluster[k]!.base.z,
            ) <= T.repeatRadius
          ) {
            seen.add(o);
            cluster.push(o);
          }
      const c = vec3(
        cluster.reduce((s, o) => s + o.base.x, 0) / cluster.length,
        cluster[0]!.base.y,
        cluster.reduce((s, o) => s + o.base.z, 0) / cluster.length,
      );
      add(
        'repeatedModel',
        'warn',
        cluster[0]!.path,
        c,
        `${model} ×${cluster.length} w linii, ta sama orientacja (${cluster
          .slice(0, 6)
          .map((o) => o.path)
          .join(', ')}).`,
      );
    }
  }
}

export { fmt as formatQaPosition };

type Point = { x: number; z: number };

/** Rzut obwiedni na XZ (wypukły czworokąt CCW); przechylone bryły jako AABB. */
function footprint(box: Box): Point[] {
  const ax = box.axes[0]!,
    az = box.axes[2]!;
  if (Math.abs(box.axes[1]!.y) < 0.95)
    return [
      { x: box.min.x, z: box.min.z },
      { x: box.max.x, z: box.min.z },
      { x: box.max.x, z: box.max.z },
      { x: box.min.x, z: box.max.z },
    ];
  const [hx, , hz] = box.half;
  const corner = (sx: number, sz: number) => ({
    x: box.center.x + ax.x * hx! * sx + az.x * hz! * sz,
    z: box.center.z + ax.z * hx! * sx + az.z * hz! * sz,
  });
  const poly = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  return signedArea(poly) < 0 ? poly.reverse() : poly;
}
function signedArea(poly: readonly Point[]) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!,
      q = poly[(i + 1) % poly.length]!;
    a += p.x * q.z - q.x * p.z;
  }
  return a / 2;
}
/** Część wspólna dwóch wypukłych wielokątów CCW (Sutherland–Hodgman). */
function clip(subject: readonly Point[], clipper: readonly Point[]): Point[] {
  let out = [...subject];
  for (let i = 0; i < clipper.length && out.length; i++) {
    const a = clipper[i]!,
      b = clipper[(i + 1) % clipper.length]!;
    const side = (p: Point) =>
      (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j]!,
        q = input[(j + 1) % input.length]!;
      const sp = side(p),
        sq = side(q);
      if (sp >= 0) out.push(p);
      if (sp >= 0 !== sq >= 0) {
        const t = sp / (sp - sq);
        out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
      }
    }
  }
  return out;
}
const spanAlong = (poly: readonly Point[], u: Point) => {
  const d = poly.map((p) => p.x * u.x + p.z * u.z);
  return Math.max(...d) - Math.min(...d);
};
const height = (b: Box) => b.max.y - b.min.y;
/** Fragment `*` pasuje do każdego modelu. */
const part = (model: string, fragment: string) =>
  fragment === '*' || model.includes(fragment);
const pairAllowed = (a: string, b: string) =>
  facing.overlapAllowedPairs.some(
    ([x, y]) => (part(a, x) && part(b, y)) || (part(a, y) && part(b, x)),
  );

function checkOverlap(items: Item[], add: Add) {
  const solid = items.filter(
    (i) =>
      !i.path.startsWith('lights[') &&
      height(i.box) >= T.overlapFlat &&
      height(i.box) <= T.overlapMaxHeight &&
      Math.max(extent(i.bounds, 0), extent(i.bounds, 2)) * i.scale <=
        T.overlapMaxSize &&
      !R.carrier.test(i.model),
  );
  const at = grid(solid);
  const volume = (i: Item) => {
    const a = Math.abs(signedArea(footprint(i.box)));
    return a * height(i.box);
  };
  const seen = new Set<string>();
  for (const a of solid)
    for (const b of at({ x: a.box.center.x, z: a.box.center.z }).concat(
      at({ x: a.box.min.x, z: a.box.min.z }),
      at({ x: a.box.max.x, z: a.box.max.z }),
      at({ x: a.box.min.x, z: a.box.max.z }),
      at({ x: a.box.max.x, z: a.box.min.z }),
    )) {
      if (a === b) continue;
      const key = a.path < b.path ? a.path + b.path : b.path + a.path;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!intersects(a.box, b.box, 0) || pairAllowed(a.model, b.model))
        continue;
      const shared =
        Math.min(a.box.max.y, b.box.max.y) - Math.max(a.box.min.y, b.box.min.y);
      if (shared <= T.overlapRest) continue;
      const [small, big] = volume(a) <= volume(b) ? [a, b] : [b, a];
      // Przedmiot postawiony na drugim modelu.
      if (Math.abs(small.box.min.y - big.box.max.y) <= T.overlapRest) continue;
      const common = clip(footprint(small.box), footprint(big.box));
      if (common.length < 3) continue;
      const area = Math.abs(signedArea(common));
      const fraction = (area * shared) / Math.max(1e-6, volume(small));
      const ux = { x: small.box.axes[0]!.x, z: small.box.axes[0]!.z };
      const uz = { x: small.box.axes[2]!.x, z: small.box.axes[2]!.z };
      const sx = spanAlong(common, ux),
        sz = spanAlong(common, uz);
      const deep =
        sx > T.overlapDepth &&
        sz > T.overlapDepth &&
        fraction > T.overlapMinFraction;
      const large =
        fraction > T.overlapFraction && Math.min(sx, sz) > T.overlapMinSpan;
      if (large || deep)
        add(
          'modelOverlap',
          'error',
          small.path,
          small.box.center,
          `${small.model} w ${big.model} (${big.path}): część wspólna ${Math.round(100 * fraction)}% mniejszego, ${spanAlong(common, ux).toFixed(2)} × ${spanAlong(common, uz).toFixed(2)} m.`,
        );
    }
}

function checkPassages(
  map: QaMapData,
  blocks: Solid[],
  items: Item[],
  walls: Solid[],
  solidsAt: Query,
  add: Add,
) {
  const obstacles: {
    path: string;
    model: string;
    box: Box;
    block: boolean;
  }[] = [
    ...items
      .filter(
        (i) =>
          !i.path.startsWith('lights[') &&
          !R.door.test(i.model) &&
          !R.stair.test(i.model) &&
          !R.passageIgnore.test(i.model) &&
          Math.max(extent(i.bounds, 0), extent(i.bounds, 2)) * i.scale <=
            T.propMaxSize &&
          (i.block !== undefined || height(i.box) >= T.passageLowDecor),
      )
      .map((i) => ({
        path: i.path,
        model: i.model,
        box: i.box,
        block: false,
      })),
    // Kolizyjne bryły-meble bez modelu: niższe od ściany i nie większe niż rekwizyt.
    ...blocks
      .filter(
        (b) =>
          !b.def.model &&
          b.def.visible !== false &&
          b.def.walkable !== true &&
          !b.def.ceiling &&
          b.def.size.y < T.wallHeight &&
          Math.max(b.def.size.x, b.def.size.z) <= T.propMaxSize,
      )
      .map((b) => ({
        path: b.path,
        model: b.def.material ?? 'blok',
        box: b.box,
        block: true,
      })),
  ];
  const at = grid(obstacles);
  const floors = blocks.filter((b) => b.def.walkable === true);
  const floorsAt = grid(floors);
  const thin = (b: Box) => {
    const poly = footprint(b);
    const u = { x: b.axes[0]!.x, z: b.axes[0]!.z },
      v = { x: b.axes[2]!.x, z: b.axes[2]!.z };
    return Math.min(spanAlong(poly, u), spanAlong(poly, v)) < T.passageThin;
  };
  for (const o of openings(map, items, walls, solidsAt)) {
    const along: 'x' | 'z' = o.normal === 'x' ? 'z' : 'x';
    // Okno, nisza lub szczelina nad posadzką to nie przejście.
    const floorAt = (n: number) => {
      const p = vec3(o.center.x, o.sill, o.center.z);
      p[o.normal] += n;
      return floorsAt(p).some((f) => {
        const y = surfaceY(f.box, p, 0);
        return y !== undefined && Math.abs(y - o.sill) <= T.passageFloor;
      });
    };
    if (![0, -o.depth / 2 - 0.3, o.depth / 2 + 0.3].some(floorAt)) continue;
    const reach = o.depth / 2 + T.passageApron;
    const lo = o.sill + T.passageLow,
      hi = o.sill + T.passageHead;
    const half = o.width / 2;
    const corner = (n: number, a: number): Point => {
      const p = { x: o.center.x, z: o.center.z };
      p[o.normal] += n;
      p[along] += a;
      return p;
    };
    const zone = [
      corner(-reach, -half),
      corner(reach, -half),
      corner(reach, half),
      corner(-reach, half),
    ];
    if (signedArea(zone) < 0) zone.reverse();
    const own = new Set(o.path.split('|'));
    const blocked: [number, number, string, number][] = [];
    const seen = new Set<string>();
    let parapet = false;
    for (const p of [corner(-reach, 0), corner(reach, 0), corner(0, -half), corner(0, half), corner(0, 0)])
      for (const ob of at(p)) {
        if (seen.has(ob.path) || own.has(ob.path)) continue;
        seen.add(ob.path);
        if (height(ob.box) < T.passageLow || thin(ob.box)) continue;
        if (ob.box.max.y <= lo || ob.box.min.y >= hi) continue;
        if (ob.box.min.y >= o.sill + T.passageMounted) continue;
        // Murek w płaszczyźnie ściany: to okno podawcze albo balustrada, nie przejście.
        if (
          ob.block &&
          Math.abs(ob.box.center[o.normal] - o.center[o.normal]) <
            o.depth / 2 + 0.05 &&
          ob.box.max[along] - ob.box.min[along] >= o.width - 0.1
        )
          parapet = true;
        const common = clip(footprint(ob.box), zone);
        if (common.length < 3 || Math.abs(signedArea(common)) < 0.01) continue;
        const d = common.map((q) => q[along] - o.center[along]);
        const from = Math.max(-half, Math.min(...d)),
          to = Math.min(half, Math.max(...d));
        if (to - from > 0.02) blocked.push([from, to, ob.path, to - from]);
      }
    if (!blocked.length || parapet) continue;
    blocked.sort((a, b) => a[0] - b[0]);
    let free = 0,
      cursor = -half;
    for (const [from, to] of blocked) {
      free = Math.max(free, from - cursor);
      cursor = Math.max(cursor, to);
    }
    free = Math.max(free, half - cursor);
    if (free >= T.passageMin && free >= o.width - T.passageSlack) continue;
    const worst = blocked.reduce((m, b) => (b[3] > m[3] ? b : m));
    add(
      'modelInPassage',
      'error',
      worst[2],
      vec3(o.center.x, o.sill, o.center.z),
      `Przejście ${o.path} szer. ${o.width.toFixed(2)} m, wolne ${free.toFixed(2)} m: ${blocked.map((b) => b[2]).join(', ')}.`,
    );
  }
}
