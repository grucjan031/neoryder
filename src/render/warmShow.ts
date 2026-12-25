import type { Object3D } from 'three';
import { renderWarmUpActive } from './renderWarmUp';

/**
 * Zgłasza ukryte pule efektów do rozgrzewki (`userData.warmUpOnly`): potok pokazuje je na jeden
 * przebieg za ekranem ładowania, więc pierwszy rzut spella nie zacina klatki na 0,3 s.
 * Do pierwszej klatki gry (`hide`) widok nie rusza swoich pul.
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
      object.userData.warmUpOnly = true;
      this.shown.push(object);
    });
  }

  hide(): void {
    this.shown.length = 0;
  }
}
