import {
  Box3,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Camera,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AmbientFx } from '../vfx/ambientFx';
import { tuning } from '../core/tuning';
import type { Vec3 } from '../core/math';
import type { LevelDefinition } from '../world/levelSchema';
import { palette } from './palette';

/** Dwie nieruchome pozy tłumu dzielą materiał i macierze instancji. */
function civilianPose(kneeling: boolean): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const skin = tuning.hub.npcSkinColor;
  const coat = '#627083';
  const trousers = '#374153';
  const box = () => new BoxGeometry();
  const round = () => new SphereGeometry(0.5, 10, 8);
  const fabric = () => new CylinderGeometry(0.42, 0.5, 1, 10);
  const part = (
    geo: BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    pitch = 0,
  ) => {
    geo.scale(width, height, depth).rotateX(pitch).translate(x, y, z);
    const rgb = new Color(color);
    const colors = new Float32Array(geo.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    parts.push(geo);
  };
  const hips = kneeling ? 0.46 : 0.92;
  const lean = kneeling ? 0.31 : 0.03;
  const forward = kneeling ? 0.11 : 0;
  part(fabric(), coat, 0, hips + 0.22, forward, 0.48, 0.68, 0.34, lean);
  part(
    round(),
    '#484f59',
    0,
    hips + 0.51,
    forward * 1.65,
    0.42,
    0.19,
    0.33,
    lean,
  );
  part(round(), skin, 0, hips + 0.67, forward * 2.2, 0.255, 0.31, 0.255, lean);
  part(
    round(),
    '#303138',
    0,
    hips + 0.75,
    forward * 2.2 - 0.021,
    0.264,
    0.19,
    0.267,
    lean,
  );
  for (const side of [-1, 1]) {
    const x = side * 0.115;
    if (kneeling) {
      part(fabric(), trousers, x, 0.31, 0.09, 0.19, 0.46, 0.21, -0.48);
      part(fabric(), trousers, x, 0.11, -0.04, 0.17, 0.37, 0.18, Math.PI / 2);
      part(box(), '#23272d', x, 0.09, -0.27, 0.16, 0.16, 0.19);
    } else {
      part(fabric(), trousers, x, 0.49, 0, 0.18, 0.79, 0.2);
      part(box(), '#23272d', x, 0.09, 0.03, 0.16, 0.17, 0.25);
    }
    part(
      fabric(),
      coat,
      side * 0.228,
      hips + 0.21,
      forward,
      0.135,
      0.51,
      0.15,
      -lean,
    );
    part(
      round(),
      skin,
      side * 0.24,
      hips - 0.075,
      forward * 1.8,
      0.096,
      0.16,
      0.1,
    );
  }
  const geometry = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return geometry;
}

