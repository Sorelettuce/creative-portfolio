// Compare preview colors only. A missing chart entry never matches a
// fallback swatch, even when two pieces use the same display palette.
(() => {
  'use strict';

  function passes({bounds, colors, confirmed}, piece) {
    return bounds.changes.flatMap((start, index, starts) => {
      const end = starts[index+1] ?? bounds.sewn.length-1;
      const count = bounds.sewn[end] - bounds.sewn[start];
      if (!count) return [];
      const hex = colors[index];
      const key = confirmed[index] ? hex : '?' + piece + '/' + index;
      return [{piece,index,count,key,hex}];
    });
  }

  function group(steps) {
    const runs = [];
    for (const step of steps) {
      if (runs.at(-1)?.key !== step.key) runs.push({key:step.key,hex:step.hex,steps:[]});
      runs.at(-1).steps.push(step);
    }
    return runs;
  }

  // A state is the next unsewn pass of each piece. Choosing one thread
  // can consume every currently ready run of that color. Deferring such a
  // run cannot improve a schedule since it has no other prerequisites.
  function advance(lists, at, key) {
    const steps = [];
    const next = at.map((start,i) => {
      const list = lists[i];
      while (list[start]?.key === key) steps.push(list[start++]);
      return start;
    });
    return {steps,next};
  }

  function choices(lists,at) {
    const counts = new Map();
    at.forEach((pos,i) => {
      const key = lists[i][pos]?.key;
      if (key) counts.set(key,(counts.get(key) ?? 0)+1);
    });
    return [...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a));
  }

  function search(lists, budget) {
    const zero = lists.map(()=>0);
    const queue = [{at:zero}];
    const seen = new Set([zero.join(',')]);
    for (let head=0; head<queue.length; head++) {
      const node = queue[head];
      const keys = choices(lists,node.at);
      if (!keys.length) {
        const path = [];
        for (let cur=node; cur.parent; cur=cur.parent) path.push(cur.steps);
        return group(path.reverse().flat());
      }
      for (const key of keys) {
        const {steps,next} = advance(lists,node.at,key);
        const id = next.join(',');
        if (seen.has(id)) continue;
        if (seen.size >= budget) return null;
        seen.add(id);
        queue.push({at:next,parent:node,steps});
      }
    }
  }

  function plan(pieces, {together=false, budget=6000} = {}) {
    const lists = pieces.map(passes);
    const original = group(lists.flat());
    const baseline = Math.max(0,original.length-1);
    if (together) return {runs:original,baseline,mode:'whole'};
    const exact = search(lists,budget);
    if (exact) return {runs:exact,baseline,mode:'minimum'};

    // Bounded fallback for many independent palettes. Never recommend
    // more changes than simply sewing designs in their original order.
    let at = lists.map(()=>0);
    const steps = [];
    while (true) {
      const [key] = choices(lists,at);
      if (!key) break;
      const {steps:ready,next} = advance(lists,at,key);
      steps.push(...ready);
      at = next;
    }
    const greedy = group(steps);
    return {runs:greedy.length < original.length ? greedy : original,baseline,mode:'suggestion'};
  }
  globalThis.HoopOrder = Object.freeze({plan});
})();
