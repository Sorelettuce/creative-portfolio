import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../stitch-path.js';

const {indexPath, place} = globalThis.StitchPath;
const study = [
  {kind:'jump', x:-49.4, y:-38.1}, {kind:'stitch', x:-8, y:-4},
  {kind:'trim', x:-8, y:-4}, {kind:'color', x:-8, y:-4},
  {kind:'jump', x:12, y:18}, {kind:'stitch', x:26.8, y:38.1},
];

test('count penetrations only, while retaining scrub positions for every command', () => {
  const data = indexPath(study);
  assert.deepEqual([...data.sewn], [0,0,1,1,1,1,2]);
  assert.deepEqual(data.changes, [0, 4]);
  assert.equal(data.trims, 1);
  assert.equal(data.jumps, 2);
  assert.throws(() => indexPath(study.slice(0,1)), /No stitches/);
});

test('full path, including a jump outside the stitched area, reproduces the archived clearance example', () => {
  const bounds = indexPath(study);
  const offset = place(bounds, 90, 90, false, 0);
  assert.equal(offset.clearance.toFixed(1), '-4.4');
  assert.deepEqual(offset.edges, ['left']);
  const aligned = place(bounds, 90, 90, true, 0);
  assert.equal(aligned.clearance.toFixed(1), '6.9');
  assert.equal(aligned.edges.length, 4);
  assert.equal(aligned.project(-49.4, 0)[0].toFixed(1), '-38.1');
});

test('quarter turns rotate the same path, and an edge touch has zero clearance', () => {
  const narrow = indexPath([{kind:'stitch', x:5, y:110}]);
  assert.equal(narrow.minY, 0);
  assert.equal(place(narrow, 110, 75, true, 0).clearance, -17.5);
  assert.equal(place(narrow, 110, 75, true, 1).clearance, 0);
  assert.deepEqual(place(narrow, 110, 75, false, 1).project(5, 110), [110, -5]);
  assert.deepEqual(place(narrow, 110, 75, false, 2).project(5, 110), [-5, -110]);
  assert.deepEqual(place(narrow, 110, 75, false, 3).project(5, 110), [-110, 5]);
  assert.deepEqual(place(narrow, 110, 75, false, 4).project(5, 110), [5, 110]);
  assert.throws(() => place(narrow, NaN, 90, true, 0), /Invalid/);
});
