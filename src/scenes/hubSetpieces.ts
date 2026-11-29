import layout from '../data/scenes/hubSetpieces.json';
import { loadHubLayout } from '../world/hubSchema';
import { HubScene } from './hub';

export class HubSetpieces extends HubScene {
  override readonly id = 'hub-setpieces';
  constructor() {
    super({
      layout: loadHubLayout(layout),
      npcTexts: { talkPrompt: 'Porozmawiaj', npcs: [] },
    });
  }
}
