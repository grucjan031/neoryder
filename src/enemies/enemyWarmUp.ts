import { AdditiveBlending, Group, Mesh, MeshBasicMaterial } from 'three';
import type { Material, Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tuning } from '../core/tuning';
import { weaponTrailSample } from './animation/weaponTrail';
import { enemyDefinitions } from './registry';
import { landingSparks, loadEnemyModel } from './enemyView';
import { executeMarker } from './views';

/** Zawsze w próbce: para pokrywa programy wszystkich pancerzy (skóra i sztywne części). */
const COMMON_MODELS = ['enemy_trooper', 'enemy_gunner'];

/** Kolor powidoków bossa, którego widok je ma (nasycony świeci w masce poświaty, więc zmienia program). */
function ghostColor(view: string | undefined): string | undefined {
  return view === 'kane' || view === 'twin'
    ? tuning.render[view].bladeColor
    : undefined;
}

/**
 * Ukryte kopie wrogów, którzy pojawią się w pokoju, i ich efektów. Rozgrzewka rysuje je raz za
 * ekranem ładowania (`warmUpOnly`), więc modele i shadery nie zatrzymują gry na 0,25–0,4 s.
 */
export async function enemyWarmUp(kinds: Iterable<string>): Promise<Group> {
  const names = new Set(COMMON_MODELS);
  const ghosts = new Map<string, string>();
  for (const kind of kinds) {
    const definition = enemyDefinitions.get(kind);
    if (!definition?.model) continue;
    names.add(definition.model);
    const color = ghostColor(definition.boss?.view);
    if (color) ghosts.set(definition.model, color);
  }
  const group = new Group();
  group.name = 'enemy-warm-up';
  group.visible = false;
  group.userData.warmUpOnly = true;
  group.add(landingSparks(1), executeMarker(), weaponTrailSample());
  await Promise.all(
    [...names].map(async (name) => {
      const model = await loadEnemyModel(name);
      if (!model) return;
      group.add(clone(model));
      const color = ghosts.get(name);
      if (color) group.add(ghostOf(model, color), fadingCopy(model));
    }),
  );
  group.updateMatrixWorld(true);
  // Potem nikt ich nie rusza ani nie rysuje: scena ma pomijać całą gałąź.
  group.updateMatrixWorld = () => undefined;
  return group;
}

function withMaterials(
  model: Object3D,
  replace: (material: Material) => Material,
): Object3D {
  const copy = clone(model);
  copy.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const material = node.material as Material | Material[];
    node.material = Array.isArray(material)
      ? material.map(replace)
      : replace(material);
    node.userData.noOutline = true;
  });
  return copy;
}

function ghostOf(model: Object3D, color: string): Object3D {
  const ghost = new MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  return withMaterials(model, () => ghost);
}

function fadingCopy(model: Object3D): Object3D {
  return withMaterials(model, (material) => {
    const fading = material.clone();
    fading.transparent = true;
    return fading;
  });
}
