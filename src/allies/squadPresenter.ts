import {
  CircleGeometry,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Shape,
  ShapeGeometry,
  Vector3,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Action, InputSnapshot } from '../core/input';
import type { Tuning } from '../core/tuning';
import type { EventBus } from '../core/events';
import { AllyView } from '../render/allyView';
import { SquadHud } from '../ui/squadHud';
import { motionReduced } from '../ui/theme/applySettings';
import { ArenaNavigation } from '../world/arenaNavigation';
import type { RoomDefinition } from '../world/roomSchema';
import type { AllyNavigation } from './ally';
import type { AllySquad } from './squad';

/** Kopia wejścia bez jednej akcji (klawisz przejęty przez interakcję z sojusznikiem). */
export function withoutAction(
  input: InputSnapshot,
  action: Action,
): InputSnapshot {
  const strip = (set: ReadonlySet<Action>): ReadonlySet<Action> => {
    if (!set.has(action)) return set;
    const copy = new Set(set);
    copy.delete(action);
    return copy;
  };
  return {
    ...input,
    held: strip(input.held),
    pressed: strip(input.pressed),
    released: strip(input.released),
  };
}

/**
 * Siatka nawigacji sojuszników dla układu bez danych trybu (arena fal, zwykłe pokoje): podłoga
 * na wysokości startu, bez bloków `walkable`. null, gdy siatki nie da się zbudować.
 */
export function buildFloorNavigation(
  layout: Pick<RoomDefinition, 'blocks' | 'playerSpawn'>,
  tuning: Tuning,
): AllyNavigation | null {
  const t = tuning.allies;
  try {
    return new ArenaNavigation({
      ...layout,
      blocks: layout.blocks.map((block) => ({ ...block, walkable: undefined })),
      // Siatka podłogi potrzebuje tylko rozmiaru komórki i prześwitu.
      arena: {
        navigationCellM: t.navCellM,
        navigationClearanceM: t.navClearanceM,
      },
    } as unknown as RoomDefinition);
  } catch {
    return null;
  }
}

const ORDER_MARKER_COLOR = 0x36efff;
const MOVE_START_RADIUS_M = 0.6;
const MOVE_RADIUS_M = 1.4;
const MOVE_EXPANSION_S = 0.4;
const MOVE_FLOOR_OFFSET_M = 0.03;
const MOVE_SEGMENTS = 10;
const FOCUS_SIZE_M = 0.9;
const FOCUS_DEPTH_OFFSET_M = 0.55;
const FOCUS_PULSE_AMPLITUDE = 0.08;
const FOCUS_PULSE_PERIOD_S = 2;

function moveMarkerGeometry() {
  const angle = (2 * Math.PI) / MOVE_SEGMENTS;
  const segments = Array.from(
    { length: MOVE_SEGMENTS },
    (_, i) =>
      new RingGeometry(
        MOVE_RADIUS_M - 0.08,
        MOVE_RADIUS_M,
        8,
        1,
        i * angle,
        0.68 * angle,
      ),
  );
  const parts = [...segments, new CircleGeometry(0.12, 16)];
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

function focusMarkerGeometry(): ShapeGeometry {
  const half = FOCUS_SIZE_M / 2;
  const arm = 0.2;
  const thickness = 0.06;
  const corners: Shape[] = [];
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const corner = new Shape();
      corner.moveTo(x * half, y * half);
      corner.lineTo(x * (half - arm), y * half);
      corner.lineTo(x * (half - arm), y * (half - thickness));
      corner.lineTo(x * (half - thickness), y * (half - thickness));
      corner.lineTo(x * (half - thickness), y * (half - arm));
      corner.lineTo(x * half, y * (half - arm));
      corner.closePath();
      corners.push(corner);
    }
  }
  return new ShapeGeometry(corners);
}

/**
 * Widoki sojuszników i HUD drużyny wspólne dla scen walki (`RoomScene`, arena): tworzy widoki
 * w miarę dołączania sojuszników, interpoluje pozy w `render(alpha)` i sprząta po sobie.
 */
