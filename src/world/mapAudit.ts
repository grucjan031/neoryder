import { distance, vec3, type Vec3 } from '../core/math';
import { qaRules } from './mapQa';
import measured from '../data/render/mapModelBounds.json';
import arenaMaterials from '../data/render/arenaMaterials.json';
import overpass from '../data/render/overpassMaterials.json';
import port from '../data/render/portMaterials.json';
import rail from '../data/render/portRailMaterials.json';
import white from '../data/themes/white.json';
import street from '../data/themes/neonStreet.json';
import hideout from '../data/themes/hideout.json';
import {
  contains,
  intersects,
  inBlock,
  modelPoint,
  orientedBox,
  surfaceY,
  surfaceDistance,
  type Box,
} from './mapAuditGeometry';

// Metry świata. Montaż ścienny często zostawia szczelinę na ramę lub okap.
import {
  thresholds as T,
  exceptions,
  geometricConfidence,
  canonicalRule,
  ruleWeight,
  statisticalRules,
  rules,
  WALL_FIXTURES,
  PASSAGE_FIXTURES,
  CEILING_FIXTURES,
  type Rule,
} from './mapAuditRules';
import {
  inspectLayout,
  type LayoutData,
  type ModelCosts,
} from './mapAuditLayout';
const CONTACT = T.contact;
const ANCHOR = T.anchor;
// Odsunięcia instalacji na elewacjach z _runKit.face() sięgają 0,6 m.
const WALL_MOUNT = T.wallMount;
const EDGE = T.edge;
const LARGE_HEIGHT = T.largeHeight;
const LARGE_BASE = T.largeBase;
const PENETRATION = T.penetration;
const DUPLICATE = T.duplicate;
const OUTER_WALL_MARGIN = T.outerWallMargin;
const MIN_SATURATION = T.minSaturation;
const MIN_VALUE = T.minValue;
const HUE_DISTANCE = T.hueDistance;
const RESERVED = [
  { hue: 358.4, name: 'czerwień' },
  { hue: 186.1, name: 'cyan' },
  { hue: 311.6, name: 'magenta' },
];

interface Placed {
  role?: string;
  position: Vec3;
  color?: string;
  tint?: string;
  emissive?: string;
}
interface Block extends Placed {
  noOutline?: boolean;
  polygonOffset?: boolean;
  layer?: string;
  size: Vec3;
  material?: string;
  model?: string;
  rotation?: Vec3;
  walkable?: boolean;
  modelYaw?: number;
  visible?: boolean;
  reason?: string;
  edge?: string;
  underpass?: boolean;
}
interface Decor extends Placed {
  model: string;
  yaw?: number;
  scale?: number;
}
interface Panel extends Placed {
  text?: string;
  texture?: string;
  size: { w: number; h: number };
  yaw: number;
  kind?: string;
}
export interface AuditMapData extends LayoutData {
  id?: string;
  theme?: string;
  playerSpawn: Vec3;
  blocks: readonly Block[];
  lights?: readonly (Placed & {
    model?: string;
    intensity?: number;
    range?: number;
    yaw?: number;
    scale?: number;
  })[];
  decor?: readonly Decor[];
  signs?: readonly Panel[];
  decals?: readonly Panel[];
  panels?: readonly Panel[];
  neonTexts?: readonly Panel[];
  props?: readonly { kind: string; position?: Vec3 }[];
  stations?: readonly {
    focus?: { position: Vec3; size: Vec3 };
    sign?: Panel;
    position?: { x: number; z: number; y?: number };
  }[];
  gates?: readonly { block: Block }[];
  doors?: readonly Block[];
  arena?: LayoutData['navigation'] & { water?: { color: string; y: number } };
}

