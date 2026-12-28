import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { bladeDefinitions } from '../../src/combat/melee/bladeSchema';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { moduleDefinitions } from '../../src/progression/moduleSchema';
import { itemImage } from '../../src/ui/itemImage';

it('każda broń, ostrze i dodatek ma miniaturę (tools/ui/weaponThumbs.mjs)', () => {
  const urls = [
    ...[...weaponDefinitions.keys()].map((id) => itemImage('weapon', id)),
    ...[...bladeDefinitions.keys()].map((id) => itemImage('blade', id)),
    ...[...moduleDefinitions.keys()].map((id) => itemImage('module', id)),
  ];
  const missing = urls.filter(
    (url) => !existsSync(`public${url.slice(5, -2)}`),
  );
  expect(missing).toEqual([]);
});
