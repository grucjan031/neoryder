import { ChainPower } from './chain';
import { BarrierPower } from './barrier';
import { FocusPower } from './focus';
import { ConePower } from './cone';
import { GrabPower } from './grab';
import { FireballPower } from './fireball';
import { TimeRewindPower } from './timeRewind';
import { HealPower } from './heal';
import { QuantumAlliesPower } from './quantumAllies';
import { StunPower } from './stun';
import { SpectralArmorPower } from './spectralArmor';
import { SpectralDaggersPower } from './spectralDaggers';
import { SpectralWolfPower } from './spectralWolf';
import { GravityWellPower } from './gravityWell';
import { PhaseStepPower } from './phaseStep';
import { SoulBindPower } from './soulBind';
import type { Power, PowerDeps, PowerFactory } from './power';
import { powerDefinitions } from './definitions';
import type { PowerDefinition } from './powerSchema';

export { powerSchema } from './powerSchema';
export type { PowerDefinition } from './powerSchema';

export {
  loadPower,
  loadPowerDefinitions,
  powerDefinitions,
} from './definitions';

/** Moce z przywołańcami: scena szykuje im siatkę chodzenia przed walką. */
export const SUMMON_KINDS: ReadonlySet<string> = new Set([
  'spectralWolf',
  'quantumAllies',
]);

const factories = new Map<string, PowerFactory>();

export function registerPowerKind(kind: string, factory: PowerFactory): void {
  if (factories.has(kind))
    throw new Error(`Mechanizm mocy już zarejestrowany: ${kind}`);
  factories.set(kind, factory);
}

registerPowerKind('cone', (def, deps) => {
  if (def.kind !== 'cone')
    throw new Error(`Nieprawidłowy mechanizm stożka: ${def.kind}`);
  return new ConePower(def, deps);
});

registerPowerKind('chain', (def, deps) => {
  if (def.kind !== 'chain')
    throw new Error(`Nieprawidłowy mechanizm łańcucha: ${def.kind}`);
  return new ChainPower(def, deps);
});

/** Moc z gotowej definicji (np. po łatkach talentów); `createPower` bierze definicję z globalnej mapy. */
export function createPowerFromDefinition(
  def: PowerDefinition,
  deps: PowerDeps,
): Power {
  const factory = factories.get(def.kind);
  if (!factory) throw new Error(`Nieznany mechanizm mocy: ${def.kind}`);
  return factory(def, deps);
}

export function createPower(id: string, deps: PowerDeps): Power {
  const def = powerDefinitions.get(id);
  if (!def) throw new Error(`Nieznane id mocy: ${id}`);
  return createPowerFromDefinition(def, deps);
}

registerPowerKind('focus', (def, deps) => {
  if (def.kind !== 'focus')
    throw new Error(`Nieprawidłowy mechanizm Skupienia: ${def.kind}`);
  return new FocusPower(def, deps);
});

registerPowerKind('barrier', (def, deps) => {
  if (def.kind !== 'barrier')
    throw new Error(`Nieprawidłowy mechanizm Bariery: ${def.kind}`);
  return new BarrierPower(def, deps);
});

registerPowerKind('grab', (def, deps) => {
  if (def.kind !== 'grab')
    throw new Error(`Nieprawidłowy mechanizm chwytu: ${def.kind}`);
  return new GrabPower(def, deps);
});

/** Rejestruje rodzaj z definicją zawężoną po `kind`. */
function registerSpell<Kind extends PowerDefinition['kind']>(
  kind: Kind,
  create: (
    def: Extract<PowerDefinition, { kind: Kind }>,
    deps: PowerDeps,
  ) => Power,
): void {
  registerPowerKind(kind, (def, deps) => {
    if (def.kind !== kind)
      throw new Error(`Nieprawidłowy mechanizm mocy ${kind}: ${def.kind}`);
    return create(def as Extract<PowerDefinition, { kind: Kind }>, deps);
  });
}

registerSpell('fireball', (def, deps) => new FireballPower(def, deps));
registerSpell('timeRewind', (def, deps) => new TimeRewindPower(def, deps));
registerSpell('heal', (def, deps) => new HealPower(def, deps));
registerSpell(
  'quantumAllies',
  (def, deps) => new QuantumAlliesPower(def, deps),
);
registerSpell('stun', (def, deps) => new StunPower(def, deps));
registerSpell(
  'spectralArmor',
  (def, deps) => new SpectralArmorPower(def, deps),
);
registerSpell(
  'spectralDaggers',
  (def, deps) => new SpectralDaggersPower(def, deps),
);
registerSpell('spectralWolf', (def, deps) => new SpectralWolfPower(def, deps));
registerSpell('gravityWell', (def, deps) => new GravityWellPower(def, deps));
registerSpell('phaseStep', (def, deps) => new PhaseStepPower(def, deps));
registerSpell('soulBind', (def, deps) => new SoulBindPower(def, deps));
