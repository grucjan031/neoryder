import { Group } from 'three';
import { shuttlePosition } from '../../world/shuttles';
import type { ShuttleDefinition } from '../../world/shuttles';
import { cloneCityModel } from '../cityModels';

/** Model jeżdżący po szynie; ten sam czas świata co ruchoma bryła pocisków (`src/world/shuttles.ts`). */
export class Shuttle {
  readonly root = new Group();
  private disposed = false;
  readonly line?: string;

  constructor(private readonly def: ShuttleDefinition) {
    if (def.drive) this.line = def.drive;
    this.root.name = 'shuttle';
    this.root.rotation.y = def.yaw ?? 0;
    this.root.scale.setScalar(def.scale ?? 1);
    void cloneCityModel(def.model).then((clone) => {
      if (clone && !this.disposed) this.root.add(clone);
    });
    this.update(0);
  }

  update(timeS: number): void {
    this.root.position.copy(shuttlePosition(this.def, timeS));
  }

  /** Geometria i materiały należą do cache modeli. */
  dispose(): void {
    this.disposed = true;
    this.root.removeFromParent();
    this.root.clear();
  }
}
