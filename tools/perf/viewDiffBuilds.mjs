import { execFileSync } from 'node:child_process';
import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

// Identyczna sonda w buildzie referencyjnym i w bieżącym rendererze.
const root = fileURLToPath(new URL('../../', import.meta.url));
const outDir = join(root, 'perf-report', 'viewdiff-builds');
const reference = (file) =>
  execFileSync('git', ['show', '19b90b33:src/render/' + file + '.ts'], {
    cwd: root,
    encoding: 'utf8',
  });

function instrument(source, statement, hook) {
  if (source.split(statement).length !== 2)
    throw Error('Niejednoznaczne miejsce odczytu bufora: ' + statement);
  return source.replace(statement, statement + '\n' + hook);
}

const bloom = instrument(
  reference('bloom'),
  '      this.renderMask(renderer, scene, camera);',
  "      if (!this.reflection) scene.userData.captureRenderTarget?.('mask');",
);
const outline = instrument(
  reference('outline'),
  '        restoreHidden = null;',
  "        scene.userData.captureRenderTarget?.('normals');",
);

for (const label of ['A', 'B']) {
  await build({
    root,
    configLoader: 'runner',
    build: { outDir, emptyOutDir: false },
    plugins: [
      {
        name: 'r27-reference-passes',
        enforce: 'pre',
        load(id) {
          if (label === 'A' && id.endsWith('/src/render/outline.ts'))
            return outline;
          if (label === 'A' && id.endsWith('/src/render/bloom.ts'))
            return bloom;
        },
      },
    ],
  });
  await copyFile(join(outDir, 'index.html'), join(outDir, label + '.html'));
}
