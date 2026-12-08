# Zrzuty błędów map (klawisz N)

W trybie debug (`npm run dev` albo `?debug=1`) klawisz **N** robi zrzut ekranu i zapisuje go
przez serwer deweloperski w `bugs/<mapa>/` (folder ignorowany przez git):

- `bugs/<mapa>/<czas>_x<X>_z<Z>.png`: zrzut z wypaloną w lewym dolnym rogu nazwą mapy, sceną,
  pozycją kamery (x, y, z), kierunkiem patrzenia (yaw, pitch) i gotową komendą `tp`;
- `bugs/<mapa>/bugs.jsonl`: jeden wiersz JSON na zrzut (plik, mapa, scena, URL, pozycja,
  yaw/pitch, `tp`, puste pole `note` na opis błędu).

Mapa to `?map=` (scena `map-walk`), `?room=` (`room-test`) albo bieżący pokój runu.
Konwencja kąta jak w `tp`: yaw 0 patrzy w −Z, 90 w −X. Odtworzenie ujęcia: wklej `tp` w konsolę
debug (klawisz `` ` ``). Działa tylko z serwerem Vite (wtyczka `tools/bugshot/vitePlugin.ts`);
bez niego gra pokazuje komunikat „brak serwera dev”.
