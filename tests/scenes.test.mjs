import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenes, distance, sampleTimes } from '../src/scenes.ts';

function frame(time, v, n = 1000) {
  const data = new Uint8ClampedArray(4000);
  data.fill(v, 0, n * 4);
  return { time, data };
}
const seq = (values) => values.map((v, i) => frame(i, v));

test('a pause represents one screen, even with noise', () => {
  assert.deepEqual(scenes(seq([10, 13, 14, 12, 11, 15, 13])), [3]);
  assert.deepEqual(scenes([]), []);
  assert.deepEqual(scenes(seq([255])), [0]);
});
test('skip transient animation but retain the final short screen', () => {
  assert.deepEqual(scenes(seq([0, 0, 0, 55, 110, 160, 200, 201, 200, 0])), [1, 7, 9]);
});
test('small local changes are selectable without splitting cursor movement', () => {
  const f = [frame(0, 0), frame(1, 200, 1), frame(2, 200, 6), frame(3, 200, 6)];
  assert.deepEqual(scenes(f), [1]);
  assert.deepEqual(scenes(f, 'more'), [0, 2]);
  assert.equal(distance(f[0], f[2]), 0.006);
});
test('capture returning states and bound long tours without losing the ends', () => {
  const f = seq(Array.from({ length: 60 }, (_, i) => (i % 4 < 2 ? 0 : 255)));
  assert.equal(scenes(f).length, 30);
  const times = scenes(f, 'normal', 7);
  assert.equal(times.length, 7);
  assert.equal(times[0], 0);
  assert.equal(times.at(-1), 58);
  assert.deepEqual(scenes(f, 'normal', 1), [0]);
});
test('duration sampling stays in bounds for short and long recordings', () => {
  for (const d of [0.01, 1, 1.99, 101, 300]) {
    const times = sampleTimes(d);
    assert.ok(times.length > 0 && times.length <= 660);
    assert.ok(times[0] > 0 && times.at(-1) < d);
  }
});
