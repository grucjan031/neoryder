import { withBalanceModule, writeFormatted } from './balanceCli.mjs';

// Wartości sprzed R28-Z1. Drugą stronę porównania czytamy z bieżących danych.
const original = {
  rifle: {
    damage: 14,
    'damageFalloff.minScale': 0.7,
    headshotMultiplier: 2,
  },
  ak94: { heatPerShot: 3.6, headshotMultiplier: 2 },
  ar19: { damage: 12, heatPerShot: 3.1 },
  augA9: { fireRateHz: 11, heatPerShot: 3.3, headshotMultiplier: 2 },
  m260: { damage: 16 },
  famasF3: {
    damage: 16,
    spreadDeg: 2,
    'damageFalloff.minScale': 0.72,
    headshotMultiplier: 2.1,
  },
  svd30: { damage: 55, fireRateHz: 4.5, heatPerShot: 9, spreadDeg: 3 },
  qbz195: {
    damage: 11,
    spreadDeg: 2,
    'spreadBloom.maxDeg': 1.6,
  },
  scarX: { headshotMultiplier: 2 },
};
await withBalanceModule(
  '/src/balance/weaponEffective.ts',
  async ({
    WEAPON_MODEL: m,
    scenarios,
    guns,
    rifleIds,
    measure,
    violations,
  }) => {
    // Dystans poza zasięgiem pocisku (Krosno na 55 m) zostaje w tabeli jako „—”.
    const results = guns.map((g) => {
      const reachM = g.projectileSpeed * g.projectileLifetimeS;
      const cases = scenarios.filter((s) => s.d <= reachM);
      const row = measure(g, undefined, undefined, cases);
      return {
        ...row,
        cells: scenarios.map((s) => row.cells[cases.indexOf(s)] ?? null),
      };
    });
    const errors = violations(results);
    const error = Math.max(
      ...results.flatMap((r) => r.cells.map((c) => c?.error ?? 0)),
    );
    const verdict =
      'Bramka R28-B — ' + (errors.length ? 'NIEZALICZONA' : 'ZALICZONA');
    const lines = [
      '# Balans uzbrojenia',
      '',
      '## Bronie — skuteczność realna (R28)',
      '',
      'Raport generuje `npm run balance:weapons`. N = ' +
        m.runs +
        ' dla każdej paczki, seed ' +
        m.seed +
        ' i indeks próby. Maksymalny względny półprzedział 95% dla średniego TTK pojedynczego typu wroga (1,96 × błąd standardowy) wynosi ' +
        (100 * error).toFixed(2) +
        '%. To oszacowanie dla pojedynczej średniej, bez korekty na liczbę porównań.',
      '',
      'Cel stoi w miejscu. Tułów to elipsa ' +
        m.width +
        ' × ' +
        m.height +
        ' m, głowa to styczne koło o średnicy ' +
        m.diameter +
        ' m. T i G oznaczają celowanie w środek tułowia i głowy. B oznacza biodro, cel w środek tułowia. Pocisk może trafić drugą strefę. Liczymy bezpośrednie trafienia w płaszczyznę celu, bez czasu lotu, osłon, przebicia i efektów dodatkowych.',
      '',
      'Weapon pracuje przy 60 Hz. Automat ma wciśnięty spust, półautomat ponawia klik co drugi krok. Kompensacja pionu wynosi ' +
        100 * m.compensation +
        '%, poziomu 0%. W krokach bez strzału odchylenie wraca po prostej z prędkością recoverDegPerS. Model rozszerza powrót również na trzymany spust i obie osie. Przy małym odrzucie celownik może w pełni wrócić między strzałami. Bez aktywnego chłodzenia. Limit ' +
        m.maxSeconds +
        ' s przerywa pomiar błędem. „—” oznacza dystans poza zasięgiem pocisku.',
      '',
      'Kolejno ' +
        m.pack +
        ' celów tego samego typu, bez przerwy i zerowania ciepła. Typy to ' +
        m.enemies.join(', ') +
        '. Dla każdego liczymy średni czas z prób, potem średnią geometryczną trzech czasów. Wspólne losowania dla dystansów i typów wroga. **Komórka podaje TTK w sekundach / odsetek trafień ze wszystkich pocisków / średnią liczbę przegrzań na paczkę.**',
    ];
    function table(title, rows) {
      lines.push(
        '',
        '### ' + title,
        '',
        '| Broń | ' +
          scenarios
            .map((s) => s.d + ' m ' + (!s.aim ? 'B' : s.head ? 'G' : 'T'))
            .join(' | ') +
          ' |',
        '|---|' + '---:|'.repeat(scenarios.length),
      );
      for (const r of rows)
        lines.push(
          '| ' +
            (r.g.name ?? r.g.id) +
            ' | ' +
            r.cells
              .map((c) =>
                c
                  ? c.ttk.toFixed(3) +
                    ' / ' +
                    (100 * c.hit).toFixed(1) +
                    '% / ' +
                    c.locks.toFixed(2)
                  : '—',
              )
              .join(' | ') +
            ' |',
        );
    }
    const rifles = results.filter((r) => rifleIds.includes(r.g.id));
    table('Karabiny', rifles);
    table(
      'Pozostałe bronie pociskowe (informacyjnie)',
      results.filter((r) => !rifles.includes(r) && r.g.source !== 'legendary'),
    );
    table(
      'Halny (informacyjnie)',
      results.filter((r) => r.g.id === 'halny'),
    );
    lines.push(
      '',
      '### ' + verdict,
      '',
      ...errors.map((e) => '- ' + e),
      'Porównania korzystają z pełnej precyzji. Nisza dopuszcza 5% straty do lidera, M417N do 20% w każdym scenariuszu z celowaniem. Dominacja wymaga co najmniej 3% straty we wszystkich kolumnach. Limit rozrzutu na 20 m T wynosi 1,35. Najlepsza nagroda może skrócić czas sklepu do 10%. Role dystansowe sprawdzamy dla obu stref, AR-19 względem średniej arytmetycznej. Remisy dzielą miejsce.',
      '',
      '| Karabin | Przegrzania w ' +
        m.continuousSeconds +
        ' s | Trafienia w tułów heavyGunner 20 m (automaty) |',
      '|---|---:|---:|',
      ...rifles.map(
        (r) =>
          '| ' +
          r.g.name +
          ' | ' +
          r.locks +
          ' | ' +
          (r.g.automatic ? r.hits : '—') +
          ' |',
      ),
      '',
      '### Zmiany danych R28-Z1',
      '',
    );
    for (const { g } of rifles) {
      const changes = Object.entries(original[g.id] ?? {}).map(
        ([path, before]) => {
          const after = path.split('.').reduce((obj, k) => obj[k], g);
          return '`' + path + '` ' + before + ' → ' + after;
        },
      );
      lines.push('- ' + g.name + ' — ' + (changes.join(', ') || 'bez zmian'));
    }
    await writeFormatted('docs/balance-bronie.md', lines.join('\n') + '\n');
    console.log(verdict, ...errors, 'Maksymalny błąd względny 95%', error);
    if (errors.length || error > 0.02) process.exitCode = 1;
  },
);
