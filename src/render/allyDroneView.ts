import {
  Box3,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  AmbientLight,
  DirectionalLight,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AllyDrone } from '../allies/drone/allyDrone';

let template: ReturnType<GLTFLoader['loadAsync']> | undefined;
export class AllyDroneView {
  readonly root = new Group();
  private readonly beam = new Mesh(
    new CylinderGeometry(0.02, 0.02, 1, 6, 1, true).translate(0, 0.5, 0),
    new MeshBasicMaterial({ color: 0xb1ffd1 }),
  );
  private readonly shell = new MeshStandardMaterial({
    color: 0xe9f5ff,
    emissive: 0x384651,
  });
  private readonly dark = new MeshStandardMaterial({ color: 0x253c49 });
  private readonly lights = new MeshStandardMaterial({
    color: 0x61efff,
    emissive: 0x00d7ef,
  });
  private disposed = false;
  constructor(parent: Group | Scene) {
    parent.add(this.root);
    this.beam.frustumCulled = false;
    this.beam.visible = false;
    this.root.add(this.beam);
    template ??= new GLTFLoader().loadAsync(
      import.meta.env.BASE_URL + 'assets/models/enemy_drone.glb',
    );
    void template
      .then(({ scene }) => {
        if (this.disposed) return;
        const model = scene.clone(true);
        model.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          const name = node.material.name;
          node.material =
            name === 'mat_enemy_glow'
              ? this.lights
              : name === 'mat_enemy_dark'
                ? this.dark
                : this.shell;
        });
        this.root.add(model);
      })
      .catch(() => {
        template = undefined;
      });
  }
  render(drone: AllyDrone, alpha: number) {
    this.root.visible = !drone.health.dead;
    this.root.position.copy(drone.previous).lerp(drone.position, alpha);
    this.beam.visible = !!drone.beam;
    if (drone.beam) {
      this.beam.material.color.setHex(
        drone.role === 'medic' ? 0xb1ffd1 : 0x62efff,
      );
      const delta = new Vector3(
        drone.beam.x - this.root.position.x,
        drone.beam.y - this.root.position.y,
        drone.beam.z - this.root.position.z,
      );
      const length = delta.length();
      this.beam.scale.set(1, length, 1);
      this.beam.quaternion.setFromUnitVectors(
        new Vector3(0, 1, 0),
        delta.divideScalar(length || 1),
      );
    }
  }
  dispose() {
    this.disposed = true;
    this.root.removeFromParent();
    this.beam.geometry.dispose();
    this.beam.material.dispose();
    for (const mat of [this.shell, this.dark, this.lights]) mat.dispose();
  }
}

export function dronePreview(canvas: HTMLCanvasElement): () => void {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(
    35,
    canvas.width / canvas.height,
    0.01,
    100,
  );
  scene.add(new AmbientLight(0xffffff, 2));
  const key = new DirectionalLight(0xffffff, 3);
  key.position.set(1, 3, 2);
  scene.add(key);
  const view = new AllyDroneView(scene);
  const box = new Box3(),
    size = new Vector3(),
    center = new Vector3();
  renderer.setAnimationLoop((time) => {
    if (!canvas.isConnected || !canvas.offsetWidth) return;
    view.root.rotation.y = time * 0.00025;
    box.setFromObject(view.root).getSize(size);
    box.getCenter(center);
    camera.position
      .copy(center)
      .addScaledVector(
        new Vector3(0, 0.45, 1),
        Math.max(size.x, size.y, size.z, 0.1) * 1.8,
      );
    camera.lookAt(center);
    renderer.render(scene, camera);
  });
  return () => {
    renderer.setAnimationLoop(null);
    view.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
