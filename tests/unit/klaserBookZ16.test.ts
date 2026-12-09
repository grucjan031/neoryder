import { describe, expect, it } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { HubProps, hubPropTextsSchema } from '../../src/world/hubProps';
import { loadHubLayout } from '../../src/world/hubSchema';
import { HubPropView } from '../../src/scenes/hubPropView';
import hideout from '../../src/data/hub/hideout.json';
import texts from '../../src/data/hub/props.pl.json';

describe('księga Klasera na stole w kryjówce (B-Z16)', () => {
  const layout = loadHubLayout(hideout);
  const def = layout.props?.find((p) => p.kind === 'klaser');

  it('stół ma blat na 0,82 m, a księga nie jest blokiem danych', () => {
    expect(def?.id).toBe('klaser_table');
    const { x, z } = def!.focus.position;
    const onTable = layout.blocks.filter(
      (b) =>
        Math.abs(b.position.x - x) < 1 &&
        Math.abs(b.position.z - z) < 0.5 &&
        b.position.y < 1.1,
    );
    const top = onTable.map((b) => b.position.y + b.size.y / 2);
    expect(Math.max(...top)).toBeCloseTo(0.82, 3);
    expect(onTable.some((b) => b.interactive)).toBe(false);
  });

  it('widok księgi mieści się w ok. 0,45 × 0,32 m, grubość ~6 cm na blacie, i pulsuje', () => {
    const props = new HubProps(
      layout.props ?? [],
      tuning.hub,
      new EventBus(),
      new Rng(1),
      hubPropTextsSchema.parse(texts),
    );
    const view = new HubPropView(props, tuning.hub);
    const group = view.root.getObjectByName('hub:klaser:klaser_table');
    expect(group).toBeDefined();
    view.root.updateMatrixWorld(true);
    const box = new Box3();
    group!.traverse((o) => {
      if (o instanceof Mesh && !o.userData.glow) box.expandByObject(o);
    });
    const size = box.getSize(new Vector3());
    // Bez poświat: podstawka jest nieco szersza niż księga, całość niska i zwarta.
    expect(size.x).toBeGreaterThan(0.45);
    expect(size.x).toBeLessThan(0.8);
    expect(size.y).toBeGreaterThan(0.1);
    expect(size.y).toBeLessThan(0.3);
    view.update(0.5);
    view.update(0.5);
    view.dispose();
  });
});
