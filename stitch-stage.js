(() => {
  // Retain completed thread segments on an offscreen surface. During playback
  // only the new stitches need to be drawn. A backward seek starts a new pass.
  globalThis.stitchStage = (canvas, ruler, loupe) => {
    const ctx = canvas.getContext('2d');
    const layer = document.createElement('canvas');
    const pen = layer.getContext('2d');
    let drawn, map, scale, w, h, light;
    function setup(field, pale) {
      light = pale;
      drawn = 0;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      canvas.width = layer.width = Math.round(w * dpr);
      canvas.height = layer.height = Math.round(h * dpr);
      pen.scale(dpr, dpr);
      const cx = w/2, cy = h/2 - 5;
      scale = Math.min((w-36)/(field.extentX*2), (h-57)/(field.extentY*2));
      map = (x, y) => {
        const [u,v] = field.project(x, y);
        return [cx + scale*u, cy - scale*v];
      };
      ruler.style.width = Math.max(0, scale*10) + 'px';
      ruler.parentElement.hidden = scale < 1 || scale*10 > w/5;
      pen.fillStyle = light ? '#e9e6da' : '#101813';
      pen.fillRect(0, 0, w, h);
      const fw = field.width * scale, fh = field.height * scale;
      pen.fillStyle = light ? '#fcfaf0' : '#1b2b26';
      pen.fillRect(cx-fw/2, cy-fh/2, fw, fh);
      pen.lineWidth = 1;
      pen.strokeStyle = light ? '#4e63521a' : '#d8ffed13';
      // Collapse the minor grid on overview scales, including extreme files.
      const step = 10 * scale;
      if (step >= 6) {
        pen.beginPath();
        for (let x = cx % step; x < w; x += step) {
          pen.moveTo(x,0); pen.lineTo(x,h);
        }
        for (let y = cy % step; y < h; y += step) {
          pen.moveTo(0,y); pen.lineTo(w,y);
        }
        pen.stroke();
      }
      pen.strokeStyle = light ? '#32553b60' : '#c9ffda45';
      pen.setLineDash([3,5]);
      pen.beginPath();
      pen.moveTo(0,cy); pen.lineTo(w,cy); pen.moveTo(cx,0); pen.lineTo(cx,h);
      pen.stroke();
      pen.setLineDash([]);
      pen.strokeStyle = field.clearance <= 0 ? (light ? '#bc4414' : '#ff9765') : (light ? '#577347' : '#a7c69a');
      pen.strokeRect(cx-fw/2, cy-fh/2, fw, fh);
      pen.font = '11px monospace';
      pen.textAlign = 'center';
      pen.fillStyle = pen.strokeStyle;
      pen.fillText(field.width + ' × ' + field.height + ' mm', cx, cy-fh/2-8);
      pen.lineCap = pen.lineJoin = 'round';
    }
    // Redraw from the path rather than enlarging the pixels on the main canvas.
    // Keep the same physical scale at every field size and angle.
    function detail(commands, colors, end, travel, needleX, needleY) {
      const lens = loupe.getContext('2d');
      const size = loupe.width, center = size/2, unit = size/12;
      loupe.classList.toggle('right', needleX < w/2);
      lens.fillStyle = light ? '#fcfaf0' : '#1b2b26';
      lens.fillRect(0,0,size,size);
      lens.lineCap = 'round';
      let [u,v] = map(0,0);
      let x = (u-needleX)/scale, y = (v-needleY)/scale;
      for (let i = 0; i < end; i++) {
        const cmd = commands[i];
        [u,v] = map(cmd.x,cmd.y);
        const nextX = (u-needleX)/scale, nextY = (v-needleY)/scale;
        const jump = cmd.kind === 'jump';
        if ((cmd.kind === 'stitch' || (jump && travel)) &&
            Math.min(x,nextX) <= 6.2 && Math.max(x,nextX) >= -6.2 &&
            Math.min(y,nextY) <= 6.2 && Math.max(y,nextY) >= -6.2) {
          lens.beginPath();
          lens.setLineDash(jump ? [7,6] : []);
          lens.moveTo(center+x*unit, center+y*unit);
          lens.lineTo(center+nextX*unit, center+nextY*unit);
          lens.strokeStyle = jump ? (light ? '#942f50' : '#f792b4') : colors[cmd.color];
          lens.lineWidth = unit*(jump ? 0.08 : 0.24);
          lens.stroke();
          if (!jump) {
            lens.beginPath();
            lens.arc(center+nextX*unit, center+nextY*unit, 2.2,0,Math.PI*2);
            lens.fillStyle = light ? '#181f19' : '#ffffff';
            lens.fill();
          }
        }
        x = nextX;
        y = nextY;
      }
      lens.setLineDash([]);
      lens.beginPath();
      lens.arc(center,center,unit*0.54,0,Math.PI*2);
      lens.lineWidth = 9;
      lens.strokeStyle = '#101813';
      lens.stroke();
      lens.lineWidth = 5;
      lens.strokeStyle = '#ffad6f';
      lens.stroke();
    }
    function draw(commands, colors, end, travel, mark = false) {
      if (end < drawn) throw new Error('Reset the stage before seeking backwards.');
      let [x,y] = drawn ? map(commands[drawn-1].x, commands[drawn-1].y) : map(0,0);
      let style;
      pen.beginPath();
      for (let i = drawn; i < end; i++) {
        const cmd = commands[i];
        const [u,v] = map(cmd.x,cmd.y);
        if (cmd.kind === 'stitch' || (travel && cmd.kind === 'jump')) {
          const jump = cmd.kind === 'jump';
          const key = jump ? -1 : cmd.color;
          if (style !== key) {
            pen.stroke();
            pen.beginPath();
            pen.setLineDash(jump ? [4,4] : []);
            pen.lineWidth = jump ? 1.2 : Math.max(0.65, Math.min(3.6, scale * 0.27));
            pen.strokeStyle = jump ? (light ? '#942f50' : '#f792b4') : colors[key];
            style = key;
          }
          pen.moveTo(x,y);
          pen.lineTo(u,v);
        }
        [x,y] = [u,v];
      }
      pen.stroke();
      drawn = end;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(layer,0,0);
      loupe.hidden = !mark;
      if (mark) detail(commands, colors, end, travel, x, y);
      if (end && (end !== commands.length || mark)) {
        ctx.scale(canvas.width/w,canvas.height/h);
        ctx.beginPath();
        ctx.arc(x,y,mark ? 9 : 5,0,Math.PI*2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#10241e';
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = mark ? '#ffb088' : '#ffffff';
        ctx.stroke();
      }
    }
    return {setup, draw};
  };
})();
