import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import rules from '../../tools/i18n/rules.json';
test('angielskie katalogi mają komplet tekstów i nakładki odpowiadają źródłom', () => {
  const report = JSON.parse(
    execFileSync(
      process.execPath,
      ['tools/i18n/coverage.mjs', '--lang', 'en', '--json'],
      { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
    ),
  ) as {
    missing: { file: string; field: string }[];
    orphans: string[];
    directories: Record<string, { total: number; translated: number }>;
  };
  expect(report.orphans).toEqual([]);
  for (const dir of rules.complete) {
    expect(report.directories[dir]?.total).toBeGreaterThan(0);
    expect(report.missing.filter((m) => m.file.startsWith(dir + '/'))).toEqual(
      [],
    );
  }
});

test('pokrycie rozróżnia etykiety, identyfikatory i osierocone pola', () => {
  const dir = mkdtempSync(join(tmpdir(), 'neoryder-i18n-'));
  try {
    const source = {
      path: 'Menu główne',
      slot: 'Gniazdo',
      stat: 'Parametr',
      items: [
        { id: 'a', label: 'Dirham' },
        { id: 'b', label: 'Grosz' },
      ],
      count: 2,
    };
    const overlay = {
      items: [
        { id: 'b', label: 'Grosz', unused: 'Ghost' },
        { id: 'c', label: 'Foreign' },
      ],
      count: { ghost: true },
    };
    for (const [folder, value] of [
      ['ui', source],
      ['i18n/en/ui', overlay],
    ] as const) {
      mkdirSync(join(dir, folder), { recursive: true });
      writeFileSync(join(dir, folder, 'example.json'), JSON.stringify(value));
    }
    const result = JSON.parse(
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          "import { coverage } from './tools/i18n/coverage.mjs';console.log(JSON.stringify(coverage('en',process.argv[1])))",
          dir,
        ],
        { encoding: 'utf8' },
      ),
    );
    expect(result.directories.ui).toEqual({
      total: 5,
      translated: 1,
      missingChars: 32,
    });
    expect(result.orphans).toEqual(
      expect.arrayContaining([
        expect.stringContaining('unused'),
        expect.stringContaining('items[1]'),
        expect.stringContaining('count'),
      ]),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
