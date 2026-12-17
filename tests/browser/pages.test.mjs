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
