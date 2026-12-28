// Przebudowa poziomów misji: node tools/levels/build.mjs m03 m11 … | --all
// Zapisuje sam poziom (fale i misje są strojone ręcznie w swoich plikach) i formatuje go Prettierem.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';

const dir = 'src/data/levels/';
const files = readdirSync(dir).filter((f) => /^m\d\d-/.test(f));
const ids = process.argv.includes('--all')
  ? files.map((f) => f.slice(0, 3))
  : process.argv.slice(2);
for (const id of ids) {
  const file = files.find((f) => f.startsWith(`${id}-`));
  if (!file) throw new Error(`Nieznana misja: ${id}`);
  execFileSync(
    process.execPath,
    [
      `tools/levels/build${id.toUpperCase()}.mjs`,
      ...(id === 'm15' ? ['--level'] : []),
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
  const text = readFileSync(dir + file, 'utf8');
  writeFileSync(dir + file, await format(text, { parser: 'json' }));
  console.log(id);
}
