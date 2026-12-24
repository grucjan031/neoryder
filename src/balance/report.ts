import { plasmaBladeDefinition } from '../combat/melee/bladeSchema';
import {
  slashWave,
  homingMirror,
  echo,
  feedbackLoop,
} from '../progression/coreDefinitions';
import {
  MAX_TIME_S,
  PACK_SIZE,
  PLAYER_STATS,
  runBalance,
  simulate,
  enemyDefinitions,
} from './simulator';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';
import type { SimulationOptions, Attack } from './simulator';
import { talentTrees } from '../progression/talentSchema';
import { synergyDefinitions } from '../progression/synergies';
import type { BalanceResult, PathRow } from './simulator';
import { SIM_DT } from '../core/loop';
import { renderMetaSection } from './metaSim';

// Brief sumuje wszystkie przebicia na jednym celu. Bramkę rozstrzyga tylko
// otwarta przestrzeń; wariant przy ścianie jest informacyjny (wall-slam to
// nagroda za grę pozycyjną).
export function generateBalance() {
  return {
    open: runBalance({ repeatPierce: true, wallDistanceM: null }),
    wall: runBalance({ repeatPierce: true, wallDistanceM: 0 }),
  };
}

export type BalanceReport = ReturnType<typeof generateBalance>;

const number = (value: number) =>
  Number.isFinite(value) ? value.toFixed(3) : '∞';

