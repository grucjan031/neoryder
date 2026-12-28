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
      'Raport generuje `npm run balance:economy`. Wszystkie czasy oznaczają godziny aktywnej gry od nowego zapisu. Jedyną trwałą walutą jest NOX. Kreska oznacza brak wyniku w horyzoncie symulacji.',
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
      `Katalog obejmuje ${results[0].total} pozycji: warsztat (w tym skórki i rdzenie mocy) oraz u mentora trzy poziomy każdego z 17 spelli. Pomijam ukryte ostrza oraz rdzenie ostrza, dopóki gracz nie odblokuje widocznego ostrza przyjmującego ulepszenia. Liczę posiadane pozycje, również moduły z kart i darmowy hunter z bazą. Pełny zestaw oznacza zgodne rdzeń, broń i moduł użytkowy według droneSelectionSchema. Karabiny sklepowe to rifle, ar19, ak94, augA9, scarX i famasF3.`,
      '',
      `**Blokada przez styl gry.** Strzelec walczący tylko bronią palną, bez parowań, po ${fmt(last(specialist).hours)} h ma ${last(specialist).owned}/${specialist.total} pozycji i ${last(specialist).data} NOX. Brakuje ${specialist.missing.join(', ')}. Potrzeba osiągnięć za zwycięstwo z przewagą mocy i za parowania. Sama korekta cen nie wystarczy.`,
      '',
      '## Dochód i ograniczenia',
      '',
      'Dochód brutto na godzinę obejmuje cały horyzont. Wydatki i zapas przy 100% pokazują koszt zebrania kompletu. Ostatnia kolumna liczy zakończone sesje, w których po zakupach zabrakło NOX na pierwszy pozostały cel profilu.',
      '',
    );
    table(
      ['Profil', 'Czas', 'NOX/h', 'Wydano NOX', 'Zapas przy 100%', 'Brak NOX'],
      results.map((r) => {
        const finish = r.rows.find((x) => x.owned === r.total);
        return [
          r.profile,
          fmt(last(r).hours),
          fmt(sum(r, 'data') / last(r).hours),
          r.spent.data,
          finish ? finish.data : '—',
          r.rows.filter((x) => x.blocked === 'NOX').length,
        ];
      }),
    );
    lines.push(
      'Po 100% saldo rośnie bez kolejnych zakupów w tym katalogu. Inne wydatki, np. na sojuszników, są poza modelem.',
      '',
      '### Zapas po zakupach w czasie',
      '',
      'Komórki podają NOX i liczbę posiadanych pozycji po ostatniej sesji zakończonej przed wskazaną godziną.',
      '',
    );
    table(
      ['Godzina', ...profiles],
      [1, 2, 5, 8, 10, 15, 20, 25, 30, 'Koniec'].map((h) => [
        h,
        ...results.map((r) => {
          const x =
            h === 'Koniec' ? last(r) : r.rows.findLast((row) => row.hours <= h);
          return x ? x.data + ' (' + x.owned + ')' : '—';
        }),
      ]),
    );
    lines.push(
      '### Udział źródeł dochodu',
      '',
      'Każda komórka podaje kwotę i udział w przychodzie NOX. Nagrody za pierwsze przejście wchodzą do misji. Osiągnięcia obejmują też nagrodę za zakup. Karty rzeczowe zmniejszają wydatki, nie podnoszą przychodu.',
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
      ['Źródło', ...profiles],
      Object.entries(labels).map(([k, label]) => [
        label,
        ...results.map((r) => {
          const amount = r.income[k].data;
          return amount + ' (' + fmt((amount * 100) / sum(r, 'data')) + '%)';
        }),
      ]),
    );
    table(
      ['Wybrane karty', 'Broń', 'NOX', 'Moduł', 'XP', 'Fragment'],
      results.map((r) => [
        r.profile,
        ...['weapon', 'data', 'module', 'xp', 'legendFragment'].map(
          (k) => r.cards.filter((c) => c === k).length,
        ),
      ]),
    );

    lines.push(
      '## Spelle i poziomy, 2026-12-24',
      '',
      'Moce zniknęły z warsztatu. Mentor sprzedaje każdy spell raz i dwa razy go ulepsza (src/data/meta/powerShop.json). To główny cel dla nadwyżki NOX, która wcześniej rosła bez zastosowania. Najtańsze spelle kosztują tyle co karabin, najmocniejsze wymagają poziomu gracza 10–13, a trzecie poziomy 4–18. Skupienie nie wymaga już naszywki. Drugi slot mocy jest darmowy, a gracze, którzy go kupili, dostali zwrot 200 NOX. Profil Ostrze/Moc kończy najpierw wszystkie spelle z poziomami, dlatego pierwszy karabin kupuje dopiero po nich.',
      '',
      '## Jedna waluta NOX, 2026-12-23',
      '',
      'NOX zastępuje Dane i Rdzenie. Ceny i salda w zapisach przeliczono po 25 NOX za Rdzeń, nagrody po 10 NOX. Przedmioty kosztujące wcześniej same Rdzenie: Skupienie 300, ostrze dwustronne 350, drugi slot mocy 200 (kurs 25), a kusza 220, nadprzewodnik 240, ogniwo przeciążeniowe 180, ogniwo ogłuszające 200 i skórka biała ceramika 200 (ustawione ręcznie, żeby nie odstawały od podobnych pozycji). Poniższe wpisy z 15 i 16 grudnia opisują stan sprzed tej zmiany.',
      '',
      '## Przyjęto wariant A, 2026-12-15',
      '',
      'Po samej obniżce cen przy 77 pozycjach czas do sześciu karabinów wynosił 0,97 h dla Strzelca, 4,12 h dla Kolekcjonera i 5,17 h dla Ostrza/Mocy. Po ukryciu rdzeni ostrza profil Ostrze/Moc wcześniej przeznacza Dane na karabiny.',
      '',
      'Tabela wyposażenia uwzględnia ceny sześciu karabinów obniżone z 80, 160, 240, 300, 360 i 420 D do 32, 64, 96, 120, 144 i 168 D. Pozostałe ceny, koszty w Rdzeniach i nagrody pozostają bez zmian.',
      '',
      '## Poziomy karabinów, 2026-12-16',
      '',
      'Przy poziomach 1–6 Strzelec kupował dwa karabiny po pierwszej sesji, a komplet miał po 0,97 h. Wymagane poziomy to teraz 1, 3, 5, 7, 9 i 11, ceny bez zmian. Poziom rośnie tak samo w każdym profilu, dlatego próg hamuje tylko gracza, który wydaje wszystko na karabiny. Kolekcjoner i Ostrze/Moc kończą komplet w tym samym czasie co wcześniej.',
      '',
      '## Założenia i ograniczenia',
      '',
      `- Jeden seed ${s.seed}, ${s.runs} runów na profilu, zagrożenie 0, bez czasu menu. Pierwsze pięć wyników jak w F4 (śmierć 3, śmierć 5, wygrana, śmierć 6, wygrana). Później szansa wygranej wynosi ${100 * s.baseWin}% na poziomie 1 i rośnie o ${100 * s.gain} pkt proc. na poziom do ${100 * s.cap}%. Po porażce warstwa 3, 5 lub 6 jest jednakowo prawdopodobna. Czas, pokoje i zabójstwa bierze typicalSummary. To scenariusz, nie średnia populacji.`,
      `- Każdy profil rotuje dominującą ścieżkę (${s.rotations.join(', ')}), przypisuje jej wszystkie obrażenia i zabójstwa, zakłada ${s.parries} parowania na run oraz pierwszą krew. Bez headshotów, ekstrakcji, synergii, egzekucji i liczników konkretnych broni. Moduły mogą wypaść z kart mimo warunku osiągnięcia przy zakupie.`,
      `- Po każdym runie jedna misja w kolejności ID (20 fabularnych, potem 6 pobocznych). Jedno udane przejście, czas normal z docs/bot-misje.json ×${fmt(s.human)}, dla pobocznych zastępczo czas wspólnego poziomu. Szacunek ${s.killsPerMinute} zabójstw/min, zero pokoi i elit jak w scenie misji. Bez bonusów opcjonalnych. Następnie osobna próba Na czas po każdym z kolejnych 20 runów, ten sam czas co w fabule, wyłącznie rozliczenie medalu.`,
      `- Co ${s.arenaEvery} runów freeplay do fali ${s.freeplayWave} (endlessRewardRooms i endlessWaveData), bez dochodu kryjówki; po pierwszym także jedno udane wyzwanie ${s.week}. Szacunek ${s.waveS} s/falę. Sesje dodatkowe wliczają się do czasu.`,
      '- MetaManager.applyRun i claimRunRewardCard obsługują wybór po runie i freeplay. Priorytet ma brakująca broń drop, potem NOX, moduł, w końcu pierwsza pozostała karta. Brak gwarancji oferty NOX. Talenty jak w F4. Zakupy po każdej sesji, z kontrolą poziomu, osiągnięć i bazy drona.',
      '- Kolekcjoner wybiera najtańszą osiągalną pozycję według ceny, przy remisie według ID. Strzelec oszczędza kolejno na karabiny, moduły broni, drona z modułami i resztę. Ostrze/Moc zaczyna od dostępnych ostrzy, spelli i rdzeni. W grupie obowiązuje reguła kolekcjonera. Pomijam pozycje z niespełnionym warunkiem.',
      `- Kontrola F4 bez misji, kart, skórek i dodatkowych zdarzeń daje poziom ${last(f4).level}. Liczba zakupów wynosi ${f4.rows.flatMap((x) => x.bought).length} i przekracza dawny cel 2–4. Pełny scenariusz od pierwszego runu dolicza karty i aktywności, więc jego pierwszych pięć runów ma inny budżet.`,
    );
    await writeFormatted('docs/balance-ekonomia.md', lines.join('\n') + '\n');
    console.log(lines.slice(6, 11).join('\n'));
  },
);
