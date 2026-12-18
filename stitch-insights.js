(() => {
  'use strict';

  const fabrics = Object.freeze({ canvas: 'Canvas', knit: 'Knit', woven: 'Light woven' });
  const backings = Object.freeze({ tearaway: 'Tear-away', cutaway: 'Cut-away', none: 'None' });

  // Illustrative screening presets only. Actual limits depend on a test sew-out.
  function thresholds(fabric, backing, overrides = {}) {
    if (!Object.hasOwn(fabrics, fabric) || !Object.hasOwn(backings, backing)) {
      throw new RangeError('Choose a supported fabric and backing.');
    }
    const sensitivity = { canvas: 0, woven: 1, knit: 2 }[fabric]
      + { cutaway: -1, tearaway: 0, none: 1 }[backing];
    const {
      shortMm = (4 + sensitivity) / 10,
      jumpMm = 8 - sensitivity,
      hits = 20 - 3 * sensitivity
    } = overrides;
    if (!Number.isFinite(shortMm) || shortMm <= 0 || !Number.isFinite(jumpMm)
        || jumpMm <= 0 || !Number.isSafeInteger(hits) || hits < 2) {
      throw new RangeError('Use positive lengths and a whole number of at least two needle hits.');
    }
    return { shortMm, jumpMm, hits, windowMm: 2 };
  }

  // Store a handful of drill-down points even for files with many warnings.
  function example(group, commands, index, value, shortestFirst = false) {
    const list = group.examples;
    const better = other => shortestFirst ? value < other.value : value > other.value;
    if (list.length === 12 && !better(list[11])) return;
    const old = list.findIndex(item => item.index === index);
    if (old >= 0) {
      if (!better(list[old])) return;
      list.splice(old, 1);
    }
    const { x, y } = commands[index];
    const pos = list.findIndex(better);
    if (pos < 0) list.push({ index, x, y, value });
    else list.splice(pos, 0, { index, x, y, value });
    if (list.length > 12) list.pop();
  }

  // A sparse 1 mm grid keeps memory proportional to occupied area. Include
  // every thread and every pass. A repeated penetration still counts.
  function mark(grid, x, y, index) {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (!grid.has(col)) grid.set(col, new Map());
    const column = grid.get(col);
    const bin = column.get(row) ?? { count: 0, included: false };
    bin.count++;
    bin.last = index;
    column.set(row, bin);
  }

  function scan(grid, commands, limit, dense) {
    const at = (x, y) => grid.get(x)?.get(y);
    for (const [x, column] of grid) {
      for (const [y, bin] of column) {
        // Offset the 2 mm windows by half their width on both axes. A
        // cluster split by either grid line is together in the next window.
        for (const left of [x - 1, x]) {
          for (const bottom of [y - 1, y]) {
            const cells = [at(left, bottom), at(left + 1, bottom),
              at(left, bottom + 1), at(left + 1, bottom + 1)].filter(Boolean);
            if (cells[0] !== bin) continue; // Visit only from the first occupied cell.
            const value = cells.reduce((sum, cell) => sum + cell.count, 0);
            if (value < limit) continue;
            let index = -1;
            for (const cell of cells) {
              if (!cell.included) dense.count += cell.count;
              cell.included = true;
              index = Math.max(index, cell.last);
            }
            // Seek to the final penetration, when the entire cluster is visible.
            example(dense, commands, index, value);
          }
        }
      }
    }
  }

  function review(commands, { fabric = 'canvas', backing = 'tearaway', profile = 'material', limits: overrides } = {}) {
    if (!['material','patch'].includes(profile)) throw new RangeError('Choose a review profile.');
    // Fixed length screening can be compared across fabrics. Keep the
    // material-specific density threshold and the same command indexes.
    const limits = thresholds(fabric, backing, profile === 'patch'
      ? { ...overrides, shortMm:1, jumpMm:12 } : overrides);
    const short = { count: 0, examples: [] };
    const jump = { count: 0, examples: [] };
    const dense = { count: 0, examples: [] };
    const grid = new Map();
    let prev = { x: 0, y: 0 };
    let travel = 0;
    for (let index = 0; index < commands.length; index++) {
      const current = commands[index];
      const { kind, x, y } = current;
      if (!Number.isFinite(x) || !Number.isFinite(y) ||
          Math.max(Math.abs(x), Math.abs(y)) >= Number.MAX_SAFE_INTEGER) {
        throw new RangeError('Invalid stitch coordinates.');
      }
      const length = Math.hypot(x - prev.x, y - prev.y);
      if (kind === 'stitch') {
        mark(grid, x, y, index);
        // The first needle drop of a new run often has zero movement.
        if (prev.kind === 'stitch' && length < limits.shortMm - 1e-8) {
          short.count++;
          example(short, commands, index, length, true);
        }
      } else if (kind === 'jump') {
        // Formats can split one long movement across many short records.
        travel += length;
        if (commands[index + 1]?.kind !== 'jump') {
          if (travel > limits.jumpMm + 1e-8) {
            jump.count++;
            example(jump, commands, index, travel);
          }
          travel = 0;
        }
      } else if (kind !== 'trim' && kind !== 'color') {
        throw new RangeError('Unknown embroidery command.');
      }
      prev = current;
    }
    scan(grid, commands, limits.hits, dense);
    return { limits, short, jump, dense };
  }

  globalThis.StitchInsights = Object.freeze({ fabrics, backings, review });
})();
