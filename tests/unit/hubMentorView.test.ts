import { Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { HubMentorView, mentorPulse } from '../../src/scenes/hubMentorView';
import { loadHubLayout } from '../../src/world/hubSchema';

const layout = loadHubLayout(hideoutData);
const create = () =>
  HubMentorView.create(layout, 17, new Rng('mentor'), tuning.hub)!;
const meshes = (view: HubMentorView) =>
  view.root.children.filter(
    (c): c is InstancedMesh => c instanceof InstancedMesh,
  );
const at = (mesh: InstancedMesh, i: number) => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
};

describe('czerpnia: lewitujące drobiazgi', () => {
  it('nie powstaje w układzie bez izby', () => {
    expect(
      HubMentorView.create(
        { ...layout, decor: [] },
        17,
        new Rng('x'),
        tuning.hub,
      ),
    ).toBeNull();
  });

  it('krople rozstępują się przed graczem', () => {
    const view = create();
    const rain = meshes(view)[0]!;
    const drop = at(rain, 0);
    view.update(0, { x: drop.x + 0.05, y: 0, z: drop.z }, true);
    const moved = at(rain, 0);
    expect(Math.hypot(moved.x - drop.x - 0.05, moved.z - drop.z)).toBeCloseTo(
      tuning.hub.mentorPartRadiusM,
      2,
    );
    view.dispose();
  });

  it('przy ograniczonym ruchu nic nie dryfuje, nawet w czasie fali', () => {
    const view = create();
    const [rain, stones] = meshes(view);
    view.update(0, null, true);
    const before = [at(rain!, 3), at(stones!, 2)];
    view.pulse();
    view.update(0.4, null, true);
    expect(at(rain!, 3).distanceTo(before[0]!)).toBeLessThan(1e-6);
    expect(at(stones!, 2).distanceTo(before[1]!)).toBeLessThan(1e-6);
    view.update(0.4, null, false);
    expect(at(stones!, 2).distanceTo(before[1]!)).toBeGreaterThan(1e-3);
    view.dispose();
  });

  it('17 kamertonów stoi na blacie warsztatu i jaśnieje z poziomem spella', () => {
    const view = create();
    const forks = meshes(view).find((mesh) => mesh.count === 17)!;
    const bench = layout.stations.find(({ id }) => id === 'mentor')!.focus;
    for (let i = 0; i < 17; i++) {
      const p = at(forks, i);
      expect(Math.abs(p.x - bench.position.x)).toBeLessThan(1);
      expect(Math.abs(p.z - bench.position.z)).toBeLessThan(0.5);
    }
    view.setLevels([0, 1, 2, 3]);
    const light = (i: number) => {
      const color = new Color();
      forks.getColorAt(i, color);
      return color.r + color.g + color.b;
    };
    expect(light(0)).toBeLessThan(light(1));
    expect(light(1)).toBeLessThan(light(2));
    expect(light(2)).toBeLessThan(light(3));
    view.dispose();
  });

  it('fala wznosi się szybko i gaśnie do zera', () => {
    expect(mentorPulse(Infinity, 2)).toBe(0);
    expect(mentorPulse(0.3, 2)).toBeCloseTo(1);
    expect(mentorPulse(1.5, 2)).toBeLessThan(mentorPulse(0.6, 2));
    expect(mentorPulse(2, 2)).toBe(0);
  });
});
