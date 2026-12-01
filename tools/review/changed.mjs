import { spawnSync } from 'node:child_process';
import { changedMaps } from './inventory.mjs';
const changed = changedMaps();
function run(...args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = result.status ?? 1;
}
run('tools/review/ledger.mjs', 'update');
if (changed.length) run('tools/levels/mapAudit.mjs', ...changed);
run('tools/review/ledger.mjs', 'pending');
