import { Box3, Group, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import type { EnemyDefinition } from '../../enemies/enemySchema';
import type { Enemy, EnemySnapshot } from '../../enemies/types';
import { createEnemyView } from '../../enemies/views';
import {
  bestiaryRank,
  enemyDefinition,
} from '../../progression/bestiaryCatalog';

export interface PreviewView {
  root: Object3D;
  render(alpha: number, frameDt: number): void;
  dispose(): void;
}
export type PreviewViewFactory = (enemy: Enemy) => PreviewView;

/** Wysokość zawisu latających maszyn nad podłogą podglądu (m). */
const HOVER_M = 1.1;
/** Lekki skos, żeby sylwetka nie stała na wprost jak na zdjęciu legitymacyjnym. */
const BASE_YAW = 0.4;
const FLYERS = new Set(['drone', 'hacker']);
/** Kule roju w podglądzie: przesunięcia względem środka (m). */
const SWARM = [
  [0, 1.45, 0],
  [-0.55, 1.1, 0.25],
  [0.5, 1.2, 0.3],
  [-0.35, 1.75, -0.3],
  [0.4, 1.7, -0.25],
  [0.05, 0.85, -0.4],
] as const;

interface Actor {
  enemy: Enemy;
  view: PreviewView;
}

function actor(
  definition: EnemyDefinition,
  position: { x: number; y: number; z: number },
  create: PreviewViewFactory,
): Actor {
  const current: EnemySnapshot = {
    position: { ...position },
    yaw: 0,
    speed: 0,
    state: 'idle',
    stateTimeS: 0,
    distance: 0,
  };
  const enemy: Enemy = {
    id: 0,
    definition,
    previous: { ...current, position: { ...position } },
    current,
    removed: false,
    step: () => {},
    dispose: () => {},
  };
  return { enemy, view: create(enemy) };
}

/**
 * Model wroga w podglądzie bestiariusza: te same widoki co w grze, napędzane udawanym wrogiem w stanie
 * spoczynku. Zmiana wroga zwalnia poprzedni widok. Nieznany wróg to ten sam model w jednolitym,
 * ciemnym materiale.
 */
export class PreviewStage {
  readonly root = new Group();
  private actors: Actor[] = [];
  private silhouette = false;
  private readonly shade = new MeshBasicMaterial({ color: '#05070b' });
  private readonly box = new Box3();
  private readonly part = new Box3();

  constructor(
    private readonly create: PreviewViewFactory = (enemy) =>
      createEnemyView(enemy),
  ) {
    this.root.rotation.y = BASE_YAW;
  }

  show(id: string | null, silhouette = false): void {
    this.clear();
    this.silhouette = silhouette;
    this.root.rotation.y = BASE_YAW;
    if (id === null) return;
    const definition = enemyDefinition(id);
    if (definition.swarm) {
      const member = enemyDefinition(definition.swarm.memberId);
      this.actors = SWARM.map(([x, y, z]) =>
        actor(member, { x, y, z }, this.create),
      );
    } else {
      const flies = FLYERS.has(definition.kind) && bestiaryRank(id) !== 'boss';
      this.actors = [
        actor(definition, { x: 0, y: flies ? HOVER_M : 0, z: 0 }, this.create),
      ];
    }
    for (const { view } of this.actors) this.root.add(view.root);
  }

  update(dt: number): void {
    for (const { enemy, view } of this.actors) {
      enemy.previous.stateTimeS = enemy.current.stateTimeS;
      enemy.current.stateTimeS += dt;
      view.render(1, dt);
      // Modele doczytują się po chwili, a widoki zmieniają materiały w `render`.
      if (this.silhouette) this.darken(view.root);
    }
  }

  /** Rozmiar widocznej bryły: wysokość od podłogi i największe odejście od osi obrotu (m). */
  measure(): { heightM: number; radiusM: number } | null {
    this.box.makeEmpty();
    this.root.updateMatrixWorld(true);
    this.root.traverseVisible((node) => {
      if (!(node instanceof Mesh)) return;
      // Poświaty i snopy światła nie należą do bryły: rozpychałyby kadr.
      if ([node.material].flat().every((m) => m.transparent)) return;
      this.part.setFromObject(node);
      this.box.union(this.part);
    });
    if (this.box.isEmpty()) return null;
    const far = new Vector3(
      Math.max(Math.abs(this.box.min.x), Math.abs(this.box.max.x)),
      0,
      Math.max(Math.abs(this.box.min.z), Math.abs(this.box.max.z)),
    );
    return { heightM: this.box.max.y, radiusM: Math.max(far.x, far.z) };
  }

  dispose(): void {
    this.clear();
    this.shade.dispose();
  }

  private darken(node: Object3D): void {
    node.traverse((child) => {
      if (child instanceof Mesh) child.material = this.shade;
      else if ('isSprite' in child || 'isLine' in child || 'isPoints' in child)
        child.visible = false;
    });
  }

  private clear(): void {
    for (const { view } of this.actors) {
      this.root.remove(view.root);
      view.dispose();
    }
    this.actors = [];
  }
}