export class ChorusView {
  private readonly group = new Group();
  private readonly transform = new Object3D();
  private readonly bead = new SphereGeometry(1, 12, 8);
  private readonly standing = civilianPose(false);
  private readonly kneeling = civilianPose(true);
  private readonly cloth = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
  });
  private readonly red = new Color(palette.enemy);
  private readonly signal = new MeshBasicMaterial({
    color: this.red,
    toneMapped: false,
  });
  private readonly coreMaterial = new MeshBasicMaterial({
    color: '#ffc993',
    toneMapped: false,
  });
  private readonly casing = new MeshBasicMaterial({
    color: this.red,
    wireframe: true,
    transparent: true,
    opacity: 0.65,
    toneMapped: false,
  });
  private readonly rings: Mesh<TorusGeometry, MeshStandardMaterial>[] = [];
  private readonly cables: Mesh[] = [];
  private readonly cableMaterial = new MeshStandardMaterial({
    color: '#25272a',
    roughness: 0.55,
  });
  private readonly faults: AmbientFx;
  private readonly shell = new BoxGeometry(1.38, 1.04, 1.04, 5, 4, 4);
  private readonly shutter = new Mesh(this.shell, this.casing);
  private readonly core = new Mesh(
    new BoxGeometry(1.2, 0.9, 0.9),
    this.coreMaterial,
  );
  private readonly light = new PointLight(this.red, 0, 22);
  private readonly crowd;
  private readonly implants;
  private readonly emitter = new Mesh(this.bead, this.signal);
  private readonly amplifiers: Mesh[] = [];
  private readonly enemies = new InstancedMesh(
    this.bead,
    this.signal,
    tuning.level.maxAlive,
  );

  private readonly coveredMeshes: { mesh: Mesh; bounds: Box3 }[] = [];
  private readonly screens: LevelDefinition['blocks'];
  constructor(level: LevelDefinition, root: Group) {
    this.screens = (level.sightScreenBlocks ?? []).map(
      (index) => level.blocks[index]!,
    );
    root.updateWorldMatrix(true, true);
    for (const name of ['mission-static', 'grid-models'])
      root.getObjectByName(name)?.traverseVisible((mesh) => {
        if (mesh instanceof Mesh && !mesh.children.length)
          this.coveredMeshes.push({
            mesh,
            bounds: new Box3().setFromObject(mesh),
          });
      });
    const relay = level.chorusRelay!;
    const civilians = level.civilians ?? [];
    this.crowd = new InstancedMesh(this.standing, this.cloth, civilians.length);
    this.crowd.name = 'chorus-crowd';
    this.implants = new InstancedMesh(this.bead, this.signal, civilians.length);
    this.implants.name = 'chorus-implants';
    this.group.name = 'chorus-view';
    this.signal.userData.bloom = this.coreMaterial.userData.bloom = true;
    const shades = ['#e9e5dd', '#afb7bd', '#ddc4ad', '#c4c7cc'];
    for (const [i, { position, yaw = 0 }] of civilians.entries()) {
      this.transform.position.copy(position);
      this.transform.rotation.set(0, yaw, 0);
      const height = [1, 0.96, 1.04][i % 3]!;
      this.transform.scale.setScalar(height);
      this.transform.updateMatrix();
      this.crowd.setMatrixAt(i, this.transform.matrix);
      this.crowd.setColorAt(i, new Color(shades[i % shades.length]!));
      this.transform.translateX(0.125 * height);
      this.transform.translateZ(0.033 * height);
      this.transform.position.y += 1.625 * height;
      this.transform.scale.setScalar(0.024);
      this.transform.updateMatrix();
      this.implants.setMatrixAt(i, this.transform.matrix);
    }
    this.light.name = 'chorus-emitter-light';
    this.emitter.position.copy(relay.emitter);
    this.emitter.scale.setScalar(0.25);
    this.light.userData.grid = false;
    for (const [i, diameter] of [1.6, 1.2, 0.9].entries()) {
      const ring = new Mesh(
        new TorusGeometry(diameter / 2 - 0.05, 0.05, 8, 32),
        new MeshStandardMaterial({
          color: '#451915',
          emissive: this.red,
          toneMapped: false,
        }),
      );
      ring.name = 'chorus-ring-' + i;
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(relay.emitter);
      ring.position.y -= 0.25 + ((2 - i) * 7) / 3;
      ring.userData.bloom = true;
      this.rings.push(ring);
      this.group.add(ring);
    }
    const transformer = level.decor?.find(
      (d) => d.model === 'power_transformer',
    )?.position;
    const ducts: BufferGeometry[] = [],
      collars: BufferGeometry[] = [];
    for (let i = 0; transformer && i < 5; i++) {
      const end = new Vector3(transformer.x + i * 0.19, 0.09, transformer.z);
      const start = new Vector3(
        relay.emitter.x + i * 0.19,
        0.09,
        relay.emitter.z,
      );
      const direction = end.clone().sub(start);
      const length = direction.length();
      direction.normalize();
      const cylinder = (radius: number, height: number, at: number) => {
        const geometry = new CylinderGeometry(radius, radius, height, 10);
        geometry
          .rotateZ(-Math.PI / 2)
          .rotateY(-Math.atan2(direction.z, direction.x));
        const mid = start.clone().addScaledVector(direction, at);
        return geometry.translate(mid.x, mid.y, mid.z);
      };
      ducts.push(cylinder(0.075, length, length / 2));
      for (let at = 1; at < length; at += 2)
        collars.push(cylinder(0.082, 0.11, at));
    }
    for (const [parts, material] of [
      [ducts, this.cableMaterial],
      [collars, this.signal],
    ] as const) {
      if (!parts.length) continue;
      const mesh = new Mesh(mergeGeometries(parts)!, material);
      this.group.add(mesh);
      this.cables.push(mesh);
      parts.forEach((g) => g.dispose());
    }
    this.faults = new AmbientFx(
      [
        { kind: 'steam', position: relay.position },
        { kind: 'sparks', position: relay.position },
      ],
      1.3,
    );
    this.group.add(this.faults.root);
    this.light.position.copy(relay.emitter);
    this.core.position.copy(relay.position);
    this.core.name = 'chorus-core';
    this.shutter.position.copy(relay.position);
    this.shutter.name = 'chorus-shield';
    this.enemies.frustumCulled = false;
    this.enemies.count = 0;
    this.enemies.name = 'chorus-soldiers';
    this.group.add(
      this.crowd,
      this.implants,
      this.enemies,
      this.core,
      this.shutter,
      this.emitter,
      this.light,
    );
    for (const id of relay.amplifiers) {
      const lamp = new Mesh(this.bead, this.signal);
      lamp.position.copy(level.objectivePositions[id]!);
      lamp.name = id;
      lamp.position.y += 1.29;
      lamp.position.z += 0.85;
      lamp.scale.setScalar(0.078);
      this.amplifiers.push(lamp);
      this.group.add(lamp);
    }
    root.add(this.group);
    this.update(0, true, [], false, [], false);
  }

  /** Rzut ośmiu narożników AABB na płaszczyznę płyty musi mieścić się w całości na jej powierzchni. */
  cullCovered(eye: Vec3): void {
    for (const { mesh, bounds } of this.coveredMeshes) {
      mesh.visible = !this.screens.some(({ position: p, size }) => {
        if (eye.x < p.x ? bounds.min.x <= p.x : bounds.max.x >= p.x)
          return false;
        for (const x of [bounds.min.x, bounds.max.x]) {
          const ratio = (p.x - eye.x) / (x - eye.x);
          if (
            ratio <= 0 ||
            ratio >= 1 ||
            eye.y + (bounds.min.y - eye.y) * ratio < p.y - size.y / 2 ||
            eye.y + (bounds.max.y - eye.y) * ratio > p.y + size.y / 2 ||
            eye.z + (bounds.min.z - eye.z) * ratio < p.z - size.z / 2 ||
            eye.z + (bounds.max.z - eye.z) * ratio > p.z + size.z / 2
          )
            return false;
        }
        return true;
      });
    }
  }

  update(
    phase: number,
    active: boolean,
    enemies: readonly Vec3[],
    flashes: boolean,
    disabledAmplifiers: readonly boolean[],
    open: boolean,
    frameDt = 0,
    camera?: Camera,
  ): void {
    // Długi, słabszy rozbłysk na półtakt i krótki błysk przy uderzeniu.
    const pulse = Math.max(0, 1 - phase / 0.14);
    const warning = phase >= 0.5 ? Math.max(0, 1 - (phase - 0.5) / 0.23) : 0;
    const intensity = flashes ? 0.17 + 0.83 * pulse + 0.45 * warning : 0.63;
    this.signal.color
      .copy(this.red)
      .multiplyScalar(active ? 2.8 * intensity : 0);
    for (const [i, ring] of this.rings.entries()) {
      const rise = Math.max(0, 1 - Math.abs(phase - (0.5 + i / 6)) * 8);
      ring.material.emissiveIntensity = active
        ? flashes
          ? 1 + 3 * Math.max(pulse, rise)
          : 2
        : 0;
    }
    this.faults.root.visible = !active;
    if (!active && camera) this.faults.update(frameDt, frameDt, camera);
    this.coreMaterial.color.set(
      this.shutter.visible && open && flashes ? '#ffffff' : '#b68264',
    );
    this.light.intensity = active ? 80 * intensity : 0;
    this.light.visible = this.emitter.visible = this.implants.visible = active;
    this.crowd.geometry = active ? this.standing : this.kneeling;
    this.shutter.visible = active && !open;
    this.core.visible = true;
    this.enemies.count = active
      ? Math.min(enemies.length, this.enemies.instanceMatrix.count)
      : 0;
    for (let i = 0; i < this.enemies.count; i++) {
      this.transform.position.copy(enemies[i]!);
      this.transform.position.y += 1.43;
      this.transform.rotation.set(0, 0, 0);
      this.transform.scale.set(0.39, 0.038, 0.28);
      this.transform.updateMatrix();
      this.enemies.setMatrixAt(i, this.transform.matrix);
    }
    if (this.enemies.count) this.enemies.instanceMatrix.needsUpdate = true;
    for (const [i, lamp] of this.amplifiers.entries())
      lamp.visible = active && !disabledAmplifiers[i];
  }

  dispose(): void {
    this.group.removeFromParent();
    this.light.dispose();
    this.faults.dispose();
    this.core.geometry.dispose();
    this.cableMaterial.dispose();
    this.cables.forEach((m) => m.geometry.dispose());
    for (const ring of this.rings) {
      ring.geometry.dispose();
      ring.material.dispose();
    }
    for (const mesh of [this.crowd, this.implants, this.enemies])
      mesh.dispose();
    for (const geometry of [
      this.standing,
      this.kneeling,
      this.bead,
      this.shell,
    ])
      geometry.dispose();
    for (const material of [
      this.cloth,
      this.casing,
      this.signal,
      this.coreMaterial,
    ])
      material.dispose();
  }
}
