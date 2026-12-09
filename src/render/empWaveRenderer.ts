import {
  AdditiveBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { BufferGeometry } from 'three';
import type { EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { markGlow } from './fppMaterials';

const UP = new Vector3(0, 1, 0);

/**
 * Fala impulsu EMP pistoletu ER-7 (kosmetyka): półprzezroczysta czasza w ciepłej bieli
 * z cyanowym pierścieniem na froncie, rozchodząca się od wylotu w stożku zdarzenia
 * `gadget_emp_wave`. Zasięg i kąt z danych broni; przez ściany nie przechodzi (logika w
 * symulacji — tu tylko obraz). Zegar z `advance(dt)`.
 */
export class EmpWaveRenderer {
  readonly root = new Group();
  private readonly domeMaterial: MeshBasicMaterial;
  private readonly ringMaterial: MeshBasicMaterial;
  private readonly ring: Mesh<TorusGeometry, MeshBasicMaterial>;
  private dome: Mesh<BufferGeometry, MeshBasicMaterial> | null = null;
  private readonly off: () => void;
  private radiusM = 1;
  private halfAngle = 0;
  private life = 0;

  constructor(bus: EventBus) {
    const cfg = tuning.gadgets.empWave;
    const material = (color: string): MeshBasicMaterial => {
      const m = new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        side: DoubleSide,
        fog: false,
      });
      m.userData.bloom = true;
      return m;
    };
    this.domeMaterial = material(cfg.domeColor);
    this.ringMaterial = material(cfg.ringColor);
    this.ring = new Mesh(
      new TorusGeometry(1, cfg.ringThicknessM / 9, 8, cfg.sphereSegments),
      this.ringMaterial,
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.renderOrder = 6;
    this.root.add(this.ring);
    this.root.visible = false;
    markGlow(this.root);
    this.off = bus.on(
      'gadget_emp_wave',
      ({ origin, dir, radiusM, coneDeg }) => {
        this.root.position.set(origin.x, origin.y, origin.z);
        this.root.quaternion.copy(
          new Quaternion().setFromUnitVectors(
            UP,
            new Vector3(dir.x, dir.y, dir.z).normalize(),
          ),
        );
        this.radiusM = radiusM;
        this.halfAngle = (Math.min(360, coneDeg) * Math.PI) / 360;
        this.setDome();
        this.life = cfg.lifeS;
        this.root.visible = true;
        this.apply(0);
      },
    );
  }

  get visible(): boolean {
    return this.root.visible;
  }

  private setDome(): void {
    if (this.dome) {
      this.root.remove(this.dome);
      this.dome.geometry.dispose();
    }
    const segments = Math.max(
      8,
      Math.floor(tuning.gadgets.empWave.sphereSegments),
    );
    const geometry = new SphereGeometry(
      1,
      segments,
      Math.max(4, segments >> 1),
      0,
      Math.PI * 2,
      0,
      this.halfAngle,
    );
    this.dome = new Mesh(geometry, this.domeMaterial);
    this.dome.renderOrder = 5;
    this.root.add(this.dome);
  }

  private apply(progress: number): void {
    const cfg = tuning.gadgets.empWave;
    const eased = 1 - (1 - progress) ** 3;
    const s =
      this.radiusM *
      (cfg.startRadiusScale + (1 - cfg.startRadiusScale) * eased);
    this.dome?.scale.setScalar(s);
    this.ring.position.y = Math.cos(this.halfAngle) * s;
    this.ring.scale.setScalar(Math.max(0.001, Math.sin(this.halfAngle) * s));
    const fade = (1 - progress) ** 1.3;
    this.domeMaterial.opacity = cfg.domeOpacity * fade;
    this.ringMaterial.opacity = cfg.ringOpacity * fade;
  }

  advance(dt: number): void {
    if (!this.root.visible || !Number.isFinite(dt) || dt <= 0) return;
    const cfg = tuning.gadgets.empWave;
    this.life = Math.max(0, this.life - dt);
    this.apply(1 - this.life / cfg.lifeS);
    if (this.life <= 0) this.root.visible = false;
  }

  dispose(): void {
    this.off();
    this.dome?.geometry.dispose();
    this.ring.geometry.dispose();
    this.domeMaterial.dispose();
    this.ringMaterial.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
