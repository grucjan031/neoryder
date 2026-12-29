import { MathUtils, type Object3D } from 'three';
import type { Tuning } from '../core/tuning';

type Motion = Tuning['weapons']['cycleMotion'];

/** Animacje względem pozycji spoczynkowej GLB. Modele są współdzielone między zmianami broni. */
export function bindCycle(
  model: Object3D,
  motion: Motion,
  wire: Tuning['weapons']['wireView'],
) {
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
    return (age: number, progress: number) => {
      if (age < previousAge) fired = next;
      previousAge = age;
      next = progress;
      const kick = 1 - MathUtils.smoothstep(age, 0, wire.shuttleS);
      for (let i = 0; i < 2; i++) {
        const node = shuttles[i]!;
        const slide = i === fired ? kick : 0;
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
    return (age: number, progress: number) => {
      const t = age - motion.pumpDelayS;
      const travel =
        MathUtils.smoothstep(t, 0, motion.pumpBackS) -
        MathUtils.smoothstep(
          t,
          motion.pumpBackS,
          motion.pumpBackS + motion.pumpReturnS,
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
  return (age: number, progress: number, echo: boolean) => {
    const t = 1 - progress;
    const separation = echo
      ? 1 - MathUtils.smoothstep(age, 0, motion.echoReturnS)
      : MathUtils.smoothstep(t, 0, 1) * (progress > 0 ? 1 : 0);
    rotor.rotation.z = Math.PI * MathUtils.smootherstep(t, 0, 1);
    left.position.z = motion.gateStrokeM * separation;
    right.position.z = -left.position.z;
    left.position.x = -motion.gateOpenM * separation;
    right.position.x = -left.position.x;
    return 0;
  };
}
