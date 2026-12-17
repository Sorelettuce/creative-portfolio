import { after, before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost';
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain',
};
let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ['--enable-unsafe-swiftshader'],
  });
});
after(async () => browser?.close());

export const open = (page, name = 'stitch.html') => page.goto(origin + '/' + name);

export function browserTest(name, run) {
  test(name, { timeout: 30000 }, async t => {
    const context = await browser.newContext({ deviceScaleFactor: 2, serviceWorkers: 'block' });
    t.after(() => context.close());
    context.setDefaultTimeout(5000);
    const errors = [];
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    // Serve local site resources in memory, without starting a server or contacting a live site.
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice(1).replace(/^creative-portfolio\//,'') || 'index.html';
      const contentType = contentTypes[extname(file)];
      if (url.origin !== origin || !contentType || !/^[a-z0-9_./-]+$/i.test(file)) return route.abort();
      let body;
      try { body = await readFile(new URL('../../' + file, import.meta.url)); }
      catch { return route.fulfill({ status: 404, body: 'Missing file' }); }
      await route.fulfill({ body, contentType });
    });
    const page = await context.newPage();
    await run({ page, context });
    assert.deepEqual(errors, [], 'Uncaught browser errors');
  });
}
