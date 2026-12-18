(() => {
  'use strict';
  const mm = value => Number(value.toFixed(2)) + ' mm';

  function describe({kind,i,j,distance}) {
    const pair = 'Pieces ' + (j+1) + ' and ' + (i+1);
    if (kind === 'gap') return pair + ' have only ' + mm(distance) + ' between them.';
    if (kind === 'overlap') return pair + ' overlap.';
    if (kind === 'touch') return pair + ' touch.';
    return 'Piece ' + (i+1) + (distance ? ' extends ' + mm(-distance) + ' outside the field.' : ' touches the edge.');
  }

  globalThis.hoopTools = snapshot => {
    const el = id => document.getElementById(id);
    const canvas = el('batch-canvas'), select = el('piece'), add = el('add-piece');
    const x = el('piece-x'), y = el('piece-y'), gap = el('piece-gap');
    const note = el('batch-note'), check = el('batch-check');
    let pieces = [], selected = 0, field, plan;

    function showRuns() {
      if (!el('sequence-list').open) return;
      el('batch-runs').replaceChildren(...plan.runs.map(({hex,key,steps}) => {
        const row = document.createElement('li');
        const swatch = document.createElement('span');
        swatch.style.backgroundColor = hex;
        const label = key.startsWith('?') ? 'Unknown thread' : hex;
        row.append(swatch,label + ' · ' + steps.map(step =>
          'Piece ' + (step.piece+1) + ', pass ' + (step.index+1) + ' (' +
          step.count.toLocaleString('en-US') + ' stitches)').join(' → '));
        return row;
      }));
    }

    function schedule() {
      plan = HoopOrder.plan(pieces,{together:el('whole').checked});
      const title = {minimum:'Minimum for preview colors',whole:'Piece order',suggestion:'Suggested order'};
      const count = Math.max(0,plan.runs.length-1);
      el('order-count').textContent = title[plan.mode] + ' · ' + count +
        (count === 1 ? ' change' : ' changes') + ' · ' + (plan.baseline-count) + ' saved';
      el('batch-runs').replaceChildren();
      showRuns();
    }

    const valid = () => [x,y,gap].every(input=>input.validity.valid);
    const dimensions = () => ({...field,gap:gap.valueAsNumber});

    function draw() {
      if (!pieces.length || !field || !valid()) return;
      const result = HoopLayout.measure(pieces,dimensions());
      drawHoop(canvas,field,pieces,selected,result);
    }
    new ResizeObserver(draw).observe(canvas);

    function refresh() {
      note.textContent = '';
      if (!pieces.length) return;
      const ready = valid() && !!field;
      el('arrange').disabled = !ready;
      add.disabled = !ready || pieces.length >= HoopLayout.maxPieces;
      el('batch-size').textContent = field ? field.width + ' × ' + field.height + ' mm' : 'Check field';
      check.toggleAttribute('data-warn',true);
      if (!ready) {
        canvas.getContext('2d')?.reset();
        canvas.setAttribute('aria-label','Preview unavailable until values are valid');
        el('piece-size').textContent = '';
        check.textContent = field ? 'Use offsets within ±1,000 mm and a gap of 0–100 mm in 0.1 mm steps.'
          : 'Correct the custom field dimensions above to check placement.';
        return;
      }
      const {boxes,edge,closest,issues} = HoopLayout.measure(pieces,dimensions());
      const b = boxes[selected];
      el('piece-size').textContent = Number(b.w.toFixed(1)) + ' × ' + mm(b.h) + ' · ' + (pieces[selected].turn*90) + '°';
      check.toggleAttribute('data-warn',issues.length>0);
      const summary = (issues.length ? 'Check placement' : 'Fits') + ' · ' +
        (edge < 0 ? mm(-edge) + ' outside' : mm(edge) + ' edge clearance') +
        (pieces.length>1 ? ' · ' + mm(closest) + ' closest gap' : '');
      check.textContent = summary;
      if (issues.length) {
        const list = document.createElement('ul');
        for (const issue of issues) {
          const li = document.createElement('li');
          li.textContent = describe(issue);
          list.append(li);
        }
        check.append(list);
      }
      canvas.setAttribute('aria-label',pieces.length + ' in hoop. Selected ' + select.value +
        ', ' + el('piece-size').textContent + '. ' + summary);
      draw();
    }

    function choose(i) {
      selected = i;
      select.selectedIndex = i;
      x.value = pieces[i].x;
      y.value = pieces[i].y;
      refresh();
    }

    function updateList(i) {
      el('layout').hidden = !pieces.length;
      select.replaceChildren(...pieces.map((p,j)=>new Option((j+1) + ' · ' + p.name,String(j+1))));
      schedule();
      if (pieces.length) choose(i);
      else {
        add.disabled = !field;
        note.textContent = 'Layout empty. Add the current design to start again.';
        gap.value = '3';
        add.focus();
      }
    }

    add.onclick = () => {
      if (add.disabled) return;
      const piece = snapshot();
      pieces.push({...piece,x:0,y:0});
      updateList(pieces.length-1);
      select.focus({preventScroll:true});
      el('batch').scrollIntoView({block:'start',behavior:'instant'});
    };
    el('remove-piece').onclick = () => {
      pieces.splice(selected,1);
      updateList(Math.min(pieces.length-1,selected));
      if (pieces.length) select.focus();
    };
    select.onchange = () => choose(select.selectedIndex);
    for (const input of [x,y,gap]) input.oninput = () => {
      if (x.validity.valid && y.validity.valid) {
        pieces[selected].x = x.valueAsNumber;
        pieces[selected].y = y.valueAsNumber;
      }
      refresh();
    };
    el('piece-turn').onclick = () => {
      const piece = pieces[selected];
      piece.turn = (piece.turn+1)%4;
      refresh();
    };
    el('arrange').onclick = () => {
      const arranged = HoopLayout.arrange(pieces,dimensions());
      if (!arranged) {
        note.textContent = 'No grid found. Your layout is unchanged. Try manual placement or a larger field.';
        return;
      }
      pieces = arranged;
      choose(selected);
    };
    el('whole').onchange = schedule;
    el('sequence-list').ontoggle = showRuns;
    return {
      setField(value) {
        field = value;
        if (pieces.length) refresh();
        else add.disabled = !field;
      },
    };
  };
})();
