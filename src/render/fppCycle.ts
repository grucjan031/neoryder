import {
  MathUtils,
  Mesh,
  Group,
  type BoxGeometry,
  type Material,
  type Object3D,
} from 'three';
import { tuning, type Tuning } from '../core/tuning';
import { fppMaterial } from './fppMaterials';
import { equipData } from './fppEquip';

/** Modele ze scalonym korpusem: prowadnica na lewej ściance komory.
 * Pozycje w mm z pomiaru GLB. Geometria i materiały należą do widoku. */
export function mountBolt(
  model: Object3D,
  name: string,
  box: BoxGeometry,
  light: Material,
) {
  const mount = equipData.boltMountMm[name];
  if (!mount) return;
  const rail = new Group();
  rail.name = 'bolt_rail';
  rail.position.set(...mount).multiplyScalar(0.001);
  const part = (material: Material, x: number, y: number, z: number) => {
    const mesh = new Mesh(box, material);
    mesh.scale.set(x, y, z);
    mesh.userData.skinExcluded = true;
    return mesh;
  };
  const shape = equipData.bolt;
  const guide = part(fppMaterial('grip'), ...shape.railM);
  const bolt = part(fppMaterial('trim'), ...shape.slideM);
  bolt.name = 'bolt';
  bolt.position.x = shape.offsetM;
  const stripe = part(light, ...shape.stripeScale);
  stripe.position.x = shape.stripeX;
  bolt.add(stripe);
  rail.add(guide, bolt);
  model.add(rail);
}

type Motion = Tuning['weapons']['cycleMotion'];

/** Animacje względem pozycji spoczynkowej GLB. Modele są współdzielone między zmianami broni. */
export function bindCycle(
  model: Object3D,
  motion: Motion,
  wire: Tuning['weapons']['wireView'],
  equip = tuning.hands.equip,
) {
  const bolt = model.getObjectByName('bolt');
  if (bolt)
    return (_age: number, _progress: number, _echo: boolean, stroke = 0) => {
      bolt.position.z = (stroke - 0.5) * equip.strokeM;
      return 0;
    };
  const shuttles = [
    model.getObjectByName('shuttle_l'),
    model.getObjectByName('shuttle_r'),
  ];
  const lights = [
    model.getObjectByName('ready_l'),
    model.getObjectByName('ready_r'),
  ];
  if (shuttles[0] && shuttles[1]) {
    let next = 0;
    let fired = 0;
    let previousAge = Infinity;
    return (age: number, progress: number, _echo: boolean, stroke = 0) => {
      if (age < previousAge) fired = next;
      previousAge = age;
      next = progress;
      const kick = 1 - MathUtils.smoothstep(age, 0, wire.shuttleS);
      for (let i = 0; i < 2; i++) {
        const node = shuttles[i]!;
        const slide = Math.max(i === fired ? kick : 0, stroke);
        node.position.z = slide * wire.shuttleM;
        node.rotation.z = (i === 0 ? 1 : -1) * wire.spindleRad * slide;
        lights[i]!.visible = i === next;
      }
      return 0;
    };
  }
  const pump = model.getObjectByName('carriage');
  const support = model.getObjectByName('support');
  if (pump && support) {
    const rest = support.position.z;
    const gauge = pump
      .parent!.children.filter((node) => node.name.startsWith('gauge_'))
      .sort((a, b) => a.name.localeCompare(b.name));
    return (age: number, progress: number, _echo: boolean, stroke = 0) => {
      const t = age - motion.pumpDelayS;
      const travel = Math.max(
        stroke,
        MathUtils.smoothstep(t, 0, motion.pumpBackS) -
          MathUtils.smoothstep(
            t,
            motion.pumpBackS,
            motion.pumpBackS + motion.pumpReturnS,
          ),
      );
      pump.position.z = travel * motion.strokeM;
      support.position.z = rest + pump.position.z;
      for (let i = 0; i < gauge.length; i++) {
        const fill = MathUtils.clamp(progress * gauge.length - i, 0, 1);
        gauge[i]!.visible = fill > 0;
        gauge[i]!.scale.x = fill;
      }
      return travel;
    };
  }
  const rotor = model.getObjectByName('phase_wheel');
  const left = model.getObjectByName('gate_left');
  const right = model.getObjectByName('gate_right');
  if (!rotor || !left || !right) return;
  return (age: number, progress: number, echo: boolean, stroke = 0) => {
    const t = 1 - progress;
    const separation = Math.max(
      stroke,
      echo
        ? 1 - MathUtils.smoothstep(age, 0, motion.echoReturnS)
        : MathUtils.smoothstep(t, 0, 1) * (progress > 0 ? 1 : 0),
    );
    rotor.rotation.z = Math.PI * MathUtils.smootherstep(t, 0, 1);
    left.position.z = motion.gateStrokeM * separation;
    right.position.z = -left.position.z;
    left.position.x = -motion.gateOpenM * separation;
    right.position.x = -left.position.x;
    return 0;
  };
}
