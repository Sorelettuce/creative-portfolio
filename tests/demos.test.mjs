import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Run the public scripts directly. The stubs cover only the controls used here.
function mount(script, controls, extra = {}) {
  const element = () => ({
    dataset: {},
    children: [],
    addEventListener(type, handler) { this[type] = handler; },
    setAttribute(name, value) { this[name] = value; },
    append(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; },
  });
  for (const key of Object.keys(controls)) controls[key] = Object.assign(element(), controls[key]);
  const document = Object.assign(element(), {
    getElementById: id => controls[id],
    createElement: element,
  });
  runInNewContext(readFileSync(new URL('../' + script, import.meta.url), 'utf8'), {
    document, ...extra,
  }, { filename: script });
  return document;
}

function listingChecker() {
  const form = {
    'listing-demo': {},
    'demo-title': { value: 'Blue Heron Embroidered Patch' },
    'demo-description': {},
    'listing-feedback': {},
  };
  mount('listing-demo.js', form);
  return text => {
    form['demo-description'].value = text;
    form['listing-demo'].submit({ preventDefault() {} });
    return form['listing-feedback'].children[1]?.children.map(note => note.textContent) ?? [];
  };
}
const sample = 'This little blue heron adds a touch of the marsh to a favorite backpack or denim jacket.';

test('Backing names and dimensions used by patch sellers pass the demo', () => {
  const check = listingChecker();
  assert.equal(check('A fun design.').length, 3);
  for (const variant of [
    '3-inch, hook backing', '2½″ wide, sew‑on', 'Hook-and-loop, 76 mm',
    'Iron-on, 3 x 4 in.', 'Hook & loop, 3 1/2 inches', 'Hook backed, 2.5 cm',
    'Can be sewn on. 3 in wide.', '3in patch with Velcro', 'Sew on, 3-1/2 inch',
    'Set of 2 in matching colors. Each is 50 mm, iron on.',
  ]) {
    assert.deepEqual(check(sample + ' ' + variant), [], variant);
  }
});

test('Stock, pack counts and zero sizes do not pass as measurements', () => {
  const check = listingChecker();
  for (const text of [
    'Set of 2 in matching colors.', 'Only 2 in stock.', 'Packed 2 in each order.',
    'Size 0 mm.', 'Width 0.0 inches.', 'Diameter 1/0 inch.',
  ]) {
    const notes = check(sample + ' Iron-on. ' + text);
    assert.equal(notes.length, 1, text);
    assert.match(notes[0], /dimension/i);
  }
  const notes = check(sample + ' A fishing hook design. Width 3 inches.');
  assert.equal(notes.length, 1);
  assert.match(notes[0], /backing/i);
});

test('Hoop readout reports every overflowing side and updates without a canvas', () => {
  const controls = {
    'hoop-canvas': { getContext: () => null },
    'hoop-export': { value: 'small' }, 'hoop-size': { value: '90x90' },
    'hoop-center': { checked: false }, 'hoop-result': {}, 'hoop-status': {},
    'hoop-detail': {}, 'hoop-fallback': {},
  };
  mount('hoop-fit.js', controls);
  assert.equal(controls['hoop-fallback'].hidden, false);
  const measure = (design, field, centered) => {
    controls['hoop-export'].value = design;
    controls['hoop-size'].value = field;
    controls['hoop-center'].checked = centered;
    controls['hoop-center'].change();
    const message = controls['hoop-result'].textContent;
    const bounds = controls['hoop-detail'].textContent;
    assert.ok(bounds.includes(design === 'small' ? '76.2 × 76.2 mm' : '96.0 × 96.2 mm'));
    assert.doesNotMatch(bounds, /stitches/i, 'the hoop comparison has dimensions only');
    assert.ok(controls['hoop-canvas']['aria-label'].includes(message));
    return message;
  };
  assert.match(measure('small', '90x90', false), /4\.4 mm on the left/);
  assert.match(measure('small', '90x90', true), /6\.9 mm minimum clearance/);
  assert.match(controls['hoop-detail'].textContent, /\+11\.3 mm on X/);
  assert.match(measure('small', '100x100', false), /0\.6 mm minimum clearance/);
  for (const centered of [false, true]) {
    const overflow = measure('large', '90x90', centered);
    assert.match(overflow, /3\.1 mm on the top and bottom/);
    assert.match(overflow, /3\.0 mm on the left and right/);
    assert.equal(controls['hoop-status'].dataset.state, 'overflow');
    assert.match(measure('large', '100x100', centered), /1\.9 mm minimum clearance/);
    assert.match(measure('large', '130x180', centered), /17\.0 mm minimum clearance/);
    assert.equal(controls['hoop-status'].dataset.state, 'fit');
  }
});

