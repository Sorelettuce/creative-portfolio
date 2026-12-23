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

test('responsive embroidery photo candidates have accurate widths and preserve the original aspect ratio', () => {
  const used = new Set();
  for (const file of ['index.html', 'review.html', 'stitch.html']) {
    for (const [tag, original] of read(file).matchAll(/<img src="(patch-(?:hero|front-texture|finished|detail)\.webp)"[^>]+>/g)) {
      // The 3D viewer and its fallback share one full-resolution texture.
      if (file === 'stitch.html' && original === 'patch-front-texture.webp') continue;
      assert.match(tag, / sizes="[^"]+"/);
      const [width, height] = webpSize(original);
      const candidates = tag.match(/ srcset="([^"]+)"/)[1].split(', ');
      assert.ok(candidates.length >= 2);
      for (const candidate of candidates) {
        const [name, descriptor] = candidate.split(' ');
        const [w, h] = webpSize(name);
        assert.equal(descriptor, w + 'w');
        assert.ok(Math.abs(h - w * height / width) <= 1);
        if (name !== original) {
          assert.ok(w < width);
          used.add(name);
        }
      }
    }
  }
  assert.deepEqual(used, new Set(readdirSync(new URL('thumbnails/', root)).map(name => 'thumbnails/' + name)));
});

test('each portfolio page points to the local monogram favicon', () => {
  assert.match(read('favicon.svg'), /<svg[^>]+viewBox=/);
  for (const file of pages) {
    assert.match(read(file), /<link rel="icon" type="image\/svg\+xml" href="(?:\/creative-portfolio\/)?favicon\.svg">/, file);
  }
});

test('share cards describe the current page and link to the published project and real photo', () => {
  const base = 'https://sorelettuce.github.io/creative-portfolio/';
  const image = readFileSync(new URL('share.jpg', root));
  assert.equal(image.readUInt16BE(0), 0xffd8);
  for (const name of pages.filter(page => page !== '404.html')) {
    const html = read(name);
    const tags = Object.fromEntries([...html.matchAll(/property="og:([^"]+)" content="([^"]+)"/g)].map(([, k, v]) => [k,v]));
    assert.equal(tags.title, html.match(/<title>([^<]+)<\/title>/)[1]);
    assert.equal(tags.description, html.match(/name="description" content="([^"]+)"/)[1]);
    assert.equal(tags.url, base + (name === 'index.html' ? '' : name));
    assert.equal(tags.type, 'website');
    assert.equal(tags.image, base + 'share.jpg');
    assert.ok(tags['image:alt']);
  }
});

test('public pages are crawlable and the hiring preview retains its noindex instruction', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*\r?$/m);
  assert.match(robots, /^Allow: \/\r?$/m);
  assert.doesNotMatch(robots, /^Disallow: .*review/m);
  assert.match(read('review.html'), /name="robots" content="noindex,noarchive"/);
});

test('each portfolio route has one canonical Pages URL, with the home page at the directory root', () => {
  for (const page of pages.filter(file => file !== '404.html')) {
    const links = [...read(page).matchAll(/<link rel="canonical" href="([^"]+)">/g)];
    assert.equal(links.length, 1, page);
    const canonical = 'https://sorelettuce.github.io/creative-portfolio/' + (page === 'index.html' ? '' : page);
    assert.equal(links[0][1], canonical);
  }
});

test('review thumbnails identify the pictured interface, colors or mark rather than a project category', () => {
  const photos = new Map([...read('review.html').matchAll(/<img [^>]*src="([^"]+)"[^>]*alt="([^"]*)"/g)]
    .map(([, src, alt]) => [src, alt]));
  assert.match(photos.get('optimizer-cover.webp'), /listing.*draft|TikTok Shop Optimizer/i);
  assert.match(photos.get('patch-simulation.webp'), /blue.*red|red.*blue/i);
  assert.match(photos.get('patch-hero.webp'), /orange/i);
  assert.match(photos.get('game-cover.webp'), /merge board/i);
  assert.match(photos.get('brand-cover.webp'), /heart.*wordmark/i);
});

test('both production studies share the figure layout for diagrams, models and playback', () => {
  for (const page of ['stitch.html', 'lab.html']) {
    const figures = [...read(page).matchAll(/<figure class="([^"]+)">\s*<div class="viewer-stage/g)];
    assert.ok(figures.length, page);
    for (const [, name] of figures) assert.equal(name, 'viewer-figure');
  }
  assert.match(read('styles.css'), /\.viewer-figure figcaption/);
});

test('the listing title explicitly requests text entry with the existing input limit', () => {
  const field = read('commerce.html').match(/<input [^>]*id="demo-title"[^>]*>/)?.[0];
  assert.match(field, /type="text"/);
  assert.match(field, /maxlength="160"/);
});

test('the browser-only listing form excludes draft text from native submissions if scripts fail', () => {
  const form = read('commerce.html').match(/<form id="listing-demo">[\s\S]*?<\/form>/)?.[0];
  assert.match(form, /id="demo-title"/);
  assert.match(form, /id="demo-description"/);
  assert.doesNotMatch(form, /<(?:input|textarea)\b[^>]*\sname\s*=/i);
});
