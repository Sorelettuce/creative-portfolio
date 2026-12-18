import assert from 'node:assert/strict';
import { browserTest, open } from './page.mjs';

browserTest('the five storyboard controls jump to the corresponding legible frames with sound off initially', async ({page}) => {
  await open(page, 'visual-work.html#film');
  const video = page.locator('#film video');
  assert.equal(await video.count(), 1);
  assert.ok(await video.evaluate(v => v.muted && v.paused));
  const shots = page.locator('[data-time]');
  assert.equal(await shots.count(), 5);
  for (let i = 0; i < 5; i++) {
    await shots.nth(i).click();
    await page.waitForFunction(t => {
      const v = document.querySelector('video');
      return v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - t) < 0.1;
    }, i * 3 + 1.5);
    assert.equal(await shots.nth(i).getAttribute('aria-current'), 'true');
    assert.equal(await page.locator('[data-time][aria-current=true]').count(), 1);
  }
  await video.evaluate(v => v.play());
  await page.waitForFunction(() => document.querySelector('video').currentTime > 13.6);
  await video.evaluate(v => v.pause());
});
