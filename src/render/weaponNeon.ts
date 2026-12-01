import {
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { palette } from './palette';
import type { WeaponNeon } from '../progression/cosmetics';

export function neonBrightness(
  neon: WeaponNeon | undefined,
  seconds: number,
): number {
  const pulse = neon?.pulse;
  if (!pulse) return 1;
  return (
    pulse.min +
    ((pulse.max - pulse.min) *
      (1 + Math.cos((2 * Math.PI * seconds) / pulse.periodS))) /
      2
  );
}

/** Materiały GLB są współdzielone. Izolujemy tylko świecące paski aktywnego modelu. */
export function applyWeaponNeon(root: Object3D, neon: WeaponNeon | undefined) {
  const restore: (() => void)[] = [];
  const channels = new Set<Color>();
  const tint = new Color(neon?.color ?? palette.cyan);
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const source = node.material;
    if (
      source instanceof MeshBasicMaterial &&
      source.name === 'mat_player_cyan'
    ) {
      const material = source.clone();
      node.material = material;
      channels.add(material.color);
      restore.push(() => {
        node.material = source;
        material.dispose();
      });
    } else if (
      source instanceof MeshStandardMaterial &&
      source.userData.neonStrip
    ) {
      const original = source.emissive.clone();
      channels.add(source.emissive);
      restore.push(() => {
        source.emissive.copy(original);
      });
    }
  });
  const update = (seconds: number) => {
    const value = neonBrightness(neon, seconds);
    for (const channel of channels) channel.copy(tint).multiplyScalar(value);
  };
  update(0);
  return {
    update,
    dispose() {
      for (const reset of restore) reset();
    },
  };
}
