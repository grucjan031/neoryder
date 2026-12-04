import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import data from '../../src/data/rooms/run14.json';
import { inmatesSchema } from '../../src/world/inmateSchema';
import { inmatePose } from '../../src/render/inmateMotion';
import { loadRoom } from '../../src/world/roomSchema';
import { InmateView } from '../../src/render/inmateView';
import { isCityModelFile } from '../../src/render/cityModels';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, Raycaster, SpotLight, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Searchlight } from '../../src/render/city/searchlight';
import { setPieceSchema } from '../../src/world/dressingSchema';

vi.mock('../../src/render/npcAssets', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../src/render/npcAssets')>();
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const read = async (name: string) => {
    const bytes = readFileSync(
      new URL(`../../public/assets/models/${name}.glb`, import.meta.url),
    );
    return loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    );
  };
  return {
    ...actual,
    loadBody: async () => (await read('npc_civilian')).scene,
    loadClips: async () => (await read('npc_anims')).animations,
  };
});

const inmates = inmatesSchema.parse(data.inmates);

it('ładuje rzeczywisty model i klipy kryjówki, martwa poza i odchylenia kości nie dryfują', async () => {
  const parent = new Group();
  const view = new InmateView(parent, inmates, 'shots:run14');
  await view.load();
  expect(view.root.children).toHaveLength(36);
  const state = (id: string) => {
    const root = view.root.getObjectByName(`inmate:${id}`)!;
    return ['DEF-hips', 'DEF-head', 'DEF-upper_armL', 'DEF-thighR'].map(
      (name) => {
        const bone = root.getObjectByName(name)!;
        expect(bone, name).toBeDefined();
        return [...bone.position.toArray(), ...bone.quaternion.toArray()];
      },
    );
  };
  view.render(12);
  const dead = state('prisoner-19');
  const lean = state(inmates.find((d) => d.pose === 'lean')!.id);
  for (let i = 0; i < 10; i++) view.render(12);
  expect(state('prisoner-19')).toEqual(dead);
  expect(state(inmates.find((d) => d.pose === 'lean')!.id)).toEqual(lean);
  const alive = state('prisoner-1');
  view.render(13);
  expect(state('prisoner-19')).toEqual(dead);
  expect(state('prisoner-1')).not.toEqual(alive);
  view.dispose();
  expect(parent.children).toHaveLength(0);
  expect(isCityModelFile('pr_bunk')).toBe(true);
});

it('36 różnych cel, wszystkie pozy i tylko jeden nieruchomy zmarły', () => {
  expect(inmates).toHaveLength(36);
  expect(new Set(inmates.map((d) => d.pose))).toEqual(
    new Set(['sit', 'pace', 'glass', 'rest', 'exercise', 'lean', 'dead']),
  );
  expect(inmates.filter((d) => d.pose === 'dead').map((d) => d.cell)).toEqual([
    19,
  ]);
  const dead = inmates.find((d) => d.pose === 'dead')!;
  expect(inmatePose(dead, 0, 'run14')).toEqual(inmatePose(dead, 1000, 'run14'));
  expect(loadRoom(data).inmates).toEqual(inmates);
});

it('odrzuca duplikaty, obce pola, błędne pozy, promienie i liczby', () => {
  const d = inmates[0]!;
  for (const invalid of [
    [d, d],
    [{ ...d, cell: 37 }],
    [{ ...d, pose: 'attack' }],
    [{ ...d, paceRadiusM: 4 }],
    [{ ...d, speed: NaN }],
    [{ ...d, health: 10 }],
  ])
    expect(inmatesSchema.safeParse(invalid).success).toBe(false);
});

it('poza jest deterministyczna od seeda, ruch zostaje za szybą bez użycia losowości symulacji', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    throw new Error('random');
  });
  try {
    for (const def of inmates) {
      expect(inmatePose(def, 12, 'same')).toEqual(inmatePose(def, 12, 'same'));
      if (def.pose !== 'dead')
        expect(inmatePose(def, 12, 'other')).not.toEqual(
          inmatePose(def, 12, 'same'),
        );
      for (let t = 0; t < 100; t += 0.7) {
        const pose = inmatePose(def, t, 'same');
        expect(Math.abs(pose.position.x)).toBeGreaterThan(18.5);
        expect(Math.abs(pose.position.x)).toBeLessThan(23.8);
        expect(Math.abs(pose.position.z - def.position.z)).toBeLessThanOrEqual(
          1,
        );
      }
    }
    const pacer = inmates.find((d) => d.pose === 'pace')!;
    expect(inmatePose(pacer, 12, 'same').position).not.toEqual(
      inmatePose(pacer, 13, 'same').position,
    );
  } finally {
    random.mockRestore();
  }
  const code = readFileSync(
    new URL('../../src/render/inmateMotion.ts', import.meta.url),
    'utf8',
  );
  expect(code).not.toMatch(/import.*(?:core\/rng|physics|civilians\/civilian)/);
});

