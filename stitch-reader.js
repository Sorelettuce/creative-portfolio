// Browser-only preview data. Format references and PEC machine palette:
// https://edutechwiki.unige.ch/en/Embroidery_format_DST
// https://edutechwiki.unige.ch/en/Embroidery_format_PEC
// https://edutechwiki.unige.ch/en/Embroidery_format_PES
(() => {
  'use strict';
  const MAX_BYTES = 8 * 1024 * 1024;
  const MAX_COMMANDS = 150000;
  const MAX_COLORS = 256;
  const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

  // Accumulate in integer tenths of a millimeter. Preserve the first move
  // from (0, 0). File origin need not be the middle of the embroidery.
  function timeline(format, palette, source) {
    const commands = [];
    const colors = [palette[0] ?? null];
    let x = 0, y = 0, color = 0, stitches = 0;
    function add(kind, dx = 0, dy = 0) {
      if (commands.length >= MAX_COMMANDS) throw new Error('Preview supports up to 150,000 commands.');
      if (kind === 'color') {
        if (colors.length >= MAX_COLORS) throw new Error('Preview supports up to 256 color blocks.');
        colors.push(palette[++color] ?? null);
      }
      if (kind === 'stitch') stitches++;
      x += dx;
      y += dy;
      commands.push({kind, x: x / 10, y: y / 10, color});
    }
    function finish() {
      if (!stitches) throw new Error('The design contains no stitches.');
      return {format, commands, colors, colorSource: colors.some(Boolean) ? source : 'none'};
    }
    return {add, finish};
  }

  // DST uses a pair of direction bits for each power of three.
  function direction(pair) {
    switch (pair & 3) {
      case 0: return 0;
      case 1: return 1;
      case 2: return -1;
      default: throw new Error('Conflicting direction bits in a DST record.');
    }
  }

  function readDst(bytes) {
    if (bytes.length < 512 || ascii(bytes, 0, 3) !== 'LA:') {
      throw new Error('Expected a 512-byte Tajima DST header.');
    }
    const palette = ascii(bytes, 0, 512).split(/[\r\n]/)
      .filter(line => line.startsWith('TC:'))
      .map(line => /^TC:\s*(#[0-9a-f]{6})(?=,|\s|$)/i.exec(line)?.[1].toLowerCase() ?? null);
    const path = timeline('DST', palette, 'dst');
    // DST stops and color changes share a code. Consecutive jumps may cause
    // a machine-specific trim, so do not invent a trim event here.
    for (let i = 512; i < bytes.length; i += 3) {
      if (i === bytes.length - 1 && bytes[i] === 0x1a) return path.finish();
      if (i + 2 >= bytes.length) {
        throw new Error('Incomplete DST record at byte ' + i + '. Missing end marker.');
      }
      const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
      if (a === 0 && b === 0 && c === 0xf3) {
        // Do not silently preview a prefix when END occurs mid-design.
        for (let j = i + 3; j < bytes.length; j++) {
          if (bytes[j] !== 0 && bytes[j] !== 0x1a && bytes[j] !== 32) {
            throw new Error('Unexpected DST data after the end marker at byte ' + i + '.');
          }
        }
        return path.finish();
      }
      if ((c & 3) !== 3) throw new Error('Invalid DST record at byte ' + i + '.');
      const action = c >> 6;
      if (action === 1) throw new Error('DST sequin mode is unsupported. Choose a standard stitch design.');
      const dx = direction(a) + 3 * direction(b) + 9 * direction(a >> 2)
        + 27 * direction(b >> 2) + 81 * direction(c >> 2);
      const dy = -direction(a >> 6) - 3 * direction(b >> 6) - 9 * direction(a >> 4)
        - 27 * direction(b >> 4) - 81 * direction(c >> 4);
      if (action === 3) {
        if (dx || dy) path.add('jump', dx, dy);
        path.add('color');
      } else {
        path.add(action === 2 ? 'jump' : 'stitch', dx, dy);
      }
    }
    throw new Error('Missing DST end marker. Check that the file is complete.');
  }

  // Brother PEC preview indices 1–64 are approximate. They do not identify
  // a physical thread or capture custom colors from the editable PES header.
  const pecColors = (
    '1a0a94 0f75ff 00934c babdfe ec0000 e4995a cc48ab fdc4fa ' +
    'dd84cd 6bd38a e4a945 ffbd42 ffe600 6cd900 c1a941 b5ad97 ' +
    'ba9c5f faf59e 808080 000000 001cdf df00b8 626262 69260d ' +
    'ff0060 bf8200 f39178 ff6805 f0f0f0 c832cd b0bf9b 65bfeb ' +
    'ffba04 fff06c feca15 f38101 37a923 23465f a6a695 cebfa6 ' +
    '96aa02 ffe3c6 ff99d7 007004 edccfb c089d8 e7d9b4 e90e86 ' +
    'cf6829 408615 db1797 ffa704 b9ffff 228927 b612cd 00aa00 ' +
    'fea9dc fed510 0097df ffff84 cfe774 ffc864 ffc8c8 ffc8c8'
  ).split(' ').map(rgb => '#' + rgb);

  function readPes(bytes) {
    if (bytes.length < 12 || !/^#PES\d{4}$/.test(ascii(bytes, 0, 8))) {
      throw new Error('Expected a Brother PES header.');
    }
    const offset = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8, true);
    const block = offset + 512;
    if (offset < 12 || block + 20 > bytes.length || ascii(bytes, offset, 3) !== 'LA:') {
      throw new Error('The PES machine section has an invalid offset or missing header.');
    }
    const count = bytes[offset + 48] === 255 ? 0 : bytes[offset + 48] + 1;
    const palette = Array.from(bytes.subarray(offset + 49, offset + 49 + count),
      index => pecColors[index - 1] ?? null);
    const path = timeline('PES', palette, 'pec');

    // The 24-bit relative pointer separates commands from thumbnail pixels.
    const size = bytes[block + 2] + 256 * bytes[block + 3] + 65536 * bytes[block + 4];
    const limit = block + size;
    if (size < 21 || limit > bytes.length) throw new Error('Invalid PES stitch section length.');
    let cursor = block + 20;
    function next() {
      if (cursor >= limit) throw new Error('Incomplete command in the PES stitch section.');
      return bytes[cursor++];
    }
    let flags;
    function coordinate(first) {
      if (first < 128) return first < 64 ? first : first - 128;
      if (first & 0x40) throw new Error('Unsupported PEC movement code.');
      flags |= first & 0x30;
      const value = (first & 15) * 256 + next();
      return value < 2048 ? value : value - 4096;
    }
    while (cursor < limit) {
      const first = next();
      if (first === 0xff) {
        // Only check the declared block. Anything beyond it may be thumbnail data.
        if (bytes.subarray(cursor, limit).some(value => value !== 0)) {
          throw new Error('Unexpected PES data after the end marker at byte ' + (cursor - 1) + '.');
        }
        return path.finish();
      }
      if (first === 0xfe) {
        if (next() !== 0xb0 || ![1, 2].includes(next())) {
          throw new Error('Invalid PES color change near byte ' + (cursor - 1) + '.');
        }
        path.add('color');
        continue;
      }
      flags = 0;
      const dx = coordinate(first);
      const dy = -coordinate(next()); // PEC positive Y points down.
      if (flags & 0x20) path.add('trim');
      if (!flags) path.add('stitch', dx, dy);
      else if (dx || dy || (flags & 0x10)) path.add('jump', dx, dy);
    }
    throw new Error('Missing PES end marker before the thumbnail.');
  }

  function parse(input, fileName) {
    const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;
    if (!(bytes instanceof Uint8Array)) throw new Error('Choose a binary embroidery file.');
    if (bytes.byteLength > MAX_BYTES) throw new Error('Choose a design no larger than 8 MiB.');
    if (/\.dst$/i.test(fileName)) return readDst(bytes);
    if (/\.pes$/i.test(fileName)) return readPes(bytes);
    throw new Error('Choose a DST or PES file.');
  }

  globalThis.StitchReader = Object.freeze({parse, MAX_BYTES, MAX_COMMANDS, MAX_COLORS});
})();
