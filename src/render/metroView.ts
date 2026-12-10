import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Object3D,
} from 'three';
import type { MetroState, MetroSystem } from '../world/metro';
import { metroTrain } from '../world/metroSchema';
import { cloneCityModel } from './cityModels';
import text from '../data/ui/metro.pl.json';

const AMBER = '#ffae1a';
const CANVAS = { w: 1024, h: 256 };

interface TrainView {
  root: Group;
  left?: Object3D;
  right?: Object3D;
}
interface Board {
  track: string;
  destination: string;
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  texture?: CanvasTexture;
  context?: CanvasRenderingContext2D | null;
  shown: string;
}

/** Treść tablicy peronowej: sekundy w ostatniej minucie, sygnał przy wjeździe i postoju. */
export function boardStatus(state: MetroState): string {
  if (state.phase === 'stopped') return text.atPlatform;
  if (state.phase === 'arriving') return text.arriving;
  return `${Math.ceil(state.countdownS)} s`;
}

/** Składy i tablice peronowe; odczytuje stan `MetroSystem`, niczego nie symuluje. */
export class MetroView {
  readonly root = new Group();
  private readonly trains = new Map<string, TrainView>();
  private readonly boards: Board[];

  constructor(
    parent: Object3D,
    private readonly metro: MetroSystem,
  ) {
    this.root.name = 'metro';
    parent.add(this.root);
    for (const track of metro.def.tracks) {
      const root = new Group();
      root.name = `metro:${track.id}`;
      root.rotation.y = track.direction > 0 ? 0 : Math.PI;
      root.visible = false;
      this.root.add(root);
      this.trains.set(track.id, { root });
    }
    this.boards = metro.def.boards.map((def) => {
      const canvas =
        typeof document === 'undefined'
          ? undefined
          : document.createElement('canvas');
      const context = canvas?.getContext('2d');
      let texture: CanvasTexture | undefined;
      if (canvas && context) {
        canvas.width = CANVAS.w;
        canvas.height = CANVAS.h;
        texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 4;
      }
      const mesh = new Mesh(
        new PlaneGeometry(def.size.w, def.size.h),
        new MeshBasicMaterial({
          map: texture ?? null,
          color: texture ? 0xffffff : 0x0a0d12,
        }),
      );
      mesh.position.copy(def.position);
      mesh.rotation.y = def.yaw;
      this.root.add(mesh);
      return {
        track: def.track,
        destination: metro.def.tracks.find((t) => t.id === def.track)!
          .destination,
        mesh,
        texture,
        context,
        shown: '',
      };
    });
  }

  async load(): Promise<void> {
    await Promise.all(
      [...this.trains.values()].map(async (view) => {
        const model = await cloneCityModel(this.metro.def.model);
        if (!model) return;
        view.root.add(model);
        view.left = model.getObjectByName('doors_left');
        view.right = model.getObjectByName('doors_right');
      }),
    );
  }

  render(alpha: number): void {
    const slide = metroTrain.doorWidthM / 2 - 0.04;
    this.metro.forEach((track, previous, current) => {
      const view = this.trains.get(track.id)!;
      view.root.visible = current.phase !== 'away';
      view.root.position.set(
        previous.x + (current.x - previous.x) * alpha,
        this.metro.def.floorY,
        track.z,
      );
      const door = previous.door + (current.door - previous.door) * alpha;
      const eased = door * door * (3 - 2 * door);
      if (view.left) view.left.position.x = -slide * eased;
      if (view.right) view.right.position.x = slide * eased;
      for (const board of this.boards)
        if (board.track === track.id) this.draw(board, boardStatus(current));
    });
  }

  private draw(board: Board, status: string): void {
    if (board.shown === status || !board.context || !board.texture) return;
    board.shown = status;
    const c = board.context;
    c.fillStyle = '#06080c';
    c.fillRect(0, 0, CANVAS.w, CANVAS.h);
    c.textBaseline = 'middle';
    c.fillStyle = '#fff1d6';
    c.textAlign = 'left';
    c.font = '600 44px Bahnschrift, "Segoe UI", sans-serif';
    c.fillText(text.direction, 40, 56);
    c.textAlign = 'right';
    c.fillText(text.nextTrain, CANVAS.w - 40, 56);
    c.fillStyle = AMBER;
    c.textAlign = 'left';
    c.font = '700 92px Bahnschrift, "Segoe UI", sans-serif';
    c.fillText(board.destination, 40, 164, 600);
    c.textAlign = 'right';
    c.fillText(status, CANVAS.w - 40, 164, 330);
    // Raster diod, jak na prawdziwej tablicy peronowej.
    c.fillStyle = 'rgba(6,8,12,0.42)';
    for (let y = 0; y < CANVAS.h; y += 5) c.fillRect(0, y, CANVAS.w, 1.5);
    for (let x = 0; x < CANVAS.w; x += 5) c.fillRect(x, 0, 1.5, CANVAS.h);
    board.texture.needsUpdate = true;
  }

  dispose(): void {
    for (const { mesh, texture } of this.boards) {
      texture?.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    // Geometria i materiały składu należą do pamięci podręcznej modeli.
    this.root.removeFromParent();
    this.root.clear();
  }
}
