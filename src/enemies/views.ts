import type { Object3D } from 'three';
import {
  AnimationUtils,
  MeshStandardMaterial,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
} from 'three';
import { DroneView } from './droneView';
import { EnemyView, defaultModel, loadEnemyModel } from './enemyView';
import { TurretView } from './turretView';
import { KaneView } from '../render/kaneView';
import { TwinView } from '../render/twinView';
import { InfernexView } from '../render/infernexView';
import { MutantView } from '../render/mutantView';
import { ScrapMechView } from '../render/scrapMechView';
import type { EnemyDefinition } from './enemySchema';
import type { Enemy } from './types';
import type { EventBus } from '../core/events';
import { MoveTelegraphView } from './moveTelegraphView';
import { perceptionView } from './perceptionView';
import { overheadBar } from './overheadBar';
import type { OverheadBarOptions } from './overheadBar';
import { HealBeamView } from './healBeamView';
import { SupportView } from './supportView';
import { CloakView } from './cloakView';
import { ReachView } from './reachView';
import { ZoneView } from './zoneView';
import {
  LaserTurretView,
  NullView,
  SentinelMechView,
  SpiderView,
} from './machineViews';

export interface EnemyViewLike {
  readonly root: Object3D;
  render(alpha: number, frameDt?: number): void;
  setExecutable?(ready: boolean, frameDt: number, pulseHz: number): void;
  dispose(): void;
}

/** Widok dla archetypu: dron ma własną bryłę, humanoidy — model GLB z bryłami zastępczymi. */
const preparedModels = new Set<string>();
function prepareHelixModel(name: string, telegraphS: number): void {
  if (preparedModels.has(name)) return;
  preparedModels.add(name);
  void loadEnemyModel(name).then((template) => {
    if (!template) return;
    template.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      if (node.name === 'case_glass')
        node.material = new MeshStandardMaterial({
          color: 0xbac2b4,
          transparent: true,
          opacity: 0.23,
          depthWrite: false,
        });
    });
    // Truciciel (B-Z10) rzuca jak Sanitariusz: ten sam zamach rozbity na zapowiedź i wyrzut.
    if (name === 'enemy_helix_medic' || name === 'enemy_poisoner') {
      const swing = template.animations.find(
        (clip) => clip.name === 'Sword_Attack',
      );
      if (!swing) return;
      // Zamach i wyrzut to kolejne odcinki jednego ruchu ramienia.
      const fps = 30,
        impact = Math.max(2, Math.round(swing.duration * fps * 0.52));
      const windup = AnimationUtils.subclip(
        swing,
        'Sword_Idle',
        0,
        impact + 1,
        fps,
      );
      const stretch = telegraphS / Math.max(windup.duration, 1 / fps);
      for (const track of windup.tracks) track.scale(stretch);
      windup.resetDuration();
      const release = AnimationUtils.subclip(
        swing,
        'Sword_Attack',
        impact,
        Math.ceil(swing.duration * fps) + 1,
        fps,
      );
      template.animations = template.animations
        .filter(
          (clip) => clip.name !== 'Sword_Idle' && clip.name !== 'Sword_Attack',
        )
        .concat(windup, release);
    }
  });
}

/** Obrócony kwadrat nad wrogiem, którego można dobić. */
export function executeMarker(): Mesh<RingGeometry, MeshBasicMaterial> {
  return new Mesh(
    new RingGeometry(0.16, 0.21, 4),
    new MeshBasicMaterial({
      color: 0xff3028,
      side: DoubleSide,
      toneMapped: false,
    }),
  );
}

/**
 * Przygotowuje wygląd archetypu za ekranem ładowania: wczytuje model GLB i liczy wspólne bryły
 * maszyn, żeby pierwszy taki wróg nie przycinał walki. Bossowie z własnym widokiem ładują się sami.
 */
export async function prepareEnemyView(
  definition: EnemyDefinition,
): Promise<void> {
  if (definition.boss?.view || definition.kind === 'swarmNest') return;
  // Konstruktory maszyn czytają tylko definicję; stan wroga jest potrzebny dopiero w render().
  const model = { definition } as unknown as Enemy;
  if (definition.kind === 'beamTurret') new LaserTurretView(model).dispose();
  else if (definition.view === 'spider') new SpiderView(model).dispose();
  else if (definition.view === 'sentinelMech')
    new SentinelMechView(model).dispose();
  else if (
    (definition.kind === 'drone' || definition.kind === 'hacker') &&
    (!definition.model || definition.drone?.look)
  )
    new DroneView(model, false).dispose();
  else {
    if (
      definition.model?.startsWith('enemy_helix_') ||
      definition.model === 'enemy_poisoner'
    )
      prepareHelixModel(definition.model, definition.telegraphS);
    const machine =
      definition.kind === 'turret' ||
      definition.kind === 'drone' ||
      definition.kind === 'hacker';
    const name =
      definition.model ?? (machine ? undefined : defaultModel(definition.kind));
    if (name) await loadEnemyModel(name);
  }
}

