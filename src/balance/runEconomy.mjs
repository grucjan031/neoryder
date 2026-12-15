import { withBalanceModule, writeFormatted } from './balanceCli.mjs';

await withBalanceModule(
  '/src/balance/economySim.ts',
  async ({ simulateEconomy, profiles, settings: s }) => {
    const results = profiles.map((p) => simulateEconomy(p));
    const specialist = simulateEconomy(profiles[0], { specialist: true });
    const f4 = simulateEconomy(profiles[1], { runs: 5, f4: true });
    const fmt = (n) => (n == null ? '—' : n.toFixed(2).replace('.', ','));
    const last = (r) => r.rows.at(-1);
    const sum = (r, k) => Object.values(r.income).reduce((a, v) => a + v[k], 0);
    const lines = [
      '# Ekonomia warsztatu R28-Z3',
      '',
      'Raport generuje `npm run balance:economy`. Wszystkie czasy oznaczają godziny aktywnej gry od nowego zapisu. D = Dane, R = Rdzenie. Kreska oznacza brak wyniku w horyzoncie symulacji.',
      '',
      '## Kiedy gracz zdobywa wyposażenie',
      '',
    ];
    function table(headers, rows) {
      lines.push(
        '| ' + headers.join(' | ') + ' |',
        '|' + headers.map((_, i) => (i ? '---:' : '---')).join('|') + '|',
        ...rows.map((row) => '| ' + row.join(' | ') + ' |'),
        '',
      );
    }
    const milestone = (r) => [
      r.profile,
      ...['first', 'six', 'drone', 'path', 'half', 'all'].map((k) =>
        fmt(r.marks[k]),
      ),
    ];
    const headers = [
      'Profil',
      '1. karabin',
      '6 karabinów',
      'Dron',
      'Pełny zestaw drona',
      '50%',
      '100%',
    ];
    table(headers, results.map(milestone));
    lines.push(
      `Warsztat obejmuje ${results[0].total} dostępnych pozycji z unlockDefinitions, w tym skórki i cztery rdzenie wyposażenia. Pomijam ukryte twinBlades i staffBlade. Liczę posiadane pozycje, również moduły z kart i darmowy hunter z bazą. Pełny zestaw oznacza zgodne rdzeń, broń i moduł użytkowy według droneSelectionSchema. Karabiny sklepowe to rifle, ar19, ak94, augA9, scarX i famasF3.`,
      '',
      `**Blokada przez styl gry.** Strzelec walczący tylko bronią palną, bez parowań, po ${fmt(last(specialist).hours)} h ma ${last(specialist).owned}/${specialist.total} pozycji i ${last(specialist).data} D oraz ${last(specialist).cores} R. Brakuje ${specialist.missing.join(', ')}. Potrzeba zwycięstwa z przewagą mocy, 150 parowań i 120 zabójstw mocami. Sama korekta cen nie wystarczy.`,
      '',
      '## Dochód i ograniczenia',
      '',
      'Dochód brutto na godzinę obejmuje cały horyzont. Wydatki i zapas przy 100% pokazują koszt zebrania kompletu. Ostatnie kolumny liczą zakończone sesje, w których po zakupach zabrakło danej waluty na pierwszy pozostały cel profilu. Obie mogą wystąpić naraz.',
      '',
    );
    table(
      [
        'Profil',
        'Czas',
        'D/h',
        'R/h',
        'Wydano D / R',
        'Zapas przy 100% D / R',
        'Brak D',
        'Brak R',
      ],
      results.map((r) => {
        const finish = r.rows.find((x) => x.owned === r.total);
        return [
          r.profile,
          fmt(last(r).hours),
          ...['data', 'cores'].map((k) => fmt(sum(r, k) / last(r).hours)),
          r.spent.data + ' / ' + r.spent.cores,
          finish ? finish.data + ' / ' + finish.cores : '—',
          ...['D', 'R'].map(
            (k) => r.rows.filter((x) => x.blocked.includes(k)).length,
          ),
        ];
      }),
    );
    lines.push(
      'Najczęściej brakuje Danych. Rdzenie gromadzą się już przed skompletowaniem warsztatu. Po 100% obie waluty rosną bez kolejnych zakupów w tym katalogu. Inne wydatki, np. na sojuszników, są poza modelem.',
      '',
      '### Zapas po zakupach w czasie',
      '',
      'Komórki podają D / R i liczbę posiadanych pozycji po ostatniej sesji zakończonej przed wskazaną godziną.',
      '',
    );
    table(
      ['Godzina', ...profiles],
      [1, 2, 5, 8, 10, 15, 20, 25, 30, 'Koniec'].map((h) => [
        h,
        ...results.map((r) => {
          const x =
            h === 'Koniec' ? last(r) : r.rows.findLast((row) => row.hours <= h);
          return x ? x.data + ' / ' + x.cores + ' (' + x.owned + ')' : '—';
        }),
      ]),
    );
    lines.push(
      '### Udział źródeł dochodu',
      '',
      'Każda komórka podaje kwotę i udział w przychodzie danej waluty. Nagrody za pierwsze przejście wchodzą do misji. Osiągnięcia obejmują też nagrodę za zakup. Karty rzeczowe zmniejszają wydatki, nie podnoszą przychodu.',
      '',
    );
    const labels = {
      run: 'Runy',
      story: 'Misje fabularne',
      side: 'Misje poboczne',
      card: '1 z 3',
      medal: 'Medale',
      achievement: 'Osiągnięcia',
      weekly: 'Tydzień',
      freeplay: 'Freeplay',
    };
    table(
      ['Źródło', ...profiles.flatMap((p) => [p + ' D', p + ' R'])],
      Object.entries(labels).map(([k, label]) => [
        label,
        ...results.flatMap((r) =>
          ['data', 'cores'].map((c) => {
            const amount = r.income[k][c];
            return amount + ' (' + fmt((amount * 100) / sum(r, c)) + '%)';
          }),
        ),
      ]),
    );
    table(
      ['Wybrane karty', 'Broń', 'Dane', 'Moduł', 'XP', 'Fragment'],
      results.map((r) => [
        r.profile,
        ...['weapon', 'data', 'module', 'xp', 'legendFragment'].map(
          (k) => r.cards.filter((c) => c === k).length,
        ),
      ]),
    );

    lines.push(
      '## Propozycje do decyzji właścicieli',
      '',
      'Warianty są niezależne. Zmieniam wyłącznie ceny w Danych na kopii unlocks.json. Koszty w Rdzeniach, ceny czterech rdzeni wyposażenia i runRewards.json pozostają bez zmian. Ten ostatni plik steruje kartami, a stawki za pokoje i zwycięstwa pochodzą z progression.json.',
      '',
    );
    for (const [title, description, options] of [
      [
        'A. Sześć karabinów do 8 h dla wszystkich',
        'Ceny karabinów w kolejności z tabeli wyposażenia spadają z 80, 160, 240, 300, 360, 420 do 32, 64, 96, 120, 144, 168 D (×0,4). Pozostałe ceny bez zmian.',
        { rifleScale: 0.4 },
      ],
      [
        'B. Komplet warsztatu w 25–35 h i sześć karabinów Strzelca do 2 h',
        'Karabiny kosztują 60, 120, 180, 225, 270, 315 D (×0,75). Wszystkie pozostałe ceny w Danych w unlocks.json rosną ×1,8, np. baza drona z 300 do 540 D, arc ze 140 do 252 D.',
        { rifleScale: 0.75, shopScale: 1.8 },
      ],
    ]) {
      lines.push('### ' + title, '', description, '');
      table(
        headers,
        profiles.map((p) => milestone(simulateEconomy(p, options))),
      );
    }
    lines.push(
      'Wariant A ułatwia zmianę karabinu także poza profilem Strzelca. Wariant B wydłuża zbieranie wyposażenia kosztem późniejszego dostępu do drona. W obu przypadkach warto sprawdzić w grze, czy gracz po wyczerpaniu puli modułów regularnie wybiera Dane.',
      '',
      '## Założenia i ograniczenia',
      '',
      `- Jeden seed ${s.seed}, ${s.runs} runów na profilu, zagrożenie 0, bez czasu menu. Pierwsze pięć wyników jak w F4 (śmierć 3, śmierć 5, wygrana, śmierć 6, wygrana). Później szansa wygranej wynosi ${100 * s.baseWin}% na poziomie 1 i rośnie o ${100 * s.gain} pkt proc. na poziom do ${100 * s.cap}%. Po porażce warstwa 3, 5 lub 6 jest jednakowo prawdopodobna. Czas, pokoje i zabójstwa bierze typicalSummary. To scenariusz, nie średnia populacji.`,
      `- Każdy profil rotuje dominującą ścieżkę (${s.rotations.join(', ')}), przypisuje jej wszystkie obrażenia i zabójstwa, zakłada ${s.parries} parowania na run oraz pierwszą krew. Bez headshotów, ekstrakcji, synergii, egzekucji i liczników konkretnych broni. Moduły mogą wypaść z kart mimo warunku osiągnięcia przy zakupie.`,
      `- Po każdym runie jedna misja w kolejności ID (20 fabularnych, potem 6 pobocznych). Jedno udane przejście, czas normal z docs/bot-misje.json ×${fmt(s.human)}, dla pobocznych zastępczo czas wspólnego poziomu. Szacunek ${s.killsPerMinute} zabójstw/min, zero pokoi i elit jak w scenie misji. Bez bonusów opcjonalnych. Następnie osobna próba Na czas po każdym z kolejnych 20 runów, ten sam czas co w fabule, wyłącznie rozliczenie medalu.`,
      `- Co ${s.arenaEvery} runów freeplay do fali ${s.freeplayWave} (endlessRewardRooms), po pierwszym także jedno udane wyzwanie ${s.week}. Szacunek ${s.waveS} s/falę. Sesje dodatkowe wliczają się do czasu.`,
      '- MetaManager.applyRun i claimRunRewardCard obsługują wybór po runie i freeplay. Priorytet ma brakująca broń drop, potem Dane, moduł, w końcu pierwsza pozostała karta. Brak gwarancji oferty Danych. Talenty jak w F4. Zakupy po każdej sesji, z kontrolą poziomu, osiągnięć i bazy drona.',
      '- Kolekcjoner wybiera najtańszą osiągalną pozycję według sumy D + R, przy remisie według ID. Strzelec oszczędza kolejno na karabiny, moduły broni, drona z modułami i resztę. Ostrze/Moc zaczyna od dostępnych ostrzy, mocy, slotu i rdzeni. W grupie obowiązuje reguła kolekcjonera. Pomijam pozycje z niespełnionym warunkiem.',
      `- Kontrola F4 bez misji, kart, skórek i dodatkowych zdarzeń daje poziom ${last(f4).level} i ${f4.rows.flatMap((x) => x.bought).length} zakupy. Pełny scenariusz od pierwszego runu dolicza karty i aktywności, więc jego pierwszych pięć runów ma inny budżet.`,
    );
    await writeFormatted('docs/balance-ekonomia.md', lines.join('\n') + '\n');
    console.log(lines.slice(6, 11).join('\n'));
  },
);
