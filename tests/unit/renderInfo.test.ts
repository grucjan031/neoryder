import type { WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { RenderInfoProbe } from '../../src/render/renderInfo';

it('zachowuje liczniki całej klatki po zerowaniu licznika renderera', () => {
  const render = { calls: 0, triangles: 0 };
  const info = {
    autoReset: true,
    render,
    memory: { geometries: 3, textures: 4 },
    reset() {
      render.calls = render.triangles = 0;
    },
  };
  const probe = new RenderInfoProbe({ info } as unknown as WebGLRenderer);
  expect(info.autoReset).toBe(false);
  probe.beginFrame();
  render.calls += 10;
  render.triangles += 120;
  render.calls += 2;
  render.triangles += 8;
  probe.endFrame();
  probe.beginFrame();
  expect(probe.snapshot).toEqual({
    calls: 12,
    triangles: 128,
    geometries: 3,
    textures: 4,
  });
});
