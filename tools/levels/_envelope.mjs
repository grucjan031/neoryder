/** Ukryte ściany wokół sumy prostokątów `{ x0, x1, z0, z1 }`: zatrzymują gracza, przepuszczają pociski. */
export function envelope(
  rects,
  { from, to, thickness = 0.4, gap = 0.05, material = 'concrete' },
) {
  const out = [];
  const cut = (spans, a, b) =>
    spans.flatMap(([p, q]) =>
      [
        [p, Math.min(q, a)],
        [Math.max(p, b), q],
      ].filter(([s, e]) => e - s > 0.05),
    );
  for (const rect of rects)
    for (const [axis, line, dir] of [
      ['x', rect.x0, -1],
      ['x', rect.x1, 1],
      ['z', rect.z0, -1],
      ['z', rect.z1, 1],
    ]) {
      const other = axis === 'x' ? 'z' : 'x';
      const probe = line + dir * 0.1;
      let spans = [[rect[`${other}0`], rect[`${other}1`]]];
      for (const r of rects)
        if (r !== rect && probe > r[`${axis}0`] && probe < r[`${axis}1`])
          spans = cut(spans, r[`${other}0`], r[`${other}1`]);
      for (const [a, b] of spans) {
        const across = line + dir * (gap + thickness / 2);
        const position = { [axis]: across, y: (from + to) / 2 };
        position[other] = (a + b) / 2;
        const size = { [axis]: thickness, y: to - from };
        size[other] = b - a;
        out.push({
          position: { x: position.x, y: position.y, z: position.z },
          size: { x: size.x, y: size.y, z: size.z },
          material,
          visible: false,
          bullets: false,
        });
      }
    }
  return out;
}

/** Prostokąt planu ze strefy sekcji (`zone` typu box). */
export const planOf = ({ position: p, size: s }) => ({
  x0: p.x - s.x / 2,
  x1: p.x + s.x / 2,
  z0: (p.z ?? 0) - s.z / 2,
  z1: (p.z ?? 0) + s.z / 2,
});
