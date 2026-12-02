import { writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { createServer } from 'vite';

export async function withBalanceModule(path, run) {
  const server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  });
  try {
    await run(await server.ssrLoadModule(path));
  } finally {
    await server.close();
  }
}
export async function writeFormatted(filepath, source) {
  await writeFile(
    filepath,
    await format(source, { ...(await resolveConfig(filepath)), filepath }),
    'utf8',
  );
}
