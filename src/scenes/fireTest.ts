import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Scene as ThreeScene } from 'three';
import type { GameContext } from '../core/context';
import { tuning } from '../core/tuning';
import { CityDressing } from '../render/city/dressing';
import { disposeCityGroup } from '../render/city/resources';
import { loadDecor } from '../render/cityModels';
import { createStyleLights } from '../render/lights';
import { SceneAtmosphere } from '../render/sceneAtmosphere';
import type { Scene } from './index';

const barrels = [
  [-0.75, 2.2],
  [2.4, 0.6],
  [-3.6, -1.6],
  [0.0, -3.2],
  [4.6, -4.7],
  [-5.5, -6.4],
  [-1.6, -8.0],
  [2.4, -9.1],
  [6.0, -10.0],
  [-4.3, -11.8],
] as const;

export class FireTest implements Scene {
  readonly id = 'fire-test';
  private readonly root = new Group();
  private readonly models = new Group();
  private readonly lights = createStyleLights();
  private ctx!: GameContext;
  private atmosphere?: SceneAtmosphere;
  private dressing?: CityDressing;

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    this.atmosphere = new SceneAtmosphere(
      three,
      'neonStreet',
      this.id,
      0,
      undefined,
      undefined,
      ctx.camera,
      undefined,
      true,
    );
    tuning.render.skyGradient = 0;
    three.background = new Color('#0e1118');
    three.add(this.root);
    this.root.add(this.models, this.lights);

    const floor = new MeshStandardMaterial({
      color: '#343846',
      roughness: 0.96,
    });
    const structure = new MeshStandardMaterial({
      color: '#424750',
      roughness: 0.9,
    });
    const box = (
      material: MeshStandardMaterial,
      size: [number, number, number],
      position: [number, number, number],
    ): void => {
      const mesh = new Mesh(new BoxGeometry(...size), material);
      mesh.position.set(...position);
      this.root.add(mesh);
    };
    box(floor, [18, 0.4, 24], [0, -0.2, -4]);
    box(structure, [18, 6, 0.5], [0, 3, -16]);
    box(structure, [0.5, 6, 24], [-9, 3, -4]);
    box(structure, [0.5, 6, 24], [9, 3, -4]);
    for (const z of [-3, -9, -15]) {
      box(structure, [0.65, 6, 0.65], [-7.2, 3, z]);
      box(structure, [0.65, 6, 0.65], [7.2, 3, z]);
      box(structure, [15, 0.56, 0.62], [0, 5.5, z]);
    }

    const theme = this.atmosphere.theme;
    this.dressing = new CityDressing(
      this.root,
      {
        weather: 'abandonedHall',
        ambientFx: barrels.map(([x, z]) => ({
          kind: 'fire',
          position: { x, y: 0.89, z },
        })),
        lights: barrels.map(([x, z], i) => ({
          position: { x, y: 1.32, z },
          color: i % 2 === 0 ? '#ff9a3c' : '#ffb347',
          intensity: 3.2,
          range: 10,
          groundGlow: false,
          floorY: 0,
          flicker: { pattern: 'fire' },
        })),
      },
      { ...theme, rain: { ...theme.rain, enabled: false } },
      0,
      this.id,
      ctx.audio,
    );
    this.lights.sync();
    ctx.camera?.position.set(1.7, 2.55, 6.05);
    ctx.camera?.lookAt(0, 1.9, -4.4);
    ctx.camera?.updateMatrixWorld();
    await loadDecor(
      this.models,
      barrels.map(([x, z], i) => ({
        model: 'hw_fire_barrel',
        position: { x, y: 0, z },
        yaw: i * 0.7,
      })),
      true,
    );
    for (const model of this.models.children) {
      // Próbka pokazuje nowy VFX nad wsadem istniejącego modelu beczki.
      model.getObjectByName('fire')?.removeFromParent();
      model.getObjectByName('fire_core')?.removeFromParent();
    }
  }

  step(dt: number): void {
    this.dressing?.step(dt);
  }

  render(_alpha: number, frameDt = 0): void {
    this.lights.sync();
    this.dressing?.render(frameDt, this.ctx.camera);
  }

  dispose(): void {
    this.dressing?.dispose();
    this.atmosphere?.dispose();
    // Geometrie i materiały modeli należą do cache'u modeli miasta.
    this.models.removeFromParent();
    this.models.clear();
    disposeCityGroup(this.root);
  }
}
