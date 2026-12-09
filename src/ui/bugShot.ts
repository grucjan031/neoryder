import type { Camera } from 'three';

/**
 * Debug: klawisz N robi zrzut ekranu z nazwą mapy, pozycją i kierunkiem kamery i wysyła go
 * do serwera deweloperskiego (`tools/bugshot/vitePlugin.ts`), który zapisuje go w `bugs/<mapa>/`.
 * Zrzut powstaje zaraz po renderze klatki (`afterRender`), bo bufor WebGL nie jest zachowywany.
 */
export interface BugShotHooks {
  /** Wołane po `pipeline.render` w każdej klatce. */
  afterRender(): void;
  dispose(): void;
}

export function createBugShot(
  canvas: HTMLCanvasElement,
  camera: Camera,
  mapName: () => string,
  sceneId: () => string,
): BugShotHooks {
  let pending = false;
  const toast = document.createElement('div');
  toast.className = 'bugshot-toast';
  Object.assign(toast.style, {
    position: 'fixed',
    left: '50%',
    top: '12%',
    transform: 'translateX(-50%)',
    padding: '6px 12px',
    background: 'rgba(10,12,20,0.85)',
    color: '#ffd38a',
    font: '13px monospace',
    border: '1px solid #ffae1a',
    borderRadius: '4px',
    pointerEvents: 'none',
    zIndex: '9999',
    display: 'none',
  });
  document.body.append(toast);
  let toastTimer = 0;
  const show = (text: string): void => {
    toast.textContent = text;
    toast.style.display = 'block';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.style.display = 'none'), 2500);
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== 'KeyN' || event.repeat || event.ctrlKey || event.metaKey)
      return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'))
      return;
    if (document.querySelector('.debug-console:not([hidden])')) return;
    pending = true;
  };
  window.addEventListener('keydown', onKey);

  // Wektory z klonu pozycji kamery: bez statycznego importu `three` (menu ładuje się bez niego).
  const direction = camera.position.clone();
  const position = camera.position.clone();
  const capture = (): void => {
    camera.getWorldPosition(position);
    camera.getWorldDirection(direction);
    // Ta sama konwencja co komenda `tp`: yaw 0 patrzy w −Z, 90 w −X.
    const yawDeg = (Math.atan2(-direction.x, -direction.z) * 180) / Math.PI;
    const pitchDeg =
      (Math.asin(Math.max(-1, Math.min(1, direction.y))) * 180) / Math.PI;
    const map = mapName();
    const label = [
      `MAPA ${map}  (scena ${sceneId()})`,
      `x ${position.x.toFixed(2)}  y ${position.y.toFixed(2)}  z ${position.z.toFixed(2)}`,
      `yaw ${yawDeg.toFixed(1)}°  pitch ${pitchDeg.toFixed(1)}°`,
      `tp ${position.x.toFixed(2)} ${position.z.toFixed(2)} ${yawDeg.toFixed(1)} ${pitchDeg.toFixed(1)}`,
    ];
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(canvas, 0, 0);
    const size = Math.max(14, Math.round(out.height / 48));
    ctx.font = `${size}px monospace`;
    const pad = size * 0.6;
    const width =
      Math.max(...label.map((line) => ctx.measureText(line).width)) + pad * 2;
    const height = label.length * size * 1.3 + pad * 2;
    const top = out.height - height - pad;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(pad, top, width, height);
    ctx.fillStyle = '#ffd38a';
    label.forEach((line, i) =>
      ctx.fillText(line, pad * 2, top + pad + size * (1 + i * 1.3)),
    );
    const png = out.toDataURL('image/png');
    void fetch('/__bugshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        map,
        scene: sceneId(),
        url: location.search,
        position: { x: position.x, y: position.y, z: position.z },
        yawDeg,
        pitchDeg,
        png,
      }),
    })
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error(String(res.status))),
      )
      .then((body: { file: string }) =>
        show(`Zrzut błędu zapisany: ${body.file}`),
      )
      .catch(() => show('Zrzut błędu: brak serwera dev (npm run dev)'));
  };

  return {
    afterRender(): void {
      if (!pending) return;
      pending = false;
      capture();
    },
    dispose(): void {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(toastTimer);
      toast.remove();
    },
  };
}
