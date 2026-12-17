// Check static URLs against the deployed project prefix. Never fetch remote URLs.
const base = new URL('https://sorelettuce.github.io/creative-portfolio/');

function* references(name, text) {
  if (name.endsWith('.css')) {
    for (const [, link] of text.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/gi)) yield link;
    return;
  }
  for (const [tag] of text.matchAll(/<[a-z][^>]*>/gi)) {
    for (const [, value] of tag.matchAll(/\s(?:href|src|data-atlas|data-preview|data-texture)=["']([^"']*)["']/gi)) {
      yield value;
    }
    const candidates = tag.match(/\ssrcset=["']([^"']*)["']/i)?.[1];
    if (candidates) for (const item of candidates.split(',')) yield item.trim().split(/\s+/)[0];
    if (/property="og:(?:image|url)"/.test(tag)) yield tag.match(/content="([^"]+)"/)?.[1];
  }
}

export function brokenLinks(files) {
  const failures = [];
  for (const [file, text] of files) {
    if (!text) continue;
    for (const raw of references(file, text)) {
      const url = new URL(raw, new URL(file, base));
      if (url.origin !== base.origin) continue;
      const target = decodeURIComponent(url.pathname.slice(base.pathname.length)) || 'index.html';
      const fragment = decodeURIComponent(url.hash.slice(1));
      const missing = !url.pathname.startsWith(base.pathname) || !files.has(target);
      if (!raw || missing || (fragment && !files.get(target)?.includes('id="' + fragment + '"'))) {
        failures.push(file + ' → ' + raw);
      }
    }
  }
  return failures;
}
