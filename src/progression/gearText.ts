import { format, getLanguage } from '../core/i18n';
import text from '../data/ui/gearEffects.pl.json';
import { gearConfig } from './gearSchema';
import type { ImplantModifier, ImplantTrigger } from './implantSchema';
import type { SynergyEffect } from './synergies';

function number(n: number) {
  return n.toLocaleString(getLanguage(), { maximumFractionDigits: 2 });
}
/** Liczba i jej jednostka nie rozchodzą się na dwa wiersze. */
function keepUnits(text: string) {
  return text.replace(/(\d) (?=(?:s|m|HP)(?![\p{L}]))/gu, '$1\u00a0');
}
function label(table: Record<string, string>, key: string) {
  if (!Object.hasOwn(table, key))
    throw new Error('Brak opisu ekwipunku ' + key);
  return table[key]!;
}
function tags(ids?: string[]) {
  return ids?.length
    ? ' (' + ids.map((id) => label(text.tags, id)).join(', ') + ')'
    : '';
}
export function describeGearModifier(m: ImplantModifier) {
  const value = m.type === 'mult' ? m.value - 1 : m.value;
  return (
    label(text.stats, m.stat) +
    ' ' +
    (value < 0 ? '−' : '+') +
    number(Math.abs(value) * (m.type === 'flat' ? 1 : 100)) +
    (m.type === 'flat' ? '' : '%')
  );
}
function effectText(effect: SynergyEffect): string {
  const e = text.effects;
  switch (effect.kind) {
    case 'heal':
    case 'add_energy':
    case 'cool_weapon':
      return effect.amount === 'full'
        ? e.full
        : format(e[effect.kind], { n: number(effect.amount) });
    case 'stat_modifier_timed':
      return format(e.timed, {
        stat: describeGearModifier(effect) + tags(effect.hitTags),
        s: number(effect.durationS),
      });
    case 'apply_status_area':
      return format(label(e, effect.status), {
        r: number(effect.radiusM),
        s: number(effect.durationS),
      });
    case 'hit_bonus':
      if (!effect.cadence) break;
      return format(e.hit_bonus, {
        hits: effect.cadence.hits,
        s: number(effect.cadence.windowS),
        n: number(effect.value * 100),
      });
    case 'chain_on_hit':
      return (
        format(e.chain_on_hit, {
          r: number(effect.jumpRangeM),
          n: number(effect.damageMult * 100),
        }) + tags(effect.tags)
      );
    case 'explode':
      return (
        format(e.explode, {
          where: e[effect.at],
          n: number(effect.damage),
          r: number(effect.radiusM),
        }) +
        tags(effect.tags) +
        (effect.knockback
          ? ', ' + format(e.knockback, { n: number(effect.knockback) })
          : '')
      );
  }
  throw new Error('Brak opisu efektu ' + effect.kind);
}
export function describeGearTrigger({
  when,
  effects,
  cooldownS,
}: ImplantTrigger) {
  const event = label(text.events, when.targetIsUser ? 'incoming' : when.event);
  return keepUnits(
    event +
      tags(when.tagsAny) +
      ' → ' +
      effects.map(effectText).join(', ') +
      (cooldownS
        ? ' · ' +
          format(text.effects.cooldown, { s: number(cooldownS) }).replaceAll(
            ' ',
            '\u00a0',
          )
        : ''),
  );
}
export function gearSetInfo(setId: string) {
  const set = gearConfig.sets[setId]!;
  return {
    name: set.name,
    two: set.two.modifiers.map(describeGearModifier).join(', '),
    four: describeGearTrigger(set.four.trigger),
  };
}