export interface AuditFinding {
  mapId: string;
  reproduce: {
    url: string;
    console: string;
    view: 'clear' | 'blind';
    target?: Vec3;
  };
  budgetConsole?: string;
  player: Vec3;
  rule: Rule;
  severity: 'error' | 'warn' | 'info';
  score: number;
  count: number;
  path: string;
  message: string;
  position: Vec3;
}
interface Model {
  min: readonly number[];
  max: readonly number[];
  ends?: readonly number[][];
  materials: readonly string[];
}
const models: Readonly<Record<string, Model>> = measured;
const themes: Record<string, Record<string, string | number>> = {
  white: white.render,
  neonStreet: street.render,
  hideout: hideout.render,
};
const surfaces: Record<
  string,
  { texture: string; tint?: string; themeTint?: string; flat?: boolean }
> = { ...port, ...arenaMaterials, ...rail, ...overpass };
const slots: Record<string, string> = {
  player_cyan: 'player',
  power_magenta: 'power',
  enemy_glow: 'enemyGlow',
};
function reservedColor(hex: string) {
  if (!/^#[\da-f]{6}$/i.test(hex)) return;
  const [r, g, b] = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  ) as [number, number, number];
  const max = Math.max(r, g, b),
    delta = max - Math.min(r, g, b);
  if (max < MIN_VALUE || delta / max < MIN_SATURATION) return;
  const hue =
    (360 +
      60 *
        (max === r
          ? (g - b) / delta
          : max === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4)) %
    360;
  return RESERVED.find(
    ({ hue: h }) =>
      Math.min(Math.abs(h - hue), 360 - Math.abs(h - hue)) <= HUE_DISTANCE,
  )?.name;
}

function decorBox(def: Decor, model: Model): Box {
  const factor = def.scale ?? 1,
    yaw = def.yaw ?? 0;
  const size = model.max.map((max, i) => (max - model.min[i]!) * factor);
  const center = modelPoint(
    def.position,
    yaw,
    factor,
    model.max.map((max, i) => (max + model.min[i]!) / 2),
  );
  return orientedBox(
    center,
    vec3(size[0]!, size[1]!, size[2]!),
    vec3(0, yaw, 0),
  );
}

function ceilingContact(fixture: Box, support: Box): boolean {
  return (
    Math.abs(fixture.max.y - support.min.y) <= CONTACT &&
    intersects(fixture, support, CONTACT)
  );
}

/** Element znika po tej samej misji, po której pojawia się drugi: nigdy nie stoją razem. */
const replaces = (a: object, b: object): boolean => {
  const { until } = a as { until?: string };
  return until !== undefined && until === (b as { after?: string }).after;
};

