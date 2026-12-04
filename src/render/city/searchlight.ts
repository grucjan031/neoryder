import {
  AdditiveBlending, BackSide, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, ShaderMaterial, SpotLight,
} from 'three';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { cityVertex, disposeCityGroup } from './resources';

type Definition = Extract<SetPieceDefinition, { kind: 'searchlight' }>;

export class Searchlight {
  readonly root = new Group();
  private readonly head = new Group();
  private readonly light = new SpotLight('#fff1d6', 390, 26, 0.145, 0.68, 1.65);

  constructor(private readonly def: Definition) {
    this.root.position.copy(def.position);
    this.root.add(this.head);
    this.head.rotation.order = 'YXZ';
    this.head.rotation.x = def.tiltRad;
    const barrel = new Mesh(new CylinderGeometry(0.23,0.31,0.72,16),
      new MeshStandardMaterial({ color: '#667488', roughness: 0.55 }));
    barrel.rotation.x = Math.PI / 2;
    const lens = new Mesh(new CylinderGeometry(0.216,0.216,0.04,20),
      new MeshBasicMaterial({ color:'#fff1d6' }));
    lens.position.z = 0.38;
    lens.rotation.x = Math.PI / 2;
    this.light.position.copy(lens.position);
    this.light.target.position.z = 2;
    const length = Math.min(20, Math.max(2, def.position.y / Math.sin(def.tiltRad)));
    const haze = new Mesh(new CylinderGeometry(0.2,0.2 + length*Math.tan(this.light.angle),length,40,1,true),
      new ShaderMaterial({
        vertexShader: cityVertex,
        fragmentShader: `
          varying vec2 vUv;
          void main() {
            float density = smoothstep(0.0, 0.45, vUv.y) * (0.014 + 0.066 * vUv.y);
            gl_FragColor = vec4(0.86, 0.81, 0.7, density);
            #include <colorspace_fragment>
          }`,
        side: BackSide, transparent:true, depthWrite:false, blending:AdditiveBlending,
      }));
    haze.rotation.x = -Math.PI / 2;
    haze.position.z = lens.position.z + length/2;
    haze.userData.noOutline = true;
    this.head.add(barrel,lens,haze,this.light,this.light.target);
    this.update(0);
  }

  update(timeS: number): void {
    this.head.rotation.y = this.def.yaw + this.def.sweepRad * Math.sin(timeS * Math.PI * 2 / this.def.periodS);
  }

  dispose(): void {
    this.light.dispose();
    disposeCityGroup(this.root);
  }
}