test('Swatch viewer rebuilds WebGL state, keeps its angle, and resizes without ResizeObserver', () => {
  const draws = [];
  let programs = 0, uploads = 0;
  const gl = {
    createShader: () => ({}), shaderSource() {}, compileShader() {}, getShaderParameter: () => true,
    createProgram: () => ++programs, attachShader() {}, deleteShader() {}, linkProgram() {},
    getProgramParameter: () => true, createBuffer: () => ({}), bindBuffer() {},
    bufferData() { uploads++; }, useProgram() {}, getAttribLocation: () => 0,
    enableVertexAttribArray() {}, vertexAttribPointer() {}, getUniformLocation: () => ({}),
    enable() {}, clearColor() {}, viewport() {}, clear() {}, uniform2f() {},
    drawArrays(type, offset, n) { draws.push(n); },
  };
  let width = 400;
  const canvas = { getContext: () => gl, getBoundingClientRect: () => ({ width, height: 300 }) };
  const controls = {
    'stitch-canvas': canvas, 'stitch-fallback': {}, 'stitch-controls': {},
    'stitch-progress': { value: '100' }, 'stitch-turn': { value: '22' },
    'stitch-reset': {}, 'stitch-count': {}, 'stitch-angle': {},
  };
  const window = { addEventListener(name, fn) { this[name] = fn; } };
  mount('stitch-viewer.js', controls, { window });
  const stage = controls['stitch-canvas'];
  controls['stitch-progress'].value = '50';
  controls['stitch-progress'].input();
  assert.ok(draws[1] < draws[0]);
  let canRecover = false;
  stage.webglcontextlost({ preventDefault() { canRecover = true; } });
  assert.equal(canRecover, true);
  assert.equal(controls['stitch-fallback'].hidden, false);
  width = 550;
  window.resize();
  assert.equal(draws.length, 2);
  stage.webglcontextrestored();
  assert.equal(programs, 2);
  assert.equal(uploads, 2);
  assert.equal(draws[2], draws[1]);
  assert.equal(controls['stitch-angle'].value, '22°');
  assert.equal(controls['stitch-fallback'].hidden, true);
  assert.equal(controls['stitch-controls'].hidden, false);
  assert.equal(stage.width, 550);
  width = 600;
  window.resize();
  assert.equal(stage.width, 600);

  // A failed relink must keep the fallback visible and ignore redraw requests.
  stage.webglcontextlost({ preventDefault() {} });
  gl.getProgramParameter = () => false;
  stage.webglcontextrestored();
  assert.equal(controls['stitch-fallback'].hidden, false);
  assert.equal(controls['stitch-controls'].hidden, true);
  window.resize();
  assert.equal(draws.length, 4);
});

test('Replay draws the selected design, announces whole percentages and stops on completion', async () => {
  const draws = [];
  let tick, loaded = 0;
  const controls = {
    'sequence-canvas': { width: 400, getContext: () => ({ drawImage: (...args) => draws.push(args) }) },
    'sequence-design': { selectedOptions: [{ textContent: 'Sample', dataset: {
      atlas: 'sample.webp', stitches: '4334',
    } }] },
    'sequence-poster': {}, 'sequence-progress': { max: '20' }, 'sequence-value': {},
    'sequence-details': {}, 'sequence-note': {}, 'sequence-play': {},
  };
  const document = mount('stitch-sequence.js', controls, {
    Image: class { async decode() { loaded++; } },
    setInterval(fn) { tick = fn; return 1; },
    clearInterval() { tick = undefined; },
  });
  await new Promise(resolve => setImmediate(resolve));
  const slider = controls['sequence-progress'];
  const play = controls['sequence-play'];
  assert.equal(slider.disabled, false);
  assert.match(controls['sequence-details'].textContent, /4,334 playback stitches/);
  assert.equal(loaded, 0);
  await play.click();
  assert.equal(loaded, 1);
  for (let step = 0; step <= 20; step++) {
    if (step) tick();
    const count = Math.round(4334 * step / 20).toLocaleString('en-US');
    assert.equal(slider['aria-valuetext'], `${step * 5}%, ${count} stitches`);
    assert.deepEqual(draws.at(-1).slice(1, 3), [step % 5 * 400, Math.floor(step / 5) * 400]);
  }
  assert.equal(tick, undefined);
  play.click();
  document.hidden = true;
  document.visibilitychange();
  assert.equal(tick, undefined);
});

test('a bare “in” followed by a comma needs specific size context', () => {
  const check = listingChecker();
  for (const stock of ['Only 2 in, hurry!', 'Got 2 in, ready to ship.', 'Only 2 in , restocking.']) {
    assert.match(check(sample + ' Sew-on. ' + stock)[0], /dimension/i, stock);
  }
  for (const size of ['Width 2 in,', 'Size: 2 in,', '3 × 2 in,', '3in,', '2 inches,', 'Only 2 in, width 45 mm']) {
    assert.deepEqual(check(sample + ' Sew-on. ' + size), [], size);
  }
});

test('heat seal, adhesive and peel-and-stick count, but warnings and exclusions do not', () => {
  const check = listingChecker();
  const text = sample + ' Width 3 inches. ';
  for (const backing of ['Heat-seal','Heat sealed','Adhesive','Self-adhesive','Peel-and-stick','Peel & stick',
    'Do not iron on. Use the sew-on backing.', 'Sewn on, no adhesive.']) {
    assert.deepEqual(check(text + backing), [], backing);
  }
  for (const warning of ['Do not iron on.', 'Don’t iron-on.', 'Never iron on.', 'No adhesive backing.',
    'Not an iron-on patch.', 'Iron-on backing is not available.', 'Not suitable for heat seal.']) {
    assert.match(check(text + warning)[0], /backing/i, warning);
  }
});

test('a shared exclusion covers both backing options but stops at a new offer', () => {
  const check = listingChecker();
  const text = sample + ' Width 3 inches. ';
  for (const warning of ['No adhesive or iron-on backing.', 'Neither iron-on nor sew-on.',
    'Iron-on and hook backing are not offered.', 'No sew-on backing or iron-on backing.']) {
    assert.match(check(text + warning)[0], /backing/i, warning);
  }
  for (const offered of ['Iron-on or sew-on backing.', 'No adhesive or iron-on. Use sew-on.',
    'No adhesive, sew-on only.', 'Neither adhesive nor heat seal, but hook backing is available.']) {
    assert.deepEqual(check(text + offered), [], offered);
  }
});
