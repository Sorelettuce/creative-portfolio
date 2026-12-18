import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../stitch-path.js';
import '../hoop-order.js';

function sample(text) {
  const colors = [...text];
  const path = colors.flatMap((color,i) => [
    ...(i ? [{kind:'color',x:i,y:0}] : []),
    {kind:'stitch',x:i+1,y:0},
  ]);
  return {bounds:StitchPath.indexPath(path), colors, confirmed:colors.map(c=>c!=='?')};
}

// Independent exhaustive oracle. Take just one pass per step, trying all
// legal interleavings even when the threads currently match.
function oracle(strings,previous) {
  let best = Infinity;
  for (const [i,s] of strings.entries()) {
    if (!s) continue;
    const rest = strings.with(i,s.slice(1));
    best = Math.min(best,Number(previous !== s[0])+oracle(rest,s[0]));
  }
  return best === Infinity ? 0 : best;
}

test('minimum color groups match exhaustive interleaving and preserve every pass', () => {
  const options = ['a','ab','ba','aa','aba','bab'];
  for (const a of options) for (const b of options) for (const c of options) {
    const strings = [a,b,c];
    const {runs,mode} = HoopOrder.plan(strings.map(sample));
    assert.equal(mode,'minimum');
    assert.equal(runs.length,oracle(strings));
    const steps = runs.flatMap(r=>r.steps);
    strings.forEach((s,i) => assert.deepEqual(steps.filter(p=>p.piece===i).map(p=>p.index),
      [...s].map((_,j)=>j)));
  }
});

test('unknown swatches stay separate, empty stops need no thread, and whole mode keeps piece order', () => {
  const pieces = ['a?b','a?b'].map(sample);
  const {runs,baseline} = HoopOrder.plan(pieces);
  assert.equal(baseline,5);
  assert.equal(runs.length,4);
  assert.equal(runs.filter(r=>r.key.startsWith('?')).length,2);
  const whole = HoopOrder.plan(pieces,{together:true});
  assert.deepEqual(whole.runs.flatMap(r=>r.steps.map(s=>s.piece)),[0,0,0,1,1,1]);
  const empty = sample('abc');
  empty.bounds = StitchPath.indexPath(['stitch','color','color','stitch'].map(kind=>({kind,x:0,y:0})));
  assert.deepEqual(HoopOrder.plan([empty]).runs.map(r=>r.key),['a','c']);
});

test('bounded scheduling covers large inputs without claiming optimality or adding thread changes', () => {
  const pieces = Array.from({length:8},()=>sample('?a'.repeat(128)));
  const {runs,mode,baseline} = HoopOrder.plan(pieces);
  assert.equal(mode,'suggestion');
  assert.ok(runs.length-1 <= baseline);
  assert.equal(runs.flatMap(r=>r.steps).length,2048);
  assert.deepEqual(HoopOrder.plan(pieces,{budget:1}).runs,runs);
});