function progressionTable(): string[] {
  const attack = {
    kind: 'weapon' as const,
    definition: weaponDefinitions.get('arcCaster')!,
  };
  const synergy = synergyDefinitions.find((def) => def.id === 'stormBringer')!;
  const options = { arcGroupSize: 3, buildTags: synergy.requires };
  const compare = (
    name: string,
    label: string,
    attack: Attack,
    id: string,
    scenario: SimulationOptions,
    addon: SimulationOptions,
  ) => {
    const enemy = enemyDefinitions.get(id)!;
    const base = simulate(attack, enemy, scenario);
    const enhanced = simulate(attack, enemy, { ...scenario, ...addon });
    const percent = (a: number, b: number) =>
      ((b / a - 1) * 100).toFixed(1) + '%';
    return `| ${name} | ${label} | ${number(base.ttkS)} | ${number(enhanced.ttkS)} | ${percent(base.ttkS, enhanced.ttkS)} | ${number(base.dps)} | ${number(enhanced.dps)} | ${percent(base.dps, enhanced.dps)} |`;
  };
  return [
    '## Synergie i implanty',
    '',
    'Łukomiot trafia grupę trzech wrogów jednego typu stojących co metr. Oba pomiary mają ten sam układ grupy i tagi gracza.',
    '',
    '| Dodatek | Wróg | TTK bez (s) | TTK z (s) | Zmiana TTK | DPS bez | DPS z | Zmiana DPS |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...['gunner', 'executor', 'assaulter'].map((id) =>
      compare('Burzownik', '3 × ' + id, attack, id, options, {
        synergies: [synergy],
      }),
    ),
    compare(
      'Metronom Chóru',
      '3 × executor, Łukomiot',
      attack,
      'executor',
      options,
      { implants: ['choirMetronome'] },
    ),
    compare(
      'Metronom Chóru',
      '3 × executor kolejno, Łukomiot',
      attack,
      'executor',
      { count: 3 },
      { implants: ['choirMetronome'] },
    ),
    compare(
      'Domknięcie',
      '3 × executor kolejno, kombo ostrza',
      { kind: 'blade', definition: plasmaBladeDefinition, mode: 'combo' },
      'executor',
      { count: 3 },
      {
        synergies: talentTrees
          .get('blade')!
          .nodes.find((n) => n.id === 'bladeClosure')!
          .effects.triggers!.map((trigger) => ({
            ...trigger,
            id: 'bladeClosure',
            name: 'Domknięcie',
            requires: [],
          })),
      },
    ),
    compare(
      'Iskrownik',
      '5 × executor, Łukomiot',
      attack,
      'executor',
      { arcGroupSize: 5 },
      { implants: ['sparkCoil'] },
    ),
    compare(
      'Detonator Helixy',
      'executor, granat EMP',
      { kind: 'weapon', definition: weaponDefinitions.get('emp')! },
      'executor',
      {},
      { implants: ['helixDetonator'] },
    ),
    compare(
      'Detonator Helixy',
      '3 × shielder kolejno, granatnik kasetowy',
      { kind: 'weapon', definition: weaponDefinitions.get('clusterLauncher')! },
      'shielder',
      { count: 3 },
      { implants: ['helixDetonator'] },
    ),
    compare(
      'Tancerz kaset',
      'executor, kombo ostrza w spowolnieniu',
      { kind: 'blade', definition: plasmaBladeDefinition, mode: 'combo' },
      'executor',
      {
        initialStatus: { id: 'slowed', durationS: 10 },
        buildTags: ['#build_blade'],
      },
      {
        synergies: synergyDefinitions.filter((d) => d.id === 'cassetteDancer'),
      },
    ),
    compare(
      'Tancerz kaset',
      '3 × gunner kolejno, kombo ostrza w spowolnieniu',
      { kind: 'blade', definition: plasmaBladeDefinition, mode: 'combo' },
      'gunner',
      {
        count: 3,
        initialStatus: { id: 'slowed', durationS: 3 },
        buildTags: ['#build_blade'],
      },
      {
        synergies: synergyDefinitions.filter((d) => d.id === 'cassetteDancer'),
      },
    ),
    '',
    'Saper i Kocioł reaktora — nie modelowane. Pomiar pojedynczego stylu nie przełącza granatnika ani przegrzanej broni na ostrze lub moc.',
    '',
    'Granat EMP służy do nakładania statusu. Wysoki względny wzrost z Detonatorem wynika z niskiego bazowego DPS granatu.',
    '',
    'Łącze drużyny i Bariera przy sojuszniku — nie modelowane. Gracz walczy bez sojuszników.',
    '',
    'Pancerz Orbis — nie modelowane. Zwykli wrogowie w pomiarze nie kontratakują, więc redukcja obrażeń gracza nie wpływa na TTK ani DPS.',
    '',
    'Dowódca — nie modelowane. Symulator prowadzi walkę bez sojuszników i rozkazów.',
    '',
    'Rezonans przeciążenia — nie modelowane. Przegrzanie daje energię, ale scenariusz pojedynczej broni nie wydaje jej na moce.',
    '',
    'Strojenie Burzownika na egzekutorach: przeskok za 50% obrażeń dał +2,7% DPS. Podniesiono mnożnik do 100%. W krótkich starciach z lekkimi wrogami dodatkowe obrażenia mogą nie zmienić liczby salw.',
    '',
  ];
}

function pathTable(rows: PathRow[], unit: string): string[] {
  return [
    `| Wróg | Ostrze ${unit} (s) | Moc ${unit} (s) | Strzelec ${unit} (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |`,
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    ...rows.map(
      (row) =>
        `| ${row.enemy} | ${row.ttkS.map(number).join(' | ')} | ${number(row.medianS)} | ${row.ratios.map(number).join(' | ')} | ${row.passed ? 'TAK' : 'NIE'} |`,
    ),
    '',
    '| Wróg | Wybrane ostrze | Priorytet mocy (oba sloty) | Wybrana broń |',
    '| --- | --- | --- | --- |',
    ...rows.map((row) => `| ${row.enemy} | ${row.choices.join(' | ')} |`),
  ];
}

function attackTable(result: BalanceResult, only?: Set<string>): string[] {
  return [
    `| Narzędzie | Wróg | TTK (s) | DPS (HP/s) | TTK paczki ×${PACK_SIZE} (s) | DPS paczki (HP/s) |`,
    '| --- | --- | ---: | ---: | ---: | ---: |',
    ...result.attacks
      .filter((attack) => !only || only.has(attack.id))
      .flatMap((attack) =>
        attack.results.map((value, i) => {
          const pack = attack.packResults[i]!;
          return `| ${attack.name} (${attack.id}) | ${result.enemies[i]!.id} | ${number(value.ttkS)} | ${number(value.dps)} | ${number(pack.ttkS)} | ${number(pack.dps)} |`;
        }),
      ),
  ];
}

