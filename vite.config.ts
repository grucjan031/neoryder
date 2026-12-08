import { defineConfig } from 'vite';
import { i18nPlugin } from './tools/i18n/vitePlugin';
import { bugShotPlugin } from './tools/bugshot/vitePlugin';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

let build = 'dev';
try {
  build =
    execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || 'dev';
} catch {
  // Archiwum źródeł może nie zawierać repozytorium ani programu git.
}

export default defineConfig({
  plugins: [i18nPlugin(), bugShotPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILD__: JSON.stringify(build),
  },
});
