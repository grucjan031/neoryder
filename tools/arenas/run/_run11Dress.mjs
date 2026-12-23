import { COLOR, Q, box, deco, prop, vec } from './_run3Kit.mjs';
import { classes } from './_run11Kit.mjs';

/** Latający pojazd cyber-miasta (spinner) ze światłami przednimi i smugą silników.
 *  Wszystkie bryły stykają się ze sobą, więc audyt nie zgłasza obiektu swobodnego poza obrysem. */
function flyingSpinner(k, x, y, z, dirZ = 1, tintMat = 'neon_amber') {
  const s = dirZ >= 0 ? 1 : -1;
  // Kadłub aerodynamiczny + kabina + reflektory przednie + dysza i smuga świetlna za pojazdem.
  box(k, x, y, z, 1.55, 0.68, 3.6, 'lacquer');
  box(k, x, y + 0.42, z + s * 0.15, 1.18, 0.36, 1.85, 'glass');
  // Światła czołowe (ciepła biel).
  box(k, x, y - 0.04, z + s * 1.84, 1.32, 0.18, 0.16, 'neon_white');
  // Tylna belka silnika i długa smuga ruchu w deszczu.
  box(k, x, y + 0.02, z - s * 1.84, 1.4, 0.22, 0.18, tintMat);
  box(k, x, y + 0.02, z - s * 4.6, 0.42, 0.1, 5.4, tintMat);
  box(k, x, y + 0.02, z - s * 8.4, 0.16, 0.06, 2.4, 'light_panel');
}

/** Sąsiedni wieżowiec z uskokiem korony, świecącymi pasami kondygnacji, instalacjami dachu i reklamami. */
function neighborTower(k, cfg) {
  const {
    side, // -1 zachód, +1 wschód
    x,
    z,
    w,
    d,
    top,
    accent,
    neonTex,
    neonTint,
    flickerPattern,
    holoTex,
    holoTint,
  } = cfg;
  const baseBottom = -62;
  const mainH = top - baseBottom;
  // Bryła główna i uskok korony (`facade` otrzymuje siatkę okien z `urbanMaterials`).
  box(k, x, baseBottom + mainH / 2, z, w, mainH, d, 'facade');
  const crownH = 6.5;
  box(k, x, top + crownH / 2, z, w * 0.72, crownH, d * 0.72, 'facade');
  box(k, x, top + crownH + 0.55, z, w * 0.54, 1.1, d * 0.54, 'metal');

  // Dach: anteny, klimatyzatory i smuga pary w wietrze.
  deco(k, 'city_antenna', x, top + crownH + 1.1, z, side < 0 ? Q : -Q);
  deco(k, 'city_ac_unit', x + side * (w * 0.36 + 0.58), top, z + 1.4, 0);
  k.fx('steam', x, top + crownH + 1.2, z, 0.65);

  const face = x - side * (w / 2 + 0.05);
  const accentMat = 'neon_' + accent;
  // Pionowe żebra świetlne na narożnikach elewacji zwróconej do Akademii.
  for (const dz of [-d * 0.44, d * 0.44]) {
    box(k, face, (top - 34) / 2, z + dz, 0.14, top + 34, 0.14, accentMat);
  }
  // Wieniec świetlny korony i podświetlone pasy biurowych pięter.
  box(k, face, top - 0.35, z, 0.18, 0.18, d * 0.94, accentMat);
  box(k, x, top + crownH - 0.25, z, w * 0.74, 0.16, d * 0.74, accentMat);
  for (let y = -32; y < top - 2; y += 4.2) {
    box(k, face, y, z, 0.16, 0.14, d * 0.92, 'metal');
    if (Math.abs(Math.round(y * 10) % 84) < 20) {
      box(
        k,
        face - side * 0.03,
        y + 1.6,
        z,
        0.1,
        0.22,
        d * 0.76,
        'light_panel',
      );
    }
  }

  // Migający szyld neonowy na fasadzie.
  if (neonTex) {
    const width = Math.min(w * 0.78, 8.2);
    box(k, face, top - 4.4, z, 0.11, 4.0, width + 0.1, 'machine');
    k.neon(
      neonTex,
      face - side * 0.145,
      top - 4.4,
      z,
      width,
      3.9,
      -side * Q,
      neonTint,
      { pattern: flickerPattern, strength: 0.78, periodS: 3.4 },
    );
  }
  // Animowany hologram reklamowy (skanowanie i glitche w SignRenderer).
  if (holoTex) {
    k.signs.push({
      kind: 'holo',
      texture: holoTex,
      position: vec(
        face - side * 0.22,
        top - 12.2,
        z + (side < 0 ? 1.2 : -1.2),
      ),
      size: { w: 5.4, h: 6.8 },
      yaw: -side * Q,
      tint: holoTint,
      flicker: { pattern: 'pulse', strength: 0.45, periodS: 2.8 },
    });
  }
}

