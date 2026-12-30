import { PI, Q, R, box, deck, deco, prop, vec } from './_run3Kit.mjs';
import { classes, flatSheet, panel, rug } from './_run11Kit.mjs';

/** Krzesło ucznia z opcjonalną przewieszoną kurtką mundurkową i mosiężną spinką. */
function studentChair(k, x, z, turn = 0, variant = 0, y = 0) {
  prop(k, 'res_dining_chair', x, z, y, turn);
  if (variant % 3 === 0) return;
  const jacketMat = ['fabric', 'lacquer', 'container_navy', 'container_olive'][
    variant % 4
  ];
  const nx = Math.round(Math.sin(turn * Q)),
    nz = Math.round(Math.cos(turn * Q));
  // Kurtka przewieszona przez oparcie (oparcie jest po stronie -przód modelu, czyli -nx, -nz).
  const bx = x - nx * 0.24,
    bz = z - nz * 0.24;
  const w = nx ? 0.13 : 0.48,
    d = nz ? 0.13 : 0.48;
  box(k, bx, y + 0.82, bz, w, 0.28, d, jacketMat);
  box(
    k,
    bx - nx * 0.04,
    y + 0.62,
    bz - nz * 0.04,
    nx ? 0.09 : 0.44,
    0.32,
    nz ? 0.09 : 0.44,
    jacketMat,
  );
  // Rękaw zwisający z boku i mosiężna patka Akademii.
  const sx = nz ? 0.22 : 0,
    sz = nx ? 0.22 : 0;
  box(k, bx + sx, y + 0.68, bz + sz, 0.11, 0.36, 0.11, jacketMat);
  box(k, bx + sx * 0.6, y + 0.93, bz + sz * 0.6, 0.06, 0.025, 0.06, 'hivis');
}

/** Plecak / tornister ucznia oparty o nogę ławki lub ścianę. */
function backpack(k, x, z, variant = 0, y = 0) {
  const bodyMat = [
    'ak_walnut',
    'container_ochre',
    'fabric',
    'container_olive',
  ][variant % 4];
  box(k, x, y + 0.24, z, 0.42, 0.48, 0.26, bodyMat);
  box(k, x, y + 0.41, z + 0.02, 0.44, 0.14, 0.28, 'rubber');
  box(k, x, y + 0.16, z + 0.13, 0.34, 0.18, 0.08, 'lacquer');
  for (const dx of [-0.12, 0.12])
    box(k, x + dx, y + 0.32, z + 0.15, 0.04, 0.14, 0.03, 'hivis');
  box(k, x, y + 0.5, z, 0.16, 0.05, 0.04, 'hivis');
}

/** Detale ucznia na blacie (wysokość blatu `topY`): zeszyt, tablet, kubek, odznaka lojalności. */
function deskItems(k, x, topY, z, seed = 0) {
  // Otwarty zeszyt ćwiczeń z nadrukiem `ak_zeszyt` (wiersz 5).
  box(k, x - 0.22, topY + 0.012, z - 0.04, 0.38, 0.022, 0.26, 'plaster');
  flatSheet(
    k,
    'ak_zeszyt',
    5,
    6,
    x - 0.22,
    topY + 0.024,
    z - 0.04,
    0.36,
    0.24,
    ((seed % 3) - 1) * 0.12,
  );
  // Rysik / pióro.
  box(k, x + 0.03, topY + 0.01, z - 0.02, 0.02, 0.016, 0.18, 'hivis');

  // Porzucony tablet ucznia.
  if (seed % 2 === 0) {
    box(k, x + 0.28, topY + 0.012, z + 0.05, 0.28, 0.02, 0.2, 'metal');
    box(
      k,
      x + 0.28,
      topY + 0.024,
      z + 0.05,
      0.24,
      0.006,
      0.16,
      seed % 4 === 0 ? 'neon_amber' : 'light_panel',
    );
  } else {
    // Stos zamkniętych podręczników z mosiężnym grzbietem.
    box(k, x + 0.26, topY + 0.025, z + 0.06, 0.26, 0.05, 0.2, 'lacquer');
    box(
      k,
      x + 0.24,
      topY + 0.065,
      z + 0.05,
      0.24,
      0.03,
      0.18,
      'ak_walnut',
    );
  }

  // Kubek termiczny lub ceramiczny.
  if (seed % 3 !== 2) {
    const mx = x + (seed % 2 ? -0.48 : 0.5),
      mz = z - 0.12;
    box(
      k,
      mx,
      topY + 0.055,
      mz,
      0.085,
      0.11,
      0.085,
      seed % 2 ? 'plaster' : 'container_ochre',
    );
    box(k, mx, topY + 0.112, mz, 0.07, 0.008, 0.07, 'ak_walnut');
  }

  // Odznaka lojalności Akademii (mosiężna gwiazda/pin na ciemnej podkładce).
  if (seed % 2 === 1 || seed === 0) {
    const bx = x + 0.08,
      bz = z + 0.16;
    box(k, bx, topY + 0.008, bz, 0.09, 0.014, 0.09, 'fabric');
    box(k, bx, topY + 0.018, bz, 0.055, 0.012, 0.055, 'hivis');
  }
}

/** Porzucone kartki i arkusze na podłodze. */
function scatteredFloor(k, x, z, yaw = 0.2, y = 0) {
  k.decals.push({
    texture: 'off_scattered_contracts',
    surface: 'floor',
    position: vec(x, y + 0.006, z),
    size: { w: 0.92, h: 0.92 },
    yaw,
    opacity: 0.92,
  });
}

