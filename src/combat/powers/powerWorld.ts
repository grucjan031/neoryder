import type { Vec3 } from '../../core/math';

export interface PowerBodyState {
  /** Środek kapsuły gracza. */
  position: Vec3;
  height: number;
  yaw: number;
  grounded: boolean;
}

/** Świat widziany przez moce, które przenoszą gracza albo przywołują istoty. */
export interface PowerWorld {
  body(): PowerBodyState;
  /** Czy stojący gracz zmieści się w punkcie (środek kapsuły) bez wnikania w geometrię. */
  fits(center: Vec3): boolean;
  /** Przenosi gracza (środek kapsuły); zeruje prędkość. */
  teleport(center: Vec3): void;
  /** Czy odcinek nie przecina geometrii świata. */
  clear(from: Vec3, to: Vec3): boolean;
  /** Wysokość podłogi pod punktem, najwyżej `maxDropM` niżej; `null` = przepaść. */
  ground(point: Vec3, maxDropM: number): number | null;
  /** Następny punkt trasy po podłodze pokoju; `null` = brak siatki, idź prosto. */
  next(from: Vec3, to: Vec3): Vec3 | null;
}