/** Estakada maglevu nisko w deszczowym kanionie z jadącym składem i smugą świateł. */
function canyonMaglevViaduct(k, x, deckY, trainZ, dirZ) {
  // Płyta wiaduktu i podpory schodzące w głąb kanionu.
  box(k, x, deckY - 0.7, 0, 5.4, 1.4, 108, 'overpass_concrete');
  for (const s of [-1, 1]) {
    box(k, x + s * 2.55, deckY + 0.35, 0, 0.24, 0.7, 108, 'metal');
    box(
      k,
      x + s * 2.68,
      deckY + 0.55,
      0,
      0.08,
      0.12,
      108,
      s < 0 ? 'neon_blue' : 'neon_amber',
    );
  }
  for (const pz of [-42, -18, 6, 30]) {
    box(k, x, deckY - 22.7, pz, 2.2, 44, 2.8, 'overpass_concrete');
  }
  // Skład maglevu w ruchu (głowica + wagon + smuga świetlna).
  prop(k, 'rail_maglev_head', x, trainZ, deckY, dirZ > 0 ? -1 : 1);
  prop(k, 'rail_maglev_car', x, trainZ - dirZ * 26.2, deckY, 1);
  box(k, x, deckY + 2.1, trainZ - dirZ * 43, 0.8, 0.25, 8.5, 'neon_amber');
}