/** Dwustanowiskowa luksusowa ławka Akademii (niska sylwetka niezasłaniająca tablicy, pełna osłona w walce). */
function academyBench(k, x, z, turn = 0, seed = 0, withEasterEgg01 = false, baseY = 0) {
  const alongZ = Math.abs(turn) % 2 === 1;
  const w = alongZ ? 0.86 : 2.6,
    d = alongZ ? 2.6 : 0.86;
  // Nogi z czarnego marmuru Nero + mosiężne stopy + blat z ciemnego orzecha + przegroda z ciemnego szkła.
  for (const s of [-1, 1]) {
    const lx = x + (alongZ ? 0 : s * 1.18),
      lz = z + (alongZ ? s * 1.18 : 0);
    box(
      k,
      lx,
      baseY + 0.37,
      lz,
      alongZ ? 0.78 : 0.14,
      0.74,
      alongZ ? 0.14 : 0.78,
      'ak_marble',
    );
    box(
      k,
      lx,
      baseY + 0.03,
      lz,
      alongZ ? 0.82 : 0.18,
      0.06,
      alongZ ? 0.18 : 0.82,
      'hivis',
    );
  }
  // Osłonowa blenda przednia (wys. 0.74 m -> z blatem 0.79 m i niską nadstawką 0.98 m = czytelna osłona).
  const fx = x - Math.round(Math.sin(turn * Q)) * 0.34,
    fz = z - Math.round(Math.cos(turn * Q)) * 0.34;
  box(
    k,
    fx,
    baseY + 0.4,
    fz,
    alongZ ? 0.08 : 2.36,
    0.68,
    alongZ ? 2.36 : 0.08,
    'ak_walnut',
  );
  box(k, x, baseY + 0.765, z, w, 0.05, d, 'ak_walnut');
  box(k, x, baseY + 0.792, z, w + 0.02, 0.016, d + 0.02, 'hivis');
  // Niski pulpit z ciemnego szkła od przodu (wys. 0.98 m — nie zasłania środka sali!).
  const rx = x - Math.round(Math.sin(turn * Q)) * 0.36,
    rz = z - Math.round(Math.cos(turn * Q)) * 0.36;
  box(
    k,
    rx,
    baseY + 0.89,
    rz,
    alongZ ? 0.05 : 2.48,
    0.18,
    alongZ ? 2.48 : 0.05,
    'glass',
  );

  if (!alongZ) {
    deskItems(k, x - 0.62, baseY + 0.8, z + 0.04, seed);
    deskItems(k, x + 0.62, baseY + 0.8, z + 0.04, seed + 1);
  } else {
    box(k, x, baseY + 0.81, z - 0.58, 0.26, 0.025, 0.36, 'plaster');
    box(k, x, baseY + 0.81, z + 0.58, 0.24, 0.02, 0.28, 'metal');
    box(k, x, baseY + 0.825, z + 0.58, 0.2, 0.006, 0.22, 'light_panel');
  }

  if (withEasterEgg01) {
    // Otwarta półka pod zachodnią częścią ławki z ukrytą wiadomością Iskry (eg-01), w pełni widoczna zza ławki!
    const ex = x - 0.52;
    box(k, ex, 0.28, z + 0.12, 0.86, 0.035, 0.62, 'ak_walnut');
    box(k, ex - 0.41, 0.51, z + 0.1, 0.04, 0.46, 0.56, 'ak_walnut');
    box(k, ex + 0.41, 0.51, z + 0.1, 0.04, 0.46, 0.56, 'ak_walnut');
    box(k, ex, 0.72, z + 0.24, 0.76, 0.02, 0.06, 'light_panel');
    panel(
      k,
      'ak_zeszyt',
      0,
      6,
      ex,
      0.5,
      z + 0.44,
      0.68,
      0.34,
      0,
      'ak_walnut',
    );
    // Jedno krzesło odsunięte w bok, odsłaniając schowek pod blatem, drugie na prawym miejscu.
    studentChair(k, x - 1.38, z + 0.92, 1, 1);
    studentChair(k, x + 0.65, z + 0.68, 2, 2);
    backpack(k, x + 1.42, z + 0.22, 0);
    return;
  }

  const nx = Math.round(Math.sin(turn * Q)),
    nz = Math.round(Math.cos(turn * Q));
  for (const [idx, off] of [-0.64, 0.64].entries()) {
    const cx = x + (alongZ ? nx * 0.68 : off),
      cz = z + (alongZ ? off : nz * 0.68);
    studentChair(k, cx, cz, (turn + 2) % 4, seed + idx, baseY);
  }
  if (seed % 2 === 0 && x < 12) {
    backpack(
      k,
      x + (alongZ ? nx * 0.42 : 1.36),
      z + (alongZ ? 1.36 : nz * 0.42),
      seed, baseY,
    );
  } else {
    backpack(
      k,
      x + (alongZ ? nx * 0.42 : -1.36),
      z + (alongZ ? -1.36 : nz * 0.42),
      seed, baseY,
    );
  }
}

/** Wspólne szyldy korytarzowe i plansze wystawy dla danej pracowni. */
function commonClassSignage(k, c) {
  const { index, z } = c;
  // Tabliczka przy otwartym portalu i przy zamkniętej sali ćwiczeń.
  // Nad tryptykiem, który wisi na tym samym odcinku ściany.
  panel(k, 'ak_tablice', index, 10, 3.76, 3.0, z + 0.32, 1.62, 0.405, -1);
  panel(k, 'ak_tablice', 5, 10, 3.72, 2.38, z - 2.7, 1.5, 0.375, -1);
  // Podwieszony semafor numeru sali w korytarzu.
  box(k, 2.85, 4.13, z + 4.88, 0.045, 1.34, 0.045, 'hivis');
  panel(k, 'ak_tablice', index, 10, 2.85, 3.52, z + 4.96, 1.96, 0.49);
  k.decals.push({
    texture: 'ak_tablice',
    textureBand: [index / 10, (index + 1) / 10],
    surface: 'wall',
    position: vec(2.85, 3.52, z + 4.79),
    size: { w: 1.96, h: 0.49 },
    yaw: PI,
    opacity: 1,
  });
  // Afisz stypendialny przy oknie na ścianie północnej.
  // W salach 04 i 05 stoi pod nim wysoki mebel, więc afisz wisi wyżej.
  const above = index >= 3;
  panel(
    k,
    'ak_afisze',
    1 + (index % 2),
    3,
    16.25,
    above ? 3.5 : 2.42,
    z - 5.74,
    above ? 1.2 : 1.5,
    above ? 1.8 : 2.25,
  );
}

/** Przyścienny regał segregatorów i odznak; bryły mają kolizję, próg zaczyna się dalej na Z + 0.85. */
function gratitudeShelves(k, z, width) {
  box(k, 4.25, 1.67, z, 0.12, 3.34, width, 'ak_walnut');
  for (const side of [-1, 1]) {
    box(
      k,
      4.26,
      1.67,
      z + side * (width / 2 - 0.04),
      0.1,
      3.34,
      0.08,
      'ak_walnut',
    );
  }
  for (const y of [0.08, 0.88, 1.68, 2.48, 3.3]) {
    box(k, 4.36, y, z, 0.32, 0.08, width, 'ak_walnut');
    box(k, 4.53, y, z, 0.025, 0.035, width, 'hivis');
  }
  for (const y of [0.92, 1.72]) {
    const count = Math.floor((width - 0.2) / 0.17);
    for (let i = 0; i < count; i++) {
      const bz = z - width / 2 + 0.19 + i * 0.17;
      box(
        k,
        4.37,
        y + 0.29,
        bz,
        0.22,
        0.58,
        0.13,
        i % 2 ? 'container_olive' : 'container_ochre',
      );
      box(k, 4.485, y + 0.34, bz, 0.012, 0.15, 0.08, 'plaster');
    }
  }
  for (const offset of [-0.23, 0.23]) {
    box(k, 4.38, 2.55, z + offset, 0.24, 0.06, 0.3, 'ak_marble');
    box(k, 4.38, 2.8, z + offset, 0.06, 0.44, 0.06, 'hivis');
    box(k, 4.38, 3.01, z + offset, 0.22, 0.12, 0.23, 'hivis');
  }
}

