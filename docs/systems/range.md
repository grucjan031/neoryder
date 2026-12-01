# Strzelnica

Stacja poligonu w kryjówce otwiera halę treningową. Przycisk „Wróć do kryjówki” w menu pauzy zamyka trening po potwierdzeniu. Trzy cele stoją przy liniach 10, 20 i 35 m. Czwarty porusza się w poprzek toru. Głowa ma osobny hurtbox i mnożnik strzelca. Po trzech sekundach bez trafienia manekin odzyskuje zdrowie.

Strzelnica korzysta z ekwipunku startowego misji i jej symulacji walki. Terminal przy stanowisku wypuszcza po jednym przeciwniku kolejnego archetypu. Trening nie rozlicza nagród i nie zapisuje próby. Polecenia konsoli to `range spawn <enemyId>`, `range clear` i `range reset`.

Panel mierzy trafienia gracza od ostatniego resetu. DPS jest sumą obrażeń z ostatnich pięciu sekund podzieloną przez czas od najstarszego trafienia w oknie (minimum 0,5 s). Szczyt zachowuje największy wynik od resetu. TTK dzieli bazowe zdrowie archetypu przez aktualny DPS. Przy zerowym DPS pokazuje ∞.

Nowa misja kampanii zaczyna z pustą listą implantów. Strzelnica pobiera tę samą listę. Obecny system walki oznacza trafienia w głowę. Licznik wykazuje osobny krytyk tylko dla obrażeń oznaczonych jako krytyczne.
