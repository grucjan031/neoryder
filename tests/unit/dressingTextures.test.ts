import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

interface Print {
  texture: string;
  textureFolder?: string;
  kind?: string;
}

/** Zbiera naklejki i szyldy z dowolnego miejsca pliku mapy (pokój, sekcja misji, piętro). */
const collect = (value: unknown, found: string[]): void => {
  if (Array.isArray(value)) return value.forEach((v) => collect(v, found));
  if (!value || typeof value !== 'object') return;
  const node = value as Record<string, unknown>;
  for (const [key, child] of Object.entries(node)) {
    if (key === 'decals' && Array.isArray(child))
      for (const d of child as Print[])
        found.push(`${d.textureFolder ?? 'decals'}/${d.texture}`);
    else if (key === 'signs' && Array.isArray(child))
      for (const s of child as Print[])
        found.push(`${s.kind === 'holo' ? 'holo' : 'signs'}/${s.texture}`);
    else collect(child, found);
  }
};

it.each(['rooms', 'levels', 'hub'])(
  'naklejki i szyldy z src/data/%s mają pliki tekstur',
  (folder) => {
    const missing = new Set<string>();
    let checked = 0;
    for (const file of readdirSync(`src/data/${folder}`)) {
      if (!file.endsWith('.json')) continue;
      const found: string[] = [];
      collect(
        JSON.parse(readFileSync(`src/data/${folder}/${file}`, 'utf8')),
        found,
      );
      checked += found.length;
      for (const id of found)
        if (!existsSync(`public/assets/textures/${id}.webp`))
          missing.add(`${file}: ${id}`);
    }
    expect(checked).toBeGreaterThan(0);
    expect([...missing]).toEqual([]);
  },
);
