// All positions are absolute millimeters, with the file origin at (0, 0) and Y up.
(() => {
  function indexPath(commands) {
    const sewn = new Uint32Array(commands.length + 1);
    const changes = [0];
    let jumps = 0, trims = 0;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function include(x, y) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    commands.forEach(({kind, x, y}, i) => {
      sewn[i + 1] = sewn[i];
      if (kind === 'stitch') sewn[i + 1]++;
      if (kind === 'jump') jumps++;
      if (kind === 'trim') trims++;
      if (kind === 'color') changes.push(i + 1);
      // The start of a sewn segment matters, even without a previous command.
      if (!i && kind === 'stitch') include(0, 0);
      include(x, y);
    });
    if (!sewn.at(-1)) throw new Error('No stitches found. Choose a design with at least one sewn stitch.');
    return {sewn, changes, jumps, trims, minX, minY, maxX, maxY};
  }

  function place(bounds, width, height, centered, turn) {
    if (![width, height].every(n => Number.isFinite(n) && n > 0)) throw new Error('Invalid field dimensions');
    // Clockwise quarter turns about file zero. Centering then moves the entire
    // command path (including travel) as a unit, without scaling or cropping it.
    const [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][turn % 4];
    let dx = 0, dy = 0;
    const project = (x, y) => [a*x + b*y + dx, -b*x + a*y + dy];
    const {minX, minY, maxX, maxY} = bounds;
    if (centered) {
      const [x, y] = project((maxX + minX)/2, (maxY + minY)/2);
      dx = -x;
      dy = -y;
    }
    const [x0, y0] = project(minX, minY);
    const [x1, y1] = project(maxX, maxY);
    const margins = {
      left: width/2 + Math.min(x0, x1), right: width/2 - Math.max(x0, x1),
      bottom: height/2 + Math.min(y0, y1), top: height/2 - Math.max(y0, y1),
    };
    const clearance = Math.min(...Object.values(margins));
    const edges = Object.keys(margins).filter(key => Math.abs(margins[key] - clearance) < 1e-7);
    return {width, height, project, margins, edges, clearance: Math.abs(clearance) < 1e-7 ? 0 : clearance,
      spanX: Math.abs(x1 - x0), spanY: Math.abs(y1 - y0),
      extentX: Math.max(width / 2, Math.abs(x0), Math.abs(x1)),
      extentY: Math.max(height / 2, Math.abs(y0), Math.abs(y1))};
  }
  globalThis.StitchPath = Object.freeze({indexPath, place});
})();
