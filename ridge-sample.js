// An original illustration for the inspector. Generate its thread paths in
// millimeters so the demo uses the same player as a local machine file.
(() => {
  globalThis.ridgeSample = () => {
    const commands = [], colors = [];
    let x = 0, y = 0;
    function point(kind, u, v) {
      x = Math.round(u * 10) / 10;
      y = Math.round(v * 10) / 10;
      commands.push({kind, x, y, color: colors.length - 1});
    }
    function thread(hex) {
      colors.push(hex);
      if (colors.length > 1) point('color', x, y);
    }
    function start(u, v) {
      if (commands.at(-1)?.kind === 'stitch') point('trim', x, y);
      point('jump', u, v);
    }
    function sew(u, v) {
      const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / 3.7));
      const x0 = x, y0 = y;
      for (let i = 1; i <= n; i++) point('stitch', x0 + (u - x0)*i/n, y0 + (v - y0)*i/n);
    }
    // Alternate the direction of each scan line, clipping to the polygon.
    function fill(points) {
      const ys = points.map(p => p[1]);
      const top = Math.max(...ys);
      let reverse = false, first = true;
      for (let row = Math.min(...ys) + 0.1; row < top; row += 0.32) {
        const cuts = [];
        points.forEach(([ax, ay], i) => {
          const [bx, by] = points[(i + 1) % points.length];
          if ((ay > row) !== (by > row)) cuts.push(ax + (row-ay)*(bx-ax)/(by-ay));
        });
        cuts.sort((a,b) => a-b);
        if (reverse) cuts.reverse();
        for (let i = 0; i < cuts.length; i += 2) {
          if (first || i || Math.abs(cuts[i] - x) > 5) start(cuts[i], row);
          else sew(cuts[i], row);
          sew(cuts[i+1], row);
          first = false;
        }
        reverse = !reverse;
      }
    }
    function ring(inner, outer, steps) {
      start(inner, 0);
      for (let i = 1; i <= steps; i++) {
        const a = i * 2 * Math.PI / steps;
        const r = i % 2 ? outer : inner;
        sew(Math.cos(a)*r, Math.sin(a)*r);
      }
    }

    thread('#ff9664');
    fill(Array.from({length:72}, (_,i) => [9 + 10*Math.cos(i*Math.PI/36), 13 + 10*Math.sin(i*Math.PI/36)]));
    thread('#5ca799');
    fill([[-34,-6],[-17,9],[-12,6],[0,15],[12,4],[19,9],[34,-6]]);
    fill([[-30,-8],[-17,-12],[0,-10],[16,-13],[28,-8]]);
    thread('#ffefc3');
    fill([[-29,-6],[-5,19],[14,-6],[4,0],[6,-3],[-5,8],[-3,1],[-10,6],[-13,1],[-12,4]]);
    fill([[6,-5],[19,9],[28,-2],[19,4],[20,1],[16,3]]);
    for (const [u,v,r] of [[-16,17,2.6],[-6,27,1.6],[23,15,1.5],[0,23,0.9],[-26,9,1]]) {
      fill([[u-r,v],[u-r/4,v+r/4],[u,v+r*1.5],[u+r/4,v+r/4],[u+r,v],[u+r/4,v-r/4],[u,v-r*1.5],[u-r/4,v-r/4]]);
    }
    thread('#234841');
    for (const [u,v,h] of [[-27,-9,13],[-20,-11,19],[-12,-10,10],[26,-10,14],[18,-12,11]]) {
      for (let i = 0; i < 3; i++) {
        const half = h * (0.15 + i * 0.06), base = v + h * (0.46 - i*0.23);
        fill([[u-half,base],[u,base+h*0.54],[u+half,base]]);
      }
    }
    thread('#96d8b2');
    for (let i = 0; i < 7; i++) {
      const v = -11 - i*2.8, half = 24 - i*2.5;
      start(-half, v);
      for (let j = 0; j <= 100; j++) {
        const u = half * (j/50 - 1);
        sew(u, v + Math.sin(u*0.45 + i)*0.7 + (j%2 ? 0.42 : -0.42));
      }
    }
    thread('#ffca79');
    ring(34.2,34.9,760);
    ring(36,39,1240);
    return {format:'Demo', colors, commands, colorSource:'sample'};
  };
})();
