import { defineConfig } from 'vitest/config';
import { i18nPlugin } from './tools/i18n/vitePlugin';

export default defineConfig({
  plugins: [i18nPlugin()],
  test: {
    environment: 'node',
    pool: 'threads',
    testTimeout: 20000,
    include: ['tests/unit/**/*.test.ts'],
  },
});
