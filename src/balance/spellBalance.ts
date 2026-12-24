import { POWER_LEVELS, type PowerLevel } from '../combat/powers/powerSchema';
import { powerDefinitions } from '../combat/powers/definitions';
import { SpellLab, type LabEnemy } from './spellLab';

const AFTER_CAST_S = 12;
const SUSTAINED_S = 30;
/** Zbita grupa 4 m przed graczem: tak wrogowie stoją po dobiegnięciu. */
const GROUP: readonly LabEnemy[] = [
  { x: 0, z: -4 },
  { x: 1.2, z: -4.6 },
  { x: -1.2, z: -4.6 },
  { x: 0.7, z: -5.8 },
  { x: -0.7, z: -5.8 },
].map((enemy) => ({ ...enemy, hp: 1e6 }));

/** Spelle bez własnych obrażeń albo zależne od ruchu i trafień gracza. */
const UTILITY = new Set(['focus', 'barrier', 'spectralArmor', 'grab', 'heal']);

export interface SpellRow {
  id: string;
  name: string;
  level: PowerLevel;
  cost: number;
  cooldownS: number;
  /** Obrażenia jednego rzucenia (z krwawieniem, ogniem, wybuchem końcowym). */
  single: number;
  group: number;
  /** Ciągłe rzucanie przez 30 s z regeneracją energii. */
  singleDps: number;
  groupDps: number;
}

async function measure(
  id: string,
  level: PowerLevel,
  enemies: readonly LabEnemy[],
  sustained: boolean,
): Promise<number> {
  const lab = await SpellLab.create(id, { level, enemies });
  try {
    if (sustained)
      lab.run(SUSTAINED_S, { pressed: true, held: true, released: false });
    else {
      lab.cast();
      lab.run(AFTER_CAST_S);
    }
    return lab.enemies.reduce((sum, _enemy, i) => sum + lab.taken(i), 0);
  } finally {
    lab.dispose();
  }
}

export async function measureSpells(): Promise<SpellRow[]> {
  const rows: SpellRow[] = [];
  for (const def of powerDefinitions.values()) {
    if (UTILITY.has(def.id)) continue;
    for (const level of POWER_LEVELS) {
      const single = await measure(def.id, level, GROUP.slice(0, 1), false);
      const group = await measure(def.id, level, GROUP, false);
      rows.push({
        id: def.id,
        name: def.name,
        level,
        cost: def.cost,
        cooldownS: def.cooldownS,
        single,
        group,
        singleDps:
          (await measure(def.id, level, GROUP.slice(0, 1), true)) / SUSTAINED_S,
        groupDps: (await measure(def.id, level, GROUP, true)) / SUSTAINED_S,
      });
    }
  }
  return rows;
}

const number = (value: number, digits = 0): string =>
  value.toFixed(digits).replace('.', ',');

export function renderSpellReport(rows: readonly SpellRow[]): string {
  return [
    '# Balans spelli',
    '',
    'Generator: `npm run balance:spells`. Pomiar na prawdziwej fizyce i prawdziwych klasach mocy (`SpellLab`): nieruchome cele bez limitu zdrowia, 4 m przed graczem. Grupa to 5 wrogów w promieniu ok. 1,5 m. „Jedno rzucenie” obejmuje krwawienie, ogień i wybuchy końcowe w ciągu 12 s. DPS to 30 s ciągłego rzucania z normalną energią i odnowieniem.',
    '',
    '| Spell | Poziom | Energia | Odnowienie (s) | 1 cel | Grupa | DPS 1 cel | DPS grupa | Obrażenia grupy na 1 energię |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...rows.map(
      (row) =>
        `| ${row.name} (${row.id}) | ${row.level} | ${number(row.cost)} | ${number(row.cooldownS, 1)} | ${number(row.single)} | ${number(row.group)} | ${number(row.singleDps, 1)} | ${number(row.groupDps, 1)} | ${number(row.group / row.cost, 1)} |`,
    ),
    '',
    '## Jak czytać',
    '',
    '- Odrzut nie przesuwa celów, więc fale i studnia wypadają tu lepiej niż w walce, a przywołańcy nie muszą nikogo gonić.',
    '- Zwykły wróg ma 18–120 zdrowia, elita ok. 220, boss 700–2600. Przywołańcy, studnia, więź i ogłuszenie działają na bossów słabiej (`tuning.powers.summonBossScale`, `bossShareScale`).',
    '- Prąd czasowy i Skok fazowy ranią tylko przy punkcie wyjścia, dlatego ich wynik zależy od ustawienia. Skupienie, Bariera, Leczenie, Widmowy pancerz i Chwyt nie mają porównywalnego DPS.',
    '',
  ].join('\n');
}
