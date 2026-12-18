(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('en-US');
  const mm = n => n.toFixed(1);
  const position = el('position'), play = el('play'), upload = el('design-file');
  const stage = stitchStage(el('path'), document.querySelector('.scale span'), el('loupe'));
  let confirmed;
  const batch = hoopTools(() => ({
    name:el('design-name').textContent, bounds:index, commands:model.commands,
    colors:colors.slice(), confirmed:confirmed.slice(), turn,
  }));
  const defaults = ['#fff4ce','#ed805a','#7fd4bb','#181a16','#9eb6f1','#dda9cf','#f3c747'];
  let index, model, colors, field, turn, cursor, frame, activePass;
  let request = 0, playing = false, light = false;

  // Analyze once per file or material change, independent of playback.
  const categories = {
    short: 'Short stitches',
    jump: 'Long jumps',
    dense: 'Stitches in dense areas',
  };
  let review, finding;
  function inspect(key, number) {
    stop();
    const points = review[key].examples;
    const entry = points[number];
    if (key === 'jump') el('show-jumps').checked = true;
    finding = {key, number, position:entry.index+1};
    const amount = key === 'dense' ? entry.value + ' hits in 2 × 2 mm' : Number(entry.value.toFixed(2)) + ' mm';
    el('location').textContent = categories[key] + ' · ' + amount + ' · command ' + fmt(finding.position) + ' · 12 mm detail';
    el('another').hidden = points.length < 2;
    el('another').textContent = 'Next example (' + (number+1) + '/' + points.length + ')';
    el('finding').hidden = false;
    seek(finding.position,true);
    if (!number) {
      position.focus({preventScroll:true});
      el('path').scrollIntoView({block:'center', behavior:'instant'});
    }
  }
  function analyze() {
    finding = null;
    el('finding').hidden = true;
    review = StitchInsights.review(model.commands, {
      fabric:el('fabric').value, backing:el('backing').value, profile:el('profile').value,
    });
    const {shortMm, jumpMm, hits, windowMm} = review.limits;
    const rules = {
      short:'Under ' + shortMm + ' mm between needle drops',
      jump:'More than ' + jumpMm + ' mm of continuous travel',
      dense:hits + '+ needle drops in ' + windowMm + ' × ' + windowMm + ' mm',
    };
    for (const key of Object.keys(categories)) {
      const {count,examples} = review[key];
      el(key+'-count').textContent = fmt(count);
      el(key+'-limit').textContent = rules[key];
      el(key+'-view').disabled = !count;
      el(key+'-view').textContent = examples.length ? 'Show on path' : 'None flagged';
    }
  }
  for (const [id,choices] of [['fabric',StitchInsights.fabrics], ['backing',StitchInsights.backings]]) {
    for (const [value,label] of Object.entries(choices)) el(id).add(new Option(label,value));
  }
  for (const id of ['profile','fabric','backing']) {
    el(id).onchange = () => { analyze(); seek(cursor,true); };
  }
  for (const [key,title] of Object.entries(categories)) {
    const box = document.createElement('div');
    const count = document.createElement('span');
    const heading = document.createElement('h3');
    const rule = document.createElement('p');
    const button = document.createElement('button');
    count.id = key+'-count';
    heading.textContent = title;
    rule.id = key+'-limit';
    rule.className = 'sub';
    button.id = key+'-view';
    button.type = 'button';
    button.className = 'plain';
    button.setAttribute('aria-label', 'Show on path · ' + title.toLowerCase());
    button.setAttribute('aria-describedby',rule.id);
    button.onclick = () => inspect(key,0);
    box.append(count,heading,rule,button);
    el('warnings').append(box);
  }
  el('another').onclick = () => inspect(finding.key, (finding.number+1) % review[finding.key].examples.length);
  el('back-review').onclick = () => {
    const target = el(finding.key+'-view');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center',behavior:'instant'});
  };

  function stop() {
    cancelAnimationFrame(frame);
    playing = false;
    play.classList.remove('playing');
    play.textContent = cursor === model.commands.length ? 'Replay' : 'Play';
  }
  function showPass(pass) {
    activePass = pass;
    const list = el('spools');
    for (const [i, btn] of Array.from(list.children).entries()) {
      const hex = colors[i];
      btn.setAttribute('aria-pressed', String(i === pass));
      btn.style.background = hex;
      const [r,g,b] = hex.slice(1).match(/../g).map(v => parseInt(v,16));
      btn.style.color = r*0.299 + g*0.587 + b*0.114 > 150 ? '#131911' : '#ffffff';
    }
    const current = list.children[pass];
    if (current.offsetLeft - list.offsetLeft < list.scrollLeft ||
        current.offsetLeft - list.offsetLeft + current.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = current.offsetLeft - list.offsetLeft - list.clientWidth/2;
    }
    el('thread').value = colors[pass];
    el('thread-name').textContent = 'Edit pass ' + (pass+1) + ' of ' + colors.length;
  }
  function seek(value, reset = false) {
    const {commands} = model;
    const end = Math.max(0, Math.min(value, commands.length));
    if (reset || end < cursor) stage.setup(field,light);
    if (finding && finding.position !== end) {
      finding = null;
      el('finding').hidden = true;
    }
    cursor = end;
    const current = commands[end-1];
    const pass = current?.color ?? 0;
    if (pass !== activePass) showPass(pass);
    position.value = end;
    const count = fmt(index.sewn[end]) + ' / ' + fmt(index.sewn.at(-1)) + ' stitches';
    const command = (current?.kind ?? 'start') + ' · pass ' + (pass+1);
    el('needle-count').textContent = count;
    el('command').textContent = command;
    position.setAttribute('aria-valuetext', count + ', ' + command + ', command ' + fmt(end));
    el('previous').disabled = end === 0;
    el('next').disabled = end === commands.length;
    stage.draw(commands, colors, end, el('show-jumps').checked, Boolean(finding));
    if (!playing || end === commands.length) stop();
  }
  function togglePlay() {
    if (playing) return stop();
    if (cursor === model.commands.length) seek(0);
    playing = true;
    play.textContent = 'Pause';
    play.classList.add('playing');
    let last = performance.now(), progress = cursor;
    function tick(now) {
      progress += Math.max(0, Math.min(now-last, 150)) * Number(el('speed').value) / 1000;
      last = now;
      if (Math.floor(progress) > cursor) seek(Math.floor(progress));
      if (playing) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function setup() {
    const custom = el('field').value === 'custom';
    el('custom').hidden = !custom;
    const verdict = el('verdict');
    const validField = !custom || ['width','height'].every(id => el(id).validity.valid);
    const [width,height] = !validField ? [100,100] : custom
      ? [el('width').valueAsNumber, el('height').valueAsNumber]
      : el('field').value.split('x').map(Number);
    batch.setField(validField ? {width,height} : null);
    field = StitchPath.place(index,width,height,el('align').checked,turn);
    const {clearance,edges,spanX,spanY,margins} = field;
    el('dimensions').textContent = mm(spanX) + ' × ' + mm(spanY) + ' mm';
    el('rotation').textContent = turn ? ' · ' + (90*turn) + '°' : '';
    verdict.toggleAttribute('data-warn',!validField || clearance <= 0);
    // Centering odd tenths splits the remaining space into half-tenths.
    const distance = Math.abs(clearance).toFixed(2).replace(/0$/, '');
    verdict.textContent = !validField ? 'Enter 1–1,000 mm in steps of 0.1. Showing the 100 mm field.'
      : clearance === 0 ? 'Touches the field edge'
      : clearance < 0 ? distance + ' mm outside · ' + edges.join(' / ')
      : distance + ' mm minimum clearance';
    el('offsets').textContent = validField ? Object.entries(margins)
      .map(([key,n]) => key + ' ' + Number(n.toFixed(2))).join(' · ') + ' mm' : '';
    el('path').setAttribute('aria-label', el('design-name').textContent + ', ' +
      el('dimensions').textContent + ', ' + verdict.textContent);
    seek(cursor,true);
  }
  function resetColors() {
    confirmed = model.colors.map(Boolean);
    colors = model.colors.map((hex,i) => hex ?? defaults[i % defaults.length]);
  }
  function show(design, name) {
    const data = StitchPath.indexPath(design.commands);
    if (model) stop();
    index = data;
    model = design;
    cursor = model.commands.length;
    activePass = -1;
    turn = 0;
    position.max = cursor;
    resetColors();
    el('design-name').textContent = name;
    el('design-name').title = name;
    el('source').textContent = model.format;
    el('demo').hidden = model.format === 'Demo';
    el('stitches').textContent = fmt(index.sewn.at(-1));
    el('jumps').textContent = fmt(index.jumps);
    el('trims').textContent = model.format === 'DST' ? '—' : fmt(index.trims);
    el('changes').textContent = fmt(index.changes.length - 1);
    el('color-note').textContent = {
      none:'No thread colors saved. Match the swatches to your chart.',
      dst:'DST thread tags with preview colors for missing tags.',
      pec:'Approximate PEC palette. Check against your thread chart.',
      sample:'Choose a pass to replay from that color.',
    }[model.colorSource];
    el('spools').replaceChildren(...index.changes.map((at,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = i+1;
      button.setAttribute('aria-label','Go to pass ' + (i+1));
      button.addEventListener('click',() => { stop(); seek(at); });
      return button;
    }));
    analyze();
    setup();
    el('import-note').textContent = '';
  }

  let entries = [], selected = -1;
  const picker = el('member');
  function releaseZip() {
    entries = [];
    selected = -1;
    picker.replaceChildren();
    el('archive').hidden = true;
  }
  function sample() {
    request++;
    releaseZip();
    show(ridgeSample(), 'Ridgeline');
  }
  function problem(name,error) {
    el('import-note').textContent = 'Could not open ' + name + '. ' + error.message + ' The previous design is still shown.';
  }
  async function choose(i) {
    if (!entries[i]) return;
    const ticket = ++request;
    const entry = entries[i];
    const stale = () => ticket !== request || entries[i] !== entry;
    stop();
    try {
      const bytes = await entry.read();
      if (stale()) return;
      show(StitchReader.parse(bytes,entry.name),entry.name.split('/').at(-1));
      selected = i;
      picker.selectedIndex = i;
    } catch (error) {
      if (stale()) return;
      picker.selectedIndex = selected;
      problem(entry.name,error);
    }
  }
  async function load(file) {
    const ticket = ++request;
    stop();
    try {
      const zipped = /\.zip$/i.test(file.name);
      const limit = zipped ? StitchArchive.MAX_BYTES : StitchReader.MAX_BYTES;
      if (file.size > limit) throw new Error('Choose a file up to ' + limit / 1048576 + ' MiB.');
      const bytes = await file.arrayBuffer();
      if (ticket !== request) return;
      if (zipped) {
        const next = StitchArchive.list(bytes);
        releaseZip();
        entries = next;
        el('archive-name').textContent = entries.length === 1 ? '1 design in ZIP' : entries.length + ' designs in ZIP';
        picker.replaceChildren(...entries.map(({name},i) => new Option(name, String(i))));
        el('archive').hidden = false;
        await choose(0);
      } else {
        show(StitchReader.parse(bytes,file.name),file.name);
        releaseZip();
      }
    } catch (error) {
      if (ticket === request) {
        picker.selectedIndex = selected;
        problem(file.name,error);
      }
    }
  }

  picker.onchange = () => choose(picker.selectedIndex);
  el('close-archive').onclick = () => {
    // Removing the entries invalidates their reads without cancelling a new file.
    releaseZip();
    el('import-note').textContent = '';
    el('browse').focus();
  };
  el('browse').onclick = () => upload.click();
  upload.onchange = () => {
    const file = upload.files[0];
    upload.value = '';
    if (file) load(file);
  };
  document.ondragover = e => { e.preventDefault(); document.body.classList.add('dropping'); };
  document.ondragleave = e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); };
  document.ondrop = e => {
    e.preventDefault();
    document.body.classList.remove('dropping');
    if (e.dataTransfer.files.length === 1) load(e.dataTransfer.files[0]);
    else el('import-note').textContent = 'Drop one file at a time.';
  };
  el('demo').onclick = sample;
  play.onclick = togglePlay;
  position.oninput = () => { stop(); seek(Number(position.value)); };
  el('previous').onclick = () => { stop(); seek(cursor-1); };
  el('next').onclick = () => { stop(); seek(cursor+1); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  el('rotate').onclick = () => { turn = (turn+1)%4; setup(); };
  for (const id of ['align','field','width','height']) el(id).oninput = setup;
  el('show-jumps').onchange = () => seek(cursor,true);
  el('cloth').onclick = () => {
    light = !light;
    document.querySelector('.board').classList.toggle('light',light);
    el('cloth').setAttribute('aria-pressed',String(light));
    el('cloth').textContent = light ? 'Dark cloth' : 'Light cloth';
    seek(cursor,true);
  };
  el('thread').oninput = () => {
    confirmed[activePass] = true;
    colors[activePass] = el('thread').value;
    showPass(activePass);
    seek(cursor,true);
  };
  el('reset-colors').onclick = () => { resetColors(); showPass(activePass); seek(cursor,true); };
  sample();
  new ResizeObserver(() => seek(cursor,true)).observe(el('path'));
})();
