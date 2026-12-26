import {
  BoxGeometry,
  Color,
  Float32BufferAttribute,
  MeshBasicMaterial,
} from 'three';

/** Jasność ścian w kolejności BoxGeometry: +X, −X, +Y, −Y, +Z, −Z. */
const FACES = [0.78, 0.62, 1, 0.42, 0.88, 0.52];

/** Bryła Kolosa: ta sama w rękach i w locie. Ściany mają stałe odcienie, więc kształt widać bez światła. */
export function crateGeometry(): BoxGeometry {
  const box = new BoxGeometry(1, 1, 1);
  const tint = new Color();
  const colors = FACES.flatMap((k) => {
    tint.setScalar(k);
    return Array.from({ length: 4 }, () => tint.toArray()).flat();
  });
  box.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return box;
}

export const crateMaterial = () =>
  new MeshBasicMaterial({ color: 0x8a8f96, vertexColors: true });
