import assert from 'node:assert/strict';
import { browserTest, open } from './page.mjs';

browserTest('the gallery opens an image from the selected link, with no empty image on initial load', async ({ page }) => {
  for (const file of ['stitch.html', 'brand.html', 'game.html', 'commerce.html', 'lab.html']) {
    await open(page, file);
    const triggers = page.locator('.lightbox-trigger');
    const dialog = page.locator('dialog.lightbox');
    assert.equal(await page.locator('img:not([src]), img[src=""]').count(), 0, file);
    const hasGallery = await triggers.count() > 0;
    assert.equal(await dialog.count(), Number(hasGallery));
    if (!hasGallery) continue;
    const link = triggers.first();
    await link.click();
    const image = dialog.locator('img');
    assert.equal(await image.getAttribute('src'), await link.evaluate(a => a.href));
    assert.equal(await image.getAttribute('alt'), await link.locator('img').getAttribute('alt'));
    assert.ok(await dialog.isVisible());
  }
});

browserTest('close and Escape release the full photo between gallery views', async ({ page }) => {
  await open(page, 'brand.html');
  const photos = page.locator('.lightbox-trigger');
  const dialog = page.locator('dialog.lightbox');
  const image = dialog.locator('img');
  for (const i of [0, 1]) {
    const link = photos.nth(i);
    await link.click();
    assert.equal(await image.getAttribute('src'), await link.evaluate(a => a.href));
    const photo = await image.elementHandle();
    if (i === 0) await page.getByRole('button', { name: 'Close' }).click();
    else await page.keyboard.press('Escape');
    await image.waitFor({ state: 'detached' });
    assert.equal(await photo.getAttribute('src'), null);
    assert.equal(await dialog.locator('[data-lightbox-caption]').textContent(), '');
  }
});
