import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');

test('both routes to the hiring page use the same project review name as the destination', () => {
  const links = [...read('index.html').matchAll(/href="review.html">([^<]+)/g)];
  assert.equal(links.length, 2);
  for (const [, text] of links) assert.match(text, /project review/i);
  assert.match(read('review.html'), /<title>Project review \| Jennifer Raymond<\/title>/);
});

test('the embroidery project card describes the viewer and stitch playback on its linked page', () => {
  const card = read('index.html').match(/<a [^>]*data-project="make web" href="stitch.html">([\s\S]+?)<\/a>/)[1];
  assert.match(card, /[Rr]otate.*replay/);
  assert.doesNotMatch(card, /two archived embroidery exports/);
  const study = read('stitch.html');
  assert.match(study, /id="patch-canvas"/);
  assert.match(study, /id="sequence-canvas"/);
});

test('monospaced labels request system fonts available without a network fetch', () => {
  const style = read('styles.css');
  assert.match(style, /--mono:\s*ui-monospace,\s*monospace;/);
  assert.doesNotMatch(style, /IBM Plex Mono|Cascadia Mono/i);
});

const pages = readdirSync(root).filter(file => file.endsWith('.html'));

// Read the intrinsic size from the WebP header to catch stale markup when a
// portfolio photo is replaced. The site uses lossy, lossless and extended files.
function webpSize(file) {
  const bytes = readFileSync(new URL(file, root));
  switch (bytes.toString('ascii', 12, 16)) {
    case 'VP8 ': return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    case 'VP8L': {
      const packed = bytes.readUInt32LE(21);
      return [1 + (packed & 0x3fff), 1 + ((packed >>> 14) & 0x3fff)];
    }
    case 'VP8X': return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
    default: throw Error('Unsupported image ' + file);
  }
}

test('every static photo reserves its intrinsic size before loading', () => {
  for (const page of pages) {
    for (const [tag] of read(page).matchAll(/<img\b[^>]*>/g)) {
      const src = tag.match(/\bsrc="([^"]+)"/)?.[1];
      assert.ok(src, page);
      const size = ['width', 'height'].map(key => Number(tag.match(new RegExp(key + '="(\\d+)"'))?.[1]));
      assert.deepEqual(size, webpSize(src), page + ' ' + src);
    }
  }
});
