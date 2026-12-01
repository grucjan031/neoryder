import { chromium } from 'playwright';
import { createServer } from 'vite';
import { realpathSync } from 'node:fs';

// Ten przebieg jest jawnie opcjonalny. Każda kamera mierzy całą ostatnią klatkę.
export async function measureGpu(results, maps) {
  const server = await createServer({
    configLoader: 'runner',
    logLevel: 'error',
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      open: false,
      fs: { allow: [process.cwd(), realpathSync('node_modules')] },
    },
  });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({
      executablePath: chromium.executablePath(),
      args: ['--enable-unsafe-swiftshader'],
    });
    for (const row of results) {
      const page = await browser.newPage({
        viewport: { width: 1920, height: 1080 },
      });
      try {
        const url = '?scene=map-walk&map=' + encodeURIComponent(row.mapId);
        await page.goto(
          server.resolvedUrls.local[0] + url + '&debug=1&fx=lite',
        );
        await page.waitForFunction(
          () => window.__neoryder?.query('renderInfo')?.calls > 0,
          null,
          { timeout: 120000 },
        );
        const fire = (cmd) =>
          page.evaluate((c) => window.__neoryder.command(c), cmd);
        await fire('god');
        const p = maps.get(row.mapId).playerSpawn;
        const commands = new Set([
          `tp ${p.x} ${p.z} 0 -4 ${p.y}`,
          ...row.findings
            .filter((f) => ['drawBudget', 'triangleBudget'].includes(f.rule))
            .map((f) => f.budgetConsole),
        ]);
        row.gpu = [];
        for (const cmd of commands) {
          await fire(cmd);
          const snapshot = await page.evaluate(async () => {
            for (let i = 0; i < 8; i++)
              await new Promise((resolve) => requestAnimationFrame(resolve));
            return window.__neoryder.query('renderInfo');
          });
          if (!snapshot?.calls)
            throw new Error('Brak pomiaru klatki ' + row.mapId);
          row.gpu.push({ reproduce: { url, console: cmd }, ...snapshot });
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    try {
      await browser?.close();
    } finally {
      await server.close();
    }
  }
}
