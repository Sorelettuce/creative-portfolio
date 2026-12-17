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

browserTest('the named filter group exposes a single active choice and updates the project count', async ({ page }) => {
  await open(page, 'index.html');
  const group = page.getByRole('group', { name: 'Filter projects' });
  assert.equal(await group.getByRole('button', { pressed: true }).innerText(), 'All');
  await group.getByRole('button', { name: 'Digital fabrication' }).click();
  assert.equal(await group.getByRole('button', { pressed: true }).innerText(), 'Digital fabrication');
  assert.equal(await page.locator('[data-project]:visible').count(), 1);
  assert.equal(await page.locator('#filter-status').textContent(), '1 project shown');
});

browserTest('gallery thumbnails use smaller variants and still enlarge the original photo', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 680 });
  await open(page, 'stitch.html');
  const link = page.locator('a[href="patch-finished.webp"]');
  const thumbnail = link.locator('img');
  await thumbnail.scrollIntoViewIfNeeded();
  await thumbnail.evaluate(img => img.decode());
  assert.match(await thumbnail.evaluate(img => img.currentSrc), /thumbnails\/patch-finished-720.webp$/);
  await link.click();
  const enlarged = page.locator('dialog.lightbox img');
  await enlarged.evaluate(img => img.decode());
  assert.match(await enlarged.evaluate(img => img.currentSrc), /\/patch-finished.webp$/);
});

browserTest('nested missing paths still show a styled 404 with working project links', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const body = await readFile(new URL('../../404.html', import.meta.url));
  await page.route('**/old/unknown', route => route.fulfill({ status: 404, contentType: 'text/html', body }));
  const response = await open(page, 'creative-portfolio/old/unknown');
  assert.equal(response.status(), 404);
  assert.ok(await page.getByRole('heading', { name: 'Page not found' }).isVisible());
  assert.ok(await page.evaluate(() => [...document.styleSheets].some(sheet => sheet.cssRules.length)));
  await page.getByRole('link', { name: 'Browse selected work' }).click();
  await page.getByRole('heading', { name: 'Selected work' }).waitFor();
  assert.equal(new URL(page.url()).hash, '#work');
});

browserTest('the non-script hoop diagram uses head styles and hides the inactive controls', async ({ page }) => {
  await open(page, 'lab.html');
  assert.equal(await page.locator('head noscript').count(), 1);
  const plain = await page.context().browser().newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
  try {
    const { readFile } = await import('node:fs/promises');
    await plain.route('**/*', async route => {
      const name = new URL(route.request().url()).pathname.split('/').pop();
      const type = { 'lab.html': 'text/html', 'hoop-fit.webp': 'image/webp', 'styles.css': 'text/css' }[name];
      if (!type) return route.abort();
      await route.fulfill({ body: await readFile(new URL('../../' + name, import.meta.url)), contentType: type });
    });
    const plainPage = await plain.newPage();
    await open(plainPage, 'lab.html');
    assert.ok(await plainPage.locator('noscript img').isVisible());
    assert.ok(await plainPage.locator('#hoop-controls').isHidden());
    assert.ok(await plainPage.locator('#hoop-canvas').isHidden());
  } finally {
    await plain.close();
  }
});

browserTest('the hoop centering checkbox has a single working label', async ({ page }) => {
  await open(page, 'lab.html');
  const checkbox = page.getByRole('checkbox', { name: 'Center the design in the field' });
  assert.equal(await checkbox.evaluate(input => input.labels.length), 1);
  assert.equal(await checkbox.evaluate(input => input.labels[0].hasAttribute('for') && input.labels[0].contains(input)), false);
  await page.getByText('Center the design in the field').click();
  assert.ok(await checkbox.isChecked());
});
