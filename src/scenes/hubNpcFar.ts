import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Matrix3,
  Matrix4,
  MeshToonMaterial,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import type {
  Bone,
  Color,
  Mesh,
  Object3D,
  Skeleton,
  WebGLProgramParametersWithUniforms,
} from 'three';
import { gradientMap } from '../render/materials';
import { KEEP_HUE_GLSL } from './hubResidents';

/**
 * Część postaci scalana na dystans: kolor (mnożony przez kolory wierzchołków), obwódka w akcencie
 * i wyrównanie barwy światła jak na skórze. Sztywna siatka na kości (głowa, rekwizyt) dostaje jej wagę.
 */
export interface FarPart {
  mesh: Mesh;
  color: Color;
  rim?: Color;
  keepHue?: boolean;
}

/** Jeden materiał dla wszystkich postaci na dystans; różnice między nimi są w atrybutach wierzchołków. */
export function createFarMaterial(
  rimStrength: number,
  rimPower: number,
): MeshToonMaterial {
  const material = new MeshToonMaterial({
    gradientMap,
    vertexColors: true,
    side: DoubleSide,
  });
  material.name = 'npc_far';
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 npcRim;
        varying vec4 vNpcRim;`,
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvNpcRim = npcRim;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vNpcRim;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vNpcRim.rgb * ${rimStrength.toFixed(2)} * pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), ${rimPower.toFixed(2)});`,
      )
      .replace(
        '#include <opaque_fragment>',
        `if (vNpcRim.a > 0.5) {
        ${KEEP_HUE_GLSL}
        }
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => 'npcFar';
  return material;
}

const identity = new Matrix4();

/** Kość, na której wisi sztywna część, i przejście z osi części do pozy spoczynkowej szkieletu. */
function restOnBone(
  mesh: Mesh,
  skeleton: Skeleton,
): { bone: number; rest: Matrix4 } | null {
  const rest = new Matrix4();
  for (let node: Object3D | null = mesh; node; node = node.parent) {
    const bone = skeleton.bones.indexOf(node as Bone);
    if (bone >= 0)
      return {
        bone,
        rest: rest.premultiply(skeleton.boneInverses[bone]!.clone().invert()),
      };
    node.updateMatrix();
    rest.premultiply(node.matrix);
  }
  return null;
}

/**
 * Scala skórowane części jednej postaci w jedną siatkę na tym samym szkielecie: jedno wywołanie rysowania
 * na przebieg zamiast kilku. Zwraca `null`, gdy części nie dają się bezpiecznie połączyć.
 */
export function mergeFarBody(
  parts: readonly FarPart[],
  material: MeshToonMaterial,
): SkinnedMesh | null {
  const first = parts[0]?.mesh;
  if (!(first instanceof SkinnedMesh) || !first.parent || parts.length < 2)
    return null;
  const rests = parts.map(({ mesh }) =>
    mesh instanceof SkinnedMesh
      ? mesh.skeleton === first.skeleton && mesh.bindMatrix.equals(identity)
        ? { bone: -1, rest: identity }
        : null
      : restOnBone(mesh, first.skeleton),
  );
  if (rests.includes(null)) return null;
  const position: number[] = [];
  const normal: number[] = [];
  const joints: number[] = [];
  const weights: number[] = [];
  const colors: number[] = [];
  const rims: number[] = [];
  const triangles: number[] = [];
  const point = new Vector3();
  const turn = new Matrix3();
  for (const [part, { mesh, color, rim, keepHue }] of parts.entries()) {
    const { geometry } = mesh;
    const { bone, rest } = rests[part]!;
    turn.getNormalMatrix(rest);
    const [p, n, si, sw] = [
      geometry.getAttribute('position'),
      geometry.getAttribute('normal'),
      geometry.getAttribute('skinIndex'),
      geometry.getAttribute('skinWeight'),
    ];
    const tint = (mesh.material as MeshToonMaterial).vertexColors
      ? geometry.getAttribute('color')
      : undefined;
    const index = geometry.getIndex();
    const start = position.length / 3;
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(rest);
      position.push(point.x, point.y, point.z);
      point.fromBufferAttribute(n, i).applyMatrix3(turn).normalize();
      normal.push(point.x, point.y, point.z);
      for (let k = 0; k < 4; k++) {
        joints.push(bone < 0 ? si.getComponent(i, k) : k ? 0 : bone);
        weights.push(bone < 0 ? sw.getComponent(i, k) : k ? 0 : 1);
      }
      colors.push(
        color.r * (tint?.getX(i) ?? 1),
        color.g * (tint?.getY(i) ?? 1),
        color.b * (tint?.getZ(i) ?? 1),
      );
      rims.push(rim?.r ?? 0, rim?.g ?? 0, rim?.b ?? 0, keepHue ? 1 : 0);
    }
    const count = index?.count ?? p.count;
    for (let i = 0; i < count; i++)
      triangles.push(start + (index?.getX(i) ?? i));
  }
  const geometry = new BufferGeometry();
  const float = (values: number[], size: number): Float32BufferAttribute =>
    new Float32BufferAttribute(values, size);
  geometry.setAttribute('position', float(position, 3));
  geometry.setAttribute('normal', float(normal, 3));
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', float(weights, 4));
  geometry.setAttribute('color', float(colors, 3));
  geometry.setAttribute('npcRim', float(rims, 4));
  geometry.setIndex(triangles);
  const merged = new SkinnedMesh(geometry, material);
  merged.name = 'npc_far';
  merged.boundingSphere = first.boundingSphere;
  merged.bind(first.skeleton, first.bindMatrix);
  first.parent.add(merged);
  return merged;
}
