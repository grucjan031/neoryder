import { withBalanceModule } from './balanceCli.mjs';

// Typowy sprzęt na poziomach postaci: mediana rzadkości w slotach i udział kompletów.
const LEVELS = [1, 5, 10, 15, 20, 25, 30];
const SEEDS = 60;
const mid = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
await withBalanceModule(
  '/src/balance/gearSim.ts',
  async ({ simulateGear, PATHS }) => {
    console.log(
      '| Ścieżka | Poziom | Runy i misje | Założone | Rzadkości | Średnia rzadkość | 2+ z zestawu | 4 z zestawu | Najczęstsze zestawy |\n|---|--:|--:|--:|---|--:|--:|--:|---|',
    );
    for (const path of PATHS) {
      const rows = Array.from({ length: SEEDS }, (_, i) =>
        simulateGear(path, `g${i}`, LEVELS),
      ).flat();
      for (const level of LEVELS) {
        const at = rows.filter((r) => r.level === level);
        const items = at.flatMap((r) => r.equipped);
        const sets = {};
        const most = at.map((r) => {
          const count = {};
          for (const { defId } of r.equipped) {
            const set = defId.split('_')[0];
            count[set] = (count[set] ?? 0) + 1;
            sets[set] = (sets[set] ?? 0) + 1;
          }
          return Math.max(0, ...Object.values(count));
        });
        const share = (n) =>
          `${Math.round((most.filter((m) => m >= n).length / at.length) * 100)}%`;
        const typical = [0, 1, 2, 3].map((i) =>
          mid(
            at.map(
              (r) =>
                r.equipped.map((e) => e.rarity).sort((a, b) => b - a)[i] ?? 0,
            ),
          ),
        );
        console.log(
          `| ${path} | ${level} | ${mid(at.map((r) => r.games))} | ${(items.length / at.length).toFixed(1)} | ${typical.join(', ')} | ${(items.reduce((s, e) => s + e.rarity, 0) / (items.length || 1)).toFixed(2)} | ${share(2)} | ${share(4)} | ${Object.entries(
            sets,
          )
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([k, v]) => `${k} ${v}`)
            .join(', ')} |`,
        );
      }
    }
  },
);