export function dress(k) {
  // Freski Auli po obu stronach fryzu: droga na szczyt i cena egzaminu.
  for (const [name, x] of [
    ['founders', -10.4],
    ['exam', 11.4],
  ]) {
    box(k, x, 6.35, 20.2, 7.5, 3.8, 0.12, 'hivis');
    k.decals.push({
      texture: `ak_mural_${name}`,
      surface: 'wall',
      position: vec(x, 6.35, 20.27),
      size: { w: 7.2, h: 3.6 },
      yaw: 0,
      opacity: 1,
    });
  }
  // 1. OŚWIETLENIE WNĘTRZ: oprawy kasetonowe `res_chandelier_linear`, zero przepalonych plam na suficie!
  // Galeria klas (60 m): oprawy i ciepłe światła punktowe rozłożone równomiernie.
  for (const z of [15, 3, -9, -21, -33, -37]) {
    deco(k, 'res_chandelier_linear', 0, 4.8 - 0.45, z, 0);
    k.light(0, 4.04, z, '#ffd3a0', 22, 15, {
      floorY: 0,
      groundGlow: false,
      cone: false,
    });
  }

  // Pięć pracowni: sale 01–04 mają ciepłą bazę i barwny akcent, sala 05 chłodne, surowe światło korekcyjne.
  for (const c of classes) {
    const { z, accent, cold } = c;
    if (cold) {
      // Sala 05 Korekta postaw: surowe oprawy techniczne i zimne światło nad pojedynczym krzesłem.
      deco(k, 'lab_ceiling_strip', 8.6, 4.4775 - 0.35, z + 2.0, 0);
      deco(k, 'lab_ceiling_strip', 14.2, 4.4775 - 0.35, z + 2.0, 0);
      k.light(11.4, 2.75, z - 1.2, '#dce8ff', 5, 9, {
        floorY: 0,
        groundGlow: false,
        cone: false,
      });
      k.light(14.2, 3.85, z + 2.0, COLOR.blue, 14, 13, {
        floorY: 0,
        groundGlow: false,
        cone: false,
        flicker: { pattern: 'buzz', strength: 0.16 },
      });
      k.light(6.15, 1.65, z - 4.0, COLOR.blue, 12, 10, {
        floorY: 0,
        groundGlow: false,
        cone: false,
      });
    } else {
      deco(k, 'res_chandelier_linear', 8.5, 4.4775 - 0.45, z + 0.6, Q);
      deco(k, 'res_chandelier_linear', 13.5, 4.4775 - 0.45, z - 2.0, 0);
      k.light(8.5, 3.75, z + 0.6, '#ffd3a0', 17, 14, {
        floorY: c.index === 3 ? 0.2 : 0,
        groundGlow: false,
        cone: false,
      });
      k.light(13.5, 3.75, z - 2.0, COLOR[accent], 18, 14, {
        floorY: 0,
        groundGlow: false,
        cone: false,
      });
    }
    // Smugi deszczu na wschodnich i zachodnich oknach.
    k.decal(
      'off_rain_streaks_glass',
      17.93,
      2.45,
      z + 1.8,
      2.8,
      3.5,
      -Q,
      'wall',
      0.28,
    );
    k.decal(
      'off_rain_streaks_glass',
      17.93,
      2.45,
      z - 2.4,
      2.8,
      3.5,
      -Q,
      'wall',
      0.22,
    );
    k.decal(
      'off_rain_streaks_glass',
      -3.93,
      2.45,
      z - 2.6,
      2.8,
      3.5,
      Q,
      'wall',
      0.26,
    );
    if (c.index % 2 === 0) {
      k.decal(
        'off_kurogane_floor_crest',
        0.2,
        0.008,
        z + 2.8,
        1.65,
        1.65,
        0,
        'floor',
        0.85,
      );
    }
  }

  // Smugi deszczu na wielkich przeszkleniach Auli.
  for (const z of [24.5, 31.5, 36.8]) {
    k.decal('off_rain_streaks_glass', -15.93, 3.4, z, 3.2, 4.6, Q, 'wall', 0.3);
    k.decal(
      'off_rain_streaks_glass',
      17.93,
      3.4,
      z,
      3.2,
      4.6,
      -Q,
      'wall',
      0.28,
    );
  }

  // Aula: żyrandole liniowe nad strefami recepcji oraz trzy monumentalne oprawy-księgi na osi.
  for (const x of [-11.2, 11.2]) {
    for (const z of [25, 35]) {
      deco(k, 'res_chandelier_linear', x, 8.0925 - 0.45, z, 0);
    }
    k.light(x, 7.3, 35, '#ffd3a0', 46, 20, {
      floorY: 0,
      groundGlow: false,
      cone: false,
    });
  }
  for (const [z, y] of [
    [24.0, 7.25],
    [28.0, 7.25],
    [31.5, 7.25],
  ]) {
    for (const side of [-1, 1]) {
      const rot = vec(0, 0, side * 0.33);
      box(k, side * 1.05, y, z, 2.22, 0.14, 0.44, 'ak_walnut', {
        rotation: rot,
      });
      box(k, side * 1.05, y - 0.08, z, 2.2, 0.04, 0.045, 'neon_amber', {
        rotation: rot,
      });
      box(
        k,
        side * 2.04,
        (8.6 + y + 0.40) / 2,
        z,
        0.045,
        8.6 - y - 0.40,
        0.045,
        'metal',
      );
    }
    k.light(0, y - 0.7, z, '#ffd3a0', 38, 22, {
      floorY: 0,
      groundGlow: false,
      cone: false,
    });
  }
  k.decal(
    'off_kurogane_floor_crest',
    0,
    0.008,
    29.2,
    4.2,
    4.2,
    0,
    'floor',
    0.88,
  );

  // 2. ŻYWE CYBER-MIASTO W DESZCZU ZA OKNAMI (zachód i wschód):
  // Wieżowce z migającymi neonami i animowanymi hologramami, latające pojazdy, maglev w dole i snopy światła!
  const towers = [
    // Zachodni kanion (widoczny z Auli, kadru `miasto` i całej Galerii):
    {
      side: -1,
      x: -36,
      z: 14,
      w: 12,
      d: 13,
      top: 15,
      accent: 'amber',
      neonTex: 'off_kurogane_hq',
      neonTint: COLOR.amber,
      flickerPattern: 'pulse',
      holoTex: 'holo_kurogane',
      holoTint: COLOR.amber,
    },
    {
      side: -1,
      x: -29,
      z: -11,
      w: 11,
      d: 12,
      top: 18,
      accent: 'blue',
      neonTex: 'hotel',
      neonTint: COLOR.amber,
      flickerPattern: 'buzz',
      holoTex: 'holo_koi',
      holoTint: COLOR.blue,
    },
    {
      side: -1,
      x: -50,
      z: 1,
      w: 14,
      d: 15,
      top: 27,
      accent: 'violet',
      neonTex: 'iskra_mono',
      neonTint: COLOR.violet,
      flickerPattern: 'fail',
      holoTex: 'holo_android',
      holoTint: COLOR.violet,
    },
    {
      side: -1,
      x: -44,
      z: 29,
      w: 12,
      d: 12,
      top: 21,
      accent: 'green',
      neonTex: 'arcade',
      neonTint: COLOR.green,
      flickerPattern: 'pulse',
      holoTex: 'holo_drink',
      holoTint: COLOR.amber,
    },
    {
      side: -1,
      x: -58,
      z: 36,
      w: 14,
      d: 14,
      top: 29,
      accent: 'blue',
      neonTex: 'karaoke',
      neonTint: COLOR.blue,
      flickerPattern: 'buzz',
      holoTex: 'holo_noodles',
      holoTint: COLOR.amber,
    },
    {
      side: -1,
      x: -34,
      z: -31,
      w: 11,
      d: 12,
      top: 19,
      accent: 'amber',
      neonTex: 'bar_24h',
      neonTint: COLOR.amber,
      flickerPattern: 'fail',
      holoTex: null,
      holoTint: null,
    },
    // Wschodni kanion (widoczny z okien wszystkich 5 klas i wschodniej Auli):
    {
      side: 1,
      x: 42,
      z: 11,
      w: 12,
      d: 13,
      top: 19,
      accent: 'blue',
      neonTex: 'implants',
      neonTint: COLOR.blue,
      flickerPattern: 'pulse',
      holoTex: 'holo_implant',
      holoTint: COLOR.blue,
    },
    {
      side: 1,
      x: 39,
      z: -13,
      w: 12,
      d: 13,
      top: 23,
      accent: 'green',
      neonTex: 'karaoke',
      neonTint: COLOR.violet,
      flickerPattern: 'buzz',
      holoTex: 'holo_helixa',
      holoTint: COLOR.green,
    },
    {
      side: 1,
      x: 45,
      z: -33,
      w: 12,
      d: 12,
      top: 17,
      accent: 'violet',
      neonTex: 'hotel',
      neonTint: COLOR.amber,
      flickerPattern: 'pulse',
      holoTex: 'holo_jellyfish',
      holoTint: COLOR.blue,
    },
    {
      side: 1,
      x: 44,
      z: 31,
      w: 12,
      d: 12,
      top: 20,
      accent: 'amber',
      neonTex: 'off_sky_lounge',
      neonTint: COLOR.amber,
      flickerPattern: 'pulse',
      holoTex: null,
      holoTint: null,
    },
  ];
  for (const t of towers) neighborTower(k, t);

  // Dwa wiadukty maglevu daleko w dole z pędzącymi pociągami.
  canyonMaglevViaduct(k, -23.5, -17.5, 16, 1);
  canyonMaglevViaduct(k, 30.5, -18.5, -6, -1);

  // Latające pojazdy (spinnery) na powietrznych korytarzach między wieżowcami (zachód i wschód).
  const spinners = [
    [-22.5, 2.2, 22, -1, 'neon_amber'],
    [-26.5, -3.4, 8, 1, 'neon_blue'],
    [-32.0, 5.4, -3, -1, 'neon_amber'],
    [-20.5, -1.2, -18, 1, 'neon_violet'],
    [-39.0, 1.4, 15, 1, 'neon_amber'],
    [-25.0, -7.8, 19, -1, 'neon_blue'],
    [26.5, 2.1, 13, -1, 'neon_amber'],
    [31.0, -2.6, 0, 1, 'neon_blue'],
    [27.5, 3.0, -16, -1, 'neon_amber'],
    [32.5, -3.8, -31, 1, 'neon_violet'],
  ];
  for (const [sx, sy, sz, sdir, stint] of spinners) {
    flyingSpinner(k, sx, sy, sz, sdir, stint);
  }

  // Wolumetryczne snopy szperaczy (`lightShaft`) przecinające deszczowy kanion z dołu.
  k.setPieces.push(
    {
      kind: 'lightShaft',
      position: vec(-31, -6, 6),
      size: vec(3.6, 36, 3.6),
      color: '#3d7bff',
      intensity: 0.55,
    },
    {
      kind: 'lightShaft',
      position: vec(-42, -4, -18),
      size: vec(4.2, 38, 4.2),
      color: '#fff1d6',
      intensity: 0.45,
    },
    {
      kind: 'lightShaft',
      position: vec(34, -6, -4),
      size: vec(3.8, 36, 3.8),
      color: '#3d7bff',
      intensity: 0.5,
    },
  );
}

