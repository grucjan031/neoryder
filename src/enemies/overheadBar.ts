import { CanvasTexture, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Tuning } from '../core/tuning';
import type { Enemy } from './types';

export type OverheadBarTuning = Tuning['enemies']['overheadBar'];

export interface OverheadBarOptions {
  health(): { current: number; max: number; dead: boolean } | undefined;
  level: number;
  tuning: OverheadBarTuning;
}

import { trait } from './traits/traitSchema';
export function traitLabel(ids: readonly string[] = []) {
  return ids
    .map((id) => {
      const t = trait(id);
      return t.glyph + ' ' + t.name.toUpperCase();
    })
    .join('  ·  ');
}
const W = 256;
const H = 64;
/** Wysokość podpisu cechy nad paskiem. */
const LABEL_H = 34;
const BAR_X = 66;
const BAR_W = W - BAR_X - 10;
const BAR_Y = 25;
const BAR_H = 15;
const SKEW = 6;
const ENEMY = '#ff3a30';

/** Równoległobok paska (ścięte końce w stylu wizjera). */
function barPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + SKEW, BAR_Y);
  ctx.lineTo(x + width, BAR_Y);
  ctx.lineTo(x + width - SKEW, BAR_Y + BAR_H);
  ctx.lineTo(x, BAR_Y + BAR_H);
  ctx.closePath();
}

function draw(
  ctx: CanvasRenderingContext2D,
  level: number,
  fill: number,
  ghost: number,
  flash: number,
  label: string,
): void {
  ctx.clearRect(0, 0, W, label ? H + LABEL_H : H);
  if (label) {
    // Nazwa cechy nad paskiem: pod nim zasłaniałyby ją głowa i broń wroga.
    ctx.fillStyle = 'rgba(6,9,15,0.94)';
    ctx.fillRect(0, 0, W, LABEL_H);
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff1e4';
    ctx.fillText(label, W / 2, LABEL_H / 2 + 1, W - 6);
    ctx.translate(0, LABEL_H);
  }
  // Romb z poziomem.
  const cx = 32;
  const cy = 32;
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 11, 18, 0.9)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = ENEMY;
  ctx.stroke();
  if (label) {
    ctx.beginPath();
    ctx.moveTo(cx, 10);
    ctx.lineTo(54, cy);
    ctx.lineTo(cx, 54);
    ctx.lineTo(10, cy);
    ctx.closePath();
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff9a8a';
  ctx.font = '700 11px "Chakra Petch", sans-serif';
  ctx.fillText('LV', cx, cy - 11);
  ctx.fillStyle = '#fff1e4';
  const digits = String(level);
  ctx.font = `700 ${digits.length > 2 ? 17 : 22}px "Chakra Petch", sans-serif`;
  ctx.fillText(digits, cx, cy + 6);
  // Łącznik rombu z paskiem.
  ctx.fillStyle = ENEMY;
  ctx.fillRect(cx + r - 2, cy - 1, BAR_X - (cx + r) + 4, 2);
  // Tło, duch utraconego zdrowia, wypełnienie.
  barPath(ctx, BAR_X, BAR_W);
  ctx.fillStyle = 'rgba(6, 9, 15, 0.88)';
  ctx.fill();
  if (ghost > fill) {
    barPath(ctx, BAR_X, BAR_W * ghost);
    ctx.fillStyle = 'rgba(255, 228, 200, 0.85)';
    ctx.fill();
  }
  if (fill > 0) {
    barPath(ctx, BAR_X, Math.max(SKEW + 2, BAR_W * fill));
    const gradient = ctx.createLinearGradient(0, BAR_Y, 0, BAR_Y + BAR_H);
    gradient.addColorStop(0, flash > 0 ? '#ffd9cc' : '#ff6a4a');
    gradient.addColorStop(1, flash > 0 ? '#ff7a66' : '#c8161a');
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  // Podziałki co 25%.
  ctx.fillStyle = 'rgba(6, 9, 15, 0.75)';
  for (let i = 1; i < 4; i++)
    ctx.fillRect(BAR_X + (BAR_W * i) / 4 - 1, BAR_Y + 2, 2, BAR_H - 4);
  barPath(ctx, BAR_X, BAR_W);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 70, 58, 0.7)';
  ctx.stroke();
  // Cienka kreska pod paskiem (akcent wizjera).
  ctx.fillStyle = 'rgba(255, 58, 48, 0.55)';
  ctx.fillRect(BAR_X + SKEW, BAR_Y + BAR_H + 4, BAR_W * 0.38, 2);
  if (label) ctx.translate(0, -LABEL_H);
}

