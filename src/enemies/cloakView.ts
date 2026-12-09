import { CircleGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Material, Object3D } from 'three';
import { tuning } from '../core/tuning';
import type { Enemy } from './types';

interface Entry {
  original: Material | Material[];
  clones: Material[];
  outline: unknown;
}

/** Kółko-plama cienia: czarny środek, miękki brzeg (promień 1 w układzie siatki). */
function blobMaterial(opacity: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { opacity: { value: opacity } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float opacity; varying vec2 vUv;
void main(){ float r = length(vUv); gl_FragColor = vec4(0.0, 0.0, 0.0, opacity * (1.0 - smoothstep(0.35, 1.0, r))); }`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

/**
 * Ukrycie wrogów (B-Z17), czysto renderowe: przezroczystość modelu (Cień, Mignięcie, kopie
 * Iluzjonisty), migotanie i drżenie obrazu przy zakłóceniu oraz plama cienia pod prawdziwym
 * Iluzjonistą (kopie jej nie mają). Czyta `enemy.current/previous.cloak`; materiały klonuje tylko
 * wtedy, gdy model nie jest w pełni widoczny, i przywraca oryginały po powrocie do pełnej widoczności.
 */
export class CloakView {
  private readonly entries = new Map<Mesh, Entry>();
  private readonly blob?: Mesh;
  private readonly blobGeometry?: CircleGeometry;
  private readonly blobMaterial?: ShaderMaterial;
  private ageS = 0;

  constructor(
    private readonly enemy: Enemy,
    private readonly root: Object3D,
    shadow: boolean,
  ) {
    if (shadow) {
      const k = tuning.enemies.concealment;
      this.blobGeometry = new CircleGeometry(1, 28);
      this.blobMaterial = blobMaterial(k.blobOpacity);
      this.blob = new Mesh(this.blobGeometry, this.blobMaterial);
      this.blob.name = 'illusionistShadow';
      this.blob.rotation.x = -Math.PI / 2;
      this.blob.position.y = 0.025;
      this.blob.scale.setScalar(k.blobRadiusM);
      this.blob.userData.noOutline = true;
      this.blob.renderOrder = 1;
      this.blob.frustumCulled = false;
      root.add(this.blob);
    }
  }

  render(alpha: number, frameDt: number): void {
    const { previous: a, current: b } = this.enemy;
    const alive = b.state !== 'dead' && !this.enemy.removed;
    if (this.blob) this.blob.visible = alive;
    this.ageS += Math.max(0, frameDt);
    const c = b.cloak;
    if (!c) {
      this.restore();
      return;
    }
    const t = Math.max(0, Math.min(1, alpha));
    const from = a.cloak?.alpha ?? c.alpha;
    let opacity = from + (c.alpha - from) * t;
    const k = tuning.enemies.concealment;
    // Ukryty Cień delikatnie migocze na krawędziach widoczności.
    if (opacity < 0.5 && opacity > 0)
      opacity *=
        1 + k.flickerDepth * Math.sin(this.ageS * k.flickerHz * 6.2832);
    if (c.glitch > 0) {
      const phase = Math.sin(this.ageS * k.glitchHz * 6.2832);
      opacity *= phase > -0.35 ? 1 : 1 - 0.75 * c.glitch;
      // Drżenie poziome (korzeń jest ustawiany od nowa w każdej klatce przez widok wroga).
      this.root.position.x += Math.sin(this.ageS * 97) * 0.07 * c.glitch;
      this.root.position.z += Math.cos(this.ageS * 83) * 0.05 * c.glitch;
    }
    opacity = Math.max(0, Math.min(1, opacity));
    if (opacity >= 0.995 && c.glitch <= 0) {
      this.restore();
      return;
    }
    this.apply(opacity);
  }

  private apply(opacity: number): void {
    this.root.traverse((node) => {
      if (!(node instanceof Mesh) || node === this.blob) return;
      let entry = this.entries.get(node);
      if (!entry) {
        if (node.userData.noOutline === true || node.name === 'executeMarker')
          return;
        const original = node.material as Material | Material[];
        const clones = (Array.isArray(original) ? original : [original]).map(
          (material) => {
            const clone = material.clone();
            clone.onBeforeCompile = material.onBeforeCompile;
            clone.customProgramCacheKey = material.customProgramCacheKey;
            clone.transparent = true;
            clone.depthWrite = false;
            return clone;
          },
        );
        entry = { original, clones, outline: node.userData.noOutline };
        this.entries.set(node, entry);
        node.material = Array.isArray(original) ? clones : clones[0]!;
      }
      // Bez konturu tuszu: przezroczysty wróg nie rysuje obrysu sylwetki.
      node.userData.noOutline = true;
      for (const material of entry.clones) material.opacity = opacity;
    });
  }

  private restore(): void {
    for (const [mesh, entry] of this.entries) {
      mesh.material = entry.original;
      if (entry.outline === undefined) delete mesh.userData.noOutline;
      else mesh.userData.noOutline = entry.outline;
      for (const material of entry.clones) material.dispose();
    }
    this.entries.clear();
  }

  dispose(): void {
    this.restore();
    this.blob?.removeFromParent();
    this.blobGeometry?.dispose();
    this.blobMaterial?.dispose();
  }
}
