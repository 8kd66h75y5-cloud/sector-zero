import { resonantFactory } from './resonants.js';
import { operatorModel } from './operator-rig.js';
import { droneModel } from './drone.js';

export function proceduralModels(THREE, primitives) {
  return {
    operator: ({ definition, look }) => operatorModel(THREE, primitives, definition, look),
    enemy: resonantFactory(THREE, primitives),
    drone: ({ definition, look }) => droneModel(THREE, primitives, definition, look),
  };
}
