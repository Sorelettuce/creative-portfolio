function linearChannel(byte) {
  const v = byte / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

// Pick the higher contrast ratio without changing the actual thread color.
function swatchText(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(v => linearChannel(parseInt(v, 16)));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const black = (luminance + 0.05) / 0.05;
  const white = 1.05 / (luminance + 0.05);
  return black >= white ? '#000000' : '#ffffff';
}

// Accept canvas ImageData.data in sRGB. Return at most five dark-to-light swatches.
function photoPalette(pixels, count = 5) {
  const limit = Math.min(5, Math.floor(count));
  if (!(limit > 0) || !pixels?.length) return [];

  // Group similar pixels cheaply, retaining their actual alpha-weighted mean.
  const bins = new Map();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const alpha = pixels[i + 3];
    if (!alpha) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let bin = bins.get(key);
    if (!bin) {
      bin = { r: 0, g: 0, b: 0, weight: 0 };
      bins.set(key, bin);
    }
    bin.r += alpha * r;
    bin.g += alpha * g;
    bin.b += alpha * b;
    bin.weight += alpha;
  }

  // OKLab gives a perceptual lightness and a distance for comparing colors.
  const candidates = Array.from(bins.values(), bin => {
    const rgb = [bin.r, bin.g, bin.b].map(sum => Math.round(sum / bin.weight));
    const [r, g, b] = rgb.map(linearChannel);
    const l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b);
    const m = Math.cbrt(0.21190350 * r + 0.68069955 * g + 0.10739696 * b);
    const s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.62997870 * b);
    const L = 0.21045426 * l + 0.79361779 * m - 0.00407205 * s;
    const a = 1.97799850 * l - 2.42859221 * m + 0.45059371 * s;
    const blue = 0.02590404 * l + 0.78277177 * m - 0.80867577 * s;
    const hex = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    // Compress frequency and reward chroma so small vivid details can survive.
    const importance = Math.cbrt(bin.weight) * (1 + 5 * Math.hypot(a, blue));
    return { rgb, hex, L, a, blue, importance, nearest: Infinity, score: bin.weight };
  });

  // Start with the dominant bin, then favor colors far from all previous picks.
  const palette = [];
  while (palette.length < limit) {
    let pick;
    for (const c of candidates) {
      if (c.score > 0 && (!pick || c.score > pick.score ||
          (c.score === pick.score && c.hex < pick.hex))) pick = c;
    }
    if (!pick) break;
    palette.push(pick);
    for (const c of candidates) {
      if (!c.score) continue;
      const distance = (c.L - pick.L) ** 2 + (c.a - pick.a) ** 2 + (c.blue - pick.blue) ** 2;
      // Also collapse tiny RGB variations around black, where OKLab is sensitive.
      const close = c.rgb.every((v, i) => Math.abs(v - pick.rgb[i]) <= 8);
      c.nearest = Math.min(c.nearest, distance);
      c.score = close || c.nearest < 0.055 ** 2 ? 0 : c.nearest * c.importance;
    }
  }
  return palette.sort((x, y) => x.L - y.L).map(c => c.hex);
}
