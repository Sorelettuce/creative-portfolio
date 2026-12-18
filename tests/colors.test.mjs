import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../colors.js', import.meta.url), 'utf8');
const extract = runInNewContext(source + '\nphotoPalette');
const palette = (...args) => Array.from(extract(...args));
const rgba = (...colors) => new Uint8ClampedArray(colors.flat());
const gray = n => [n, n, n, 255];

test('orders colors by perceptual lightness, including equally bright RGB channels', () => {
  const pixels = rgba(gray(255), [255, 0, 0, 255], [0, 255, 0, 255], gray(0), [0, 0, 255, 255]);
  assert.deepEqual(palette(pixels), ['#000000', '#0000FF', '#FF0000', '#00FF00', '#FFFFFF']);
});

test('retains a 1% red accent among five more common neutrals', () => {
  const pixels = rgba(...Array.from({ length: 99 }, (_, i) => gray(15 + (i % 5) * 55)),
    [255, 20, 50, 255]);
  const colors = palette(pixels);
  assert.equal(colors.length, 5);
  assert.ok(colors.includes('#FF1432'));
});

test('ignores transparent samples and incomplete pixels', () => {
  assert.deepEqual(palette(rgba()), []);
  assert.deepEqual(palette(rgba([255, 0, 0, 0], [20, 30, 40])), []);
  assert.deepEqual(palette(rgba([255, 0, 0, 0], [15, 32, 199, 255])), ['#0F20C7']);
});

test('preserves a solid color and collapses near-duplicates across bin boundaries', () => {
  assert.deepEqual(palette(rgba([11, 24, 185, 255])), ['#0B18B9']);
  assert.equal(palette(rgba(gray(127), gray(128), gray(129))).length, 1);
  assert.equal(palette(rgba(gray(0), gray(1), gray(2))).length, 1);
});

test('is independent of pixel order and does not mutate its input', () => {
  const colors = Array.from({ length: 256 }, (_, i) => [i, (i * 7) % 256, 255 - i, 255]);
  const pixels = rgba(...colors);
  const original = pixels.slice();
  const result = palette(pixels, 99);
  assert.deepEqual(pixels, original);
  assert.deepEqual(result, palette(rgba(...colors.reverse())));
  assert.equal(new Set(result).size, 5);
  for (const hex of result) assert.match(hex, /^#[0-9A-F]{6}$/);
});

test('respects shorter limits and uses the dominant color first', () => {
  const pixels = rgba(gray(0), gray(128), gray(255), gray(128));
  assert.deepEqual(palette(pixels, 0), []);
  assert.deepEqual(palette(pixels, 1), ['#808080']);
  assert.equal(palette(pixels, 2).length, 2);
});
