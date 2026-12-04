import { Color, Group } from 'three';
import type { Camera } from 'three';
import type { Rng } from '../core/rng';
import { tuning } from '../core/tuning';
import { CityParticleBatch } from '../render/city/particles';
import { getQuality } from '../render/quality';
import type { AmbientFxDef } from '../world/dressingSchema';

type LayerKind = keyof typeof tuning.city.ambientFire;

/** Warstwy współdzielą pule między wszystkimi źródłami w oprawie sceny. */
export class AmbientFire {
  private readonly layers: {
    kind: LayerKind;
    batch: CityParticleBatch;
    emitters: { def: AmbientFxDef; credit: number; rng: Rng }[];
  }[] = [];
  private readonly color = new Color();

  constructor(parent: Group, defs: readonly AmbientFxDef[], rng: Rng) {
    for (const kind of ['smoke', 'flame', 'ember'] as const) {
      const emitters = defs
        .filter((def) => kind === 'smoke' || def.kind === 'fire')
        .map((def, index) => {
          const stream = rng.fork(`${kind}:${index}`);
          return { def, credit: stream.next(), rng: stream };
        });
      if (!emitters.length) continue;
      const t = tuning.city.ambientFire[kind];
      const batch = new CityParticleBatch(
        t.max,
        kind === 'ember' ? 'spark' : kind,
        t.opacity,
      );
      batch.mesh.name = `ambient-fire:${kind}`;
      batch.mesh.userData.noOutline = true;
      const material = batch.mesh.material;
      if (!Array.isArray(material)) material.userData.bloom = false;
      parent.add(batch.mesh);
      this.layers.push({ kind, batch, emitters });
    }
  }

  update(dt: number, camera: Camera): void {
    const config = tuning.city.ambientFire;
    const density = getQuality().particleDensity;
    for (const { kind, batch, emitters } of this.layers) {
      const t = config[kind];
      batch.setOpacity(t.opacity);
      batch.pool.step(dt);
      if (dt > 0) {
        const color = this.color.set(t.color).getHex();
        const coreColor = this.color.set(config.flame.coreColor).getHex();
        const limit = Math.ceil(batch.pool.capacity / emitters.length);
        for (const emitter of emitters) {
          const { def, rng } = emitter;
          const rate =
            density *
            (def.rate === undefined
              ? t.rate
              : def.kind === 'smoke' || kind === 'flame'
                ? def.rate
                : def.rate * (t.rate / Math.max(1, config.flame.rate)));
          if (!(rate > 0)) continue;
          const credit = Math.min(emitter.credit + dt * rate, limit);
          const count = Math.floor(credit);
          emitter.credit = credit - count;
          const scale = def.scale ?? 1;
          for (let i = 0; i < count; i++) {
            if (batch.pool.count === batch.pool.capacity) break;
            const life = t.lifeS * rng.float(0.7, 1.3);
            // Rozłóż narodziny w obrębie kroku, także gdy render dostaje kilka kroków symulacji naraz.
            const age = (credit - i - 1) / rate;
            if (age >= life) continue;
            const p = batch.pool.spawn(life);
            const angle = rng.float(0, Math.PI * 2);
            const radius = Math.sqrt(rng.next()) * t.spreadM * scale;
            p.x = def.position.x + Math.cos(angle) * radius;
            p.y = def.position.y + t.offsetY * scale;
            p.z = def.position.z + Math.sin(angle) * radius;
            p.vx = rng.float(-1, 1) * t.driftMS * scale;
            p.vy = rng.float(0.75, 1.25) * t.riseMS * scale;
            p.vz = rng.float(-1, 1) * t.driftMS * scale;
            p.size = rng.float(0.7, 1.25) * t.sizeM * scale;
            p.color = color;
            // Jaśniejszy, mniejszy rdzeń płomienia przy podstawie (ta sama pula, bez dodatkowych wywołań).
            if (kind === 'flame' && rng.next() < config.flame.coreShare) {
              p.color = coreColor;
              p.size *= 0.75;
              p.x = def.position.x + (p.x - def.position.x) * 0.4;
              p.z = def.position.z + (p.z - def.position.z) * 0.4;
            }
            p.age = age;
            p.x += p.vx * age;
            p.y += p.vy * age;
            p.z += p.vz * age;
          }
        }
      }
      // Przerzedź emisję, aby wygaśnięcie cząstki nie zmieniało widoczności sąsiadów z puli.
      batch.render(
        camera,
        t.growth,
        t.nearFade,
        t.minAngle,
        Number(density > 0),
      );
    }
  }

  clear(): void {
    for (const { batch } of this.layers) batch.pool.clear();
  }
}
