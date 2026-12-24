import type { Object3D } from 'three';
import { renderWarmUpActive } from './renderWarmUp';

/**
 * Pokazuje ukryte pule efektów na czas rozgrzewki. Maska bloomu i przebieg normalnych kompilują
 * tylko widoczne obiekty, więc bez tego pierwszy rzut spella zacinał klatkę na 0,3 s.
 * Obraz zasłania ekran ładowania; `hide` woła pierwsza klatka gry.
 */
export class WarmShow {
  private readonly shown: Object3D[] = [];

  get active(): boolean {
    return this.shown.length > 0;
  }

  show(root: Object3D): void {
    if (!renderWarmUpActive()) return;
    root.traverse((object) => {
      if (object.visible) return;
      object.visible = true;
      this.shown.push(object);
    });
  }

  hide(): void {
    for (const object of this.shown) object.visible = false;
    this.shown.length = 0;
  }
}
