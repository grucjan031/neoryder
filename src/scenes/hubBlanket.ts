import { MathUtils, PlaneGeometry } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';

const ALONG = 26;
const ACROSS = 22;
const WIDTH = 0.88;
const LENGTH = 1.42;
/** Brzeg koca pod pachami, licząc od środka ciała. */
const CHEST_Z = -0.4;

/**
 * Koc na leżącej postaci (metry, układ łóżka): +Z ku stopom, y = 0 na wierzchu materaca, przykrywa
 * od piersi po stopy. `phase` 0..1 przesuwa fałdy, żeby dwa posłania nie wyglądały tak samo.
 */
export function createBlanketGeometry(phase: number): BufferGeometry {
  const geometry = new PlaneGeometry(WIDTH, LENGTH, ACROSS, ALONG);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, CHEST_Z + LENGTH / 2);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const seed = phase * Math.PI * 2;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const side = Math.abs(x) / (WIDTH / 2);
    // 0 przy piersi, 1 za stopami.
    const down = (z - CHEST_Z) / LENGTH;
    const legs = MathUtils.smoothstep(down, 0.46, 0.72);
    // Tułów z rękami to jeden szeroki garb, od bioder rozchodzi się na nogi, a na końcu podnoszą go stopy.
    const torso = Math.exp(-((x / 0.35) ** 6)) * 0.31;
    // Tkanina napina się między udami, więc rowek jest płytki.
    const thighs =
      Math.exp(-((x / 0.27) ** 4)) *
      (0.22 + 0.03 * Math.min(1, (x / 0.12) ** 2));
    const toes =
      MathUtils.smoothstep(down, 0.8, 0.9) * Math.exp(-((x / 0.26) ** 4)) * 0.3;
    const fold =
      Math.sin(z * 17 + x * 9 + seed) * 0.012 +
      Math.sin(x * 23 - z * 7 + seed * 1.7) * 0.009;
    let y = Math.max(torso * (1 - legs) + thighs * legs, toes) + fold + 0.02;
    // Brzeg opada na materac z boków i za stopami.
    const drop = Math.max(
      MathUtils.smoothstep(side, 0.8, 1),
      MathUtils.smoothstep(down, 0.95, 1),
    );
    y = Math.max(0.012, y * (1 - drop));
    position.setY(i, y);
    position.setX(i, x + Math.sin(z * 11 + seed) * 0.018 * side);
  }
  geometry.computeVertexNormals();
  return geometry;
}