/**
 * Billboard nad wrogiem: poziom w rombie i pasek zdrowia z „duchem” straconego zdrowia.
 * Widoczny blisko gracza albo po zranieniu; zanika z odległością, znika po śmierci.
 * Czysto renderowy: czyta zdrowie z `DamageSystem` przez `options.health`.
 */
export function overheadBar(
  enemy: Enemy,
  root: Object3D,
  height: number,
  options: OverheadBarOptions,
) {
  const t = options.tuning;
  const canvas = document.createElement('canvas');
  const label = traitLabel(enemy.traits),
    scale = label ? 2 : 1,
    h = label ? H + LABEL_H : H;
  canvas.width = W * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  if (label) ctx?.scale(scale, scale);
  const texture = new CanvasTexture(canvas);
  const material = new SpriteMaterial({
    map: texture,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new Sprite(material);
  sprite.name = 'enemyOverheadBar';
  sprite.userData.noOutline = true;
  sprite.renderOrder = 10;
  sprite.position.y = height;
  const width = label
    ? t.widthM * (enemy.traits?.length === 2 ? 4 : 2.6)
    : t.widthM;
  sprite.scale.set(width, (width * h) / W, 1);
  // Większy pasek rośnie w górę; dolna krawędź zostaje tam, gdzie u zwykłego wroga.
  if (label) sprite.position.y += (width * h - t.widthM * H) / (2 * W);
  sprite.visible = false;
  root.add(sprite);

  const world = new Vector3();
  let damaged = false;
  sprite.onBeforeRender = (_renderer, _scene, camera) => {
    sprite.getWorldPosition(world);
    const distance = world.distanceTo(camera.position);
    const range = damaged || label ? t.fadeRangeM : t.showRangeM;
    const fade = Math.max(0, Math.min(1, (range + 4 - distance) / 4));
    material.opacity = fade;
  };

  let fill = 1;
  let ghost = 1;
  let holdS = 0;
  let flashS = 0;
  let key = '';
  return {
    render(frameDt: number) {
      const health = options.health();
      const alive = enemy.current.state !== 'dead' && !!health && !health.dead;
      const ratio =
        health && health.max > 0
          ? Math.max(0, Math.min(1, health.current / health.max))
          : 0;
      if (ratio < fill - 1e-4) {
        holdS = t.ghostHoldS;
        flashS = t.flashS;
      }
      fill = ratio;
      damaged ||= ratio < 1;
      const dt = Math.max(0, frameDt);
      if (holdS > 0) holdS = Math.max(0, holdS - dt);
      else ghost = Math.max(fill, ghost - t.ghostRatePerS * dt);
      if (ghost < fill) ghost = fill;
      flashS = Math.max(0, flashS - dt);
      const unaware =
        !damaged &&
        enemy.perception !== undefined &&
        enemy.perception.state !== 'alerted';
      // Ukryty Cień nie zdradza się paskiem zdrowia.
      sprite.visible = alive && !unaware && !enemy.current.cloak?.hidden;
      if (!sprite.visible || !ctx) return;
      const next = `${options.level}|${Math.round(fill * 300)}|${Math.round(ghost * 300)}|${flashS > 0 ? 1 : 0}`;
      if (next === key) return;
      key = next;
      draw(ctx, options.level, fill, ghost, flashS, label);
      texture.needsUpdate = true;
    },
    dispose() {
      sprite.removeFromParent();
      texture.dispose();
      material.dispose();
    },
  };
}