it('reflektor omiata posadzkę i wraca do początkowego kierunku po pełnym cyklu', () => {
  const def = setPieceSchema.parse(data.setPieces[0]);
  if (def.kind !== 'searchlight') throw new Error('Brak reflektora dyżurki');
  const lamp = new Searchlight(def);
  const light = lamp.root.getObjectByProperty('type','SpotLight') as SpotLight;
  const spot = (time:number) => {
    lamp.update(time);
    const origin = light.getWorldPosition(new Vector3());
    const dir = light.target.getWorldPosition(new Vector3()).sub(origin).normalize();
    expect(dir.y).toBeLessThan(0);
    const distance = -origin.y/dir.y;
    expect(distance).toBeLessThan(light.distance);
    return origin.addScaledVector(dir,distance);
  };
  const initial = spot(0);
  expect(initial.distanceTo(spot(def.periodS/4))).toBeGreaterThan(8);
  expect(initial.distanceTo(spot(def.periodS))).toBeLessThan(0.001);
  lamp.dispose();
  expect(lamp.root.children).toHaveLength(0);
});

it('kamery z wejścia i galerii widzą postacie przez przeszklenia', async () => {
  const layout = loadRoom(data);
  const obstacles: Object3D[] = [];
  const cube = new BoxGeometry();
  const material = new MeshBasicMaterial();
  for (const b of layout.blocks) {
    if (b.material === 'glass_clear' || b.visible === false) continue;
    const mesh = new Mesh(cube,material);
    mesh.name = b.material ?? 'block';
    mesh.position.copy(b.position);
    mesh.scale.copy(b.size);
    if (b.rotation) mesh.rotation.set(b.rotation.x,b.rotation.y,b.rotation.z);
    mesh.updateMatrixWorld();
    obstacles.push(mesh);
  }
  const loader = new GLTFLoader();
  const models = new Map<string,Object3D>();
  for (const d of layout.decor ?? []) {
    if (!models.has(d.model)) {
      const bytes = readFileSync(new URL(`../../public/assets/models/city/${d.model}.glb`,import.meta.url));
      const glb = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      models.set(d.model, glb.scene);
    }
    const root = models.get(d.model)!.clone();
    root.position.copy(d.position);
    root.rotation.y = d.yaw ?? 0;
    root.scale.setScalar(d.scale ?? 1);
    root.updateMatrixWorld();
    obstacles.push(root);
  }
  type Shot = { name:string; x:number; z:number; floorY:number; yaw:number; pitch:number; fov:number };
  const moduleUrl = new URL('../../tools/arenas/run/_run14Dress.mjs',import.meta.url);
  const {shots}: {shots:Shot[]} = await import(moduleUrl.href);
  const cameraFor = (name:string) => {
    const shot = shots.find(s => s.name === name)!;
    const camera = new PerspectiveCamera(shot.fov,16/9,0.01,100);
    camera.position.set(shot.x,shot.floorY+1.65,shot.z);
    camera.rotation.set(shot.pitch*Math.PI/180,shot.yaw*Math.PI/180,0,'YXZ');
    camera.updateMatrixWorld();
    return camera;
  };
  const view = new InmateView(new Group(),inmates,'shots:run14');
  await view.load();
  view.render(12);
  const canSee = (camera:PerspectiveCamera,cell:number,bone:string) => {
    const joint = view.root.getObjectByName(`inmate:prisoner-${cell}`)!.getObjectByName(bone)!;
    const point = joint.getWorldPosition(new Vector3());
    const ndc = point.clone().project(camera);
    if (Math.abs(ndc.x)>0.98 || Math.abs(ndc.y)>0.98 || Math.abs(ndc.z)>1) return false;
    const dir = point.sub(camera.position);
    const ray = new Raycaster(camera.position,dir.clone().normalize(),0,dir.length());
    const hit = ray.intersectObjects(obstacles)[0];
    if (bone==='DEF-head' && hit && (camera.position.x === 0 || camera.position.x === 13.4)) console.log(cell,hit.object.name,hit.point.toArray().map(n=>n.toFixed(1)).join(','));
    return !hit;
  };
  const entrance = cameraFor('atrium-parter');
  for (const level of [0,1,2]) {
    const seen = inmates.filter(i=>Math.floor((i.cell-1)/12)===level && canSee(entrance,i.cell,'DEF-head') && canSee(entrance,i.cell,'DEF-spine002'));
    console.log('Poziom',level,seen.map(i => i.cell));
    expect(seen.length,`Widok z wejścia na piętro ${level}`).toBeGreaterThan(0);
  }
  const gallery = cameraFor('galeria-cele');
  const row = inmates.filter(i=>i.cell>=19 && i.cell<=24 && canSee(gallery,i.cell,'DEF-head'));
  console.log('Galeria', row.map(i=>i.cell));
  expect(row.length).toBeGreaterThanOrEqual(2);
  for (const name of ['martwy-galeria','martwy-blisko'])
    for (const bone of ['DEF-head','DEF-handL','DEF-handR','DEF-footL','DEF-footR','DEF-hips'])
      expect(canSee(cameraFor(name),19,bone),`${name} / ${bone}`).toBe(true);
  for (const time of [12,13]) {
    view.render(time);
    expect(canSee(cameraFor('wiezien'),2,'DEF-head')).toBe(true);
  }
  view.dispose();
  cube.dispose();
  material.dispose();
});
