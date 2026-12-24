import { defineConfig } from 'vite';
import { i18nPlugin } from './tools/i18n/vitePlugin';
import { bugShotPlugin } from './tools/bugshot/vitePlugin';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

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

/** Id spelli z gotowym obrazkiem; pozostałe dostają w UI znak zastępczy (`src/ui/powerIcon.ts`). */
const iconDir = new URL('./public/assets/ui/powers/', import.meta.url);
const powerIcons = existsSync(iconDir)
  ? readdirSync(iconDir)
      .filter((name) => name.endsWith('.webp'))
      .map((name) => name.slice(0, -'.webp'.length))
  : [];

export default defineConfig({
  plugins: [i18nPlugin(), bugShotPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILD__: JSON.stringify(build),
    __POWER_ICONS__: JSON.stringify(powerIcons),
  },
});