export class SquadPresenter {
  private readonly views = new Map<string, AllyView>();
  private readonly hud?: SquadHud;
  setDrone(drone?: import('./drone/allyDrone').AllyDrone): void {
    this.hud?.setDrone(drone);
  }
  private readonly moveMarker = new Mesh(
    moveMarkerGeometry(),
    new MeshBasicMaterial({
      color: ORDER_MARKER_COLOR,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private readonly focusMarker = new Mesh(
    focusMarkerGeometry(),
    new MeshBasicMaterial({ color: ORDER_MARKER_COLOR, toneMapped: false }),
  );
  private readonly offOrder: () => void;
  private moveAgeS = MOVE_EXPANSION_S;
  private focusAgeS = 0;

  constructor(
    private readonly squad: AllySquad,
    private readonly root: Group,
    private readonly tuning: Tuning,
    bus: EventBus,
    private readonly loadModels: boolean,
  ) {
    this.moveMarker.name = 'squadMoveMarker';
    this.moveMarker.rotation.x = -Math.PI / 2;
    this.focusMarker.name = 'squadFocusMarker';
    const parentRotation = new Quaternion();
    const cameraRotation = new Quaternion();
    const center = new Vector3();
    const toCamera = new Vector3();
    this.focusMarker.onBeforeRender = (_renderer, _scene, camera) => {
      root.getWorldQuaternion(parentRotation);
      camera.getWorldQuaternion(cameraRotation);
      this.focusMarker.quaternion
        .copy(parentRotation.invert())
        .multiply(cameraRotation);
      this.focusMarker.updateMatrixWorld();

      // Przesunięcie wzdłuż promienia widzenia odsłania klamry przed hurtboxem.
      const matrix = this.focusMarker.matrixWorld;
      center.setFromMatrixPosition(matrix);
      toCamera.setFromMatrixPosition(camera.matrixWorld).sub(center);
      const distance = toCamera.length();
      if (distance > 0) {
        const shift = Math.min(FOCUS_DEPTH_OFFSET_M, distance * 0.15);
        matrix.setPosition(center.addScaledVector(toCamera, shift / distance));
      }
    };
    for (const marker of [this.moveMarker, this.focusMarker]) {
      marker.userData.noOutline = true;
      marker.visible = false;
      root.add(marker);
    }
    this.offOrder = bus.on('ally_order', ({ order }) => {
      if (order === 'move') this.moveAgeS = 0;
    });
    if (typeof document !== 'undefined')
      this.hud = new SquadHud(bus, () => tuning.allies.barkShowS);
  }

  render(
    alpha: number,
    frameDt: number,
    camera: { x: number; y: number; z: number } | undefined,
    canRevive: boolean,
  ): void {
    const { squad } = this;
    const order = squad.order;
    this.moveMarker.visible = squad.size > 0 && order.order === 'move';
    const target = squad.focusTarget;
    this.focusMarker.visible = squad.size > 0 && !!target;
    if (this.moveMarker.visible || this.focusMarker.visible) {
      const reduced = typeof document !== 'undefined' && motionReduced();
      if (order.order === 'move') {
        this.moveMarker.position.set(
          order.point.x,
          order.point.y + MOVE_FLOOR_OFFSET_M,
          order.point.z,
        );
        const t = reduced ? 1 : this.moveAgeS / MOVE_EXPANSION_S;
        const radius =
          MOVE_START_RADIUS_M +
          (MOVE_RADIUS_M - MOVE_START_RADIUS_M) * (1 - (1 - t) ** 2);
        this.moveMarker.scale.setScalar(radius / MOVE_RADIUS_M);
        this.moveAgeS = Math.min(this.moveAgeS + frameDt, MOVE_EXPANSION_S);
      }
      if (target) {
        this.focusMarker.position.set(
          target.position.x,
          target.position.y + target.centerM,
          target.position.z,
        );
        this.focusMarker.scale.setScalar(
          reduced
            ? 1
            : 1 +
                FOCUS_PULSE_AMPLITUDE *
                  Math.sin(
                    (2 * Math.PI * this.focusAgeS) / FOCUS_PULSE_PERIOD_S,
                  ),
        );
        this.focusAgeS = (this.focusAgeS + frameDt) % FOCUS_PULSE_PERIOD_S;
      }
    }
    if (squad.size === 0 && this.views.size === 0) {
      this.hud?.update([], order.order, squad.nextOrder.order, null);
      return;
    }
    const snapshots = squad.snapshots();
    const seen = new Set<string>();
    let index = 0;
    squad.forEachPose((ally, a, b) => {
      const id = ally.definition.id;
      seen.add(id);
      let view = this.views.get(id);
      if (!view) {
        view = new AllyView(this.tuning, ally.definition);
        this.views.set(id, view);
        this.root.add(view.root);
        if (this.loadModels) void view.load();
      }
      let dyaw = b.yaw - a.yaw;
      dyaw -= Math.PI * 2 * Math.round(dyaw / (Math.PI * 2));
      view.update(
        {
          position: {
            x: a.position.x + (b.position.x - a.position.x) * alpha,
            y: a.position.y + (b.position.y - a.position.y) * alpha,
            z: a.position.z + (b.position.z - a.position.z) * alpha,
          },
          yaw: a.yaw + dyaw * alpha,
        },
        snapshots[index++]!,
        frameDt,
        camera,
      );
    });
    for (const [id, view] of this.views)
      if (!seen.has(id)) {
        view.dispose();
        this.views.delete(id);
      }
    const candidate = canRevive ? squad.reviveCandidate() : null;
    this.hud?.update(
      snapshots,
      order.order,
      squad.nextOrder.order,
      candidate
        ? {
            name: candidate.definition.name,
            progress: candidate.snapshot().reviveProgress,
          }
        : null,
    );
  }

  dispose(): void {
    for (const view of this.views.values()) view.dispose();
    this.views.clear();
    this.offOrder();
    for (const marker of [this.moveMarker, this.focusMarker]) {
      marker.removeFromParent();
      marker.geometry.dispose();
      marker.material.dispose();
    }
    this.hud?.dispose();
  }
}