/** Atlas na zachodniej ścianie oraz plansza sektorów z kasetami map na ścianie tylnej. */
function cartographyWallDisplays(k, z) {
  panel(k, 'ak_lekcje', 7, 8, 4.28, 2.83, z - 2.6, 3.3, 1.24, 1);
  // Szafka z kasetami i plansza na zachód od drzwi sali (x 15…17,4).
  panel(k, 'ak_wystawa', 2, 5, 13.1, 2.42, z + 5.73, 2.8, 1.96, 2);
  for (const [x, rz, west] of [
    [4.5, z - 0.25, true],
    [13.1, z + 5.5, false],
  ]) {
    box(
      k,
      x,
      0.42,
      rz,
      west ? 0.5 : 2.9,
      0.84,
      west ? 1.5 : 0.5,
      'ak_walnut',
    );
    box(k, x, 0.86, rz, west ? 0.54 : 2.94, 0.04, west ? 1.54 : 0.54, 'hivis');
    for (let i = 0; i < 6; i++) {
      const offset = (i - 2.5) * 0.19;
      box(
        k,
        x + (west ? 0 : offset),
        1.18,
        rz + (west ? offset : 0),
        0.09,
        0.6,
        0.09,
        'plaster',
      );
      box(
        k,
        x + (west ? 0 : offset),
        1.08,
        rz + (west ? offset : 0),
        0.1,
        0.045,
        0.1,
        'container_olive',
      );
    }
  }
}

/** Metalowe panele dokumentacji korekt zamiast pustych tafli, z żebrami i przypiętymi arkuszami. */
function correctionWallDisplays(k, z) {
  panel(k, 'ak_lekcje', 4, 8, 4.29, 3.52, z - 0.8, 3.4, 1.28, 1, 'metal');
  panel(k, 'ak_zeszyt', 5, 6, 5.85, 2.75, z - 5.73, 2.12, 1.06, 0, 'metal');
  for (const x of [7.2, 14.8]) {
    for (const dx of [-1.4, 0, 1.4]) {
      box(k, x + dx, 2.35, z + 5.78, 0.045, 2.24, 0.06, 'trim');
    }
    panel(k, 'ak_zeszyt', 5, 6, x, 2.55, z + 5.71, 2.5, 1.25, 2, 'metal');
    panel(k, 'ak_tablice', 9, 10, x, 1.55, z + 5.71, 2.1, 0.525, 2, 'metal');
    for (const dx of [-1.1, 1.1]) {
      box(k, x + dx, 3.19, z + 5.65, 0.09, 0.1, 0.025, 'hivis');
    }
  }
}

/** SALA 01 — Wdzięczność korporacyjna (z = 14, Z ∈ [8, 20]): rzędy w stronę tablicy, licznik wdzięczności, skrzynka podziękowań, eg-01. */
function furnishSala01(k, c) {
  const { z } = c; // z = 14
  commonClassSignage(k, c);
  rug(k, 11.4, z + 0.8, 10.6, 8.2);

  // Tablica główna + osobny duży ekran „Licznik wdzięczności” + wystawa prac.
  panel(k, 'ak_lekcje', 0, 8, 9.6, 2.68, z - 5.74, 5.4, 2.04);
  panel(k, 'ak_lekcje', 6, 8, 13.58, 2.58, z - 5.72, 2.24, 0.86);
  panel(k, 'ak_wystawa', 0, 5, 5.75, 2.52, z - 5.74, 2.05, 1.44);
  panel(k, 'ak_wystawa', 0, 5, 4.28, 2.15, z - 2.6, 2.6, 1.82, 1);
  gratitudeShelves(k, z - 4.85, 0.95);
  gratitudeShelves(k, z - 0.35, 1.45);

  // Katedra prowadzącego po lewej oraz drzewko bonsai patrona po prawej.
  prop(k, 'off_executive_desk', 7.6, z - 4.35, 0, 0);
  prop(k, 'off_office_chair', 7.6, z - 5.4, 0, 0);
  prop(k, 'res_bonsai_pedestal', 13.6, z - 4.45, 0, 0); // poza światłem drzwi (x 15…17,4)
  prop(k, 'res_foyer_console', 17.37, z - 3.4, 0, -1);

  // SKRZYNKA NA „PODZIĘKOWANIA” na osi sali przed tablicą (X = 11.3, Z = 10.55) — wyższa i wyeksponowana w alejce!
  const bx = 11.3,
    bz = z - 3.45;
  box(k, bx, 0.11, bz, 1.32, 0.22, 0.96, 'ak_marble');
  box(k, bx, 0.235, bz, 1.38, 0.03, 1.02, 'hivis');
  box(k, bx, 0.78, bz, 1.04, 1.06, 0.72, 'ak_marble');
  box(k, bx, 1.33, bz, 1.12, 0.07, 0.78, 'hivis');
  box(k, bx, 1.41, bz, 0.96, 0.1, 0.62, 'ak_walnut');
  // Podświetlona szczelina wrzutowa, mosiężny grzebień i tablica „Skrzynka podziękowań”.
  box(k, bx, 1.475, bz, 0.58, 0.03, 0.09, 'neon_amber');
  panel(k, 'ak_tablice', 8, 10, bx, 0.92, bz + 0.43, 0.88, 0.22);
  // Stos kart do wypełnienia obok skrzynki i rozsypane podziękowania u podstawy.
  box(k, bx + 0.32, 1.475, bz + 0.16, 0.24, 0.035, 0.18, 'plaster');
  scatteredFloor(k, bx - 0.85, bz + 0.65, 0.35);

  // 3 rzędy × 2 szerokie ławki Akademii zwrócone w stronę tablicy (-Z), z wolnym pasem tylnym Z ∈ [18, 19.7].
  // Pierwsza zachodnia ławka (8.4, 11.7) ma otwarty schowek z kartką Iskry (eg-01)!
  academyBench(k, 8.4, z - 2.3, 0, 0, true);
  academyBench(k, 14.2, z - 2.3, 0, 2, false);
  academyBench(k, 8.4, z + 0.3, 0, 3, false);
  academyBench(k, 14.2, z + 0.3, 0, 5, false);
  academyBench(k, 8.4, z + 2.9, 0, 6, false);
  academyBench(k, 14.2, z + 2.9, 0, 8, false);

  scatteredFloor(k, 11.3, z + 2.1, -0.4);
  scatteredFloor(k, 6.4, z - 0.5, 0.7);
}

/** Trójwymiarowy relief pojedynczego herbu otwartej książki (bez pełnego prostokąta w tle). */
function wallCrest3D(k, x, y, z, scale, mat) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      box(
        k,
        x + side * scale * (0.44 - i * 0.05),
        y + scale * (0.2 - i * 0.23),
        z,
        scale * (0.78 - i * 0.1),
        scale * 0.12,
        0.055,
        mat,
        { rotation: vec(0, 0, -side * 0.36) },
      );
    }
  }
}

