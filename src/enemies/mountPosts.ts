import type { Collider, World } from '@dimforge/rapier3d-compat';
import { Group } from 'three';
import type { BufferGeometry } from 'three';
import type { Vec3 } from '../core/math';
import {
  CollisionGroup,
  interactionGroups,
  type initPhysics,
} from '../physics';
import { batchStaticGeometry } from '../render/staticBatch';
import type { EnemyDefinition } from './enemySchema';
import { LaserTurretView } from './machineViews';
import { enemyDefinitions, mountedDefinition } from './registry';
import { TurretView } from './turretView';
import type { EnemySnapshot, EnemyVisual } from './types';

interface Post {
  view: TurretView | LaserTurretView;
  collider: Collider;
  loaded: boolean;
}

/**
 * Uśpione wieżyczki na stałych stanowiskach spotkań (`mounted` w danych poziomu): stoją od wczytania
 * mapy ze zgaszonym okiem i są zwykłą przeszkodą. Gdy spotkanie wystawia wroga, żywa wieżyczka
 * zajmuje to samo miejsce, więc nic nie wyrasta na oczach gracza.
 */
export class MountPosts {
  readonly root = new Group();
  private readonly posts = new Map<string, Post>();
  /**
   * Uśpione wieżyczki się nie ruszają, więc wszystkie razem rysuje po jednej siatce na materiał.
   * Kopia powstaje po wczytaniu modeli i od nowa po każdej zmianie stanowisk.
   */
  private merged?: Group;
  private readonly geometries = new Set<BufferGeometry>();

  constructor(
    private readonly rapier: Awaited<ReturnType<typeof initPhysics>>,
    private readonly world: World,
    private readonly loadModels = true,
  ) {
    this.root.name = 'mount-posts';
  }

  get keys(): string[] {
    return [...this.posts.keys()];
  }

  place(key: string, enemyId: string, position: Vec3, yaw: number): void {
    if (this.posts.has(key)) return;
    const definition = mountedDefinition(enemyDefinitions.get(enemyId), true);
    if (!definition?.body) throw new Error(`Brak wieżyczki ${enemyId}.`);
    const view = this.view(definition, position, yaw);
    view.render(1);
    this.root.add(view.root);
    const { radius, height, centerY } = definition.body;
    const collider = this.world.createCollider(
      this.rapier.ColliderDesc.cylinder(height / 2, radius)
        .setTranslation(position.x, position.y + centerY, position.z)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    const post = { view, collider, loaded: false };
    void view.loaded.then(() => {
      post.loaded = true;
    });
    this.posts.set(key, post);
    this.split();
  }

  private view(definition: EnemyDefinition, position: Vec3, yaw: number) {
    const snapshot: EnemySnapshot = {
      position: { ...position },
      yaw,
      speed: 0,
      state: 'idle',
      stateTimeS: 0,
      distance: 0,
    };
    const visual: EnemyVisual = {
      definition,
      previous: snapshot,
      current: snapshot,
      removed: false,
      dormant: true,
    };
    return definition.kind === 'beamTurret'
      ? new LaserTurretView(visual, this.loadModels)
      : new TurretView(visual, this.loadModels);
  }

  remove(key: string): void {
    const post = this.posts.get(key);
    if (!post) return;
    post.view.dispose();
    this.world.removeCollider(post.collider, false);
    this.posts.delete(key);
    this.split();
  }

  private merge(): void {
    const merged = new Group();
    for (const { view } of this.posts.values()) {
      view.render(1);
      merged.add(view.root.clone());
      view.root.visible = false;
    }
    batchStaticGeometry(merged, this.geometries);
    this.merged = merged;
    this.root.add(merged);
  }

  /** Wraca do osobnych widoków; najbliższa klatka złoży je ponownie. */
  private split(): void {
    this.merged?.removeFromParent();
    this.merged = undefined;
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.clear();
    for (const { view } of this.posts.values()) view.render(1);
  }

  clear(): void {
    for (const key of this.keys) this.remove(key);
  }

  render(): void {
    if (this.merged || !this.posts.size) return;
    const posts = [...this.posts.values()];
    if (posts.every((post) => post.loaded)) this.merge();
    else for (const { view } of posts) view.render(1);
  }
}
