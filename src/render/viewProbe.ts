import {
  DefaultLoadingManager,
  Frustum,
  InstancedBufferGeometry,
  InstancedMesh,
  Light,
  Line,
  Matrix4,
  Mesh,
  Points,
  PointLight,
  SpotLight,
  Vector3,
} from 'three';
import type { Camera, Object3D, Scene, WebGLRenderer } from 'three';
import { tuning } from '../core/tuning';
import { debugDisableComicTextures } from './surfaceTextures';
import { VIEWMODEL_LAYER } from './viewmodelLayer';

function ancestry(node: Object3D): string {
  const names = [];
  for (let p: Object3D | null = node; p; p = p.parent) names.push(p.name);
  return names.join('/');
}

function rain(node: Object3D) {
  return node instanceof Mesh && !!node.geometry.getAttribute('rainStart');
}

function weather(node: Object3D) {
  return (
    node.name === 'mast-rain' ||
    node.parent?.name === 'mast-rain' ||
    rain(node) ||
    !!node.parent?.children.some(rain)
  );
}

function particles(node: Object3D) {
  return node instanceof Points || rain(node) || !!node.userData.particleKind;
}

function category(node: Mesh | Points | Line) {
  const path = ancestry(node);
  if (node.layers.isEnabled(VIEWMODEL_LAYER) || path.includes('fppLegs'))
    return 'viewmodel';
  if (path.includes('ally:')) return 'sojusznicy';
  if (
    /civilian:|npc:|chorus-crowd|chorus-implants|escortFallback/.test(path) ||
    /^(civ_|top_shirt|over_vest|prop_backpack)/.test(node.name)
  )
    return 'cywile';
  for (let p: Object3D | null = node; p && p.parent; p = p.parent)
    if (p.children.some((child) => child.name === 'executeMarker'))
      return 'wrogowie';
  const materials = Array.isArray(node.material)
    ? node.material
    : [node.material];
  if (
    /enemy|assaulter|gunner|executor|shielder|sniper|turret|chorus-soldiers/i.test(
      path,
    ) ||
    materials.some(
      (m) =>
        /enemy/i.test(m.name) ||
        m.customProgramCacheKey().startsWith('enemyRim'),
    )
  )
    return 'wrogowie';
  if (
    particles(node) ||
    /mast-rain|lightning|resonance-waves|boss-arena-fx/.test(path)
  )
    return 'VFX';
  if (/props|static-decor|static-models/.test(path)) return 'rekwizyty';
  if (/static-world|static-blocks|static:|panorama|gate:|door:/.test(path))
    return 'poziom';
  return 'inne';
}