/** Kabina / fotel warunkowania pamięci z podwieszonym hełmem-słuchawkami i bocznymi taflami dymionego szkła. */
function memoryBooth(k, x, z, idx) {
  // Fotel kalibracyjny z fioletowym akcentem.
  prop(k, 'bw_calibration_chair', x, z, 0, 2);
  // Boczne ścianki kabiny z ciemnego orzecha, mosiądzu i szkła.
  for (const s of [-1, 1]) {
    box(k, x + s * 0.76, 0.98, z, 0.07, 1.96, 1.72, 'glass_clear');
    box(k, x + s * 0.76, 0.22, z, 0.1, 0.44, 1.76, 'ak_walnut');
    box(k, x + s * 0.76, 1.98, z, 0.11, 0.05, 1.78, 'hivis');
  }
  // Belka górna kabiny i podwieszony HEŁM-SŁUCHAWKI nad zagłówkiem fotela.
  box(k, x, 2.02, z + 0.35, 1.62, 0.08, 0.28, 'ak_walnut');
  box(k, x, 1.82, z + 0.35, 0.07, 0.34, 0.07, 'metal');
  // Czasza hełmu neuronowo-słuchowego z nausznikami i pierścieniem fioletowym.
  box(k, x, 1.6, z + 0.32, 0.42, 0.24, 0.44, 'lacquer');
  box(k, x, 1.56, z + 0.32, 0.46, 0.05, 0.48, 'neon_violet');
  for (const s of [-1, 1]) {
    box(k, x + s * 0.24, 1.5, z + 0.32, 0.08, 0.18, 0.18, 'hivis');
  }
  // Stolik boczny na rzeczy osobiste ucznia odebrane przed sesją.
  const sx = x + (idx % 2 === 0 ? 1.08 : -1.08);
  box(k, sx, 0.34, z + 0.2, 0.46, 0.68, 0.52, 'ak_walnut');
  box(k, sx, 0.69, z + 0.2, 0.48, 0.03, 0.54, 'ak_marble');
  box(k, sx, 0.717, z + 0.2, 0.36, 0.024, 0.22, 'plaster');
  flatSheet(k, 'ak_zeszyt', 5, 6, sx, 0.731, z + 0.2, 0.34, 0.17);
  if (idx % 2 === 0) backpack(k, sx, z - 0.32, idx);
}

/** SALA 02 — Pamięć instytucji (z = 2, Z ∈ [-4, 8]): kabiny z hełmami-słuchawkami, archiwum szuflad, 3 nakładające się herby. */
function furnishSala02(k, c) {
  const { z } = c; // z = 2
  commonClassSignage(k, c);
  rug(k, 11.5, z + 0.9, 9.8, 8.2);

  // Tablica główna (z 3 nakładającymi się herbami) + fizyczny trójwarstwowy relief TRZECH NAKŁADAJĄCYCH SIĘ HERBÓW na tarczy z marmuru!
  panel(k, 'ak_lekcje', 1, 8, 12.1, 2.68, z - 5.74, 5.3, 2.0);
  box(k, 7.15, 2.68, z - 5.83, 3.2, 2.08, 0.06, 'ak_marble');
  box(k, 7.15, 2.68, z - 5.85, 3.3, 2.18, 0.03, 'hivis');
  wallCrest3D(k, 6.62, 2.42, z - 5.76, 1.02, 'metal');
  wallCrest3D(k, 7.15, 2.68, z - 5.69, 1.02, 'hivis');
  wallCrest3D(k, 7.68, 2.94, z - 5.62, 1.02, 'neon_violet');

  // ARCHIWUM SZUFLAD: ściana szuflad katalogowych po zachodniej stronie i szafy akt na północy/południu.
  prop(k, 'bw_targ_drawer_wall', 4.55, z - 3.6, 0, 1);
  prop(k, 'bw_targ_drawer_wall', 4.55, z - 0.4, 0, 1);
  for (const dz of [-3.6, -0.4]) {
    box(k, 4.55, 2.84, z + dz, 0.56, 0.08, 3.06, 'hivis');
    box(k, 4.82, 2.90, z + dz, 0.05, 0.04, 2.9, 'neon_violet');
  }
  prop(k, 'lab_classified_cabinet', 14.9, z - 5.35, 0, 0);
  prop(k, 'res_trophy_case_tall', 17.22, z - 3.4, 0, -1);
  prop(k, 'off_filing_cabinet', 8.75, z + 5.4, 0, 2);
  prop(k, 'off_filing_cabinet', 14.2, z + 5.4, 0, 2);
  panel(k, 'ak_wystawa', 1, 5, 11.2, 2.25, z + 5.68, 2.8, 1.96, 2);
  prop(k, 'met_wall_radiator', 11.2, z + 5.66, 0, 2);

  // Konsola nadzoru korekty wspomnień i wózek z kasetami archiwalnymi.
  prop(k, 'res_recording_console', 11.4, z - 4.25, 0, 2);
  studentChair(k, 11.4, z - 5.05, 0, 1);
  prop(k, 'res_instrument_trolley', 6.55, z - 2.6, 0, 1);

  // 6 KABIN / FOTELI Z HEŁMAMI-SŁUCHAWKAMI w dwóch rzędach z czytelnym przejściem pośrodku.
  const boothCoords = [
    [8.7, z - 1.2],
    [14.1, z - 1.2],
    [8.7, z + 2.2],
    [14.1, z + 2.2],
  ];
  boothCoords.forEach(([bx, bz], i) => memoryBooth(k, bx, bz, i));

  // Dodatkowe ławki katalogowe z kurtkami uczniów czekających na sesję.
  studentChair(k, 6.4, z + 4.9, 2, 2);
  studentChair(k, 7.2, z + 4.9, 2, 1);
  backpack(k, 5.8, z + 5.1, 3);
  scatteredFloor(k, 11.3, z + 0.5, 0.55);
  scatteredFloor(k, 6.2, z - 0.8, -0.25);
}

