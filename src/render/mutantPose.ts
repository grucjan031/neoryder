import type { EnemySnapshot } from '../enemies/types';

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

export type Euler3 = [number, number, number];
/**
 * Kąty kości GOLIATA wokół osi świata (poza wyjściowa modelu ma zerowe obroty; brak wpisu = zero).
 * Ręka i noga: ujemne `x` = do przodu, `z` na zewnątrz dodatnie po lewej. Łokieć zgina ujemne `x`,
 * kolano dodatnie. Tułów: dodatnie `x` = pochylenie w przód.
 */
export interface MutantPose {
  bones: Record<string, Euler3>;
  /** Obniżenie bioder (m) i pochylenie całej sylwetki (rad). */
  drop: number;
  pitch: number;
  jaw: number;
}

/** Para kończyn: `x` wspólne, `y` i `z` lustrzane. */
const both = (
  bones: MutantPose['bones'],
  name: string,
  x: number,
  y = 0,
  z = 0,
) => {
  bones[`${name}L`] = [x, y, z];
  bones[`${name}R`] = [x, -y, -z];
};

/** Przysiad: stopy zostają na podłodze. */
function crouch(pose: MutantPose, k: number): void {
  pose.drop = Math.max(pose.drop, 0.42 * k);
  both(pose.bones, 'leg', -0.95 * k, 0.1 * k, 0.16 * k);
  both(pose.bones, 'shin', 1.5 * k);
  both(pose.bones, 'foot', -0.55 * k);
}

