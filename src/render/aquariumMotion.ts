import type {
  AquariumDefinition,
  AquariumShoal,
} from '../world/aquariumSchema';

/** Osobny hasz kosmetyczny; nigdy nie odczytuje ani nie przesuwa Rng runu. */
export function aquariumNoise(seed: number, index: number): number {
  let n = Math.imul(seed ^ (index + 1), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function shoalSlot(tank: AquariumDefinition, shoal: AquariumShoal): number {
  const direct = tank.shoals.indexOf(shoal);
  if (direct >= 0) return direct;
  const matched = tank.shoals.findIndex(
    (s) =>
      s.species === shoal.species &&
      s.color === shoal.color &&
      s.count === shoal.count &&
      s.center.z === shoal.center.z,
  );
  return matched >= 0 ? matched : 0;
}

/** Płynny zamknięty tor; analityczne ograniczenia obejmują całą obwiednię modelu. */
export function aquariumPose(
  tank: AquariumDefinition,
  shoal: AquariumShoal,
  index: number,
  timeS: number,
) {
  const slot = shoalSlot(tank, shoal);
  const phase = aquariumNoise(tank.seed + slot * 37, index) * Math.PI * 2;
  const group = aquariumNoise(tank.seed, slot + 700) * Math.PI * 2;

  if (shoal.species === 'school') {
    // Spójna wstęga Lissajous: całe stado faluje jak jeden organizm i okresowo zmienia kierunek.
    const stream = ((index + 0.5) / Math.max(1, shoal.count)) * 2 - 1;
    const jitter = (aquariumNoise(tank.seed + slot * 19, index + 1000) - 0.5) * 0.16;
    const lag = (stream + jitter) * shoal.schoolSpread * 1.85;
    const tau = timeS * shoal.speed + group - lag;
    const radialX = aquariumNoise(tank.seed + slot * 23, index + 1100) * 2 - 1;
    const radialY = aquariumNoise(tank.seed + slot * 29, index + 1200) * 2 - 1;
    const radialZ = aquariumNoise(tank.seed + slot * 31, index + 1300) * 2 - 1;
    const breathe = 0.78 + 0.22 * Math.sin(tau * 1.5 + phase * 0.25);

    const cx = 0.78 * Math.sin(tau * 2 + 0.45);
    const cy = 0.68 * Math.sin(tau * 3 + 0.3);
    const cz = 0.82 * Math.sin(tau);
    const ox = 0.2 * radialX * breathe;
    const oy = 0.28 * radialY * breathe;
    const oz = 0.16 * radialZ * breathe;
    return {
      x: tank.position.x + shoal.center.x + shoal.range.x * (cx + ox),
      y: tank.position.y + shoal.center.y + shoal.range.y * (cy + oy),
      z: tank.position.z + shoal.center.z + shoal.range.z * (cz + oz),
      dx: shoal.range.x * 1.56 * Math.cos(tau * 2 + 0.45),
      dy: shoal.range.y * 2.04 * Math.cos(tau * 3 + 0.3),
      dz: shoal.range.z * 0.82 * Math.cos(tau),
      bank: -0.26 * Math.sin(tau * 2 + 0.45),
      phase,
    };
  }

  const angle = timeS * shoal.speed + group + phase * shoal.schoolSpread;
  const spread =
    shoal.count === 1
      ? 1
      : 0.68 + 0.32 * aquariumNoise(tank.seed + slot * 41, index + 900);
  const x = Math.sin(angle);
  const z = Math.cos(angle);
  const y = Math.sin(angle * 2 + phase * 0.5) * spread;
  return {
    x: tank.position.x + shoal.center.x + shoal.range.x * x * spread,
    y: tank.position.y + shoal.center.y + shoal.range.y * y,
    z: tank.position.z + shoal.center.z + shoal.range.z * z * spread,
    dx: shoal.range.x * Math.cos(angle) * spread,
    dy: shoal.range.y * 2 * Math.cos(angle * 2 + phase * 0.5) * spread,
    dz: -shoal.range.z * Math.sin(angle) * spread,
    bank: shoal.species === 'ray' ? -0.22 * Math.sin(angle) : -0.1 * Math.sin(angle),
    phase,
  };
}