/** SALA 03 — Kartografia opieki (z = -10, Z ∈ [-16, -4]): podświetlany stół-mapa miasta pośrodku, globus, ławki dookoła, rysunek domu (eg-03). */
function furnishSala03(k, c) {
  const { z } = c; // z = -10
  commonClassSignage(k, c);
  cartographyWallDisplays(k, z);
  rug(k, 11.5, z + 0.2, 10.4, 8.8);

  panel(k, 'ak_lekcje', 2, 8, 11.4, 2.68, z - 5.74, 5.6, 2.12);
  panel(k, 'ak_wystawa', 2, 5, 6.3, 2.52, z - 5.74, 2.5, 1.75);

  // GLOBUS HOLOGRAFICZNY na marmurowo-mosiężnym postumencie.
  // Postument na zachód od drzwi sali (x 15…17,4).
  box(k, 13.6, 0.18, z - 4.35, 1.65, 0.36, 1.65, 'ak_marble');
  box(k, 13.6, 0.37, z - 4.35, 1.72, 0.035, 1.72, 'hivis');
  prop(k, 'res_holo_globe_stand', 13.6, z - 4.35, 0.38, 0);
  prop(k, 'res_foyer_console', 17.37, z - 1.2, 0, -1);

  // DUŻY PODŚWIETLANY STÓŁ-MAPA MIASTA POŚRODKU (X = 11.4, Z = -10.0).
  const tx = 11.4,
    tz = z;
  box(k, tx, 0.42, tz, 3.8, 0.84, 2.8, 'ak_marble');
  box(k, tx, 0.86, tz, 4.04, 0.06, 3.04, 'ak_walnut');
  box(k, tx, 0.9, tz, 4.1, 0.03, 3.1, 'hivis');
  // Świecąca obwódka stołu kartograficznego i mapa dzielnic (ak_lekcje wiersz 7).
  for (const s of [-1, 1]) {
    box(k, tx, 0.925, tz + s * 1.38, 3.72, 0.03, 0.07, 'neon_green');
    box(k, tx + s * 1.82, 0.925, tz, 0.07, 0.03, 2.7, 'light_panel');
  }
  flatSheet(k, 'ak_lekcje', 7, 8, tx, 0.916, tz, 3.56, 2.66, 0);

  // Trójwymiarowa makieta wieżowców miasta i nitki maglevu wyrastająca z podświetlanego stołu!
  box(k, tx, 0.94, tz + 0.32, 3.4, 0.025, 0.06, 'neon_amber'); // linia maglevu
  const miniTowers = [
    [-1.2, -0.7, 0.24, 0.32, 0.22, 'metal'],
    [-0.75, -0.55, 0.28, 0.44, 0.26, 'ak_marble'],
    [-0.15, -0.2, 0.34, 0.64, 0.34, 'hivis'], // Wieża Kurogane w centrum makiety!
    [0.45, -0.65, 0.26, 0.48, 0.24, 'metal'],
    [1.05, -0.45, 0.3, 0.38, 0.28, 'ak_marble'],
    [-1.05, 0.65, 0.32, 0.26, 0.24, 'metal'],
    [-0.35, 0.72, 0.36, 0.3, 0.26, 'container_olive'],
    [0.52, 0.62, 0.28, 0.42, 0.28, 'metal'],
    [1.22, 0.55, 0.24, 0.52, 0.24, 'ak_marble'],
  ];
  for (const [dx, dz, mw, mh, md, mmat] of miniTowers) {
    box(k, tx + dx, 0.915 + mh / 2, tz + dz, mw, mh, md, mmat);
  }
  box(k, tx - 0.15, 1.58, tz - 0.2, 0.36, 0.03, 0.36, 'neon_green');

  // ŁAWKI DOOKOŁA STOŁU-MAPY (zwrócone do środka makiety!).
  academyBench(k, 7.4, tz - 0.2, 1, 1); // zachodnia -> patrzy +X
  academyBench(k, 15.4, tz - 0.2, -1, 2); // wschodnia -> patrzy -X
  academyBench(k, 9.7, tz + 3.55, 0, 4); // południowo-zachodnia -> patrzy -Z
  academyBench(k, 13.3, tz + 3.55, 0, 5); // południowo-wschodnia -> patrzy -Z

  // Rulony map na ławkach i w koszu przy tablicy.
  box(k, 8.2, 0.36, z - 5.2, 0.44, 0.72, 0.44, 'hivis');
  for (const [rx, rz] of [
    [8.1, z - 5.2],
    [8.3, z - 5.15],
    [8.18, z - 5.3],
  ]) {
    box(k, rx, 0.88, rz, 0.08, 0.42, 0.08, 'plaster');
  }

  // EASTER EGG eg-03 — Rysunek domu i rodziny na wewnętrznej ścianie zachodniej (X = 4.24, Z = -12.8), oświetlony kinkietem!
  box(k, 4.2, 1.46, z - 2.8, 0.08, 0.96, 1.38, 'ak_walnut');
  box(k, 4.27, 1.98, z - 2.8, 0.18, 0.05, 0.86, 'hivis');
  box(k, 4.31, 1.95, z - 2.8, 0.08, 0.03, 0.78, 'light_panel');
  panel(k, 'ak_zeszyt', 1, 6, 4.28, 1.44, z - 2.8, 1.04, 0.52, 1, 'hivis');

  scatteredFloor(k, 9.2, tz - 2.3, 0.4);
  scatteredFloor(k, 13.8, tz + 1.9, -0.6);
}

/** Terminal słuchowy z leżącymi słuchawkami i otwartą ćwiczeniówką chóralną. */
function choirAudioTerminal(k, x, y, z, turn = 0, idx = 0) {
  const odd = Math.abs(turn) % 2 === 1;
  const w = odd ? 0.52 : 1.08,
    d = odd ? 1.08 : 0.52;
  box(k, x, y + 0.44, z, w, 0.88, d, 'ak_walnut');
  box(k, x, y + 0.9, z, w + 0.04, 0.04, d + 0.04, 'ak_marble');
  box(k, x, y + 0.93, z, w + 0.06, 0.02, d + 0.06, 'hivis');
  // Ekran fali oddechowej chóru.
  const nx = Math.round(Math.sin(turn * Q)),
    nz = Math.round(Math.cos(turn * Q));
  box(
    k,
    x - nx * 0.14,
    y + 1.04,
    z - nz * 0.14,
    odd ? 0.05 : 0.78,
    0.2,
    odd ? 0.78 : 0.05,
    'metal',
  );
  box(
    k,
    x - nx * 0.11,
    y + 1.04,
    z - nz * 0.11,
    odd ? 0.02 : 0.7,
    0.15,
    odd ? 0.7 : 0.02,
    'neon_blue',
  );
  // Ćwiczeniówka chóralna na pulpicie + słuchawki z mosiężnymi muszlami.
  box(
    k,
    x + (odd ? 0.06 : -0.2),
    y + 0.95,
    z + (odd ? -0.2 : 0.08),
    0.3,
    0.02,
    0.22,
    'plaster',
  );
  flatSheet(
    k,
    'ak_zeszyt',
    5,
    6,
    x + (odd ? 0.06 : -0.2),
    y + 0.962,
    z + (odd ? -0.2 : 0.08),
    0.28,
    0.2,
    turn * Q,
  );
  const hx = x + (odd ? 0.05 : 0.28),
    hz = z + (odd ? 0.28 : 0.08);
  box(k, hx, y + 0.97, hz, 0.18, 0.04, 0.18, 'metal');
  box(k, hx - 0.08, y + 0.95, hz, 0.05, 0.05, 0.09, 'hivis');
  box(k, hx + 0.08, y + 0.95, hz, 0.05, 0.05, 0.09, 'hivis');

  studentChair(k, x + nx * 0.68, z + nz * 0.68, (turn + 2) % 4, idx + 1, y);
  if (idx % 2 === 0)
    backpack(
      k,
      x + nx * 0.55 + (odd ? 0 : 0.58),
      z + nz * 0.55 + (odd ? 0.58 : 0),
      idx,
      y,
    );
}

