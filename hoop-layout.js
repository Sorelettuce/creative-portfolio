// A piece is a snapshot of one design. The center offsets are in millimeters
// from the field center, with positive Y upward, just like StitchPath.
(() => {
  'use strict';
  const maxPieces = 8;
  const epsilon = 1e-7;

  function box(piece, width, height) {
    const {x,y,turn,bounds} = piece;
    if (![x,y].every(n => Number.isFinite(n) && Math.abs(n) <= 1000)
        || !Number.isInteger(turn) || turn < 0 || turn > 3) {
      throw new RangeError('Choose a quarter turn and offsets within ±1,000 mm.');
    }
    const pose = StitchPath.place(bounds,width,height,true,turn);
    const w = pose.spanX, h = pose.spanY;
    if (![w,h].every(Number.isFinite)) throw new RangeError('Invalid design dimensions.');
    const left = x-w/2, right = x+w/2, bottom = y-h/2, top = y+h/2;
    const edge = Math.min(width/2+left, width/2-right, height/2+bottom, height/2-top);
    return {left,right,bottom,top,w,h,edge:Math.abs(edge)<epsilon ? 0 : edge,
      project(u,v) {
        const [a,b] = pose.project(u,v);
        return [x+a,y+b];
      }};
  }

  function measure(pieces, {width,height,gap}) {
    if (![width,height].every(n => Number.isFinite(n) && n >= 1 && n <= 1000)
        || !Number.isFinite(gap) || gap < 0 || gap > 100) {
      throw new RangeError('Check field dimensions and the 0–100 mm gap.');
    }
    if (pieces.length > maxPieces) throw new RangeError('Use up to eight pieces.');
    const boxes = pieces.map(piece => box(piece,width,height));
    const issues = [];
    let closest = Infinity;
    for (const [i,a] of boxes.entries()) {
      if (a.edge <= 0) issues.push({kind:'edge',i,distance:a.edge});
      for (let j = 0; j < i; j++) {
        const b = boxes[j];
        const dx = Math.max(a.left-b.right,b.left-a.right);
        const dy = Math.max(a.bottom-b.top,b.bottom-a.top);
        const distance = Math.hypot(Math.max(0,dx),Math.max(0,dy));
        closest = Math.min(closest,distance);
        if (distance < epsilon || distance < gap-epsilon) {
          const kind = distance >= epsilon ? 'gap' : Math.max(dx,dy) < -epsilon ? 'overlap' : 'touch';
          issues.push({kind,i,j,distance});
        }
      }
    }
    return {boxes,issues,closest,edge:Math.min(...boxes.map(b=>b.edge))};
  }

  // Test every column count and each piece's two distinct orientations.
  // Keep insertion order. Center the tracks, sharing free space equally
  // between the two edges and the gaps. Recheck after snapping to 0.1 mm.
  function arrange(pieces, field) {
    const {width,height,gap} = field;
    const {boxes} = measure(pieces,field);
    const n = pieces.length;
    let best = null, score = -Infinity;
    function centers(spans, length) {
      const free = length - spans.reduce((sum,w)=>sum+w,0) - (spans.length-1)*gap;
      if (free <= 0) return null;
      const margin = free/(spans.length+1);
      let start = -length/2;
      return spans.map(w => {
        const center = start+margin+w/2;
        start += margin+w+gap;
        return Math.round(center*10)/10;
      });
    }
    for (let mask=0; mask < (1<<n); mask++) {
      for (let cols=1; cols<=n; cols++) {
        const widths = Array(cols).fill(0), heights = Array(Math.ceil(n/cols)).fill(0);
        boxes.forEach(({w,h},i) => {
          if (mask & (1<<i)) [w,h] = [h,w];
          const row = Math.floor(i/cols);
          widths[i%cols] = Math.max(widths[i%cols],w);
          heights[row] = Math.max(heights[row],h);
        });
        const xs = centers(widths,width), ys = centers(heights,height);
        if (!xs || !ys) continue;
        const next = pieces.map((p,i) => ({...p,x:xs[i%cols],y:-ys[Math.floor(i/cols)],
          turn:(p.turn + ((mask>>i)&1))%4}));
        const {issues,edge,closest} = measure(next,field);
        const value = Math.min(edge,closest-gap);
        if (!issues.length && value > score+epsilon) {
          score = value;
          best = next;
        }
      }
    }
    return best;
  }

  globalThis.HoopLayout = Object.freeze({measure,arrange,maxPieces});
})();
