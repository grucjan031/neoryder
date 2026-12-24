import { Group } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { enemyDefinitions } from './registry';
import { loadEnemyModel } from './enemyView';

/** Zawsze w próbce: para pokrywa programy wszystkich pancerzy (skóra i sztywne części). */
const COMMON_MODELS = ['enemy_trooper', 'enemy_gunner'];

/**
 * Ukryte kopie wrogów, którzy pojawią się w pokoju. Rozgrzewka rysuje je raz za ekranem ładowania
 * (`warmUpOnly`), więc modele i shadery nie zatrzymują gry przy pierwszym wrogu na 0,25–0,4 s.
 */
export async function enemyWarmUp(kinds: Iterable<string>): Promise<Group> {
  const names = new Set(COMMON_MODELS);
  for (const kind of kinds) {
    const model = enemyDefinitions.get(kind)?.model;
    if (model) names.add(model);
  }
  const group = new Group();
  group.name = 'enemy-warm-up';
  group.visible = false;
  group.userData.warmUpOnly = true;
  for (const model of await Promise.all([...names].map(loadEnemyModel)))
    if (model) group.add(clone(model));
  group.updateMatrixWorld(true);
  // Potem nikt ich nie rusza ani nie rysuje: scena ma pomijać całą gałąź.
  group.updateMatrixWorld = () => undefined;
  return group;
}