/** SALA 04 — Chór szkolny (z = -22, Z ∈ [-28, -16]): podesty w półkolu, pulpit dyrygenta, terminale słuchowe, ćwiczeniówki. */
function furnishSala04(k, c) {
  const { z } = c; // z = -22
  commonClassSignage(k, c);

  panel(k, 'ak_lekcje', 3, 8, 11.4, 2.68, z - 5.74, 5.6, 2.12);
  panel(k, 'ak_wystawa', 3, 5, 4.28, 2.15, z - 2.6, 2.6, 1.82, 1);

  // Mosiężne piszczałki / żebra rezonansowe po obu stronach tablicy na ścianie północnej.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const px = 11.4 + side * (3.15 + i * 0.26);
      const ph = 2.6 - i * 0.22;
      box(
        k,
        px,
        1.2 + ph / 2,
        z - 5.78,
        0.09,
        ph,
        0.12,
        i % 2 === 0 ? 'hivis' : 'ak_walnut',
      );
    }
  }

  // PODIUM I PULPIT DYRYGENTA (X = 11.4, Z = -25.1) + fortepian holograficzny i konsola akustyczna.
  deck(k, R(10.3, 12.5, z - 3.7, z - 2.3), 0.18, 'ak_marble', 0.18);
  box(k, 11.4, 0.18, z - 2.3, 2.22, 0.03, 0.05, 'hivis', { walkable: true });
  // Pulpit dyrygenta z rozłożoną partyturą, batutą i ciepłym podświetleniem.
  box(k, 11.4, 0.24, z - 2.65, 0.58, 0.12, 0.46, 'ak_marble');
  box(k, 11.4, 0.8, z - 2.65, 0.14, 1.0, 0.14, 'hivis');
  box(k, 11.4, 1.32, z - 2.65, 0.96, 0.09, 0.6, 'ak_walnut');
  box(k, 11.4, 1.38, z - 2.65, 1.02, 0.035, 0.64, 'hivis');
  flatSheet(k, 'ak_zeszyt', 5, 6, 11.4, 1.402, z - 2.65, 0.78, 0.44, PI);
  box(k, 11.4, 1.43, z - 2.9, 0.68, 0.04, 0.06, 'neon_amber');
  box(k, 11.76, 1.41, z - 2.52, 0.025, 0.025, 0.38, 'plaster'); // batuta

  prop(k, 'res_grand_piano_holo', 7.5, z - 3.6, 0, 0);
  prop(k, 'res_bar_stool', 8.96, z - 3.1, 0, 0);
  prop(k, 'res_recording_console', 15.1, z - 4.1, 0, 0);
  prop(k, 'res_trophy_case_tall', 16.05, z - 5.42, 0, 0);

  // PODESTY CHÓRU W PÓŁKOLU (trzy skrzydła wokół dyrygenta, 2 stopnie po 0.20 m -> 0.40 m, z przejściem tylnym Z ∈ [-18, -16.2]).
  // 1) Skrzydło zachodnie (X ∈ [6.7, 8.9], Z ∈ [-23.4, -19.4]):
  deck(k, R(7.8, 8.9, z - 1.4, z + 2.6), 0.2, 'ak_carpet', 0.2);
  deck(k, R(6.35, 7.8, z - 1.4, z + 2.6), 0.4, 'ak_carpet', 0.4);
  box(k, 8.9, 0.19, z + 0.6, 0.05, 0.03, 4.0, 'neon_blue', { walkable: true });
  box(k, 7.8, 0.39, z + 0.6, 0.05, 0.03, 4.0, 'hivis', { walkable: true });

  // 2) Łuk środkowy (X ∈ [9.3, 13.5], Z ∈ [-21.2, -18.6]):
  deck(k, R(9.3, 13.5, z + 0.8, z + 2.1), 0.2, 'ak_carpet', 0.2);
  deck(k, R(9.3, 13.5, z + 2.1, z + 3.75), 0.4, 'ak_carpet', 0.4);
  box(k, 11.4, 0.19, z + 0.8, 4.2, 0.03, 0.05, 'neon_blue', { walkable: true });
  box(k, 11.4, 0.39, z + 2.1, 4.2, 0.03, 0.05, 'hivis', { walkable: true });

  // 3) Skrzydło wschodnie (X ∈ [13.9, 15.8], Z ∈ [-23.4, -19.4]):
  deck(k, R(13.9, 14.85, z - 1.4, z + 2.6), 0.2, 'ak_carpet', 0.2);
  deck(k, R(14.85, 16.3, z - 1.4, z + 2.6), 0.4, 'ak_carpet', 0.4);
  box(k, 13.9, 0.19, z + 0.6, 0.05, 0.03, 4.0, 'neon_blue', { walkable: true });
  box(k, 14.85, 0.39, z + 0.6, 0.05, 0.03, 4.0, 'hivis', { walkable: true });

  // TERMINALE SŁUCHOWE I ĆWICZENIÓWKI na podestach półkola.
  choirAudioTerminal(k, 7.45, 0.4, z - 0.3, -1, 0);
  choirAudioTerminal(k, 7.45, 0.4, z + 1.6, -1, 1);
  choirAudioTerminal(k, 10.3, 0.4, z + 2.65, 0, 2);
  choirAudioTerminal(k, 12.5, 0.4, z + 2.65, 0, 3);
  choirAudioTerminal(k, 15.2, 0.4, z - 0.3, 1, 4);
  choirAudioTerminal(k, 15.2, 0.4, z + 1.6, 1, 5);

  // Pulpity z ćwiczeniówkami na pierwszym stopniu półkola.
  for (const [mx, mz] of [
    [8.55, z + 0.8],
    [10.4, z + 1.95],
    [12.4, z + 1.95],
    [14.25, z + 0.8],
  ]) {
    box(k, mx, 0.24, mz, 0.36, 0.06, 0.32, 'metal');
    box(k, mx, 0.72, mz, 0.045, 0.9, 0.045, 'hivis');
    box(k, mx, 1.18, mz, 0.54, 0.04, 0.38, 'ak_walnut');
    flatSheet(k, 'ak_zeszyt', 5, 6, mx, 1.202, mz, 0.46, 0.3, 0);
  }

  scatteredFloor(k, 11.4, z - 0.8, 0.15);
  scatteredFloor(k, 9.5, z + 4.8, -0.5);
}