export function createEnemyView(
  enemy: Enemy,
  loadModels = true,
  bus?: EventBus,
  overhead?: OverheadBarOptions,
): EnemyViewLike {
  if (
    loadModels &&
    (enemy.definition.model?.startsWith('enemy_helix_') ||
      enemy.definition.model === 'enemy_poisoner')
  )
    prepareHelixModel(enemy.definition.model, enemy.definition.telegraphS);
  const view =
    enemy.definition.boss?.view === 'scrapMech'
      ? new ScrapMechView(enemy, bus)
      : enemy.definition.boss?.view === 'mutant'
        ? new MutantView(enemy, bus)
        : enemy.definition.boss?.view === 'infernex'
          ? new InfernexView(enemy, bus)
          : enemy.definition.boss?.view === 'kane'
            ? new KaneView(enemy, bus)
            : enemy.definition.boss?.view === 'twin'
              ? new TwinView(enemy, bus)
              : enemy.definition.kind === 'swarmNest'
                ? new NullView()
                : enemy.definition.kind === 'beamTurret'
                  ? new LaserTurretView(enemy, loadModels)
                  : enemy.definition.view === 'spider'
                    ? new SpiderView(enemy)
                    : enemy.definition.view === 'sentinelMech'
                      ? new SentinelMechView(enemy)
                      : enemy.definition.kind === 'turret'
                        ? new TurretView(enemy, loadModels)
                        : enemy.definition.kind === 'drone' ||
                            enemy.definition.kind === 'hacker'
                          ? new DroneView(enemy, loadModels, bus)
                          : new EnemyView(enemy, loadModels, bus);
  const heal = enemy.definition.heal
    ? new HealBeamView(enemy, view.root)
    : undefined;
  const d = enemy.definition;
  const supportTop = d.body ? d.body.centerY + d.body.height / 2 : 1.8;
  const support =
    d.shieldAlly?.variant === 'bubble' ||
    d.aura ||
    d.summonAllies ||
    d.deployTurret
      ? new SupportView(enemy, view.root, supportTop)
      : undefined;
  // B-Z17: ukrycie (przezroczystość, zakłócenie) i plama cienia prawdziwego Iluzjonisty.
  const cloak =
    d.cloak || d.blink || d.burrow || d.decoys || d.decoy
      ? new CloakView(enemy, view.root, d.decoys !== undefined)
      : undefined;
  const white = new Color(0xffd8bd);
  const marker = executeMarker();
  const { geometry, material } = marker;
  const red = material.color.clone();
  marker.name = 'executeMarker';
  const top = enemy.definition.body
    ? enemy.definition.body.centerY + enemy.definition.body.height / 2
    : (enemy.definition.drone?.radiusM ?? 0);
  // Boss ma własny pasek w HUD; zwykły wróg dostaje pasek nad głową, a znacznik egzekucji nad nim.
  const bar =
    overhead &&
    enemy.definition.kind !== 'boss' &&
    typeof document !== 'undefined'
      ? overheadBar(enemy, view.root, top + overhead.tuning.offsetM, overhead)
      : undefined;
  marker.position.y =
    top + 0.3 + (bar ? overhead!.tuning.executeMarkerLiftM : 0);
  marker.visible = false;
  const parentRotation = new Quaternion();
  const cameraRotation = new Quaternion();
  marker.onBeforeRender = (_renderer, _scene, camera) => {
    view.root.getWorldQuaternion(parentRotation);
    camera.getWorldQuaternion(cameraRotation);
    marker.quaternion.copy(parentRotation.invert()).multiply(cameraRotation);
    marker.updateMatrixWorld();
  };
  view.root.add(marker);
  let ageS = 0;
  const disposeView = view.dispose.bind(view);
  const perception =
    enemy.perception && typeof document !== 'undefined'
      ? perceptionView(enemy, view.root, marker.position.y + 0.35)
      : undefined;
  // B-Z11: zapowiedzi wybuchu, doskoku i szarży (krąg, linia, diody) rysowane przy wrogu.
  const moves =
    enemy.definition.explode || enemy.definition.leap || enemy.definition.charge
      ? new MoveTelegraphView(enemy, view.root)
      : undefined;
  // B-Z19: hak, fala, właz, stożek ognia i sieć.
  const reach =
    d.pull || d.shockwave || d.burrow || d.cone || d.net
      ? new ReachView(enemy, view.root)
      : undefined;
  // B-Z20: bariera, laser, strefa bez mocy, zbiornik i rzucana bryła.
  const zone =
    d.barrier || d.mark || d.nullZone || d.absorb || d.throw
      ? new ZoneView(enemy, view.root)
      : undefined;
  const render = view.render.bind(view);
  // Znacznik dopinamy do tej samej instancji: wywołujący (i testy) widzą DroneView/EnemyView.
  return Object.assign(view, {
    ...(perception || bar || moves || heal || support || cloak || reach || zone
      ? {
          render(alpha: number, frameDt?: number) {
            render(alpha, frameDt);
            moves?.render(alpha);
            heal?.render(alpha, frameDt ?? 0);
            support?.render(alpha, frameDt ?? 0);
            cloak?.render(alpha, frameDt ?? 0);
            reach?.render(alpha, frameDt ?? 0);
            zone?.render(alpha, frameDt ?? 0);
            perception?.render();
            bar?.render(frameDt ?? 0);
          },
        }
      : {}),
    setExecutable: (ready: boolean, frameDt: number, pulseHz: number) => {
      marker.visible =
        ready && enemy.current.state !== 'dead' && !enemy.current.cloak?.hidden;
      if (!marker.visible) {
        ageS = 0;
        return;
      }
      ageS += Math.max(0, frameDt);
      const pulse = (1 + Math.sin(ageS * pulseHz * Math.PI * 2)) / 2;
      material.color.copy(red).lerp(white, pulse);
      marker.scale.setScalar(1 + pulse * 0.15);
    },
    dispose: () => {
      moves?.dispose();
      perception?.dispose();
      bar?.dispose();
      heal?.dispose();
      support?.dispose();
      cloak?.dispose();
      reach?.dispose();
      zone?.dispose();
      marker.removeFromParent();
      geometry.dispose();
      material.dispose();
      disposeView();
    },
  });
}
