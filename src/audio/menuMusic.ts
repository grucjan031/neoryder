import { loadSettings } from '../core/save';
import { tuning } from '../core/tuning';
import musicData from '../data/audio/music.json';
import { MusicSystem, fetchTrack } from './music';
import { loadMusic } from './musicSchema';

/** Utwór menu głównego; rusza po pierwszym kliknięciu lub klawiszu (zasada przeglądarek). Zwraca sprzątanie. */
export function startMenuMusic(): () => void {
  if (typeof AudioContext === 'undefined') return () => undefined;
  const ctx = new AudioContext();
  const music = new MusicSystem(loadMusic(musicData), {
    getContext: () => ctx,
    tuning,
    masterVolume: () => loadSettings().masterVolume,
    musicVolume: () => loadSettings().musicVolume,
    loadTrack: fetchTrack,
    // Kosmetyka: przy każdym wejściu do menu może zagrać inny wariant.
    seed: `menu:${Date.now()}`,
  });
  music.setState('menu');
  const unlock = (): void => {
    if (!document.hidden) void ctx.resume().catch(() => undefined);
  };
  const visibility = (): void => {
    if (document.hidden) void ctx.suspend().catch(() => undefined);
    else unlock();
  };
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;
  for (const name of events) window.addEventListener(name, unlock);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    for (const name of events) window.removeEventListener(name, unlock);
    document.removeEventListener('visibilitychange', visibility);
    music.dispose();
    void ctx.close().catch(() => undefined);
  };
}
