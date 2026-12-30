import {
  BufferGeometry,
  FrontSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import type { Group } from 'three';
import { glowSurface } from './bossMarks';

interface EchoStyle {
  bladeColor: string;
  bladeCoreColor: string;
  bladeRadiusM: number;
  bladeGlowRadiusM: number;
}

// Przekroje dwóch łuków wzdłuż osi +Y. Długość i zapłon ustawia gniazdo bossa.
export function echoGeometry(
  radius: number,
  thickness: number,
): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const sides = 8;
  function section(y: number, x: number, z: number, r: number, first = false) {
    const base = positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides;
      positions.push(
        radius * (x * 1.15 - z * 0.6) + thickness * r * Math.cos(angle),
        y,
        radius * (z + x * 1.05) + thickness * r * Math.sin(angle),
      );
      if (first) continue;
      const a = base + i,
        b = base + ((i + 1) % sides);
      indices.push(a - sides, a, b, b, b - sides, a - sides);
    }
  }
  section(0, 0, 0, 0, true);
  section(0.035, 0, 0, 1.22);
  section(0.12, -1.1, 0, 1.05);
  section(0.25, -2, 0, 0.93);
  section(0.48, -2.15, 0, 0.79);
  section(0.72, -1.65, 0, 1.03);
  section(0.84, -1, 0, 1.4);
  section(1, 0, 0, 0);
  // Węższy powrót echa, z pustym prześwitem i skrętem widocznym z boku.
  section(0.04, 0, 0, 0, true);
  section(0.16, 1.95, 0.8, 0.58);
  section(0.29, 2.9, 1.25, 0.54);
  section(0.55, 2.15, 1, 0.44);
  section(0.74, 1.25, 0.5, 0.5);
  section(0.84, -1, 0, 0);
  // Pierścień emitera leży w płaszczyźnie XZ.
  for (let i = 0; i <= 24; i++) {
    const a = (i * Math.PI) / 12;
    const base = positions.length / 3;
    for (let j = 0; j < sides; j++) {
      const b = (j * Math.PI) / 4;
      const d = radius * 4.2 + thickness * 0.4 * Math.cos(b);
      positions.push(
        Math.cos(a) * d,
        0.082 + thickness * 0.4 * Math.sin(b),
        Math.sin(a) * d,
      );
      if (!i) continue;
      const p = base + j,
        q = base + ((j + 1) % sides);
      indices.push(p - sides, q, p, q, p - sides, q - sides);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

export function attachEchoBlade(
  root: Group,
  name: string,
  k: EchoStyle,
  own: <T extends { dispose(): void }>(value: T) => T,
): void {
  const add = (thickness: number, mat: MeshBasicMaterial) => {
    const mesh = new Mesh(
      own(echoGeometry(k.bladeRadiusM, thickness)),
      own(mat),
    );
    mesh.userData.noOutline = true;
    mesh.frustumCulled = false;
    mesh.name = name;
    root.add(mesh);
  };
  const core = new MeshBasicMaterial({
    color: k.bladeCoreColor,
    toneMapped: false,
  });
  core.userData.bloom = false;
  add(k.bladeRadiusM, core);
  const glow = glowSurface(k.bladeColor, 0.94);
  glow.side = FrontSide;
  glow.userData.bloom = true;
  add(k.bladeGlowRadiusM * 0.52, glow);
  const haze = glowSurface(k.bladeColor, 0.12);
  haze.side = FrontSide;
  haze.userData.bloom = false;
  add(k.bladeGlowRadiusM * 1.32, haze);
}
