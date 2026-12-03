import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const names = {
  ink: 'kontur i tusz',
  bloom: 'bloom',
  reflections: 'odbicia',
  shadows: 'cienie',
  weather: 'pogoda i mgła',
  postFx: 'postFx',
  composite: 'kompozycja',
  rim: 'enemyRim',
  panorama: 'panorama',
  VFX: 'VFX',
  civilians: 'cywile',
  lights: 'światła > 4',
  cityLights: 'pula miejska > 2',
  surfaces: 'powierzchnie',
};
const f = (n) => (Number.isFinite(n) ? n.toFixed(2).replace('.', ',') : '—');
const pair = ({ cpuMs, gpuMs }) => f(cpuMs) + ' / ' + f(gpuMs);
function table(head, rows) {
  return [head, head.map(() => '---'), ...rows]
    .map((row) => '| ' + row.join(' | ') + ' |')
    .join('\n');
}
function comparisons(view) {
  const [a, b] = view.samples.filter((s) => s.feature === 'baseline');
  return Object.entries(names)
    .filter(([feature]) => view.samples.some((s) => s.feature === feature))
    .map(([feature, label]) => {
      const [x, y] = view.samples.filter((s) => s.feature === feature);
      const cpu = [a.cpuMs - x.cpuMs, b.cpuMs - y.cpuMs],
        gpu = [a.gpuMs - x.gpuMs, b.gpuMs - y.gpuMs];
      const cpuMs = (cpu[0] + cpu[1]) / 2,
        gpuMs = (gpu[0] + gpu[1]) / 2;
      const control =
        ['reflections', 'shadows'].includes(feature) ||
        (feature === 'lights' && view.counts.point + view.counts.spot <= 4) ||
        (feature === 'civilians' && !view.counts.groups.cywile);
      return {
        feature,
        label,
        cpuMs,
        gpuMs,
        cpu,
        gpu,
        control,
        repeat: !control && (Math.min(...cpu) >= 1 || Math.min(...gpu) >= 1),
      };
    })
    .sort((a, b) => Math.max(b.cpuMs, b.gpuMs) - Math.max(a.cpuMs, a.gpuMs));
}

export async function viewMarkdown(dir, ...supplements) {
  const files = (await readdir(dir))
    .filter((n) => /^m.*-[123]\.json$/.test(n))
    .sort();
  const missions = new Map();
  for (const name of files) {
    const id = name.replace(/-[123]\.json$/, '');
    if (!missions.has(id)) missions.set(id, []);
    const view = JSON.parse(await readFile(join(dir, name), 'utf8'));
    view.bases = [view.samples.filter((s) => s.feature === 'baseline')];
    for (const supplement of supplements) {
      const extra = JSON.parse(await readFile(join(supplement, name), 'utf8'));
      if (
        extra.id !== view.id ||
        extra.yaw !== view.yaw ||
        ['x', 'y', 'z'].some((k) => extra.p[k] !== view.p[k])
      )
        throw Error('Inna pozycja kamery: ' + name);
      const merged = new Map(
        [...(view.effects ?? comparisons(view)), ...comparisons(extra)].map(
          (e) => [e.feature, e],
        ),
      );
      view.effects = [...merged.values()].sort(
        (a, b) => Math.max(b.cpuMs, b.gpuMs) - Math.max(a.cpuMs, a.gpuMs),
      );
      view.bases.push(extra.samples.filter((s) => s.feature === 'baseline'));
      view.samples = extra.samples;
      view.counts = extra.counts;
      view.live = extra.live;
    }
    missions.get(id).push(view);
  }
  const sections = [],
    effects = new Map();
  for (const [id, views] of missions) {
    const head = ['Widok', ...views.map((v) => v.id + ' ' + v.yaw + '°')];
    const cnt = (label, fn) => [label, ...views.map(fn)];
    const rows = [
      cnt('Pozycja tp (x, y, z)', (v) =>
        [v.p.x, v.p.y, v.p.z].map(f).join(' · '),
      ),
      cnt('Pozycja gracza przy próbce', (v) =>
        ['x', 'y', 'z'].map((k) => f(v.counts.player?.[k])).join(' · '),
      ),
      cnt(
        'Calls / trójkąty (średnia)',
        (v) =>
          Math.round(v.live.renderInfo.calls) +
          ' / ' +
          Math.round(v.live.renderInfo.triangles),
      ),
      cnt('Programy', (v) => v.counts.programs),
      ...views[0].bases.map((_, i) =>
        cnt('Seria ' + (i + 1) + ' · A1 → A2 (CPU / GPU ms)', (v) =>
          v.bases[i].map(pair).join(' → '),
        ),
      ),
      cnt('Światła punktowe / stożkowe / z flagą cienia', (v) =>
        [v.counts.point, v.counts.spot, v.counts.shadow].join(' / '),
      ),
      cnt('Przezroczyste obiekty / cząstki', (v) =>
        [v.counts.transparent, v.counts.particleCount].join(' / '),
      ),
      cnt('Przezroczyste w hierarchii sceny (frameProfile)', (v) =>
        f(v.live.profileMeta?.counters.transparent),
      ),
      ...Object.keys(views[0].counts.groups).map((k) =>
        cnt(k, (v) => v.counts.groups[k]),
      ),
    ];
    const stages = Object.keys(views[0].live.stages).map((k) =>
      cnt(k, (v) => pair(v.live.stages[k])),
    );
    const comp = views.map((v) => v.effects ?? comparisons(v));
    const ablation = comp[0].map((_, i) => [
      i + 1,
      ...comp.map((list) => {
        const e = list[i];
        return (
          e.label +
          ' ' +
          pair(e) +
          (e.control
            ? ' (K)'
            : e.repeat
              ? ' **✓**'
              : Math.max(e.cpuMs, e.gpuMs) >= 1
                ? ' †'
                : '')
        );
      }),
    ]);
    for (const [j, list] of comp.entries())
      for (const e of list) {
        if (!effects.has(e.feature)) effects.set(e.feature, []);
        effects.get(e.feature).push({ ...e, id, view: views[j].id });
      }
    sections.push(
      '### ' + id,
      table(head, rows),
      table(['Etap (CPU / GPU ms)', ...head.slice(1)], stages),
      table(['Miejsce (Δ CPU / GPU ms)', ...head.slice(1)], ablation),
    );
  }
  return { markdown: sections.join('\n\n'), effects, missions };
}
