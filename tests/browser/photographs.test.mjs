import assert from 'node:assert/strict';
import { browserTest, open } from './page.mjs';

browserTest('photography is reachable from work and review, with a unique entry per photograph', async ({ page }) => {
  for (const source of ['index.html', 'review.html']) {
    await open(page, source);
    await page.locator('a.project-card[href="visual-work.html"]').click();
    await page.getByRole('heading', { name: 'Near & far' }).waitFor();
    const photos = page.locator('[data-print] img');
    assert.equal(await photos.count(), 15);
    assert.equal(new Set(await photos.evaluateAll(items => items.map(img => img.src))).size, 15);
    assert.equal(await page.locator('#studio [data-print]').count(), 5);
  }
});

browserTest('viewing photos includes a local palette, zoom, next, previous and returning focus', async ({ page }) => {
  await open(page, 'visual-work.html');
  const link = page.locator('[data-print]').first();
  await link.click();
  const viewer = page.locator('#photo-viewer');
  const full = viewer.locator('.photo-stage img');
  assert.equal(await full.getAttribute('alt'), await link.locator('img').getAttribute('alt'));
  await viewer.locator('[data-color]').nth(4).waitFor();
  assert.match(await viewer.locator('[data-color]').first().textContent(), /^#[0-9A-F]{6}$/);
  const download = page.waitForEvent('download');
  await viewer.getByRole('link', { name: /GIMP palette/ }).click();
  assert.match((await download).suggestedFilename(), /\.gpl$/);
  const zoom = viewer.locator('[data-zoom]');
  await zoom.click();
  assert.equal(await zoom.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('ArrowRight');
  assert.equal(await zoom.getAttribute('aria-pressed'), 'false');
  assert.match(await full.getAttribute('src'), /shore\.webp/);
  await viewer.getByRole('button', { name: 'Previous photograph' }).click();
  await page.keyboard.press('ArrowLeft');
  assert.match(await full.getAttribute('src'), /table\.webp/);
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'hidden' });
  assert.ok(await link.evaluate(node => node === document.activeElement));
});

browserTest('contact sheet opens on a phone and keeps movement within the visible photos', async ({ page }) => {
  await page.setViewportSize({ width: 350, height: 730 });
  await open(page, 'visual-work.html');
  const additional = page.locator('#more-photos');
  await additional.locator('summary').click();
  await additional.locator('[data-print]').first().click();
  await page.locator('#photo-viewer [data-color]').last().waitFor();
  assert.equal(await page.locator('#photo-viewer').evaluate(d => d.scrollWidth <= d.clientWidth), true);
  await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('.photo-stage img').getAttribute('src'), /trees\.webp/);
  await page.keyboard.press('Escape');
  await additional.locator('summary').click();
  await page.locator('[data-print]').nth(3).click();
  await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('.photo-stage img').getAttribute('src'), /thread\.webp/);
  await page.keyboard.press('Escape');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
