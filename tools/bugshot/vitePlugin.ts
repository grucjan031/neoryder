import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/** Dane zrzutu błędu wysyłane z gry (klawisz N w trybie debug). */
interface BugShot {
  map: string;
  scene: string;
  url: string;
  position: { x: number; y: number; z: number };
  yawDeg: number;
  pitchDeg: number;
  png: string;
}

const MAX_BODY = 40 * 1024 * 1024;
const safe = (text: string): string =>
  text.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60) || 'unknown';

/**
 * Tylko serwer deweloperski: `POST /__bugshot` zapisuje zrzut do `bugs/<mapa>/` jako PNG
 * oraz dopisuje wiersz do `bugs/<mapa>/bugs.jsonl` (pozycja, kamera, komenda `tp`).
 */
export function bugShotPlugin(): Plugin {
  return {
    name: 'neoryder-bugshot',
    apply: 'serve',
    configureServer(server) {
      const root = path.resolve(server.config.root, 'bugs');
      server.middlewares.use('/__bugshot', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        req.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BODY) req.destroy();
          else chunks.push(chunk);
        });
        req.on('end', () => {
          try {
            const shot = JSON.parse(
              Buffer.concat(chunks).toString('utf8'),
            ) as BugShot;
            const map = safe(shot.map);
            const dir = path.join(root, map);
            mkdirSync(dir, { recursive: true });
            const stamp = new Date().toISOString().replace(/[:.]/g, '-');
            const { x, y, z } = shot.position;
            const name = `${stamp}_x${x.toFixed(1)}_z${z.toFixed(1)}.png`;
            const data = shot.png.replace(/^data:image\/png;base64,/, '');
            writeFileSync(path.join(dir, name), Buffer.from(data, 'base64'));
            const tp = `tp ${x.toFixed(2)} ${z.toFixed(2)} ${shot.yawDeg.toFixed(1)} ${shot.pitchDeg.toFixed(1)}`;
            const entry = {
              file: name,
              map: shot.map,
              scene: shot.scene,
              url: shot.url,
              position: {
                x: +x.toFixed(2),
                y: +y.toFixed(2),
                z: +z.toFixed(2),
              },
              yawDeg: +shot.yawDeg.toFixed(1),
              pitchDeg: +shot.pitchDeg.toFixed(1),
              tp,
              note: '',
              time: new Date().toISOString(),
            };
            appendFileSync(
              path.join(dir, 'bugs.jsonl'),
              JSON.stringify(entry) + '\n',
            );
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ file: `bugs/${map}/${name}` }));
          } catch (error) {
            res.statusCode = 400;
            res.end(String(error));
          }
        });
      });
    },
  };
}
