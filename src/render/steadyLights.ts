import { PointLight, Vector3, type Object3D } from 'three';

/**
 * Światła o stałej liczbie. Three.js kompiluje od nowa shadery całej sceny, gdy zmieni się liczba
 * widocznych świateł, więc światło ostrza bossa włączane przez `visible` albo znikające razem z modelem
 * zatrzymywało grę na kilka sekund. Tu światło raz dodane do sceny zostaje w niej do końca: zwolnione
 * ma natężenie 0 i czeka na kolejnego właściciela.
 */
const pools = new WeakMap<Object3D, { light: PointLight; free: boolean }[]>();

function poolOf(parent: Object3D) {
  let pool = pools.get(parent);
  if (!pool) pools.set(parent, (pool = []));
  return pool;
}

function grow(parent: Object3D) {
  const light = new PointLight('#ffffff', 0, 1, 2);
  light.name = 'steadyLight';
  parent.add(light);
  const slot = { light, free: true };
  poolOf(parent).push(slot);
  return slot;
}

/** Tworzy z góry miejsce na `count` świateł (np. dla połowy bossa, która pojawi się w trakcie walki). */
export function reserveSteadyLights(parent: Object3D, count: number): void {
  while (poolOf(parent).length < count) grow(parent);
}

export class SteadyLight {
  private slot?: { light: PointLight; free: boolean };

  constructor(
    private readonly color: string,
    private readonly rangeM: number,
  ) {}

  /** `source`: obiekt, przy którym świeci (punkt `offsetY` w jego układzie). */
  update(
    parent: Object3D | null,
    source: Object3D,
    offsetY: number,
    intensity: number,
  ): void {
    if (!this.slot) {
      if (!parent) return;
      this.slot = poolOf(parent).find((s) => s.free) ?? grow(parent);
      this.slot.free = false;
      this.slot.light.color.set(this.color);
      this.slot.light.distance = this.rangeM;
    }
    const light = this.slot.light;
    light.intensity = intensity;
    if (intensity <= 0) return;
    light.position.copy(
      point.set(0, offsetY, 0).applyMatrix4(source.matrixWorld),
    );
    light.parent?.worldToLocal(light.position);
  }

  release(): void {
    if (!this.slot) return;
    this.slot.light.intensity = 0;
    this.slot.free = true;
    this.slot = undefined;
  }
}

const point = new Vector3();