function bossAttackTable(result: BalanceResult): string[] {
  return [
    '| Narzędzie | Boss | TTK (s) | DPS (HP/s) | Wejścia w fazy (s) |',
    '| --- | --- | ---: | ---: | --- |',
    ...result.attacks.flatMap((attack) =>
      attack.bossResults.map((value, i) => {
        const phases = value.bossTimeline
          ?.filter((event) => event.kind === 'phase')
          .map(({ phase, timeS }) => `${phase} (${number(timeS)})`)
          .join(' → ');
        return `| ${attack.name} (${attack.id}) | ${result.bosses[i]!.id} | ${number(value.ttkS)} | ${number(value.dps)} | ${phases} |`;
      }),
    ),
  ];
}

function coreTable(): string[] {
  const enemy = enemyDefinitions.get('helixGuard')!;
  const ttk = (core?: 'echo' | 'feedbackLoop') =>
    simulate({ kind: 'powers', ids: ['chain'], core }, enemy, {
      count: PACK_SIZE,
    }).ttkS;
  const base = ttk();
  const damage = plasmaBladeDefinition.heavy.damage * slashWave.damageScale;
  return [
    '## Rdzenie GEN II',
    '',
    '| Rdzeń | Scenariusz | Bez rdzenia | Z rdzeniem |',
    '| --- | --- | ---: | ---: |',
    `| ${slashWave.name} | Dodatkowy DPS na cel poza zasięgiem ostrza, przy jednym trafieniu fali co ${slashWave.cooldown} s | 0 HP/s | ${number(damage / slashWave.cooldown)} HP/s |`,
    `| ${homingMirror.name} | Wróg strzela w blok gracza | nie modelowane | nie modelowane |`,
    ...[echo, feedbackLoop].map(
      (core) =>
        `| ${core.name} | Błyskawica, TTK paczki ${PACK_SIZE} × ${enemy.id} w otwartej przestrzeni | ${number(base)} s | ${number(ttk(core.id))} s |`,
    ),
    '',
    `Fala podaje górną granicę z danych ostrza plazmowego: ${damage} obrażeń pojedynczej fali. Cel stoi w linii lotu bez osłony. W pojedynku z Lustrem symulator pomija nadlatujące pociski. Obie moce korzystają z odnowień, energii i kolejnych zabójstw w symulacji walki.`,
    '',
  ];
}

const failing = (rows: PathRow[]) =>
  rows
    .filter((row) => !row.passed)
    .map((row) => row.enemy)
    .join(', ') || 'brak';

