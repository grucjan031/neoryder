import { withBalanceModule, writeFormatted } from './balanceCli.mjs';

await withBalanceModule('/src/balance/spellBalance.ts', async (module) => {
  const rows = await module.measureSpells();
  await writeFormatted(
    'docs/balance-spelle.md',
    module.renderSpellReport(rows),
  );
  console.log(`Zapisano docs/balance-spelle.md (${rows.length} wierszy).`);
});
