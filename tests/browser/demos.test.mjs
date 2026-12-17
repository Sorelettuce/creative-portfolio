import assert from 'node:assert/strict';
import { browserTest, open } from './page.mjs';

browserTest('the published patch viewer rotates, zooms, resets and recovers after context loss', async ({page}) => {
  await open(page);
  const canvas = page.locator('#patch-canvas');
  const fallback = page.locator('#patch-fallback');
  const zoom = page.locator('#patch-zoom');
  const edge = page.getByRole('button', {name:'Edge', exact:true});
  await canvas.waitFor();
  await edge.click();
  assert.equal(await edge.getAttribute('aria-pressed'), 'true');
  await canvas.press('ArrowRight');
  assert.equal(await edge.getAttribute('aria-pressed'), 'false');
  await canvas.press('=');
  assert.equal(await zoom.inputValue(), '125');
  await canvas.evaluate(el => {
    window.contextLoss = el.getContext('webgl').getExtension('WEBGL_lose_context');
    window.contextLoss.loseContext();
  });
  await fallback.waitFor();
  assert.ok(await zoom.isHidden());
  await page.evaluate(() => window.contextLoss.restoreContext());
  await canvas.waitFor();
  assert.equal(await zoom.inputValue(), '125');
  await page.getByRole('button', { name:'Reset view' }).click();
  assert.equal(await zoom.inputValue(), '115');
  assert.ok(await fallback.isHidden());
});

browserTest('the product photo stays usable when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const create = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...options) {
      return type === 'webgl' ? null : create.call(this, type, ...options);
    };
  });
  await open(page);
  const photo = page.locator('#patch-fallback img');
  await photo.evaluate(img => img.decode());
  assert.ok(await photo.isVisible());
  assert.ok(await page.locator('#patch-controls').isHidden());
  assert.ok(await page.locator('#patch-canvas').isHidden());
});

browserTest('each range has a stable label and a separate associated output', async ({page}) => {
  await open(page);
  for (const [id, name] of [['patch-zoom','Zoom'],['sequence-progress','Progress']]) {
    const field = page.locator('#' + id);
    assert.deepEqual(await field.evaluate(input => Array.from(input.labels, label => label.textContent)), [name]);
    assert.equal(await page.locator('output[for="' + id + '"]').count(), 1);
    assert.equal(await page.locator('label[for="' + id + '"] output').count(), 0);
  }
});

browserTest('keyboard rotation and panning announce the changed view inside an interactive canvas', async ({page}) => {
  await open(page);
  const view = page.getByRole('application', {name:/Rotatable model/});
  const live = page.locator('#patch-view-status');
  await view.press('ArrowRight');
  assert.match(await live.innerText(), /Rotation -9°, tilt 13°/);
  await view.press('=');
  await view.press('=');
  await view.press('Shift+ArrowRight');
  assert.match(await live.innerText(), /zoom 135%.*Horizontal offset [1-9]/);
  await view.press('Tab');
  assert.ok(await page.getByRole('button', {name:'Front',exact:true}).evaluate(el => el.matches(':focus')));
});

browserTest('the listing check keeps its heading when feedback changes', async ({ page }) => {
  await open(page,'commerce.html');
  const check = page.getByRole('button',{name:'Check listing'});
  const heading = page.getByRole('heading',{name:'Review feedback'});
  await check.click();
  assert.ok(await heading.isVisible());
  assert.match(await page.locator('#listing-feedback').innerText(), /3 details/);
  await page.locator('#demo-description').fill(
    'A 3-inch embroidered blue heron sew-on patch suitable for a favorite backpack or denim jacket.'
  );
  await check.click();
  assert.ok(await heading.isVisible());
  assert.match(await page.locator('#listing-feedback').innerText(), /passed/);
});

browserTest('the hoop chart redraws the current measurements after Manrope loads', async ({page}) => {
  let release;
  const gate = new Promise(resolve => {release = resolve;});
  await page.route('**/manrope.woff2', async route => {await gate; await route.fallback();});
  await page.addInitScript(() => {
    window.labelsAfterLoad = [];
    const paint = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(label, ...args) {
      if ([...document.fonts].some(font => font.family === 'Manrope' && font.status === 'loaded')) window.labelsAfterLoad.push(label);
      paint.call(this, label, ...args);
    };
  });
  const loaded = open(page, 'lab.html');
  await page.locator('#hoop-export').selectOption('large');
  assert.deepEqual(await page.evaluate(() => window.labelsAfterLoad), []);
  release();
  await loaded;
  await page.waitForFunction(() => window.labelsAfterLoad.includes('96.0 × 96.2 mm'));
});

browserTest('hoop feedback uses a single status announcement that updates on recentering', async ({page}) => {
  await open(page,'lab.html');
  const status = page.getByRole('status');
  assert.equal(await status.getAttribute('aria-live'), null);
  assert.match(await status.innerText(), /Out of bounds/);
  await page.locator('#hoop-center').check();
  assert.match(await status.innerText(), /minimum clearance/);
});

