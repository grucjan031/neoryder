# Lokalizacja

Polskie pliki w `src/data` są źródłem. Angielska nakładka ma identyczną ścieżkę pod `src/data/i18n/en/`, łącznie z końcówką `.pl.json`. Wtyczka Vite osadza ją w module podczas budowania. Brak pliku lub pola pozostawia wartość źródłową.

Obiekty zawierają tylko tłumaczone pola. W tablicy obiektów z tekstowym `id` nakładka wskazuje element przez identyczne `id`; wynik zachowuje kolejność i długość źródła. Pozostałe tablice są pozycyjne. W nich `null` pomija pozycję. Dodatkowe pola i elementy pomijane są podczas scalania i zgłaszane przez `npm run i18n:coverage -- --lang en`. Opcja `--json` wypisuje również ścieżki pól i liczbę znaków do tłumaczenia.

Język jest wybierany podczas uruchamiania. Parametr `?lang=en` albo `?lang=pl` wybiera język także dla następnych ekranów. Ustawienia rozgrywki zapisują wybór po potwierdzeniu w osobnym kluczu `neoryder:lang` i przeładowują stronę. Domyślny język to polski. W Vitest użyj `setLanguageForTests` przed importem danych. Parametry tekstów mają postać `{n}`. `plural` wybiera formę według reguł języka.

## Słownik

| Polski                  | English                |
| ----------------------- | ---------------------- |
| Rezonans / Rezonanci    | Resonance / Resonants  |
| ostrze plazmowe         | plasma blade           |
| Dane / Rdzenie          | Data / Cores           |
| Kryjówka                | Hideout                |
| Ostrze / Moc / Strzelec | Blade / Power / Gunner |
| Na czas                 | Time Trial             |
| Wyzwanie tygodnia       | Weekly Challenge       |
| Skupienie               | Focus                  |

Nazwy własne Iskra, Mira, Kurogane, Bulwar, Orbis i Helixa (korporacja, też „Helixa Dynamics”) zachowują pisownię źródłową.