export function auditMap(
  map: AuditMapData,
  opts: { mapId?: string; full?: boolean; costs?: ModelCosts } = {},
): AuditFinding[] {
  const mapId = opts.mapId ?? map.id ?? 'arena';
  const findings: AuditFinding[] = [];
  for (const entry of map.auditIgnore ?? [])
    if (
      (!Object.hasOwn(rules, entry.rule) &&
        !Object.hasOwn(qaRules, entry.rule)) ||
      !entry.reason?.trim() ||
      !entry.path?.trim()
    )
      throw new Error(
        `${mapId}: wyjątek wymaga znanej reguły, ścieżki i powodu`,
      );
  const clustered = new Map<string, AuditFinding[]>();
  const add = (
    rule: Rule,
    severity: AuditFinding['severity'],
    path: string,
    message: string,
    position: Vec3,
    confidence = severity === 'error' ? 1 : 0.8,
  ) => {
    const key = rule + ' ' + path + ' ' + severity;
    const group = clustered.get(key) ?? [];
    const score = Math.round(ruleWeight(rule) * confidence);
    const existing = group.find(
      (f) => distance(f.position, position) <= T.mergeRadius,
    );
    if (existing) {
      existing.count++;
      if (score <= existing.score) return;
    }
    const player = { ...map.playerSpawn };
    const result: AuditFinding = {
      player,
      count: 1,
      score,
      reproduce: {
        url: '?scene=map-walk&map=' + encodeURIComponent(mapId),
        console: '',
        view: 'blind',
      },
      mapId,
      rule,
      severity,
      path,
      message,
      position,
    };
    if (existing) Object.assign(existing, result, { count: existing.count });
    else {
      group.push(result);
      clustered.set(key, group);
      findings.push(result);
    }
  };
  const palette: Record<string, string | number> =
    themes[map.theme ?? 'white'] ?? white.render;
  function color(
    value: string | undefined,
    path: string,
    position: Vec3,
    source = '',
  ) {
    if (!value) return;
    const reserved = reservedColor(value);
    const owner = path.match(/^(\w+)\[(\d+)\]/);
    const group = owner && map[owner[1] as keyof AuditMapData];
    const role =
      Array.isArray(group) && owner ? group[Number(owner[2])]?.role : '';
    if (
      reserved &&
      !(
        (reserved === 'czerwień' && ['enemy', 'orbis'].includes(role)) ||
        (reserved === 'cyan' && role === 'player') ||
        (reserved === 'magenta' && role === 'resonance')
      )
    )
      add(
        'forbiddenColor',
        'error',
        path,
        `${source}${value} wpada w pasmo „${reserved}”.`,
        position,
      );
  }
  function material(key: string, path: string, position: Vec3) {
    if (key.startsWith('#')) return color(key, path, position);
    const cfg = surfaces[key];
    const resolved = cfg?.themeTint
      ? palette[cfg.themeTint]
      : cfg?.tint &&
          (cfg.flat ||
            Number(palette.citySurfaceDetail) > 0 ||
            [
              'turbine_hall_floor',
              'power_quay_floor',
              'overpass_street',
              'overpass_forecourt',
            ].includes(key))
        ? cfg.tint
        : palette[slots[key] ?? key];
    if (typeof resolved === 'string')
      color(resolved, path, position, key + ' ');
  }
  function colors(def: Placed, path: string) {
    for (const key of ['color', 'tint', 'emissive'] as const)
      color(def[key], path + '.' + key, def.position);
  }
  const makeBlock = (def: Block, path: string) => ({
    def,
    path,
    box: orientedBox(def.position, def.size, def.rotation),
  });
  const blocks = map.blocks.map((b, i) => makeBlock(b, `blocks[${i}]`));
  const fixed = [
    ...blocks,
    ...(map.doors ?? []).map((b, i) => makeBlock(b, `doors[${i}]`)),
    ...(map.gates ?? []).map((g, i) => makeBlock(g.block, `gates[${i}].block`)),
  ];
  const floorCandidates = blocks.filter(
    ({ def, box }) =>
      def.walkable === true ||
      (def.walkable !== false &&
        !def.model &&
        def.material !== 'facade' &&
        Math.abs(box.max.y - map.playerSpawn.y) < CONTACT &&
        def.size.y <= Math.max(def.size.x, def.size.z)),
  );
  // Osobne płaty tła też bywają oznaczone walkable. Do granic zaliczamy płaty
  // połączone w rzucie XZ z podłogą spawnu (również przez rampę lub pomost).
  const floors = floorCandidates.filter(
    ({ box }) =>
      Math.abs(
        (surfaceY(box, map.playerSpawn, EDGE) ?? Infinity) - map.playerSpawn.y,
      ) <= CONTACT,
  );
  const connected = new Set(floors);
  for (const floor of floors) {
    const a = floor.box;
    for (const candidate of floorCandidates) {
      if (connected.has(candidate)) continue;
      const b = candidate.box;
      if (
        a.min.x > b.max.x + EDGE ||
        b.min.x > a.max.x + EDGE ||
        a.min.z > b.max.z + EDGE ||
        b.min.z > a.max.z + EDGE
      )
        continue;
      connected.add(candidate);
      floors.push(candidate);
    }
  }
  const aboveFloor = (p: Vec3) =>
    floors.some(
      ({ box }) => (surfaceY(box, p, EDGE) ?? Infinity) <= p.y + CONTACT,
    );
  const explicitSurfaces = blocks.some((b) => b.def.walkable === true);
  const outerWalls = blocks.filter(
    ({ def }) => def.model === 'wall' && def.size.y >= 2,
  );
  function behindWall(p: Vec3) {
    return outerWalls.some(({ def, box }) => {
      const axis = def.size.x < def.size.z ? 'x' : 'z';
      const along = axis === 'x' ? 'z' : 'x';
      const side = Math.sign(def.position[axis] - map.playerSpawn[axis]);
      if (
        (p[axis] - def.position[axis]) * side <= def.size[axis] / 2 ||
        Math.abs(p[along] - def.position[along]) > def.size[along] / 2
      )
        return false;
      // Tylko ściana przy zewnętrznej krawędzi podłogi. Przegroda wewnętrzna ma podłogę dalej.
      const edge = side > 0 ? box.max[axis] : box.min[axis];
      return !floors.some(
        (f) =>
          p[along] >= f.box.min[along] &&
          p[along] <= f.box.max[along] &&
          (side > 0 ? f.box.max[axis] - edge : edge - f.box.min[axis]) >
            OUTER_WALL_MARGIN,
      );
    });
  }
  const placed = [
    ...(map.decor ?? []).map((def, i) => ({ def, path: `decor[${i}]` })),
    ...(map.lights ?? []).flatMap((def, i) =>
      def.model
        ? [{ def: { ...def, model: def.model }, path: `lights[${i}]` }]
        : [],
    ),
  ].map(({ def, path }) => {
    const bounds = opts.costs?.[def.model]?.bounds;
    const model: Model | undefined =
      models[def.model] ?? (bounds ? { ...bounds, materials: [] } : undefined);
    if (!model)
      throw new Error(
        `${mapId} ${path}: brak pomiaru GLB ${def.model}. Uruchom tools/levels/mapModelBounds.mjs.`,
      );
    return {
      def,
      path,
      model,
      mounted: WALL_FIXTURES.has(def.model) || CEILING_FIXTURES.has(def.model),
      box: decorBox(def, model),
    };
  });
  const supports = [...fixed.filter((b) => b.def.visible !== false), ...placed];
  // Dwie dekoracje wiszące obok siebie nie tworzą konstrukcji. Propaguj styk od bloków.
  const anchored = new Set(
    fixed.filter((b) => b.def.visible !== false).map((b) => b.box),
  );
  let previousSize: number;
  do {
    previousSize = anchored.size;
    for (const item of placed) {
      if (item.model.ends || anchored.has(item.box)) continue;
      const margin = WALL_FIXTURES.has(item.def.model) ? WALL_MOUNT : CONTACT;
      if (
        supports.some(
          (s) =>
            anchored.has(s.box) &&
            (CEILING_FIXTURES.has(item.def.model)
              ? ceilingContact(item.box, s.box)
              : intersects(item.box, s.box, margin)),
        )
      )
        anchored.add(item.box);
    }
  } while (anchored.size !== previousSize);
  const anchors = supports.filter((s) => anchored.has(s.box));
  const attachedCableEnds = placed.flatMap((item) => {
    const ends =
      item.model.ends?.map((q) =>
        modelPoint(
          item.def.position,
          item.def.yaw ?? 0,
          item.def.scale ?? 1,
          q,
        ),
      ) ?? [];
    return ends.some((end) => fixed.some((b) => contains(b.box, end, ANCHOR)))
      ? ends.map((end) => ({ item, end }))
      : [];
  });
  const offFloor = (p: Vec3) => !aboveFloor(p) || behindWall(p);
  function outside(path: string, p: Vec3, attached: boolean) {
    if (floors.length && offFloor(p) && !attached)
      add(
        'outOfBounds',
        'warn',
        path,
        'Poza obrysem grywalnej podłogi, bez kontaktu z zabudową.',
        p,
      );
  }
  const floorBoxes = new Set(floorCandidates.map((f) => f.box));
  const duplicateBlocks = new Map<string, string>();
  for (const entry of fixed) {
    const { def, path, box } = entry;
    colors(def, path);
    if (def.visible === false) continue;
    if (def.model && models[def.model]) {
      for (const name of models[def.model]!.materials)
        material(name.replace(/^mat_/, ''), path + '.model', def.position);
    } else
      material(
        def.material ??
          (def.model?.startsWith('crate') ? 'interactive' : 'world'),
        path + (def.material ? '.material' : ''),
        def.position,
      );
    const key = JSON.stringify([
      def.position.x,
      def.position.y,
      def.position.z,
      def.size.x,
      def.size.y,
      def.size.z,
      def.rotation?.x ?? 0,
      def.rotation?.y ?? 0,
      def.rotation?.z ?? 0,
    ]);
    const previous = duplicateBlocks.get(key);
    if (previous)
      add(
        'overlap',
        'error',
        path,
        `Identyczna bryła jak ${previous}.`,
        def.position,
      );
    duplicateBlocks.set(key, path);
    if (
      def.model !== 'wall' &&
      def.material !== 'facade' &&
      !connected.has(entry) &&
      offFloor(def.position)
    )
      outside(
        path,
        def.position,
        fixed.some((b) => b !== entry && intersects(box, b.box, CONTACT)),
      );
  }
  for (const [i, p] of (map.props ?? []).entries()) {
    if (!p.position) continue; // focus w kryjówce jest strefą interakcji.
    const at = p.position;
    const twin = blocks.find(
      (b) => b.def.model === p.kind && distance(at, b.def.position) < DUPLICATE,
    );
    if (twin)
      add(
        'overlap',
        'warn',
        `props[${i}]`,
        `Wpis ${p.kind} powtarza ${twin.path}. Fizykę tworzy blok.`,
        at,
      );
    outside(
      `props[${i}]`,
      at,
      fixed.some((b) => contains(b.box, at, CONTACT)),
    );
  }
  for (const [i, item] of placed.entries()) {
    const { def, model, path, box } = item;
    const p = def.position;
    colors(def, path);
    for (const name of model.materials)
      material(name.replace(/^mat_/, ''), path + '.model', p);
    const wallFixture = WALL_FIXTURES.has(def.model);
    const neighbors = supports.filter(
      (s) =>
        s !== item &&
        anchored.has(s.box) &&
        intersects(box, s.box, wallFixture ? WALL_MOUNT : ANCHOR),
    );
    const feet = { ...box.center, y: box.min.y };
    const ground = fixed.find(
      ({ box: b }) =>
        Math.abs((surfaceY(b, feet, CONTACT) ?? Infinity) - feet.y) <= CONTACT,
    );
    const proxy = fixed.some(
      (b) => b.def.visible === false && intersects(box, b.box, CONTACT),
    );
    if (model.ends) {
      const missing = model.ends
        .map((end) => modelPoint(p, def.yaw ?? 0, def.scale ?? 1, end))
        .filter(
          (end) =>
            !anchors.some((n) => contains(n.box, end, ANCHOR)) &&
            !attachedCableEnds.some(
              (other) =>
                other.item !== item && distance(other.end, end) <= ANCHOR,
            ),
        );
      if (missing.length)
        add(
          'floatingObject',
          'warn',
          path,
          `${def.model}: bez zaczepienia ${missing.length}/2 końców.`,
          missing[0]!,
          geometricConfidence(
            anchors.reduce(
              (d, n) => Math.min(d, surfaceDistance(n.box, missing[0]!)),
              Infinity,
            ),
            ANCHOR,
          ),
        );
    } else if (CEILING_FIXTURES.has(def.model)) {
      if (!neighbors.some((n) => ceilingContact(box, n.box)))
        add(
          'floatingObject',
          'warn',
          path,
          `${def.model}: brak styku uchwytów z konstrukcją nad oprawą.`,
          p,
        );
    } else if (
      wallFixture
        ? !neighbors.some(
            (n) =>
              n.box.max.y > box.min.y + CONTACT &&
              n.box.min.y < box.max.y - CONTACT,
          )
        : !ground &&
          !proxy &&
          !neighbors.length &&
          !exceptions.airborne.test(def.model)
    ) {
      add(
        'floatingObject',
        'warn',
        path,
        `${def.model}: brak styku z podłożem lub konstrukcją.`,
        p,
      );
    }
    outside(
      path,
      p,
      proxy ||
        neighbors.some(
          (n) =>
            !floorBoxes.has(n.box) &&
            ('size' in n.def || !offFloor(n.box.center)),
        ),
    );
    const covered = fixed.some((b) =>
      contains(
        b.box,
        { ...feet, y: feet.y + Math.min(LARGE_HEIGHT, box.half[1]!) },
        CONTACT,
      ),
    );
    if (
      ground &&
      !proxy &&
      (explicitSurfaces
        ? ground.def.walkable === true
        : ground.def.walkable !== false) &&
      !offFloor(feet) &&
      ground.def.material !== 'facade' &&
      box.half[1]! * 2 > LARGE_HEIGHT &&
      Math.min(box.half[0]!, box.half[2]!) * 2 > LARGE_BASE &&
      !covered &&
      !model.ends &&
      !PASSAGE_FIXTURES.has(def.model) &&
      !['city_traffic_cone', 'city_trash_bags'].includes(def.model)
    ) {
      add(
        'noCollisionLargeProp',
        'error',
        path,
        `${def.model}: duży model na powierzchni ${ground.path}, bez kolidera przy podstawie.`,
        p,
      );
    }
    const peers = [
      ...fixed.filter((b) => b.def.visible !== false),
      ...placed.slice(0, i),
    ];
    for (const peer of peers) {
      if (replaces(def, peer.def) || replaces(peer.def, def)) continue;
      const exact =
        distance(box.center, peer.box.center) < DUPLICATE &&
        box.half.every((h, k) => Math.abs(h - peer.box.half[k]!) < DUPLICATE) &&
        box.axes.every((a, k) => distance(a, peer.box.axes[k]!) < DUPLICATE);
      if (!exact) {
        if (
          [def.model, peer.def.model ?? ''].some(
            (name) =>
              WALL_FIXTURES.has(name) ||
              CEILING_FIXTURES.has(name) ||
              exceptions.embedded.test(name) ||
              exceptions.hollow.test(name),
          )
        )
          continue;
        if (
          (exceptions.vegetation.test(def.model ?? '') &&
            exceptions.vegetation.test(peer.def.model ?? '')) ||
          T.allowedPairs.some(
            ([x, y]) =>
              (def.model.includes(x!) && (peer.def.model ?? '').includes(y!)) ||
              (def.model.includes(y!) && (peer.def.model ?? '').includes(x!)),
          )
        )
          continue;
        if (!intersects(box, peer.box, -PENETRATION)) continue;
        // Obudowa pomostu, podpora pod dachem i lico okładziny często dzielą obwiednię.
        const buried =
          contains(peer.box, box.center, -CONTACT) &&
          box.max.y < peer.box.max.y - CONTACT;
        const mutual =
          contains(box, peer.box.center, -CONTACT) &&
          contains(peer.box, box.center, -CONTACT);
        // Łączenia modułów (np. kolejne piętra rusztowań) dzielą wystające poręcze.
        const repeatedCore =
          peer.def.model === def.model &&
          contains(box, peer.box.center, CONTACT) &&
          contains(peer.box, box.center, CONTACT);
        if (!buried && !mutual && !repeatedCore) continue;
      }
      add(
        'overlap',
        exact ? 'error' : 'warn',
        path,
        `${def.model}: ${exact ? 'powtórzona bryła' : 'wnikanie obwiedni'} z ${peer.path}.`,
        p,
      );
    }
  }
  function panel(def: Panel, path: string, needsMount: boolean) {
    colors(def, path);
    const box = orientedBox(
      def.position,
      vec3(def.size.w, def.size.h, 0.02),
      vec3(0, def.yaw, 0),
    );
    const mounted = supports.some(
      (s) => anchored.has(s.box) && intersects(box, s.box, ANCHOR),
    );
    if (needsMount && !mounted)
      add(
        'floatingObject',
        'warn',
        path,
        'Brak konstrukcji przy płaszczyźnie szyldu.',
        def.position,
      );
    outside(path, def.position, mounted);
  }
  for (const key of ['signs', 'panels', 'neonTexts'] as const)
    (map[key] ?? []).forEach((def, i) =>
      panel(def, `${key}[${i}]`, def.kind !== 'holo'),
    );
  (map.stations ?? []).forEach((s, i) => {
    if (s.sign) panel(s.sign, `stations[${i}].sign`, true);
  });
  (map.lights ?? []).forEach((def, i) => {
    if (def.model) return;
    const path = `lights[${i}]`;
    colors(def, path);
    outside(
      path,
      def.position,
      supports.some((s) => contains(s.box, def.position, ANCHOR)),
    );
  });
  (map.decals ?? []).forEach((def, i) => {
    colors(def, `decals[${i}]`);
    outside(
      `decals[${i}]`,
      def.position,
      supports.some((s) => contains(s.box, def.position, ANCHOR)),
    );
  });
  if (map.arena?.water)
    color(map.arena.water.color, 'arena.water.color', {
      ...map.playerSpawn,
      y: map.arena.water.y,
    });
  for (const [key, name] of [
    ['lights', 'świateł'],
    ['decor', 'dekoracji'],
    ['signs', 'szyldów'],
  ] as const)
    if (
      !map[key]?.length &&
      !(
        key === 'signs' &&
        (map.neonTexts?.length || map.stations?.some((s) => s.sign))
      )
    )
      add(
        'emptyRoom',
        'warn',
        key,
        `Brak ${name} w danych mapy.`,
        map.playerSpawn,
      );
  let layout: ReturnType<typeof inspectLayout> | undefined;
  if (opts.full) {
    for (const [i, p] of (map.displayPanels ?? []).entries())
      colors(p, `displayPanels[${i}]`);
    for (const item of [...fixed, ...placed])
      for (const hex of new Set(
        opts.costs?.[item.def.model ?? '']?.colors ?? [],
      ))
        color(hex, item.path + '.model', item.def.position);
    for (const f of findings.slice()) {
      if (f.rule === 'floatingObject' && /^(decor|lights)\[/.test(f.path))
        add(
          'modelFloating',
          f.severity,
          f.path,
          f.message,
          f.position,
          f.score / ruleWeight('floatingObject'),
        );
    }
  }
  if (opts.full || findings.length) {
    const blockModels = fixed.flatMap(({ def, path, box }) => {
      const name = def.model;
      if (!name || def.visible === false) return [];
      const geometry = models[name] ?? opts.costs?.[name]?.bounds;
      if (!geometry) return [];
      const fitted = ['pillar', 'cover_low', 'wall_segment'].includes(name);
      const local = {
        position: vec3(0, -def.size.y / 2, 0),
        model: name,
        yaw: def.modelYaw ?? 0,
      };
      const visual = fitted
        ? box
        : inBlock(decorBox(local, { ...geometry, materials: [] }), box);
      return [
        {
          def: { model: name, position: visual.center },
          path,
          box: visual,
          collider: box,
        },
      ];
    });
    layout = inspectLayout(
      map,
      blocks,
      floorCandidates,
      placed,
      blockModels,
      (rule, path, position, message, severity = 'warn', confidence) =>
        opts.full && add(rule, severity, path, message, position, confidence),
      opts.costs ?? {},
      mapId,
      fixed,
    );
  }
  const groups = new Map<string, AuditFinding[]>();
  for (const f of findings) {
    if (
      map.auditIgnore?.some(
        (i) => canonicalRule(i.rule) === f.rule && i.path === f.path,
      )
    )
      continue;
    const location = opts.full
      ? layout?.observer(f.position, f.path)
      : undefined;
    if (location && f.rule !== 'oneWayPit')
      f.score = Math.round(
        f.score *
          (1 - 0.5 * Math.min(1, distance(location, f.position) / T.view)),
      );
    if (opts.full && !location && f.rule !== 'oneWayPit') {
      f.score = Math.round(f.score * exceptions.hiddenVisibility);
      if (f.severity === 'warn') f.severity = 'info';
    }
    if (
      f.severity === 'warn' &&
      opts.full &&
      (statisticalRules.has(f.rule) ||
        (f.score < T.warnScore && f.rule !== 'drawBudget'))
    )
      f.severity = 'info';
    // Pola koloru i materiału należą do tej samej instancji. Podobiekty,
    // np. znak stacji i blok bramy, zachowują własną ścieżkę.
    const element = f.path.replace(
      /\.(?:color|emissive|tint|model|material)$/,
      '',
    );
    const key = f.rule + ' ' + element;
    const group = groups.get(key) ?? [];
    const existing = group.find(
      (g) => distance(g.position, f.position) <= T.mergeRadius,
    );
    if (existing) {
      const count = existing.count + f.count;
      const priority = { error: 2, warn: 1, info: 0 };
      if (
        priority[f.severity] > priority[existing.severity] ||
        (f.severity === existing.severity && f.score > existing.score)
      )
        Object.assign(existing, f);
      existing.count = count;
    } else group.push(f);
    groups.set(key, group);
  }
  const results = [...groups.values()].flat();
  for (const f of results) {
    if (f.rule === 'drawBudget' || f.rule === 'triangleBudget') {
      const yaw = f.message.match(/yaw ([-\d.]+)/)?.[1] ?? '0';
      f.budgetConsole = `tp ${f.position.x} ${f.position.z} ${yaw} -4 ${f.position.y}`;
    }
    const shot = layout?.frame(f);
    if (!shot) {
      f.message +=
        ' · Brak potwierdzonego kadru z osiągalnej podłogi. Pomiń zrzut.';
      continue;
    }
    const { floor, center } = shot;
    f.reproduce.target = center;
    f.player = floor;
    f.reproduce.view = 'clear';
    const dx = floor.x - center.x,
      dz = floor.z - center.z;
    const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
    const pitch =
      (Math.atan2(center.y - floor.y - T.eye, Math.hypot(dx, dz)) * 180) /
      Math.PI;
    const command = mapId === 'hideout' ? 'hub tp' : 'tp';
    const floorArg =
      mapId === 'arena' || mapId === 'hideout' ? '' : ' ' + floor.y;
    f.reproduce.console = `${command} ${floor.x} ${floor.z} ${yaw.toFixed(2)} ${pitch.toFixed(2)}${floorArg}`;
    if (/spawnPoints|deployment|playerSpawn/i.test(f.path))
      f.message +=
        ' · Środek kadru wskazuje miejsce spawnu. Sprawdź podłoże i widoczność miejsca z wejścia.';
    else if (
      /objectivePositions|stations|interactions|checkpoints|arena\.points/.test(
        f.path,
      )
    )
      f.message +=
        ' · W środku kadru sprawdź miejsce celu lub interakcji oraz dojście gracza.';
  }
  return results;
}
