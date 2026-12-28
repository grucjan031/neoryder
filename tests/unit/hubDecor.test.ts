import {
  AdditiveBlending,
  Box3,
  FrontSide,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three';
import type { BufferGeometry, PlaneGeometry } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import { tuning } from '../../src/core/tuning';
import { HubDecor } from '../../src/scenes/hubDecor';
import { loadHubLayout } from '../../src/world/hubSchema';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { missionDefinitions } from '../../src/world/missions';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';

afterEach(() => vi.unstubAllGlobals());

it('szyldy stacji i napisy układu stoją w miejscu z danych, mają grubość i zwalniają zasoby', () => {
  const layout = loadHubLayout(hideoutData);
  const station = layout.stations.find(({ sign }) => sign)!;
  const text = layout.neonTexts![0]!;
  for (const [stations, texts, at] of [
    [[station], [], station.sign!],
    [[], [text], text],
  ] as const) {
    const decor = new HubDecor([], stations, [], tuning.hub, texts);
    const meshes = decor.root.children as Mesh<
      BufferGeometry,
      MeshBasicMaterial
    >[];
    const solid = meshes.find(({ name }) => name.endsWith(':solid'))!;
    const box = new Box3().setFromObject(solid);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    expect(Math.abs(center.x - at.position.x)).toBeLessThan(0.15);
    expect(Math.abs(center.y - at.position.y)).toBeLessThan(0.3);
    expect(Math.abs(center.z - at.position.z)).toBeLessThan(0.15);
    expect(size.x).toBeGreaterThan(at.size.w * 0.95);
    // Prawdziwa bryła, nie naklejka na ścianie.
    expect(size.z).toBeGreaterThan(0.04);
    const glow = meshes.find(({ name }) => name.endsWith(':glow'))!;
    expect(glow.material.userData.bloom).toBe(true);
    expect(glow.material.depthWrite).toBe(true);
    const halo = meshes.find(({ name }) => name.endsWith(':halo'))!;
    expect(halo.material.blending).toBe(AdditiveBlending);
    expect(halo.material.depthWrite).toBe(false);
    const spies = meshes.flatMap((mesh) => [
      vi.spyOn(mesh.geometry, 'dispose'),
      vi.spyOn(mesh.material, 'dispose'),
    ]);
    decor.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledOnce();
    expect(decor.root.children).toHaveLength(0);
  }
});

it('okładziny kryjówki są jednostronne i zwrócone od ściany do wnętrza', () => {
  const panels = loadHubLayout(hideoutData).panels!.filter(
    (panel) => panel.kind === 'tiles',
  );
  const decor = new HubDecor(panels, []);
  // Po scalaniu geometrii siatek jest mniej niż paneli: materiały sprawdzamy
  // na wszystkich siatkach, a orientację na każdym panelu z danych.
  let meshes = 0;
  decor.root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    meshes++;
    const material = (object as Mesh<Mesh['geometry'], MeshBasicMaterial>)
      .material;
    expect(material.side).toBe(FrontSide);
    expect(material.depthTest).toBe(true);
  });
  expect(meshes > 0).toBe(panels.length > 0);
  for (const panel of panels) {
    const nx = Math.sin(panel.yaw);
    const nz = Math.cos(panel.yaw);
    // Skrzydła mają własne wnętrza: normalna prowadzi od nośnika w wolną przestrzeń.
    const blocks = loadHubLayout(hideoutData).blocks;
    const support = blocks.find((block) =>
      wallDecalFitsBlock({ ...panel, surface: 'wall' }, block, 0.04),
    );
    expect(support).toBeDefined();
    expect(
      (panel.position.x - support!.position.x) * nx +
        (panel.position.z - support!.position.z) * nz,
    ).toBeGreaterThan(0);
  }
  decor.dispose();
});