/** SALA 05 — Pokój korekty postaw (z = -34, Z ∈ [-40, -28]): JEDNO krzesło na środku pod kamerami, lustro weneckie, widownia z tyłu, eg-05. */
function furnishSala05(k, c) {
  const { z } = c; // z = -34
  commonClassSignage(k, c);
  correctionWallDisplays(k, z);

  // Chłodna, surowa tablica z celownikiem oraz ekran nadzoru Akademii.
  panel(k, 'ak_lekcje', 4, 8, 11.4, 2.68, z - 5.74, 5.6, 2.12, 0, 'metal');
  panel(k, 'ak_wystawa', 3, 5, 15.95, 1.94, z - 5.72, 2.92, 2.04, 0, 'metal');
  panel(k, 'ak_wystawa', 4, 5, 11.6, 2.25, z + 5.68, 2.8, 1.96, 2, 'metal');

  // JEDNO KRZESŁO NA ŚRODKU POD KAMERAMI / MONITORINGIEM (X = 11.4, Z = -35.2) — pełna pustka wokół niego!
  const cx = 11.4,
    cz = z - 1.2;
  k.decal('off_elevator_floor_zone', cx, 0.008, cz, 2.3, 2.3, 0, 'floor', 0.72);
  prop(k, 'res_interrogation_chair', cx, cz, 0, 0);

  // Podwieszony ring kamer i surowej lampy bezpośrednio nad pojedynczym krzesłem!
  for (const dx of [-0.98, 0.98])
    box(k, cx + dx, 4.0825, cz, 0.06, 1.435, 0.06, 'metal', { ceiling: true });
  box(k, cx, 3.32, cz, 2.1, 0.09, 0.14, 'metal');
  for (const dz of [-0.56, 0.56])
    box(k, cx, 3.32, cz + dz, 0.14, 0.09, 0.98, 'metal');
  deco(k, 'res_interrogation_lamp', cx, 4.8 - 0.63, cz);
  for (const [kx, kz, rotY] of [
    [cx - 0.98, cz, 0.6],
    [cx + 0.98, cz, -0.6],
    [cx, cz - 0.98, 0],
    [cx, cz + 0.98, PI],
  ]) {
    box(k, kx, 3.2, kz, 0.22, 0.16, 0.34, 'metal', {
      rotation: vec(0.45, rotY, 0),
    });
    box(k, kx, 3.26, kz, 0.05, 0.05, 0.05, 'neon_amber');
  }

  // LUSTRO WENECKIE I SZYBA OBSERWACYJNA (północno-zachodni narożnik X ∈ [4.2, 7.35], Z ∈ [-39.7, -36.2] — nie zasłania tablicy!).
  deco(k, 'res_oneway_mirror', 4.3, 1.05, z - 3.9, Q);
  panel(k, 'ak_tablice', 9, 10, 4.28, 2.48, z - 1.55, 1.48, 0.37, 1, 'metal');
  // Ścianka szyby obserwacyjnej oddzielająca konsolę operatora od sali.
  box(k, 7.35, 0.48, z - 4.0, 0.22, 0.96, 3.6, 'ak_marble');
  box(k, 7.35, 2.15, z - 4.0, 0.1, 2.38, 3.54, 'glass_clear');
  box(k, 7.35, 3.38, z - 4.0, 0.24, 0.12, 3.62, 'metal');
  for (const pz of [z - 5.75, z - 4.0, z - 2.25]) {
    box(k, 7.35, 1.95, pz, 0.24, 2.9, 0.12, 'metal');
  }
  prop(k, 'res_security_console', 6.15, z - 4.0, 0, 3);
  prop(k, 'off_office_chair', 4.95, z - 4.0, 0, 1);

  // Wózek z aparaturą pomiarową z boku (osłona wschodniej flanki bez zasłaniania środka!).
  prop(k, 'res_instrument_trolley', 15.8, z - 2.6, 0, -1);
  prop(k, 'bw_med_cart', 16.4, z - 4.2, 0, 0);

  // RESZTA ŁAWEK Z TYŁU JAK WIDOWNIA (Z ∈ [-31.4, -28.6], zwrócone na północ w stronę pojedynczego fotela!).
  // Rząd 1 widowni (Z = -31.1):
  // Zachodnia ławka widowni niesie WYDRAPANY NAPIS (EASTER EGG eg-05) od strony tylnego przejścia!
  const egX = 9.1,
    egZ = z + 2.9; // -31.1
  for (const s of [-1, 1]) {
    box(k, egX + s * 1.18, 0.37, egZ, 0.14, 0.74, 0.78, 'ak_marble');
  }
  box(k, egX, 0.42, egZ - 0.3, 2.36, 0.68, 0.08, 'ak_walnut');
  box(k, egX, 0.765, egZ, 2.6, 0.05, 0.86, 'ak_walnut');
  box(k, egX, 0.792, egZ, 2.62, 0.015, 0.88, 'metal');
  deskItems(k, egX - 0.6, 0.795, egZ, 3);
  deskItems(k, egX + 0.6, 0.795, egZ, 4);
  // Wydrapany napis na tylnej płycie ławki widowni (widoczny czysto z (9.1, -29.35)!).
  box(k, egX, 0.57, egZ + 0.19, 0.82, 0.34, 0.08, 'ak_walnut');
  panel(
    k,
    'ak_zeszyt',
    3,
    6,
    egX,
    0.54,
    egZ + 0.38,
    0.78,
    0.39,
    0,
    'ak_walnut',
  );
  studentChair(k, egX - 1.42, egZ + 0.72, 1, 2);
  studentChair(k, egX + 0.92, egZ + 0.7, 2, 1);
  backpack(k, egX + 1.48, egZ + 0.25, 2);

  // Wschodnie ławki widowni w dwóch rzędach na podeście z tyłu sali.
  academyBench(k, 14.3, z + 2.7, 0, 7);
  deck(k, R(12.6, 16.4, z + 4.05, z + 5.8), 0.22, 'ak_marble', 0.22);
  academyBench(k, 14.3, z + 4.65, 0, 8, false, 0.22);

  scatteredFloor(k, 11.4, z + 1.2, 0.1);
  scatteredFloor(k, 15.8, z + 0.4, -0.45);
}

/** Otwarta szafka nr 19 w korytarzu ze schowkiem z kontrabandą (EASTER EGG eg-korytarz) — pusta w środku komora! */
function contrabandLocker(k, z) {
  const x = -3.48;
  // Tylna ściana, cokoły i gzyms wnęki (środek na Z = z pozostaje PUSTY od frontu X = -3.60..-3.18!).
  box(k, x, 0.08, z, 0.56, 0.16, 2.68, 'ak_marble');
  box(k, x - 0.22, 1.24, z, 0.12, 2.16, 2.64, 'ak_walnut');
  box(k, x, 2.38, z, 0.58, 0.12, 2.68, 'ak_walnut');
  box(k, x + 0.03, 2.46, z, 0.62, 0.05, 2.74, 'hivis');

  // Dwie boczne ZAMKNIĘTE kolumny szafek (Z = z - 0.92 i Z = z + 0.92, szer. 0.80 m).
  for (const dz of [-0.92, 0.92]) {
    box(k, x + 0.02, 1.22, z + dz, 0.48, 2.16, 0.8, 'ak_walnut');
    box(k, x + 0.27, 1.22, z + dz, 0.04, 2.12, 0.76, 'container_olive');
    box(k, x + 0.3, 1.32, z + dz - 0.24, 0.03, 0.18, 0.06, 'hivis');
  }

  // ŚRODKOWA OTWARTA KOMORA SZAFKI NR 19 (Z ∈ [z - 0.50, z + 0.50], głębokość X ∈ [-3.64, -3.20]):
  // Półka „drugiego dna” na Y = 1.04 m oraz oświetlenie wnęki od góry na Y = 2.24 m.
  box(k, x + 0.02, 1.04, z, 0.46, 0.045, 0.98, 'hivis');
  box(k, x + 0.06, 2.26, z, 0.32, 0.035, 0.88, 'light_panel');
  // Uchylone drzwiczki otwarte szeroko na lewo (-Z), nie zasłaniają wnętrza ani broni!
  box(k, x + 0.46, 1.22, z - 0.68, 0.54, 2.12, 0.045, 'container_ochre', {
    rotation: vec(0, -0.45, 0),
  });

  // Fizyczna kontrabanda na półce pod tabliczką: magnetofon z bursztynową diodą, kasety, słuchawki, kubek.
  box(k, x + 0.06, 1.13, z - 0.24, 0.24, 0.13, 0.32, 'lacquer');
  box(k, x + 0.19, 1.16, z - 0.24, 0.03, 0.035, 0.07, 'neon_amber');
  box(k, x + 0.08, 1.1, z + 0.12, 0.18, 0.07, 0.22, 'hivis'); // słuchawki bez filtra
  box(k, x + 0.12, 1.14, z + 0.34, 0.09, 0.15, 0.09, 'container_ochre'); // termos
  // Duża, czytelna lista i kaseta schowka 19 na tylnej ściance otwartej szafki!
  panel(k, 'ak_zeszyt', 4, 6, x - 0.09, 1.58, z, 0.9, 0.45, 1, 'hivis');
}

