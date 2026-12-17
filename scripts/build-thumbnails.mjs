// Optional asset rebuild for the static site. Run from any directory with
// ImageMagick 7, or set MAGICK_BIN=convert for ImageMagick 6.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
mkdirSync(new URL('../thumbnails/', import.meta.url), { recursive: true });
for (const photo of ['hero', 'front-texture', 'detail', 'finished']) {
  for (const width of [360, 720]) {
    execFileSync(process.env.MAGICK_BIN || 'magick', [
      'patch-' + photo + '.webp', '-strip', '-resize', width + 'x>', '-quality', '80',
      'thumbnails/patch-' + photo + '-' + width + '.webp'
    ], { cwd });
  }
}

// Shared JPEG for link preview crawlers without WebP support.
execFileSync(process.env.MAGICK_BIN || 'magick', [
  'patch-hero.webp', '-strip', '-resize', '760x>', '-interlace', 'Plane', '-quality', '70',
  'share.jpg'
], { cwd });
