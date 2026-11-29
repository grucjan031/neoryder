import {
  Group,
  Mesh,
  BoxGeometry,
  MeshBasicMaterial,
  CanvasTexture,
  PlaneGeometry,
  TorusGeometry,
  OctahedronGeometry,
} from 'three';
import type { Vec3 } from '../core/math';

export class UplinkView {
  readonly root = new Group();
  private readonly lamp = new MeshBasicMaterial({
    color: 0x6dff4a,
    toneMapped: false,
  });
  private plaque?: CanvasTexture;
  constructor(p: Vec3, letter: string, console: Vec3) {
    this.root.position.set(p.x, p.y, p.z);
    for (const [w, h, d, y, mat] of [
      [1.35, 1.8, 0.88, 0.9, new MeshBasicMaterial({ color: 0x46545b })],
      [0.14, 2.2, 0.14, 2.9, new MeshBasicMaterial({ color: 0x80949c })],
    ] as const) {
      const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
      mesh.position.y = y;
      this.root.add(mesh);
    }
    const beacon = new Mesh(new OctahedronGeometry(0.67), this.lamp);
    beacon.position.y = 4.1;
    const ring = new Mesh(new TorusGeometry(1.1, 0.055, 6, 32), this.lamp);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    this.root.add(beacon, ring);
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#192629';
        ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#fff0bc';
        ctx.font = 'bold 108px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(letter, 64, 104);
        this.plaque = new CanvasTexture(canvas);
        const plate = new Mesh(
          new PlaneGeometry(0.84, 0.84),
          new MeshBasicMaterial({ map: this.plaque }),
        );
        const dx = console.x - p.x,
          dz = console.z - p.z;
        const side = Math.abs(dx) > Math.abs(dz);
        plate.rotation.y = side
          ? (Math.sign(dx) * Math.PI) / 2
          : dz < 0
            ? Math.PI
            : 0;
        plate.position.set(
          side ? Math.sign(dx) * 0.68 : 0,
          1.22,
          side ? 0 : Math.sign(dz) * 0.45,
        );
        this.root.add(plate);
      }
    }
  }
  update(fraction: number) {
    this.lamp.color.setHex(
      fraction === 0 ? 0xff2929 : fraction < 0.5 ? 0xffb549 : 0x6dff4a,
    );
  }
  dispose() {
    for (const mesh of this.root.children)
      if (mesh instanceof Mesh) {
        mesh.geometry.dispose();
        if (mesh.material !== this.lamp) mesh.material.dispose();
      }
    this.lamp.dispose();
    this.plaque?.dispose();
    this.root.removeFromParent();
  }
}

export function terminalMessage(position: Vec3, text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = '#10191e';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff1cf';
  context.font = 'bold 54px sans-serif';
  context.textAlign = 'center';
  context.fillText(text, 384, 92);
  const map = new CanvasTexture(canvas);
  const mesh = new Mesh(
    new PlaneGeometry(1.95, 0.41),
    new MeshBasicMaterial({ map }),
  );
  mesh.position.set(position.x, position.y, position.z);
  mesh.rotation.y = -Math.PI / 2;
  return {
    mesh,
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      map.dispose();
    },
  };
}
