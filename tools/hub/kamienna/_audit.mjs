// Świadome wyjątki `map:qa`: każde miejsce obejrzane na zrzutach, reguła i powód trafiają do `auditIgnore` układu.
const HOME =
  'Wnętrze wagonu Tea: model wagonu jest pusty w środku, a meble stoją w nim.';
const NOOK =
  'Pamiątka z misji ma swoje miejsce na półkach kącika Kuriera (`kz_kurier_nook`).';
const LANTERN =
  'Szyby i wnętrze wielkiej latarni to osobne części jednego przedmiotu, dokładane po misjach.';

/** [grupa, wybór, reguły, powód] */
const EXCEPTIONS = [
  [
    'decor',
    (d) => /^kz_home_(?!wagon|door)/.test(d.model),
    ['overlap', 'modelInModel'],
    HOME,
  ],
  [
    'decor',
    (d) => d.model.startsWith('kz_gift_'),
    ['overlap', 'modelInModel'],
    NOOK,
  ],
  [
    'decor',
    (d) => /^kz_lantern_(glass_|lit)/.test(d.model),
    ['overlap', 'modelInModel'],
    LANTERN,
  ],
  [
    'decor',
    (d) => d.model === 'kz_lantern_chain',
    ['modelInModel'],
    'Łańcuch latarni jest zapięty na wiązce kabli pod sklepieniem.',
  ],
  [
    'decor',
    (d) => d.model === 'kz_lantern_whole',
    ['outOfBounds'],
    'Cała latarnia wisi na łańcuchu nad lustrem wody (po M20).',
  ],
  [
    'lights',
    (l) => l.after === 'm20-cisza' && l.position.y < 1,
    ['outOfBounds'],
    'Światło wielkiej latarni nad wodą (po M20).',
  ],
  [
    'lights',
    (l) => l.position.x === -8 && l.position.z === -2,
    ['outOfBounds'],
    'Odblask nad lustrem wody w kanale; dno leży poniżej podłogi liczonej przez audyt.',
  ],

  [
    'decor',
    (d) => d.model === 'kz_tarp',
    ['modelInModel'],
    'Plandeka jest rozpięta nad koksownikiem, ogień stoi pod nią.',
  ],

  [
    'blocks',
    (b) => b.model === 'kz_pier' && b.position.x === -4 && b.position.z > 0,
    ['modelInModel'],
    'Grządka `kz_pier_garden` obejmuje filar z czterech stron.',
  ],
  [
    'blocks',
    (b) => b.model === 'kz_vault',
    ['modelInModel'],
    'Świetlik siedzi w sklepieniu, a talerz anteny jest do niego przykręcony.',
  ],
  [
    'blocks',
    (b) => b.walkable && b.rotation && b.position.y < 0,
    ['stairsNoLanding'],
    'Zejście do kanału kończy się pod lustrem wody; wyjście sprawdza test `hubScene`.',
  ],
  [
    'decor',
    (d) => d.model === 'dol_gate',
    ['overlap'],
    'Obwiednia łuku sklepienia Kamiennej Dolnej jest pusta w środku; brama stoi pod nim, przy murze.',
  ],
];

export const auditExceptions = (layout) =>
  EXCEPTIONS.flatMap(([group, match, rules, reason]) => {
    const found = layout[group].flatMap((entry, i) =>
      match(entry) ? [`${group}[${i}]`] : [],
    );
    if (!found.length)
      throw new Error(`Wyjątek audytu bez trafienia: ${reason}`);
    return found.flatMap((path) =>
      rules.map((rule) => ({ rule, path, reason })),
    );
  });