export function renderReport(results: BalanceReport, date: string): string {
  const { open, wall } = results;
  const wallOnly = new Set(
    wall.attacks
      .filter(
        (row, index) =>
          !row.packResults.every(
            (value, i) =>
              value.ttkS === open.attacks[index]!.packResults[i]!.ttkS,
          ),
      )
      .map((row) => row.id),
  );
  return (
    [
      '# Balans F2 — symulacja TTK',
      '',
      `Data wygenerowania (UTC): ${date}. Generator: \`npm run balance\`.`,
      '',
      `**Bramka: ${open.passed ? 'ZALICZONA' : 'NIEZALICZONA'}** (TTK paczki ${PACK_SIZE} wrogów, otwarta przestrzeń). Poza przedziałem: ${failing(open.paths)}. Wariant przy ścianie jest informacyjny i nie wpływa na bramkę (w przedziale: ${wall.passed ? 'TAK' : 'NIE'}).`,
      'Miara: dla każdego wroga każda ścieżka musi mieć TTK paczki w [mediana / 2, mediana × 2]. Nieskończony TTK nie zalicza bramki. Ocena używa pełnej precyzji, tabele zaokrąglają do 0,001 s.',
      '',
      '## Założenia',
      '',
      `- Prawdziwe Weapon, createPower, PlasmaBlade, DamageSystem, StatusSystem, PlayerEnergy i Stats; stały krok SIM_DT = 1/60 s (${number(SIM_DT)} s), limit ${MAX_TIME_S} s na parę. Bez renderu, DOM i inicjalizacji Rapier.`,
      `- **TTK paczki:** czas zabicia ${PACK_SIZE} wrogów danego typu po kolei. Po śmierci kolejny pojawia się natychmiast w tym samym miejscu (świeże HP); ciepło broni, odnowienia, energia gracza i zegary przechodzą między celami, a statusy znikają z martwym celem. Kolejny cel nie dostaje cięcia ostrza, które zabiło poprzednika (jedno cięcie = jeden cel). To miara tempa czyszczenia fali. Pojedyncze TTK (jeden cel) zostaje w tabelach informacyjnie: karze bronie zabijające jednym strzałem (1/60 s wobec 0,4 s ostrza).`,
      '- 100% celności. Nieruchomy cel w zasięgu każdego narzędzia; brak czasu dojścia, lotu pocisku i odrzucania celu poza zasięg. Trafienia w korpus (mnożnik hurtboxa drona z danych), bez premii za głowę.',
      '- Wszystkie śruty trafiają. Zgodnie z idealizacją briefu adapter sumuje na jednym celu także wszystkie przebicia z pierceFalloff. To optymistyczne skupienie obrażeń wielu celów: w grze ProjectileSystem nie trafia ponownie tej samej encji. Łańcuch mocy zachowuje własną regułę bez powtórzeń, więc na pojedynczym celu nie przeskakuje.',
      '- Tarczownik atakowany z flanki: tarcza pominięta. Egzekutor nie paruje. Cel nie kontratakuje; ogłuszenie i wyładowanie obsługuje StatusSystem. Wyładowanie przeciążenia nie rani nosiciela, więc bez sąsiednich celów nie dodaje DPS.',
      `- Każda para zaczyna z pełnym HP celu, pełną energią (${PLAYER_STATS.maxEnergy}), zimną bronią, bez cooldownów i statusów. Bazy jak na arenie: regeneracja energii ${PLAYER_STATS.energyRegen}/s (po opóźnieniu z tuning.ts po każdym wydatku), pojemność ciepła ${PLAYER_STATS.heatCapacity}, chłodzenie ${PLAYER_STATS.coolingRate}/s. Bez implantów i synergii.`,
      '- Półautomat ponawia wciśnięcie tak szybko, jak pozwala cooldown (zwolnienie spustu bez przesuwania zegarów przez cool(0)). Combo lekkie buforuje kolejne kliknięcia. Ciężki atak to rzeczywiste przytrzymanie i puszczenie po naładowaniu; zawiera poprzedzający go lekki cios wynikający z PlasmaBlade.',
      '- Czas od wejścia do symulacji do końca kroku ostatniego zabójstwa; pierwsze natychmiastowe trafienie ma TTK 1/60 s, nigdy 0. To czas symulacji, bez pauz prezentacyjnego hitstopu i slowmo. DPS = faktycznie zdjęte HP / czas do końca starcia (bez overkill); przy ∞ DPS = zdjęte HP / pełny limit.',
      '- Ostrze: lepszy TTK combo lub ciężkiego z loadout blade. Strzelec: najlepsza pojedyncza broń loadout gunner, bez przełączania podczas walki. Moc: wszystkie ofensywne moce loadout resonance, oba sloty ponawiane w każdym kroku ze wspólną energią; sprawdzane wszystkie stałe priorytety slotów i wybierany najlepszy wynik dla wroga (osobno dla paczki i dla pojedynczego celu).',
      '- Spelle z pociskami, przywołańcami i obszarem mierzy osobno `npm run balance:spells` ([wyniki](balance-spelle.md)).',
      '- Moce bez obrażeń pomijane; nieobsługiwany rodzaj mocy pomijany z ostrzeżeniem. Błędy walidacji danych gry nadal przerywają ładowanie.',
      '- Wariant przy ścianie (0 m za celem, wall-slam w następnym kroku) jest informacyjny: nagroda za grę pozycyjną, nie część bramki. Ma osobną medianę.',
      '',
      `## Ścieżki — TTK paczki ×${PACK_SIZE}, otwarta przestrzeń (bramka)`,
      '',
      ...pathTable(open.paths, 'paczki'),
      '',
      '## Ścieżki — pojedyncze TTK, otwarta przestrzeń (informacyjnie)',
      '',
      ...pathTable(open.singlePaths, 'TTK'),
      '',
      '## Każda broń, moc i ostrze — otwarta przestrzeń',
      '',
      ...attackTable(open),
      '',
      `## Wariant przy ścianie — TTK paczki ×${PACK_SIZE} (informacyjnie)`,
      '',
      ...pathTable(wall.paths, 'paczki'),
      '',
      '### Wariant przy ścianie — pojedyncze TTK',
      '',
      ...pathTable(wall.singlePaths, 'TTK'),
      '',
      '### Moce przy ścianie (tylko narzędzia, których wynik różni się od otwartej przestrzeni)',
      '',
      ...attackTable(wall, wallOnly),
      '',
      '## Bossowie — pojedyncze starcia (informacyjnie)',
      '',
      'Symulacja korzysta z progów HP i wzorców faz z danych bossa oraz długości nietykalności z `tuning.enemies.phaseShiftS`. Gracz ponawia ataki także podczas przejść i działania tarczy. Pojedynki z bossami są liczone poza bramką F2.',
      '',
      '### Otwarta przestrzeń',
      '',
      ...pathTable(open.bossPaths, 'TTK'),
      '',
      ...bossAttackTable(open),
      '',
      '### Przy ścianie',
      '',
      ...pathTable(wall.bossPaths, 'TTK'),
      '',
      ...bossAttackTable(wall),
      '',
      '## Wnioski',
      '',
      `- Bramka (paczka ×${PACK_SIZE}, otwarta przestrzeń): ${open.paths.filter((row) => !row.passed).length}/${open.paths.length} wrogów poza przedziałem (${failing(open.paths)}). Pojedyncze TTK (informacyjnie): ${open.singlePaths.filter((row) => !row.passed).length}/${open.singlePaths.length}. Przy ścianie (informacyjnie, paczka): ${wall.paths.filter((row) => !row.passed).length}/${wall.paths.length}.`,
      '- Pojedyncze TTK jest bardzo wrażliwe na obrażenia jednego trafienia (zabójstwo w 1/60 s wobec 0,4 s ostrza); dlatego bramkę liczy paczka.',
      '- Wynik jest liczbową podstawą decyzji o danych. Nie zastępuje playtestu 12 fal ani oceny feel.',
      '',
      ...renderMetaSection(),
      ...coreTable(),
      ...progressionTable(),
      '## Decyzje i strojenie',
      '',
      'Decyzje koordynatora, zastosowane zmiany i opcje strojenia opisuje [specyfikacja symulatora](systems/balance.md#decyzje-koordynatora-2026-11-14).',
      '',
      '### Ograniczenie loadera nieznanych mocy',
      '',
      'Symulator ostrzega i pomija nieobsługiwane rodzaje udostępnione przez rejestr. Obecny rejestr gry jednak waliduje wszystkie JSON-y przez powerSchema już podczas importu: rodzaj spoza jego unii przerwie import przed uruchomieniem symulatora. Pełne pomijanie surowego JSON-a z nieznanym kind wymaga zmiany loadera poza dozwolonym zakresem; do decyzji Architekta.',
      '',
      ...[...new Set([...open.warnings, ...wall.warnings])].map(
        (warning) => `Ostrzeżenie: ${warning}`,
      ),
    ]
      .join('\n')
      .trimEnd() + '\n'
  );
}
