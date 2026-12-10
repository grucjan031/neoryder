import type { EnemySnapshot } from '../enemies/types';
import { clamp01 } from './mutantPose';

/** Ustawienie ciała Infernexa; widok dochodzi do niego wygładzaniem. */
export interface InfernexPose {
  /** Wysokość płyty podstawy nad podłogą (m). */
  base: number;
  /** Długość kurczliwego trzonu (m). */
  sheath: number;
  /** Rozchylenie płyt kapsydu: 0 zamknięty, 1 rdzeń odsłonięty. */
  open: number;
  /** Wysunięcie kolców 0..1. */
  spikes: number;
  /** Pochylenie w przód (rad); bok dodaje chwianie. */
  lean: number;
  sway: number;
  /** Zwinięcie nóg 0..1 i zwinięcie całego ciała w kulę 0..1. */
  fold: number;
  ball: number;
  /** Rozstaw stóp (m). */
  stance: number;
  /** Igła pod płytą: 1 = wbita w podłogę. */
  needle: number;
  flame: number;
  /** Powieka oka: 0 otwarte, 1 zamknięte. */
  lid: number;
  /** Skręt pierścieni trzonu (rad między sąsiednimi). */
  twist: number;
}

const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Poza z migawki symulacji; czysta funkcja, więc testowalna bez renderu. */
export function infernexPose(s: EnemySnapshot, timeS: number): InfernexPose {
  const breath = Math.sin(timeS * 2.2);
  const pose: InfernexPose = {
    base: 1.5 + breath * 0.06,
    sheath: 1.15 + breath * 0.08,
    open: 0.1 + 0.05 * breath,
    spikes: 0.35 + 0.12 * Math.sin(timeS * 3.1),
    lean: 0.08,
    sway: Math.sin(timeS * 1.3) * 0.06,
    fold: 0,
    ball: 0,
    stance: 2.35,
    needle: 0.15,
    flame: 0.55,
    // Krótkie mrugnięcie co kilka sekund.
    lid: timeS % 4.3 < 0.14 ? 1 : 0.06,
    twist: 0.14 + 0.06 * Math.sin(timeS * 1.7),
  };
  const set = (next: Partial<InfernexPose>) => Object.assign(pose, next);
  if (s.state === 'dead') {
    const k = clamp01(s.stateTimeS / Math.max(0.3, s.death?.durationS ?? 1));
    return set({
      base: 1.5 - 1.15 * smooth(k * 1.6),
      sheath: 1.15 - 0.95 * smooth(k * 1.4),
      open: 0.6 + 3.2 * k * k,
      spikes: 1,
      lean: 0.5 * smooth(k),
      sway: Math.sin(timeS * 34) * 0.08 * (1 - k),
      fold: 0.55 * smooth(k * 1.3),
      stance: 1.6,
      flame: 1.8 * (1 - k),
      lid: smooth(k * 1.5),
    });
  }
  if (s.state === 'stunned')
    return set({
      base: 0.75 + Math.sin(timeS * 3) * 0.05,
      sheath: 0.6,
      open: 0.95,
      spikes: 0.05,
      lean: 0.45 + Math.sin(timeS * 2.4) * 0.12,
      sway: Math.cos(timeS * 2.4) * 0.28,
      stance: 3.1,
      flame: 0.2,
      lid: 0.55 + 0.2 * Math.sin(timeS * 9),
      twist: 0.05,
    });
  if (!s.attack && s.state === 'recovery')
    // Przemiana fazy: kapsyd pęka na boki, płomień bucha.
    return set({
      base: 1.95,
      sheath: 1.7,
      open: 0.9 + 0.2 * Math.sin(timeS * 26),
      spikes: 1,
      lean: -0.25,
      sway: Math.sin(timeS * 30) * 0.05,
      flame: 1.9,
      lid: 0,
      twist: 0.5,
    });
  if (s.speed > 0.4) set({ lean: 0.3, base: 1.38, flame: 0.8 });
  const kind = s.attack?.kind;
  const warning = s.state === 'telegraph';
  const hit = s.state === 'swing';
  // Po ciosie i w przerwie wraca do postawy; poza trwa tylko w zapowiedzi i ciosie.
  if (!kind || !(warning || hit)) return pose;
  const lead =
    warning && s.attack
      ? smooth(s.stateTimeS / Math.max(0.01, s.attack.telegraphS))
      : 0;
  if (kind === 'charge') {
    const ball = hit ? 1 : smooth(lead * 1.5);
    set({
      ball,
      fold: ball,
      sheath: 1.15 - 1.0 * ball,
      base: 1.5 - 0.25 * ball,
      open: 0.1 * (1 - ball),
      spikes: 0.35 + 0.65 * ball,
      flame: 0.55 + 1.1 * ball,
      lean: 0,
      sway: 0,
    });
  } else if (kind === 'leap') {
    if (hit)
      set({
        base: 1.5,
        sheath: 1.75,
        fold: 0.72,
        spikes: 1,
        flame: 1.4,
        lean: 0.35,
        needle: 1,
      });
    else
      set({
        base: 1.5 - 0.85 * lead,
        sheath: 1.15 - 0.75 * lead,
        stance: 2.35 + 0.55 * lead,
        spikes: 0.9 * lead,
        flame: 0.6 + 0.6 * lead,
        twist: 0.14 + 0.5 * lead,
      });
  } else if (kind === 'wave') {
    // Wstrzyknięcie: trzon napina się w górę, potem wbija igłę w podłogę.
    if (warning)
      set({
        base: 1.5 + 0.6 * lead,
        sheath: 1.15 + 0.85 * lead,
        open: 0.5 * lead,
        spikes: lead,
        needle: 0.5,
        flame: 0.6 + 0.9 * lead,
        sway: Math.sin(timeS * 40) * 0.03 * lead,
        twist: 0.14 + 0.75 * lead,
      });
    else
      set({
        base: 0.72,
        sheath: 0.32,
        open: 0.35,
        spikes: 1,
        needle: 1,
        stance: 2.9,
        flame: 1.7,
        twist: -0.3,
      });
  } else if (kind === 'sweep') {
    // Głowa schodzi na wysokość gracza i pluje ogniem.
    const k = warning ? lead : 1;
    set({
      base: 1.5 - 0.7 * k,
      sheath: 1.15 - 0.45 * k,
      lean: 0.08 + 0.5 * k,
      open: hit ? 0.75 + 0.08 * Math.sin(timeS * 40) : 0.6 * k,
      spikes: hit ? 0.9 : 0.35 - 0.3 * k,
      stance: 2.35 + 0.6 * k,
      flame: hit ? 1.5 : 0.55 + 0.4 * k,
      lid: 0,
    });
  } else if (kind === 'fan') {
    set({
      open: hit ? 0.15 : 0.85 * lead,
      lean: hit ? 0.42 : 0.08 - 0.4 * lead,
      sheath: hit ? 1.5 : 1.15 - 0.25 * lead,
      spikes: hit ? 1 : 0.35 + 0.4 * lead,
      flame: 0.6 + 0.7 * lead,
      lid: hit ? 0 : 0.3 * lead,
    });
  } else if (kind === 'swarm' || kind === 'summon') {
    set({
      open: warning ? 1.1 * lead : 0.5,
      spikes: warning ? 0.35 + Math.sin(timeS * 34) * 0.3 * lead : 1,
      base: 1.5 + 0.3 * lead,
      lean: -0.15 * lead,
      flame: 0.6 + 0.8 * lead,
      twist: 0.14 + 0.5 * Math.sin(timeS * 8) * lead,
    });
  }
  return pose;
}
