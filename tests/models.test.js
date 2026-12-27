import test from 'node:test';
import assert from 'node:assert/strict';
import { createVisuals } from '../src/graphics/visuals.js';

test('equipment and drone visuals accept individual overrides and receive animation and cleanup', () => {
  const seen = [];
  const fallback = ({ definition }) => ({ root: { id: definition.id } });
  const custom = ({ definition, appearance }) => ({
    root: { id: definition.id, skin: appearance.skin },
    animate: (pose) => seen.push(pose.speed),
    dispose: () => seen.push('disposed'),
  });
  const models = createVisuals(
    { operator: fallback, enemy: fallback, drone: fallback },
    {
      operator: { warden: custom },
      drone: { ion: custom },
    },
    { operator: { warden: { skin: 'blue' } }, drone: { ion: { skin: 'silver' } } },
  );
  const op = models.create('operator', { id: 'warden' });
  const drone = models.create('drone', { id: 'ion' });
  assert.equal(op.skin, 'blue');
  assert.equal(drone.skin, 'silver');
  assert.deepEqual(models.create('enemy', { id: 'runner' }), { id: 'runner' });
  models.animate(op, { speed: 2 });
  models.animate(drone, { speed: 4 });
  models.release(op);
  models.release(op);
  models.release(drone);
  assert.deepEqual(seen, [2, 4, 'disposed', 'disposed']);
});