/** Poza z migawki symulacji; czysta funkcja, więc testowalna bez renderu. */
export function mutantPose(
  s: EnemySnapshot,
  timeS: number,
  gait: number,
): MutantPose {
  const breath = Math.sin(timeS * 1.9);
  const b: MutantPose['bones'] = {
    spine: [0.1, 0, 0],
    chest: [0.16 + breath * 0.025, 0, 0],
    head: [-0.2 - breath * 0.02, Math.sin(timeS * 0.7) * 0.12, 0],
  };
  const pose: MutantPose = { bones: b, drop: 0.05, pitch: 0, jaw: 0.12 };
  both(b, 'arm', -0.12 + breath * 0.02, 0, 0.1);
  both(b, 'fore', -0.42);
  both(b, 'leg', -0.1, 0.08, 0.05);
  both(b, 'shin', 0.18);
  both(b, 'foot', -0.08);
  const kind = s.attack?.kind;
  const lead =
    s.state === 'telegraph' && s.attack
      ? smooth(s.stateTimeS / Math.max(0.01, s.attack.telegraphS))
      : 0;
  const hit = s.state === 'swing' || s.state === 'recovery';

  if (s.state === 'dead') {
    const k = smooth(s.stateTimeS / Math.max(0.3, s.death?.durationS ?? 1));
    crouch(pose, Math.sin(k * Math.PI) * 0.9);
    pose.pitch = 1.5 * k * k;
    pose.drop = 0.42 * Math.sin(k * Math.PI) + 1.12 * k * k;
    both(b, 'arm', -1.2 * k, 0, 0.7 * k);
    pose.jaw = 0.5;
    return pose;
  }
  if (s.state === 'stunned') {
    crouch(pose, 0.9);
    b.chest = [0.62, Math.sin(timeS * 2.1) * 0.12, Math.sin(timeS * 1.6) * 0.1];
    b.head = [0.15, Math.sin(timeS * 2.6) * 0.5, Math.cos(timeS * 2.6) * 0.18];
    both(b, 'arm', -0.95, 0, 0.12);
    both(b, 'fore', -0.12);
    pose.jaw = 0.34;
    return pose;
  }
  if (!s.attack && s.state === 'recovery') {
    // Przejście fazy: ryk i bicie się w pierś.
    const beat = Math.sin(timeS * 15);
    b.spine = [-0.12, 0, 0];
    b.chest = [-0.22, beat * 0.1, 0];
    b.head = [-0.5, 0, 0];
    b.armL = [-0.75 - 0.25 * beat, 0, 0.5];
    b.armR = [-0.75 + 0.25 * beat, 0, -0.5];
    b.foreL = [-2.05 + 0.4 * beat, -0.7, 0];
    b.foreR = [-2.05 - 0.4 * beat, 0.7, 0];
    pose.jaw = 0.75;
    return pose;
  }
  const charging = kind === 'charge' && s.state === 'swing';
  if (s.speed > 0.4 || charging) {
    const w = clamp01(s.speed / 4) * (hit && !charging ? 0.3 : 1);
    const a = Math.sin(gait);
    const up = (v: number) => Math.max(0, v);
    b.legL = [-0.12 - a * 0.95 * w, 0, 0.04];
    b.legR = [-0.12 + a * 0.95 * w, 0, -0.04];
    b.shinL = [0.25 + up(Math.cos(gait)) * 1.35 * w, 0, 0];
    b.shinR = [0.25 + up(-Math.cos(gait)) * 1.35 * w, 0, 0];
    b.footL = [-0.1 + up(a) * 0.25, 0, 0];
    b.footR = [-0.1 + up(-a) * 0.25, 0, 0];
    b.spine = [0.18 * w, a * 0.1 * w, 0];
    b.chest = [0.3 * w, -a * 0.28 * w, 0];
    b.head = [-0.5 * w, a * 0.16 * w, 0];
    b.armL = [a * 1.05 * w - 0.2, 0, 0.18];
    b.armR = [-a * 1.05 * w - 0.2, 0, -0.18];
    both(b, 'fore', -0.95);
    pose.drop = 0.1 + Math.abs(Math.cos(gait)) * 0.1 * w;
    pose.jaw = 0.25;
    if (charging) {
      // Szarża: głowa schowana, przedramiona przed sobą jak taran.
      b.spine = [0.42, 0, 0];
      b.chest = [0.5, 0.3 - a * 0.12, 0];
      b.head = [-0.5, -0.3, 0];
      both(b, 'arm', -1.05 + a * 0.12, 0, 0.25);
      both(b, 'fore', -1.3, 0.5);
      pose.drop += 0.1;
      pose.jaw = 0.55;
    }
    if (kind === undefined || charging) return pose;
  }
  if (kind === 'swipe' && s.attack?.heavy) {
    // Młot oburącz znad głowy.
    if (hit) crouch(pose, 0.55);
    b.spine = [hit ? 0.4 : -0.18 * lead, 0, 0];
    b.chest = [hit ? 0.62 : 0.16 - 0.5 * lead, 0, 0];
    b.head = [hit ? -0.6 : -0.1, 0, 0];
    both(b, 'arm', hit ? -0.95 : -2.75 * lead, 0, hit ? -0.16 : 0.14);
    both(b, 'fore', hit ? -0.2 : -0.75 * lead - 0.3, 0.2);
    pose.jaw = 0.6;
  } else if (kind === 'swipe') {
    // Sierpowy prawą: skręt tułowia w zamach i przez całe ciało.
    b.spine = [0.16, hit ? 0.45 : -0.35 * lead, 0];
    b.chest = [0.25, hit ? 0.75 : -0.65 * lead, 0];
    b.head = [-0.25, hit ? -0.7 : 0.75 * lead, 0];
    b.armR = hit ? [-1.35, 0.75, -0.2] : [-0.5 * lead, 0, -1.25 * lead - 0.1];
    b.foreR = [hit ? -0.5 : -1.0 * lead - 0.3, 0, 0];
    b.armL = [hit ? 0.5 : -0.7 * lead, 0, 0.35];
    b.foreL = [-1.1, 0, 0];
    pose.jaw = 0.45;
  } else if (kind === 'charge') {
    // Rozbieg: pięść na ziemi, noga grzebie o posadzkę.
    const k = s.state === 'telegraph' ? lead : 0.4;
    crouch(pose, 0.75 * k);
    b.spine = [0.4 * k, 0, 0];
    b.chest = [0.16 + 0.5 * k, 0, 0];
    b.head = [-0.85 * k, 0, 0];
    b.armL = [-1.2 * k, 0, 0.2];
    b.foreL = [-0.15, 0, 0];
    b.armR = [0.75 * k, 0, -0.35];
    b.foreR = [-1.2 * k, 0, 0];
    b.legR = [0.35 * k + Math.sin(timeS * 13) * 0.22 * k, 0, -0.05];
    pose.jaw = 0.5;
  } else if (kind === 'leap' && s.state === 'swing') {
    both(b, 'leg', -1.15, 0.1, 0.25);
    both(b, 'shin', 1.45);
    both(b, 'arm', -2.5, 0, 0.35);
    both(b, 'fore', -0.7);
    b.chest = [0.2, 0, 0];
    pose.pitch = 0.25 * clamp01(s.airM ?? 0);
    pose.drop = 0;
    pose.jaw = 0.7;
  } else if (kind === 'leap') {
    crouch(pose, s.state === 'telegraph' ? lead : 1);
    b.spine = [0.35, 0, 0];
    b.chest = [0.6, 0, 0];
    b.head = [-0.75, 0, 0];
    both(b, 'arm', s.state === 'telegraph' ? 0.9 * lead : -0.95, 0, 0.3);
    both(b, 'fore', -0.2);
  } else if (kind === 'wave') {
    pose.jaw = 0.7;
    if (hit) {
      crouch(pose, 1);
      b.spine = [0.4, 0, 0];
      b.chest = [0.7, 0, 0];
      b.head = [-0.8, 0, 0];
      both(b, 'arm', -1.05, 0, 0.45);
      both(b, 'fore', -0.1);
    } else {
      const shiver = Math.sin(timeS * 38) * 0.03 * lead;
      b.chest = [0.16 - 0.45 * lead, shiver, 0];
      b.head = [-0.45 * lead, 0, 0];
      both(b, 'arm', -0.9 * lead, 0, 1.35 * lead + shiver);
      both(b, 'fore', -0.85 * lead);
    }
  } else if (kind === 'fan') {
    // Rzut lewą: kula rośnie w dłoni za głową.
    b.spine = [hit ? 0.3 : -0.1 * lead, hit ? -0.4 : 0.35 * lead, 0];
    b.chest = [hit ? 0.4 : -0.1 * lead, hit ? -0.55 : 0.55 * lead, 0];
    b.head = [-0.2, hit ? 0.6 : -0.7 * lead, 0];
    b.armL = hit ? [-1.5, 0, 0.05] : [-2.2 * lead, 0, 0.75 * lead];
    b.foreL = [hit ? -0.1 : -1.1 * lead - 0.3, 0, 0];
    b.armR = [hit ? 0.6 : -1.1 * lead, 0, -0.25];
    b.legL = [hit ? -0.1 : 0.3 * lead, 0, 0.05];
    b.legR = [hit ? 0.35 : -0.4 * lead, 0, -0.05];
    pose.jaw = 0.4;
  } else if (kind === 'summon') {
    const k = s.state === 'telegraph' ? lead : 0.6;
    b.spine = [-0.15 * k, 0, 0];
    b.chest = [0.16 - 0.5 * k, Math.sin(timeS * 30) * 0.02, 0];
    b.head = [-0.6 * k, 0, 0];
    both(b, 'arm', -0.25, 0, 0.1 + 0.75 * k);
    both(b, 'fore', -0.9 * k);
    pose.jaw = 0.85 * k;
  }
  return pose;
}
