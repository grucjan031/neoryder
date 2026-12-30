import hud from '../data/ui/hud.pl.json';
import run from '../data/ui/run.pl.json';
import { defeatMessage } from './runHud';
import { setInputHint } from './inputGlyphs';
import './endPrompt.css';

export function deathOverlay(cause?: string): HTMLElement {
  const root = document.createElement('section');
  root.className = 'death-fade';
  root.setAttribute('role', 'status');
  const title = document.createElement('h1');
  title.textContent = hud.died;
  const reason = document.createElement('p');
  reason.textContent = defeatMessage(cause).cause;
  root.append(title, reason);
  root.style.opacity = '0';
  document.body.append(root);
  return root;
}

export function continuePrompt(victory = false): HTMLElement {
  const root = document.createElement('div');
  root.className = 'continue-prompt';
  if (victory) {
    const title = document.createElement('strong');
    title.textContent = run.victory;
    root.append(title);
  }
  const action = document.createElement('button');
  action.type = 'button';
  action.tabIndex = -1;
  action.dataset.touchAction = 'power2';
  setInputHint(action, `[{power2}] ${run.next}`);
  root.append(action);
  document.body.append(root);
  return root;
}
