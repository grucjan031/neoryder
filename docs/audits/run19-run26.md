# Audyt run19–run26

Żadna z ośmiu map w wersji `cd0218b6` nie osiąga 8/10. Najbliżej jest run19. Najpierw warto wrócić do run20, gdzie gracz ma odróżnić przechodni gruz od zawaliska, i do run24, gdzie dwa problemy widać już podczas zwykłego przejścia.

Oceny uwzględniają czytelność trasy i przeszkód, widoczność podczas walki oraz wygląd pomieszczeń poza głównym kadrem. Podstawą były zrzuty z wejść, wnętrz i dodatkowych kamer przy ścianach oraz wyniki `tools/levels/mapAudit.mjs`. Statyczne kadry pozwalają ocenić wygląd. Migotanie, spadki płynności i moment pojawienia się wroga wymagają osobnego sprawdzenia podczas gry.

| Mapa | Ocena | Co widać i gdzie | Pierwsza poprawka do sprawdzenia |
|---|---:|---|---|
| run19 · Biosfera | 7,5/10 | Kopuła, wodospad i kładka ułatwiają orientację. Spod kładki woda wygląda jak jednolita niebieska powierzchnia. Przy wyjściu duże, kanciaste liście zajmują znaczną część bramy. | Zróżnicować powierzchnię wody przy brzegu i rozbić powtarzalny kształt zieleni w bramie. Sprawdzić widoczność punktów spawnu 9 i 10 z wejścia. |
| run20 · Pustostan | 5/10 | Patrząc z góry na rumowisko i z dołu na rampę S4, trudno odróżnić ciemne odłamki od krawędzi przejścia. Na parterze deski i łóżka zlewają się z tłem. | Podkreślić powierzchnię, po której można wejść na rampę. Sprawdzić ją na piechotę z obu stron. Drobny gruz w pokojach ma pozostać przechodni. |
| run21 · Blok przy Kwiatowej | 7/10 | Mieszkania rozpoznaje się po wyposażeniu. W mieszkaniu 71 meble giną w cieniu, a w pokoju rodzinnym regał zasłania okno. Punkt spawnu 10 leży ok. 2,5 m od wejścia. | Odsunąć regał od okna, doświetlić wnętrze 71 i obejrzeć wejściową falę od strony gracza. |
| run22 · Terminal | 6,5/10 | Suwnice i doki wyznaczają trasę przez halę. W technicznym i biurze znaczną część widoku od drzwi zajmują jednolite ciemne tyły szaf. | Zmienić ustawienie wyposażenia względem wejść i oświetlić stanowiska pracy tak, aby pokoje dało się rozpoznać z progu. |
| run23 · Czarny rynek | 6/10 | Hala ma rozpoznawalne stragany i lampiony. Zaplecze hakera ma dużo pustej podłogi. Przy skrzyniach na pozycji (26,9; 0; 13,4) siedzący NPC nachodzi na wyposażenie. Audyt wskazuje też pięć szyldów hali zwróconych ku ścianie. | Rozdzielić NPC i skrzynie. Obejrzeć szyldy od strony alejek i obrócić te, których treści gracz nie może odczytać. |
| run24 · Rezydencja | 5,5/10 | Panorama działa, ale ekran w recepcji pokazuje napis w lustrzanym odbiciu. W sali wspólnej duży, jednolicie fioletowy prostokąt dominuje nad resztą wnętrza. | Poprawić stronę naklejki `lux_tv_prison` w recepcji i treść ekranu w sali wspólnej. Ten sam napis w penthousie jest czytelny. |
| run25 · Laboratorium | 6/10 | Szklarnia odróżnia się od laboratoriów. Z wejścia do sali hodowli zbiornik `growth-culture` wygląda jak jasna płyta. Na bocznym podejściu trudno ocenić głębokość jego obudowy, choć obrys kolizji ma 2,2 m głębokości. | Uczytelnić boczne krawędzie i podstawę zbiornika. Sprawdzić, czy gracz widzi jego granicę przed zetknięciem z koliderem. |
| run26 · Centrum dowodzenia | 7/10 | Ze schodów widać hologram, amfiteatr i ekrany. Archiwum i przejście za regałem tracą szczegóły w cieniu. Sama sala dowodzenia nie jest reprezentatywna dla całej mapy. | Oświetlić przejście i regały z kierunku wejścia, zachowując ciemniejszy charakter archiwum. Dopiero po pomiarze ocenić koszt świateł. |

### Jak interpretować wyniki automatyczne

- **Run20.** Audyt zgłasza 19 dużych modeli bez własnego kolidera. Generator świadomie umieszcza luźny gruz jako dekorację. Przywrócenie pełnych pudeł kolizji odtworzyłoby problem zgłoszony przez gracza. Osobnego przejścia wymagają krawędzie zawalisk oraz rampy. Audyt wskazuje również 135 potencjalnie nakładających się powierzchni. Z pojedynczej klatki nie da się potwierdzić ich migotania.
- **Run19.** Obwiednia kopuły obejmuje wyposażenie wnętrza. Setki przecięć obwiedni nie dowodzą, że rośliny i meble rzeczywiście przenikają się w tylu miejscach.
- **Run26.** W danych jest 92 świateł. Ich liczba uzasadnia pomiar w sali i archiwum, ale sama nie określa czasu renderowania klatki.
