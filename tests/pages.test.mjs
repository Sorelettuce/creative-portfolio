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
