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
