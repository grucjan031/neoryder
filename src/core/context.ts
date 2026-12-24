import type { AudioSystem } from '../audio/audioSystem';
import type { CommandRegistry } from '../ui/debugCommands';
import type { EventBus } from './events';
import type { FeelSystem } from './feel';
import type { Rng } from './rng';
import type { GameLoop } from './loop';
import type { Tuning } from './tuning';
import type { Input } from './input';

export interface GameContext {
  attemptStartedAt?: number;
  replayWeek?: string;
  replayChoices?: import('./replayChoices').ReplayChoices;
  /** Liczniki perków niesione między pokojami jednego runu. */
  perkCarry?: import('../progression/perks').PerkCarry;
  cores?: import('../progression/coreEquipment').CoreEquipment;
  input?: Pick<Input, 'activeDevice' | 'padFrame'>;
  bus: EventBus;
  rng: Rng;
  loop: GameLoop;
  tuning: Tuning;
  debug: boolean;
  commands?: CommandRegistry;
  camera?: import('three').PerspectiveCamera;
  /** Dźwięki (#14) — jeden system na aplikację. */
  audio?: AudioSystem;
  /** Wznowienie gry z gestu użytkownika (zdejmuje pauzę, przechwytuje mysz). */
  resume?: () => void;
  /** F2-06: czas gracza w Skupieniu. Sceny krokują gracza z `feel?.playerDt(dt) ?? dt`. */
  feel?: Pick<FeelSystem, 'playerDt' | 'focusActive'>;
}
