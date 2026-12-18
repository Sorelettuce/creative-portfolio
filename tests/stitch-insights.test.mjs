import test from 'node:test';
import assert from 'node:assert/strict';
import '../stitch-insights.js';

const { review } = globalThis.StitchInsights;
const point = (x, y = 0, kind = 'stitch') => ({ x, y, kind, color: 0 });

test('a short stitch needs a previous needle drop on the same run', () => {
  const commands = [point(0), point(.4), point(.6), point(.6)];
  for (const kind of ['jump', 'trim', 'color']) {
    commands.push(point(.6, 0, kind), point(.6));
  }
  const { short } = review(commands);
  assert.equal(short.count, 2);
  assert.deepEqual(short.examples.map(e => e.index), [3, 2]);
  assert.equal(short.examples[0].value, 0);
  assert.ok(Math.abs(short.examples[1].value - .2) < 1e-10);
});

test('travel sums split jumps and turns, breaks at trims and flushes a trailing jump', () => {
  const move = x => point(x, 0, 'jump');
  const { jump } = review([move(6), move(2), point(2, 0, 'trim'), move(8),
    point(8, 0, 'color'), move(16), point(16), move(10), move(5)]);
  assert.deepEqual(jump, { count: 2, examples: [
    { index: 8, x: 5, y: 0, value: 11 },
    { index: 1, x: 2, y: 0, value: 10 }
  ] });
});

test('overlapping windows catch a cluster across both axes and ignore non-penetrating moves', () => {
  const commands = [point(-.1, -.1), point(.1, -.1), point(0, 0, 'color'),
    point(0, 0, 'jump'), point(-.1, .1), point(.1, .1)];
  assert.equal(review(commands, { limits: { hits: 5 } }).dense.count, 0);
  assert.deepEqual(review(commands, { limits: { hits: 4 } }).dense,
    { count: 4, examples: [{ index: 5, x: .1, y: .1, value: 4 }] });
});

test('overlapping flagged windows count their shared needle drops only once', () => {
  const commands = [point(0), point(1), point(1), point(2), point(7)];
  const { dense } = review(commands, { limits: { hits: 3 } });
  assert.equal(dense.count, 4);
  assert.deepEqual(dense.examples.map(e => e.value), [3, 3]);
  assert.equal(review(commands, { limits: { hits: 4 } }).dense.count, 0);
});

test('fabric and backing tune sensitivity independently and leave the original file alone', () => {
  const commands = Object.freeze([point(0), point(.4), point(8, 0, 'jump')].map(Object.freeze));
  const base = review(commands);
  assert.deepEqual(base.limits, { shortMm: .4, jumpMm: 8, hits: 20, windowMm: 2 });
  assert.equal(base.short.count + base.jump.count, 0);
  for (const opts of [{fabric:'knit'}, {fabric:'woven'}, {backing:'none'}]) {
    const result = review(commands, opts);
    assert.equal(result.short.count, 1);
    assert.equal(result.jump.count, 1);
    assert.ok(result.limits.hits < base.limits.hits);
  }
  assert.ok(review(commands, { backing: 'cutaway' }).limits.hits > base.limits.hits);
  assert.deepEqual(review(commands, { fabric: 'knit', limits: base.limits }), base);
});

test('bounded drill-down samples retain the worst issues even if they arrive last', () => {
  const commands = Array.from({ length: 10000 }, (_, i) => point(i * .2));
  commands.push(point(9999 * .2));
  const { short, dense } = review(commands, { limits: { hits: 3 } });
  assert.equal(short.count, 10000);
  assert.equal(short.examples.length, 12);
  assert.equal(short.examples[0].index, 10000);
  assert.equal(dense.examples.length, 12);
  assert.equal(dense.count, commands.length);
  assert.equal(dense.examples[0].value, 11);
});

test('invalid settings and malformed commands never silently produce a clean result', () => {
  for (const limits of [{hits:1}, {hits:2.5}, {shortMm:0}, {jumpMm:NaN}]) {
    assert.throws(() => review([], { limits }), RangeError);
  }
  assert.throws(() => review([], { fabric: 'constructor' }), RangeError);
  assert.throws(() => review([point(NaN)]), RangeError);
  assert.throws(() => review([point(0, 0, 'bad')]), RangeError);
  assert.equal(review([]).dense.count, 0);
});

test('patch review uses strict 1 and 12 mm boundaries while fabric still controls density', () => {
  const path = [point(0),point(.9),point(1.9),point(7.9,0,'jump'),point(13.9,0,'jump'),
    point(13.9),point(20,0,'jump'),point(26,0,'jump')];
  const patch = review(path,{profile:'patch'});
  assert.deepEqual(patch.short.examples.map(e=>e.index),[1]);
  assert.deepEqual(patch.jump.examples.map(e=>e.index),[7]);
  assert.equal(review(path).short.count,0);
  const cluster = Array.from({length:16},()=>point(0));
  assert.equal(review(cluster,{profile:'patch'}).dense.count,0);
  assert.equal(review(cluster,{profile:'patch',fabric:'knit'}).dense.count,16);
  assert.throws(()=>review(path,{profile:'typo'}),RangeError);
});