export function furnish(k) {
  // 1. Pięć unikalnych pracowni.
  furnishSala01(k, classes[0]);
  furnishSala02(k, classes[1]);
  furnishSala03(k, classes[2]);
  furnishSala04(k, classes[3]);
  furnishSala05(k, classes[4]);

  // 2. Reprezentacyjna AULA (X ∈ [-16, 18], Z ∈ [20, 40], H = 8.6 m).
  for (const s of [-1, 1]) {
    // Dywany w strefach wypoczynkowych po obu stronach osi wejścia.
    rug(k, s * 11.2, 32.8, 6.2, 6.4);

    // Lada recepcji z marmurowo-mosiężną ścianką patronacką za plecami.
    prop(k, 'off_reception_desk', s * 6.0, 27.0);
    box(k, s * 6.0, 1.02, 25.4, 3.8, 2.04, 0.26, 'ak_marble');
    box(k, s * 6.0, 2.0625, 25.4, 3.88, 0.045, 0.3, 'hivis');
    prop(k, 'res_bonsai_pedestal', s * 9.5, 27.0);

    prop(k, 'res_winter_garden_planter', s * 6.4, 33.4);
    prop(k, 'res_lounge_armchair', s * 9.4, 32.7, 0, s);
    prop(k, 'res_coffee_table_marble', s * 11.3, 32.7);
    prop(k, 'res_lounge_armchair', s * 13.2, 32.7, 0, -s);
    prop(k, 'res_luxury_sofa_l', s * 11.3, 35.4, 0, 2);
    prop(k, 'res_arc_floor_lamp', s * 13.72, 35.2, 0, s > 0 ? -1 : 1);
    deskItems(k, s * 11.3, 0.555, 32.7, s > 0 ? 1 : 2);
    backpack(k, s * 9.3, 33.5, s > 0 ? 0 : 3);

    prop(k, 'res_trophy_case_tall', s * 10.85, 20.82);
    prop(k, 'mall_kurogane_display', s * 13.88, 20.86);
    prop(k, 'bw_stn_info_totem', s * 8.4, 38.2, 0, 2);

    // Filary w kształcie rozchylonej księgi z marmuru Nero, orzecha i mosiądzu.
    for (const z of [22.8, 29.8, 37.0]) {
      const x = s * 13.8;
      box(k, x, 2.5, z, 0.76, 5, 0.84, 'ak_marble');
      box(k, x, 5.04, z, 0.84, 0.08, 0.92, 'hivis');
      box(k, x - s * 0.39, 2.5, z, 0.04, 4.85, 0.16, 'neon_amber');
      for (const wing of [-1, 1]) {
        const rotation = vec(0, 0, -wing * 0.42);
        box(k, x + wing * 0.76, 6.67, z, 0.38, 3.94, 0.76, 'ak_walnut', {
          rotation,
        });
        box(
          k,
          x + wing * 0.76,
          6.67,
          z + 0.39,
          0.065,
          3.94,
          0.035,
          'light_panel',
          { rotation },
        );
      }
    }
  }

  // Biblioteka na tyłach Auli + EASTER EGG eg-aula (ukryty bilet na okaziciela na Bulwar Północny!).
  prop(k, 'res_bookshelf_wall', -10.85, 39.4, 0, 2);
  prop(k, 'res_bookshelf_wall', -13.95, 39.4, 0, 2);
  prop(k, 'res_bookshelf_wall', 10.4, 39.4, 0, 2);
  prop(k, 'res_bookshelf_wall', 15.2, 39.4, 0, 2);
  // Centralna wnęka czytelnicza we wschodniej biblioteczce (X = 12.8, Z = 39.35) z lampką i biletem eg-aula.
  box(k, 12.8, 0.46, 39.38, 1.84, 0.92, 0.64, 'ak_marble');
  box(k, 12.8, 0.94, 39.38, 1.9, 0.04, 0.68, 'hivis');
  box(k, 12.8, 1.85, 39.58, 1.84, 1.78, 0.24, 'ak_walnut');
  deco(k, 'res_table_lamp', 13.48, 0.96, 39.32);
  box(k, 12.12, 1.0, 39.3, 0.38, 0.08, 0.28, 'lacquer');
  panel(k, 'ak_zeszyt', 2, 6, 12.72, 1.34, 39.38, 0.78, 0.39, 2, 'hivis');

  // Wielki fryz nad portalem Auli oraz tablice planu zajęć i afisze (powyżej marmurowej lamperii 1.28 m).
  panel(k, 'ak_lekcje', 5, 8, 0, 6.38, 20.28, 9.6, 3.6);
  panel(k, 'ak_afisze', 0, 3, 6.2, 2.75, 20.28, 1.85, 2.78);
  panel(k, 'ak_afisze', 1, 3, -6.2, 2.75, 20.28, 1.85, 2.78);

  // 3. KORYTARZ — GALERIA KLAS (X ∈ [-4, 4], Z ∈ [-40, 20]): bogata lewa strona + ślady uczniów + eg-korytarz!
  for (const z of [14, 2, -22, -34]) {
    prop(k, 'res_winter_garden_planter', -3.18, z, 0, 1);
  }
  for (const z of [8, -4, -15, -28])
    box(k, z === -15 ? -3.82 : -3.76, 2.85, z, z === -15 ? 0.07 : 0.12, 3.9, 3.24, 'ak_walnut');
  for (const z of [8, -4, -28]) {
    prop(k, 'bw_stn_locker_wall', -3.38, z, 0, 1);
    box(k, -3.38, 2.44, z, 0.64, 0.06, 3.06, 'hivis');
  }
  // Na Z = -15.0 w miejscu szafek stoi otwarta szafka nr 19 ze schowkiem z kontrabandą (eg-korytarz)!
  contrabandLocker(k, -15.0);

  // Ławki korytarzowe pod oknami z plecakami i kurtkami uczniów (nie blokują 5,2-metrowego środka galerii!).
  for (const [i, z] of [17.2, -9.8, -19.2, -37.2].entries()) {
    prop(k, 'mall_bench', -3.08, z, 0, 1);
    backpack(k, -3.12, z + 1.52, i + 1);
    if (i % 2 === 0) scatteredFloor(k, -2.15, z - 0.6, 0.3 * i);
  }

  // Panele akustyczne i gabloty po wschodniej stronie galerii między wejściami do klas.
  for (const c of classes) {
    deco(k, 'off_acoustic_wall_panel', 3.86, 1.15, c.z - 5.15, -Q);
    deco(k, 'res_wall_art_triptych', 3.86, 1.45, c.z - 0.35, -Q, 0.65);
  }

  // Tablica wyjścia na końcu galerii.
  panel(k, 'ak_tablice', 7, 10, 0, 3.68, -39.74, 3.1, 0.78);
}
