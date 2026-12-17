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