function view(name, x, z, tx, ty, tz) {
  const deg = 180 / Math.PI;
  return {
    name,
    x,
    z,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - 1.65, Math.hypot(tx - x, tz - z)) * deg,
  };
}

export const shots = [
  view('aula', -2.4, 37.4, 0.2, 3.25, 21.5),
  view('korytarz', -0.95, 19.1, -0.35, 2.05, -20),
  view('sala-01', 5.45, 17.85, 11.2, 1.82, 9.6),
  view('sala-02', 5.55, 6.2, 11.0, 1.84, -2.4),
  view('sala-03', 5.45, -6.2, 11.3, 1.58, -12.2),
  view('sala-04', 5.55, -18.0, 11.2, 1.72, -25.0),
  view('sala-05', 5.45, -30.2, 11.4, 1.72, -36.2),
  view('miasto', -15.05, 32.8, -46, -5.2, 14.0),
  // Zbliżenia wszystkich pięciu easter eggów:
  view('eg-01', 7.88, 13.55, 7.88, 0.5, 12.14),
  view('eg-03', 6.05, -12.8, 4.28, 1.44, -12.8),
  view('eg-aula', 12.72, 37.72, 12.72, 1.34, 39.38),
  view('eg-05', 9.1, -29.35, 9.1, 0.54, -30.72),
  view('eg-korytarz', -1.85, -15.0, -3.57, 1.52, -15.0),
];
