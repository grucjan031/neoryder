import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import type { BladeView } from '../combat/melee/plasmaBlade';
import type { ExplosionRenderer } from './explosionRenderer';
import type { Tuning } from '../core/tuning';
import { getMaterial } from './materials';
import { fppGlowMaterial, markGlow } from './fppMaterials';
import { LightningRenderer } from './lightningRenderer';
import type { LightningArc } from './lightningRenderer';
import { SlashWaveFx } from './slashWaveFx';

/** Rzucone ostrze: biały rdzeń z cyjanową i szeroką addytywną poświatą. */
export class FlyingBlade {
  readonly root = new Group();
  private readonly thrown = new Mesh(
    new BoxGeometry(1, 1, 1),
    getMaterial('player'),
  );
  private readonly core = new MeshBasicMaterial({
    color: '#7ff5ff',
    toneMapped: false,
  });
  private readonly glows = [
    fppGlowMaterial('#00e5ff', 0.6),
    fppGlowMaterial('#4fdcff', 0.14),
  ];
  private readonly wave = new SlashWaveFx();
  private lightning?: LightningRenderer;
  private readonly arcs: LightningArc[] = [];
  private renderArc(view: BladeView, tuning: Tuning) {
    const arc = view.elementArc;
    if (!arc || !view.element) {
      if (this.lightning) this.lightning.root.visible = false;
      return false;
    }
    if (!this.lightning) {
      this.lightning = new LightningRenderer(tuning);
      this.root.add(this.lightning.root);
    }
    this.arcs[0] = arc;
    this.lightning.render(this.arcs);
    let visible = false;
    for (const part of this.lightning.root.children) {
      if (
        part.visible &&
        part instanceof Mesh &&
        part.material instanceof MeshBasicMaterial
      ) {
        part.material.color.set(
          part.name === 'lightning-core'
            ? view.element.core
            : view.element.glow,
        );
        visible = true;
      }
    }
    this.lightning.root.visible = visible;
    return visible;
  }
  private element?: BladeView['element'];

  constructor() {
    this.thrown.name = 'thrownBlade';
    this.root.visible = false;
    this.core.userData.bloom = true;
    // Biały-gorący rdzeń w środku, cyan i szeroka poświata addytywnie dookoła.
    this.thrown.material = this.core;
    const inner = new Mesh(this.thrown.geometry, this.glows[0]);
    inner.scale.set(2.4, 2.4, 1.03);
    const outer = new Mesh(this.thrown.geometry, this.glows[1]);
    outer.scale.set(5.5, 5.5, 1.08);
    for (const mesh of [inner, outer]) mesh.renderOrder = 2;
    this.thrown.add(inner, outer);
    this.root.add(this.thrown, this.wave.root);
    markGlow(this.root);
  }

  render(
    view: BladeView,
    alpha: number,
    tuning: Tuning,
    explosions?: ExplosionRenderer,
  ): void {
    // Barwimy wyłącznie powłokę i błysk zapłonu w puli istniejącego renderera.
    if (view.ignition && view.element && explosions) {
      const { x, y, z } = view.ignition;
      for (const part of explosions.root.children) {
        if (
          !part.visible ||
          part.position.x !== x ||
          part.position.y !== y ||
          part.position.z !== z ||
          !(part instanceof Mesh) ||
          !(part.material instanceof MeshBasicMaterial)
        )
          continue;
        if (part.name === 'explosion-shell')
          part.material.color.set(view.element.glow);
        if (part.name === 'explosion-core')
          part.material.color
            .set(view.element.core)
            .multiplyScalar(tuning.vfx.explosionFlashBrightness);
      }
    }

    if (this.element !== view.element) {
      this.element = view.element;
      this.core.color.set(view.element?.core ?? '#7ff5ff');
      this.glows[0]!.color.set(view.element?.glow ?? '#00e5ff');
      this.glows[1]!.color.set(view.element?.glow ?? '#4fdcff');
      this.wave.setColors(view.element?.glow, view.element?.core);
    }
    const flight = view.flight;
    this.root.visible =
      this.renderArc(view, tuning) || flight !== null || !!view.wave;
    this.thrown.visible = flight !== null;
    this.wave.render(view.wave, alpha, tuning);
    if (!flight) return;
    const { previous: a, position: b } = flight;
    this.thrown.position.set(
      a.x + (b.x - a.x) * alpha,
      a.y + (b.y - a.y) * alpha,
      a.z + (b.z - a.z) * alpha,
    );
    this.thrown.rotation.set(
      0,
      (flight.previousAgeS + (flight.ageS - flight.previousAgeS) * alpha) *
        tuning.melee.throwSpinRadS,
      0,
    );
    this.thrown.scale.set(
      tuning.melee.throwThicknessM,
      tuning.melee.throwThicknessM,
      tuning.melee.throwLengthM,
    );
  }

  dispose(): void {
    this.thrown.geometry.dispose();
    this.lightning?.dispose();
    this.wave.dispose();
    this.core.dispose();
    for (const glow of this.glows) glow.dispose();
    this.root.removeFromParent();
  }
}
