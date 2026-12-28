import type { Scene as ThreeScene } from 'three';
import type { GameContext } from '../core/context';
import type { InputSnapshot } from '../core/input';
import { weatherDefinitions } from '../render/weatherSchema';
import { roomDefinitions } from '../world/rooms';
import { createRoomTest } from './roomTest';
import type { Scene } from './index';

/** Duża mapa runu (run6) z kolizjami; wybór pogody dostępny także bez otwierania konsoli. */
export class WeatherTest implements Scene {
  readonly id = 'weatherTest';
  private readonly room = createRoomTest(true, roomDefinitions.get('run6'));
  private controls?: HTMLDivElement;
  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    await this.room.init(ctx, three);
    ctx.commands?.execute('god');
    this.controls = mountWeatherControls(ctx);
  }
  step(dt: number, input: InputSnapshot): void {
    this.room.step(dt, input);
  }
  render(alpha: number, frameDt = 0): void {
    this.room.render(alpha, frameDt);
  }
  query(name: string): unknown {
    return this.room.query(name);
  }
  dispose(): void {
    this.controls?.remove();
    this.room.dispose();
  }
}

export function mountWeatherControls(
  ctx: GameContext,
): HTMLDivElement | undefined {
  if (typeof document === 'undefined') return undefined;
  const controls = document.createElement('div');
  controls.dataset.weatherControls = '';
  Object.assign(controls.style, {
    position: 'fixed',
    // Pod licznikiem stats.js (lewy górny róg, 48 px); prawy margines zostawia
    // miejsce na panel lil-gui; przy wielu profilach rząd się zawija.
    top: '60px',
    left: '12px',
    maxWidth: 'calc(100% - 300px)',
    zIndex: '30',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  });
  for (const profile of weatherDefinitions.values()) {
    const button = document.createElement('button');
    button.textContent = profile.title;
    button.dataset.weather = profile.id;
    button.addEventListener('click', () =>
      ctx.commands?.execute(`weather ${profile.id}`),
    );
    controls.append(button);
  }
  document.body.append(controls);
  return controls;
}