it('neonTexts walidują flicker i HubDecor zmienia jasność napisu jak dla stacji', () => {
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => null }),
  });
  const layout = loadHubLayout(hideoutData);
  const neon = layout.neonTexts!.find((n) => n.text === 'NA ANTENIE')!;
  expect(neon.flicker?.pattern).toBe('pulse');
  expect(() =>
    loadHubLayout({
      ...layout,
      neonTexts: [{ ...neon, flicker: { pattern: 'unknown' } }],
    }),
  ).toThrow();
  const decor = new HubDecor([], [], [], tuning.hub, [neon]);
  const mesh = decor.root.getObjectByName(
    `neonText:${neon.text}#0:halo`,
  ) as Mesh<PlaneGeometry, MeshBasicMaterial>;
  decor.update(0);
  const initial = mesh.material.color.r;
  const values: number[] = [];
  for (let i = 0; i < 40; i++) {
    decor.update(0.1);
    values.push(mesh.material.color.r);
  }
  expect(values.some((v) => Math.abs(v - initial) > 0.01)).toBe(true);
  expect(values.every((v) => v >= 0 && v <= 1)).toBe(true);
  decor.dispose();
});

// Płomień może wystawać nad otwór beczki (wys. < 1,3 m), ale nie szerszy niż otwór (< 0,8 m).
it('płomień ma mały zasięg, ograniczoną jasność i test głębi również po migotaniu', () => {
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => null }),
  });
  const hub = structuredClone(tuning.hub);
  const decor = new HubDecor([], [], hideoutData.fires, hub);
  // Beczka Tomasza w barze, krąg przy ognisku na P2 i ognisko na podeście szybu S4.
  // Beczka gaśnie po M15 i płonie znowu po M20 (dwa wpisy after/until) — na każdym etapie
  // kampanii aktywne są najwyżej 3 ogniska.
  const all = [...missionDefinitions.values()].sort(
    (a, b) => a.number - b.number,
  );
  for (let i = 0; i <= all.length; i++) {
    const active =
      applyHubCampaign(
        loadHubLayout(hideoutData),
        new Set(all.slice(0, i).map((m) => m.id)),
      ).fires ?? [];
    expect(active.length).toBeLessThanOrEqual(3);
  }
  expect(decor.root.children).toHaveLength(
    hub.firePlanes * hideoutData.fires.length,
  );
  for (const dt of [0, 0.1, 0.5, 1]) {
    decor.update(dt);
    for (const object of decor.root.children) {
      const mesh = object as Mesh<Mesh['geometry'], MeshBasicMaterial>;
      const material = mesh.material;
      expect(material.depthTest).toBe(true);
      expect(material.depthWrite).toBe(false);
      expect(material.opacity).toBe(hub.fireOpacity);
      expect(material.color.r).toBe(hub.fireBrightness);
      mesh.geometry.computeBoundingBox();
      const bounds = mesh.geometry.boundingBox!;
      expect((bounds.max.x - bounds.min.x) * mesh.scale.x).toBeLessThan(0.8);
      expect((bounds.max.y - bounds.min.y) * mesh.scale.y).toBeLessThan(1.3);
    }
  }
  hub.fireBrightness = 0.2;
  decor.update(0);
  expect(
    (decor.root.children[0] as Mesh<Mesh['geometry'], MeshBasicMaterial>)
      .material.color.r,
  ).toBe(0.2);
  decor.dispose();
});

it('poświaty glow: addytywne, bez zapisu głębi, barwa z palety ADR 0006 × jasność; czerwień odrzucona', () => {
  const layout = loadHubLayout(hideoutData);
  const glows = layout.panels!.filter((panel) => panel.kind === 'glow');
  expect(glows.length).toBeGreaterThan(10);
  const panel = glows[0]!;
  expect(() =>
    loadHubLayout({
      ...layout,
      panels: [{ ...panel, tint: '#ff2030' }],
    }),
  ).toThrow();
  expect(() =>
    loadHubLayout({
      ...layout,
      panels: [{ ...panel, texture: 'tiles_wall' }],
    }),
  ).toThrow();
  const decor = new HubDecor([panel], [], [], tuning.hub);
  let material: MeshBasicMaterial | undefined;
  let green = NaN;
  decor.root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    material = object.material as MeshBasicMaterial;
    green = object.geometry.getAttribute('color').getY(0);
  });
  // Barwa w wierzchołkach: poświaty jednego kształtu dzielą materiał i scalają się.
  expect(material!.vertexColors).toBe(true);
  expect(material!.blending).toBe(AdditiveBlending);
  expect(material!.depthWrite).toBe(false);
  expect(material!.side).toBe(FrontSide);
  const expected = panel.glow! * tuning.hub.glowStrength;
  expect(green).toBeCloseTo(
    new MeshBasicMaterial({ color: panel.tint }).color.g * expected,
    5,
  );
  decor.dispose();
});
