import type { Stats, StatModifier } from '../core/stats';
import { getLanguage } from '../core/i18n';
import type { ImplantHealthTarget } from './implants';
import { talentIndex } from './talentSchema';
import type { TalentNode, TalentPerk, TalentPlace } from './talentSchema';

export const TALENT_SOURCE_PREFIX = 'talent:';

/** Źródło modyfikatora dla `Stats` (`talent:<id>`). */
export function talentSource(id: string): string {
  return `${TALENT_SOURCE_PREFIX}${id}`;
}

function formatNumber(value: number): string {
  const text = String(Math.round(value * 100) / 100);
  return getLanguage() === 'pl' ? text.replace('.', ',') : text;
}

/** Opis perka z liczbami z danych: `{x}` wprost, `{x%}` jako procent. */
export function describeTalent(
  node: Pick<TalentNode, 'description' | 'params'>,
): string {
  return node.description.replace(
    /\{(\w+)(%?)\}/g,
    (token, key: string, percent: string) => {
      const value = node.params[key];
      if (value === undefined) return token;
      return percent ? `${formatNumber(value * 100)}%` : formatNumber(value);
    },
  );
}

/** Stałe efekty zestawu talentów. */
export interface ResolvedTalents {
  modifiers: StatModifier[];
  tags: string[];
  perks: TalentPerk[];
}

function nodeModifiers(node: TalentNode): StatModifier[] {
  return (node.effects.modifiers ?? []).map(({ stat, type, param }) => ({
    stat,
    type,
    value: node.params[param]!,
    source: talentSource(node.id),
  }));
}

/**
 * Składa stałe efekty talentów w kolejności posortowanych id (determinizm); powtórzone id
 * liczą się raz, nieznany id to błąd. Tag buildu liczy się raz, także z kilku ścieżek.
 */
export function resolveTalents(
  ids: readonly string[],
  index: ReadonlyMap<string, TalentPlace> = talentIndex,
): ResolvedTalents {
  const modifiers: StatModifier[] = [];
  const tags = new Set<string>();
  const perks = new Set<TalentPerk>();
  for (const id of [...new Set(ids)].sort()) {
    const node = index.get(id)?.node;
    if (!node) throw new Error(`Nieznany talent: ${id}`);
    modifiers.push(...nodeModifiers(node));
    for (const tag of node.effects.tags ?? []) tags.add(tag);
    for (const perk of node.effects.perks ?? []) perks.add(perk);
  }
  return { modifiers, tags: [...tags], perks: [...perks] };
}

export interface TalentSystemOptions {
  /** Ma być ta sama para instancji `Stats` co u `ImplantSystem`. */
  stats?: Stats | readonly Stats[];
  health?: ImplantHealthTarget;
  index?: ReadonlyMap<string, TalentPlace>;
  onChange?: () => void;
}

/**
 * Stałe efekty talentów w pokoju: modyfikatory ze źródłem `talent:<id>` na podanych
 * instancjach `Stats` i tagi dla `SynergySystem`. Efekty zależne od walki liczy `PerkSystem`.
 */
export class TalentSystem {
  private readonly statsList: readonly Stats[];
  private readonly health?: ImplantHealthTarget;
  private readonly index: ReadonlyMap<string, TalentPlace>;
  private readonly onChange?: () => void;
  private readonly ownedIds: string[] = [];

  constructor(options: TalentSystemOptions = {}) {
    const { stats } = options;
    this.statsList = stats ? (Array.isArray(stats) ? [...stats] : [stats]) : [];
    this.health = options.health;
    this.index = options.index ?? talentIndex;
    this.onChange = options.onChange;
  }

  has(id: string): boolean {
    return this.ownedIds.includes(id);
  }

  /** Id aktywnych talentów w kolejności nabycia. */
  ids(): string[] {
    return [...this.ownedIds];
  }

  tags(): string[] {
    return resolveTalents(this.ownedIds, this.index).tags;
  }

  /** Dodaje talent; false dla duplikatu, błąd dla nieznanego id. */
  add(id: string, options: { adjustHealth?: boolean } = {}): boolean {
    if (this.ownedIds.includes(id)) return false;
    const node = this.nodeOf(id);
    const prevMax = this.readMaxHealth();
    const prevCurrent = this.health?.current ?? 0;
    this.ownedIds.push(id);
    this.applyModifiers(node);
    if (options.adjustHealth ?? true)
      this.adjustHealthForMaxChange(prevMax, prevCurrent);
    this.onChange?.();
    return true;
  }

  /** Zastępuje cały zestaw talentów (zdejmuje stare modyfikatory, nakłada nowe). */
  set(ids: readonly string[], options: { adjustHealth?: boolean } = {}): void {
    const unique = [...new Set(ids)];
    const nodes = unique.map((id) => this.nodeOf(id));
    const prevMax = this.readMaxHealth();
    const prevCurrent = this.health?.current ?? 0;
    for (const id of this.ownedIds) this.removeModifiers(id);
    this.ownedIds.length = 0;
    for (const node of nodes) {
      this.ownedIds.push(node.id);
      this.applyModifiers(node);
    }
    if (options.adjustHealth ?? true)
      this.adjustHealthForMaxChange(prevMax, prevCurrent);
    this.onChange?.();
  }

  /** Zdejmuje wszystkie talenty i ich modyfikatory po źródle. */
  clear(): void {
    if (this.ownedIds.length === 0) return;
    const prevMax = this.readMaxHealth();
    const prevCurrent = this.health?.current ?? 0;
    for (const id of this.ownedIds) this.removeModifiers(id);
    this.ownedIds.length = 0;
    this.adjustHealthForMaxChange(prevMax, prevCurrent);
    this.onChange?.();
  }

  private nodeOf(id: string): TalentNode {
    const node = this.index.get(id)?.node;
    if (!node) throw new Error(`Nieznany talent: ${id}`);
    return node;
  }

  private applyModifiers(node: TalentNode): void {
    for (const stats of this.statsList)
      for (const modifier of nodeModifiers(node)) stats.add(modifier);
  }

  private removeModifiers(id: string): void {
    const source = talentSource(id);
    for (const stats of this.statsList) stats.removeBySource(source);
  }

  private readMaxHealth(): number {
    for (const stats of this.statsList) {
      const value = stats.get('maxHealth');
      if (value > 0) return value;
    }
    return this.statsList[0]?.get('maxHealth') ?? 0;
  }

  private adjustHealthForMaxChange(prevMax: number, prevCurrent: number): void {
    if (!this.health) return;
    const nextMax = this.readMaxHealth();
    const delta = nextMax - prevMax;
    if (delta > 0) {
      if (!this.health.dead && prevCurrent > 0)
        this.health.set(Math.min(nextMax, prevCurrent + delta));
    } else if (delta < 0) {
      this.health.set(Math.min(prevCurrent, nextMax));
    }
  }
}
