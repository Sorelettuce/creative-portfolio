import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { brokenLinks } from './links.mjs';

test('report missing files, anchors, responsive images, CSS assets and paths outside the project', () => {
  const files = new Map([
    ['index.html', `<a href="other.html#available">OK</a><a href="#missing">Broken</a>
      <a href="other.html#lost">Wrong section</a><a href="/somewhere">Wrong site</a>
      <img src="good.webp" srcset="small.webp 1x, good.webp 2x">
      <canvas data-texture="texture.webp"></canvas>
      <a href="https://example.org">External link</a>`],
    ['other.html', '<h1 id="available">Title</h1>'],
    ['style.css', '@font-face{src:url("./unknown.woff2")}'],
    ['good.webp', null],
  ]);
  assert.deepEqual(brokenLinks(files).sort(), [
    'index.html → #missing', 'index.html → other.html#lost', 'index.html → /somewhere',
    'index.html → small.webp', 'index.html → texture.webp', 'style.css → ./unknown.woff2',
  ].sort());
});

test('all local page links, fragment identifiers, gallery assets, scripts and font files resolve', () => {
  const root = new URL('../', import.meta.url);
  const files = new Map();
  for (const file of readdirSync(root, { withFileTypes: true })) {
    if (!file.isFile()) continue;
    const htmlOrStyle = /\.(?:css|html)$/.test(file.name);
    files.set(file.name, htmlOrStyle ? readFileSync(new URL(file.name, root), 'utf8') : null);
  }
  for (const name of readdirSync(new URL('thumbnails/', root))) files.set('thumbnails/' + name, null);
  assert.deepEqual(brokenLinks(files), []);
});
