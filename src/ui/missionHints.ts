import type { MissionHint } from '../world/missionSchema';
import { setInputHint } from './inputGlyphs';
import './tutorialPanel.css';
import './missionHints.css';

export class MissionHintPanel {
  private readonly root = document.createElement('section');

  constructor(opening?: MissionHint) {
    this.root.className = 'tutorial-panel mission-hint';
    this.root.setAttribute('role', 'status');
    this.root.style.willChange = 'opacity';
    if (opening) {
      this.setText(opening);
      if (document.getElementById('boot-splash')) {
        this.root.inert = true;
        this.root.style.transition = 'none';
        this.root.style.visibility = 'visible';
        this.root.style.opacity = '1';
      }
    }
    (document.querySelector('#app') ?? document.body).append(this.root);
  }

  finishPreparation(): void {
    if (!this.root.inert) return;
    this.root.style.removeProperty('opacity');
    this.root.style.removeProperty('visibility');
    this.root.getBoundingClientRect();
    this.root.style.removeProperty('transition');
    this.root.inert = false;
  }

  private setText(hint: MissionHint): void {
    setInputHint(
      this.root,
      hint.text,
      hint.text.replace(
        '{moveForward}{moveLeft}{moveBack}{moveRight}',
        '{move}',
      ),
    );
  }

  show(hint: MissionHint | null): void {
    if (hint) {
      this.setText(hint);
      this.root.dataset.missionHint = hint.id;
    } else delete this.root.dataset.missionHint;
  }

  dispose(): void {
    this.root.remove();
  }
}
