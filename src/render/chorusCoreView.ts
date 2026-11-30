import {
  CanvasTexture,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  CurvePath,
  LineCurve3,
  BackSide,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';

import { palette } from './palette';

export class ChorusCoreView {
  private readonly root = new Group();
  private readonly head = new Group();
  private readonly rings: Mesh[] = [];
  private readonly red = new MeshBasicMaterial({ color: palette.enemy });
  private readonly arc = new MeshBasicMaterial({ color: palette.magenta });
  private readonly roof = new MeshBasicMaterial({
    color: '#171e29',
    side: BackSide,
  });
  private lastPhase = 0;
  private openedAt = 0;
  private readonly steel = new MeshBasicMaterial({ color: '#29313c' });
  private readonly green = new MeshBasicMaterial({ color: '#6dff4a' });
  private readonly cage = new MeshBasicMaterial({
    color: palette.enemy,
    wireframe: true,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  });
  private readonly shield: Mesh;
  private readonly sparks = new Group();
  private readonly monitors = new Group();
  private screen?: MeshBasicMaterial;
  private readonly clouds = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;void main(){float f=.5+.5*sin(p.x*.12+cos(p.y*.19))*cos(p.y*.1+sin(p.x*.07));gl_FragColor=vec4(mix(vec3(.045,.062,.09),vec3(.14,.17,.21),f),.72);}`,
  });
  private readonly lights: PointLight[] = [];
  private readonly geometries = new Set<BufferGeometry>();
  constructor(
    parent: Group,
    position: Vec3,
    screen?: { position: Vec3; text: string },
    secondMonitor?: Vec3,
  ) {
    this.root.position.set(position.x, 0, position.z);
    this.head.position.y = position.y;
    this.root.add(this.head);
    parent.add(this.root);
    const mesh = (
      geometry: BufferGeometry,
      material: MeshBasicMaterial,
      group = this.head,
    ) => {
      this.geometries.add(geometry);
      const m = new Mesh(geometry, material);
      group.add(m);
      return m;
    };
    mesh(new SphereGeometry(0.9, 20, 14), this.red);
    for (const [i, r] of [3, 2.25, 1.5].entries()) {
      const ring = mesh(new TorusGeometry(r, 0.1, 6, 64), this.red);
      ring.rotation.x = 0.45 + i * 0.37;
      this.rings.push(ring);
      const path = new CurvePath<Vector3>();
      let previous = new Vector3(r, 0, 0);
      for (let j = 1; j <= 10; j++) {
        const a = j * 0.15,
          radius = r + (j % 2 ? 0.18 : -0.12);
        const next = new Vector3(
          radius * Math.cos(a),
          radius * Math.sin(a),
          j % 2 ? 0.16 : -0.12,
        );
        path.add(new LineCurve3(previous, next));
        previous = next;
      }
      const spark = mesh(
        new TubeGeometry(path, 20, 0.07, 4, false),
        this.arc,
        this.sparks,
      );
      spark.rotation.copy(ring.rotation);
      spark.rotation.z = i * 2;
    }
    const cloudGeometry = new PlaneGeometry(200, 160);
    this.geometries.add(cloudGeometry);
    const clouds = new Mesh(cloudGeometry, this.clouds);
    clouds.rotation.x = -Math.PI / 2;
    clouds.position.set(-65, -9, 0);
    this.root.add(clouds);
    this.root.add(this.monitors);
    if (screen && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#10191e';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.font = 'italic 40px sans-serif';
        ctx.fillStyle = '#fff1d6';
        let row = '',
          y = 65;
        for (const word of screen.text.split(' ')) {
          const next = (row + ' ' + word).trim();
          if (row && ctx.measureText(next).width > 960) {
            ctx.fillText(row, 32, y);
            row = word;
            y += 55;
          } else row = next;
        }
        ctx.fillText(row, 32, y);
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        this.screen = new MeshBasicMaterial({ map: texture });
        const geometry = new PlaneGeometry(5.6, 1.4);
        this.geometries.add(geometry);
        for (const p of [
          screen.position,
          ...(secondMonitor ? [secondMonitor] : []),
        ]) {
          const monitor = new Mesh(geometry, this.screen);
          monitor.position.copy(p);
          this.monitors.add(monitor);
        }
      }
    }
    this.head.add(this.sparks);
    this.shield = mesh(new SphereGeometry(3.5, 18, 12), this.cage);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const end = new Vector3(6 * Math.cos(angle), 13, 6 * Math.sin(angle));
      const start = new Vector3(
        2 * Math.cos(angle),
        position.y + 1,
        2 * Math.sin(angle),
      );
      const delta = end.clone().sub(start);
      const cable = mesh(
        new CylinderGeometry(0.16, 0.16, delta.length(), 8),
        this.steel,
        this.root,
      );
      cable.position.copy(start).lerp(end, 0.5);
      cable.quaternion.setFromUnitVectors(
        new Vector3(0, 1, 0),
        delta.normalize(),
      );
    }
    const pad = mesh(
      new CylinderGeometry(2, 2, 0.14, 40),
      this.steel,
      this.root,
    );
    pad.position.y = 0.05;
    const link = mesh(
      new TorusGeometry(3.95, 0.045, 5, 64),
      this.green,
      this.root,
    );
    link.rotation.x = Math.PI / 2;
    link.position.y = 0.04;
    const dome = mesh(
      new SphereGeometry(15, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      this.roof,
      this.root,
    );
    dome.scale.y = 0.33;
    dome.position.y = 10;
    for (const x of [-6, 6]) {
      const light = new PointLight('#fff1d6', 1, 21);
      light.position.set(x, 5, 0);
      this.root.add(light);
      this.lights.push(light);
    }
  }
  update(
    phase: number,
    time: number,
    beat: number,
    height: number,
    screenActive: boolean,
    flashes = true,
  ) {
    if (phase === 3 && this.lastPhase !== phase) this.openedAt = time;
    this.lastPhase = phase;
    this.monitors.visible = screenActive;
    this.head.visible = phase !== 4;
    this.head.position.y = height;
    this.shield.visible = phase < 3;
    this.sparks.visible = phase === 3;
    this.red.color
      .set(phase === 3 ? '#686674' : palette.enemy)
      .multiplyScalar(phase <= 2 ? 1 + 0.65 * Math.cos(beat * Math.PI * 2) : 1);
    this.rings.forEach((ring, i) => {
      ring.rotation.y =
        time * tuning.missions.cisza.rotationRadS * (i % 2 ? -1 : 1);
    });
    this.sparks.rotation.y = time;
    const flash = flashes
      ? Math.max(0, 1 - (time - this.openedAt) / tuning.missions.cisza.flashS)
      : 0;
    this.arc.color
      .set(palette.magenta)
      .multiplyScalar(
        1 + flash * 3 + (flashes ? 0.6 * Math.sin(time * 11) : 0),
      );
    for (const light of this.lights) {
      light.distance = phase === 4 ? tuning.missions.cisza.serviceRangeM : 21;
      light.color.copy(phase === 2 ? this.red.color : serviceWhite);
      light.intensity =
        phase === 2
          ? tuning.missions.cisza.redIntensity
          : tuning.missions.cisza.serviceIntensity;
    }
  }
  dispose() {
    this.screen?.map?.dispose();
    this.screen?.dispose();
    this.clouds.dispose();
    this.roof.dispose();
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of [this.red, this.arc, this.steel, this.green, this.cage])
      m.dispose();
    for (const l of this.lights) l.dispose();
  }
}
const serviceWhite = new Color('#fff1d6');