export function createViewProbe(
  scene: Scene,
  camera: Camera,
  renderer: WebGLRenderer,
) {
  const undo: (() => void)[] = [];
  function set<T, K extends keyof T>(obj: T, key: K, value: T[K]) {
    const old = obj[key];
    undo.push(() => {
      obj[key] = old;
    });
    obj[key] = value;
  }
  function disable(feature: string) {
    while (undo.length) undo.pop()!();
    const t = tuning.render;
    switch (feature) {
      case 'baseline':
        return;
      case 'ink':
        set(t, 'inkWidth', 0);
        set(t, 'outlineThickness', 0);
        return;
      case 'bloom':
        set(t, 'bloom', 0);
        return;
      case 'reflections':
        set(t, 'reflectionStrength', 0);
        return;
      case 'shadows':
        set(renderer.shadowMap, 'enabled', false);
        return;
      case 'postFx':
        set(t, 'postFx', 0);
        return;
      case 'surfaces':
        undo.push(debugDisableComicTextures());
        return;
      case 'cityLights':
        set(tuning.city, 'maxLights', Math.min(2, tuning.city.maxLights));
        return;
      case 'composite':
        set(scene.userData, 'debugCompositeOff', true);
        return;
      case 'weather':
        set(scene.userData, 'debugWeatherOff', true);
        set(t, 'heightFogDensity', 0);
        set(t, 'fogStrength', 0);
        set(scene, 'fog', null);
        break;
      case 'comparison':
      case 'rim':
      case 'lights':
      case 'panorama':
      case 'VFX':
      case 'civilians':
        break;
      default:
        throw Error('Nieznana funkcja: ' + feature);
    }
    let lights = 0;
    scene.traverse((node) => {
      if (feature === 'rim' && node instanceof Mesh) {
        for (const mat of Array.isArray(node.material)
          ? node.material
          : [node.material]) {
          if (!mat.customProgramCacheKey().startsWith('enemyRim')) continue;
          undo.push(() => {
            mat.needsUpdate = true;
          });
          set(mat, 'customProgramCacheKey', () => 'debugNoRim');
          set(mat, 'onBeforeCompile', () => {});
          mat.needsUpdate = true;
        }
      }
      if (
        (feature === 'lights' &&
          node.visible &&
          (node instanceof PointLight || node instanceof SpotLight) &&
          ++lights > 4) ||
        ((feature === 'weather' || feature === 'comparison') &&
          weather(node)) ||
        (feature === 'panorama' && /panorama/.test(ancestry(node))) ||
        ((feature === 'VFX' || feature === 'comparison') &&
          (node instanceof Mesh ||
            node instanceof Points ||
            node instanceof Line) &&
          category(node) === 'VFX') ||
        (feature === 'civilians' &&
          node instanceof Mesh &&
          category(node) === 'cywile')
      ) {
        // Zachowaj aktualizacje symulacji i animacji. Ukrycie korzenia obejmuje potomków.
        if (feature === 'panorama') set(node, 'visible', false);
        else set(node.layers, 'mask', 0);
      }
    });
  }
  return {
    disable,
    inspectFrame<T>(inspect: (renderer: WebGLRenderer, scene: Scene) => T): T {
      return inspect(renderer, scene);
    },
    /** Test obrazu wstrzymuje zegar aż do zakończenia dekodowania modeli danego kroku. */
    trackAssetLoads() {
      let ready = Promise.resolve();
      let completed: (() => void) | undefined;
      const start = DefaultLoadingManager.onStart;
      const load = DefaultLoadingManager.onLoad;
      DefaultLoadingManager.onStart = (...args) => {
        ready = new Promise<void>((resolve) => {
          completed = resolve;
        });
        start?.(...args);
      };
      DefaultLoadingManager.onLoad = () => {
        completed?.();
        load?.();
      };
      return () => ready;
    },
    captureTargets(callback?: (stage: string) => void) {
      scene.userData.captureRenderTarget = callback;
    },
    enemyDistances() {
      const eye = camera.getWorldPosition(new Vector3());
      const position = new Vector3();
      const enemies: { distance: number; meshes: number; inFrame: number }[] =
        [];
      const frustum = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      scene.traverseVisible((root) => {
        if (!root.children.some((c) => c.name === 'executeMarker')) return;
        let meshes = 0,
          inFrame = 0;
        root.traverseVisible((node) => {
          if (!(node instanceof Mesh) || !node.layers.test(camera.layers))
            return;
          const materials = Array.isArray(node.material)
            ? node.material
            : [node.material];
          if (!materials.some((m) => m.visible)) return;
          meshes++;
          if (!node.frustumCulled || frustum.intersectsObject(node)) inFrame++;
        });
        enemies.push({
          distance: root.getWorldPosition(position).distanceTo(eye),
          meshes,
          inFrame,
        });
      });
      return {
        enemies,
        horizon: scene.userData.horizon,
        fogFar: tuning.render.fogFar,
        fogStrength: tuning.render.fogStrength,
      };
    },
    programs: () => renderer.info.programs?.length ?? 0,
    snapshot() {
      const frustum = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      const groups = {
        poziom: 0,
        rekwizyty: 0,
        cywile: 0,
        sojusznicy: 0,
        wrogowie: 0,
        VFX: 0,
        viewmodel: 0,
        inne: 0,
      };
      let point = 0,
        spot = 0,
        shadow = 0,
        transparent = 0,
        particleCount = 0;
      scene.traverseVisible((node) => {
        if (node instanceof PointLight) point++;
        if (node instanceof SpotLight) spot++;
        if (node instanceof Light && node.castShadow) shadow++;
        if (
          !(
            node instanceof Mesh ||
            node instanceof Points ||
            node instanceof Line
          ) ||
          (node instanceof InstancedMesh && !node.count)
        )
          return;
        const group = category(node);
        if (
          group !== 'viewmodel' &&
          (!node.layers.test(camera.layers) ||
            (node.frustumCulled && !frustum.intersectsObject(node)))
        )
          return;
        const materials = Array.isArray(node.material)
          ? node.material
          : [node.material];
        if (!materials.some((m) => m.visible)) return;
        if (node instanceof Mesh) groups[group]++;
        if (materials.some((m) => m.visible && m.transparent)) transparent++;
        if (node.name === 'mast-rain')
          particleCount += (node.geometry.attributes.position?.count ?? 0) / 2;
        if (particles(node))
          particleCount +=
            node instanceof InstancedMesh
              ? node.count
              : node.geometry instanceof InstancedBufferGeometry
                ? node.geometry.instanceCount
                : Math.min(
                    node.geometry.drawRange.count,
                    node.geometry.attributes.position?.count ?? 0,
                  );
      });
      return {
        groups,
        point,
        spot,
        shadow,
        transparent,
        particleCount,
        programs: renderer.info.programs?.length ?? 0,
      };
    },
  };
}