browserTest('visible zoom instructions name the working plus and minus keys', async ({page}) => {
  await open(page);
  const canvas = page.locator('#patch-canvas');
  const zoom = page.locator('#patch-zoom');
  await canvas.waitFor();
  assert.match(await page.locator('#patch-instructions').innerText(), /\+ and − keys/);
  await canvas.press('Shift+=');
  assert.equal(await zoom.inputValue(), '125');
  await canvas.press('-');
  assert.equal(await zoom.inputValue(), '115');
});

browserTest('an unreadable sequence leaves its poster and an actionable playback message', async ({page}) => {
  await page.route('**/be-different-sequence.webp', route => route.fulfill({
    contentType:'image/webp', body:'not a readable image'
  }));
  await open(page);
  const play = page.locator('#sequence-play');
  await play.click();
  await page.getByText(/Playback could not load/).waitFor();
  assert.ok(await page.locator('#sequence-poster').isVisible());
  assert.ok(await page.locator('#sequence-canvas').isHidden());
  assert.ok(await page.locator('#sequence-progress').isDisabled());
});

browserTest('the replay scales its drawing buffer for high-DPI screens and resizing', async ({page}) => {
  await open(page);
  await page.locator('#sequence-play').click();
  const canvas = page.locator('#sequence-canvas');
  await canvas.waitFor();
  const quality = () => canvas.evaluate(el => ({
    width: el.width, height: el.height, expected: el.clientWidth * devicePixelRatio
  }));
  const desktop = await quality();
  assert.equal(desktop.width, desktop.expected);
  assert.equal(desktop.height, desktop.expected);
  await page.setViewportSize({width:375,height:700});
  await page.waitForFunction(() => {
    const el = document.querySelector('#sequence-canvas');
    return el.width === el.clientWidth * devicePixelRatio;
  });
  assert.ok((await quality()).width < desktop.width);
});

browserTest('the poster needs no atlas until scrubbing, then playback reuses the download', async ({page}) => {
  let requests = 0;
  page.on('request', request => {
    if (request.url().endsWith('-sequence.webp')) requests++;
  });
  await open(page);
  const poster = page.locator('#sequence-poster');
  await poster.scrollIntoViewIfNeeded();
  await poster.evaluate(img => img.decode());
  assert.equal(requests, 0);
  const slider = page.locator('#sequence-progress');
  await slider.press('ArrowLeft');
  await page.locator('#sequence-canvas').waitFor();
  assert.match(await slider.getAttribute('aria-valuetext'), /^95%/);
  await page.locator('#sequence-play').click();
  assert.equal(requests, 1);
});

browserTest('playback retries a failed download without reloading the page', async ({page}) => {
  await page.route('**/be-different-sequence.webp', route => route.abort(), {times:1});
  await open(page);
  const play = page.locator('#sequence-play');
  await play.click();
  await page.getByText(/Press Play to retry/).waitFor();
  await play.click();
  await page.locator('#sequence-canvas').waitFor();
  assert.ok(await page.locator('#sequence-progress').isEnabled());
  assert.doesNotMatch(await page.locator('#sequence-note').innerText(), /retry/);
});

browserTest('Home restores the starting view and default zoom from the viewer keyboard', async ({page}) => {
  await open(page);
  const canvas = page.locator('#patch-canvas');
  await canvas.waitFor();
  await canvas.press('ArrowRight');
  await canvas.press('=');
  await canvas.press('Home');
  assert.equal(await page.locator('#patch-zoom').inputValue(), '115');
  assert.match(await page.locator('#patch-view-status').innerText(), /Rotation -18°, tilt 13°.*zoom 115%/);
  assert.match(await page.locator('#patch-instructions').innerText(), /Home/);
  assert.equal(await canvas.evaluate(c => document.activeElement === c), true);
});

browserTest('printed stitch totals and hoop dimensions agree with playback and the measured exports', async ({page}) => {
  const markup = await (await open(page)).text();
  const printed = id => markup.match(new RegExp(`id="${id}"[^>]*>([^<]+)<`))[1];
  const designs = page.locator('#sequence-design');
  const dimensions = await designs.locator('option').first().getAttribute('data-dimensions');
  for (const id of ['sequence-details', 'sequence-value']) {
    assert.equal(await page.locator('#' + id).textContent(), printed(id));
  }
  const options = await designs.locator('option').evaluateAll(nodes => nodes.map(option => option.dataset));
  for (const [index, option] of options.entries()) {
    await designs.selectOption({index});
    const count = Number(option.stitches).toLocaleString('en-US');
    assert.equal(await page.locator('#sequence-details').textContent(), `${option.format} · ${option.dimensions} mm · ${count} playback stitches`);
    assert.equal(await page.locator('#sequence-value').textContent(), `100% · ${count} stitches`);
  }
  await open(page, 'lab.html');
  const choices = page.locator('#hoop-export');
  for (const [index, label] of (await choices.locator('option').allTextContents()).entries()) {
    await choices.selectOption({index});
    const detail = await page.locator('#hoop-detail').textContent();
    const measurement = label.split(' · ').at(-1);
    assert.ok(detail.includes(measurement), measurement);
    assert.doesNotMatch(detail, /stitches|commands/i);
    if (!index) assert.equal(measurement, dimensions + ' mm');
  }
});
