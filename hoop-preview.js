(() => {
  'use strict';
  // Cache local geometry per design. Copies, field changes and rotations
  // reuse it without retracing thousands of individual needle movements.
  const cache = new WeakMap();
  function paths(commands) {
    if (cache.has(commands)) return cache.get(commands);
    const passes = new Map();
    let x = 0, y = 0;
    for (const cmd of commands) {
      if (cmd.kind === 'stitch') {
        if (!passes.has(cmd.color)) passes.set(cmd.color,new Path2D());
        const path = passes.get(cmd.color);
        path.moveTo(x,y);
        path.lineTo(cmd.x,cmd.y);
      }
      x = cmd.x;
      y = cmd.y;
    }
    cache.set(commands,passes);
    return passes;
  }

  globalThis.drawHoop = (canvas, field, pieces, selected, {boxes,issues}) => {
    const ctx = canvas.getContext('2d');
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!ctx || !w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.round(w*ratio);
    canvas.height = Math.round(h*ratio);
    const rx = Math.max(field.width/2,...boxes.map(b=>Math.max(-b.left,b.right)));
    const ry = Math.max(field.height/2,...boxes.map(b=>Math.max(-b.bottom,b.top)));
    const scale = Math.min((w-48)/(2*rx),(h-56)/(2*ry));
    if (scale <= 0) return;
    ctx.scale(ratio,ratio);
    ctx.translate(w/2,h/2);
    ctx.fillStyle = '#22372e';
    const width = field.width*scale, height = field.height*scale;
    ctx.fillRect(-width/2,-height/2,width,height);
    ctx.strokeStyle = '#446051';
    ctx.lineWidth = .5;
    const step = scale*10;
    if (step >= 6) {
      ctx.beginPath();
      for (let x=0; x<width/2; x+=step) for (const u of [x,-x]) {
        ctx.moveTo(u,-height/2); ctx.lineTo(u,height/2);
      }
      for (let y=0; y<height/2; y+=step) for (const v of [y,-y]) {
        ctx.moveTo(-width/2,v); ctx.lineTo(width/2,v);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#bad5b4';
    ctx.strokeRect(-width/2,-height/2,width,height);
    for (const [i,piece] of pieces.entries()) {
      const [x,y] = boxes[i].project(0,0);
      ctx.save();
      ctx.translate(x*scale,-y*scale);
      ctx.rotate(piece.turn*Math.PI/2);
      ctx.scale(scale,-scale);
      ctx.lineWidth = Math.max(.7/scale,.27);
      ctx.lineCap = 'round';
      for (const [pass,path] of paths(piece.commands)) {
        ctx.strokeStyle = piece.colors[pass];
        ctx.stroke(path);
      }
      ctx.restore();
    }

    const flagged = new Set(issues.flatMap(issue=>[issue.i,issue.j]));
    const order = boxes.map((_,i)=>i).filter(i=>i!==selected);
    for (const i of [...order,selected]) {
      const b = boxes[i];
      const x = b.left*scale, y = -b.top*scale;
      ctx.fillStyle = ctx.strokeStyle = flagged.has(i) ? '#ffac80' : i===selected ? '#dcffa6' : '#eaf2e8';
      ctx.lineWidth = i===selected ? 2 : 1;
      ctx.setLineDash(i===selected ? [] : [4,4]);
      ctx.strokeRect(x,y,b.w*scale,b.h*scale);
      ctx.fillRect(x-1,y-18,19,18);
      ctx.fillStyle = '#101813';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(String(i+1),x+5,y-5);
    }
  };
})();
