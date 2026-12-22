import { expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import { HubLooks, hubLooks } from '../../src/world/hubLooks';
import { hubMapModel } from '../../src/world/hubMap';
import { loadHubLayout } from '../../src/world/hubSchema';
import { missionDefinitions } from '../../src/world/missions';

const layout = loadHubLayout(hideoutData);

it('każdy ślad do obejrzenia ma miejsce na stacji i tekst', () => {
  const placed = layout.props!.filter(({ kind }) => kind === 'look');
  expect(placed.map(({ id }) => id).sort()).toEqual(
    hubLooks.map(({ id }) => id).sort(),
  );
  for (const look of hubLooks)
    for (const { after } of look.campaign ?? [])
      expect(missionDefinitions.has(after), `${look.id}: ${after}`).toBe(true);
});

it('plan stacji nie zdradza śladów', () => {
  const map = hubMapModel(layout, { x: 0, z: 0 }, 0);
  expect(map.props.some(({ id }) => id.startsWith('look_'))).toBe(false);
});

it('spojrzenia idą po kolei: najpierw pora, potem stałe, po misji nowe', () => {
  const fort = hubLooks.find(({ id }) => id === 'look_fort')!;
  const evening = new HubLooks(hubLooks, 'evening', new Set());
  const seen = fort.lines.map(() => evening.next('look_fort')!.text);
  expect(seen).toEqual(fort.lines);
  expect(evening.next('look_fort')!.text).toBe(fort.lines[0]);
  const night = new HubLooks(hubLooks, 'night', new Set());
  expect(night.next('look_fort')!.text).toBe(fort.shifts!.night![0]);
  const { after, lines } = fort.campaign![0]!;
  const later = new HubLooks(hubLooks, 'evening', new Set([after]));
  expect(lines.map(() => later.next('look_fort')!.text)).toEqual(lines);
  expect(evening.next('nieznany')).toBeNull();
});
