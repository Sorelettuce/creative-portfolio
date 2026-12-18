// Read ZIP metadata once. Only decompress the design selected for preview.
// No paths are opened or extracted to disk.
(() => {
  'use strict';
  const MiB = 1024 * 1024;
  const MAX_BYTES = 32 * MiB;
  const invalid = 'Incomplete or inconsistent ZIP. Try the original design file.';
  function check(ok, message = invalid) {
    if (!ok) throw new Error(message);
  }
  const crcTable = Uint32Array.from({length: 256}, (_, value) => {
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    return value;
  });

  async function unpack(data, method, size, expected) {
    let bytes;
    if (method === 0) {
      bytes = data.slice();
    } else {
      let inflater;
      try { inflater = new DecompressionStream('deflate-raw'); }
      catch { throw new Error('This browser cannot unpack ZIPs. Open the DST or PES directly.'); }
      const reader = new Blob([data]).stream().pipeThrough(inflater).getReader();
      bytes = new Uint8Array(size);
      let offset = 0;
      try {
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          if (value.length > size - offset) {
            await reader.cancel();
            throw new Error();
          }
          bytes.set(value, offset);
          offset += value.length;
        }
      } catch { throw new Error('Damaged or oversized ZIP entry. Open the original design file.'); }
      check(offset === size);
    }
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    check((~crc >>> 0) === expected, 'ZIP checksum failed. Get a fresh copy of the design.');
    return bytes;
  }

  function list(buffer) {
    check(buffer instanceof ArrayBuffer, 'Choose a ZIP file.');
    check(buffer.byteLength <= MAX_BYTES, 'Choose a ZIP no larger than 32 MiB.');
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const u16 = p => view.getUint16(p, true);
    const u32 = p => view.getUint32(p, true);
    // Only a comment of at most 65,535 bytes may follow the end record.
    let end = bytes.length - 22;
    const earliest = Math.max(0, end - 65535);
    while (end >= earliest && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
    check(end >= earliest);
    const count = u16(end + 10);
    const directory = u32(end + 16);
    check(count !== 65535 && directory !== 0xffffffff && u32(end + 12) !== 0xffffffff,
      'ZIP64 is unsupported. Open the DST or PES directly.');
    check(u32(end + 4) === 0 && u16(end + 8) === count, 'Choose a single-part ZIP.');
    check(count <= 256, 'Choose a ZIP with at most 256 entries.');
    check(directory + u32(end + 12) === end);
    const designs = [], spans = [], seen = new Set();
    const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
    let pos = directory, total = 0;
    for (let i = 0; i < count; i++) {
      check(pos + 46 <= end && u32(pos) === 0x02014b50);
      const flags = u16(pos + 8), method = u16(pos + 10);
      const crc = u32(pos + 16), packed = u32(pos + 20), size = u32(pos + 24);
      const length = u16(pos + 28), local = u32(pos + 42);
      check(u16(pos + 34) === 0 && ![size, packed, local].includes(0xffffffff),
        'Split archives and ZIP64 are unsupported.');
      check(!(flags & 0x41), 'Choose an unencrypted ZIP.');
      check(!(flags & ~0x80e) && (method === 8 || (method === 0 && size === packed)),
        'Choose a stored or deflated ZIP.');
      total += size;
      check(total <= 64 * MiB, 'Choose a ZIP under 64 MiB when unpacked.');
      const next = pos + 46 + length + u16(pos + 30) + u16(pos + 32);
      check(length > 0 && length <= 1024 && next <= end);
      const raw = bytes.subarray(pos + 46, pos + 46 + length);
      let name;
      try { name = decoder.decode(raw); }
      catch { throw new Error('Use UTF-8 file names or open the DST or PES directly.'); }
      check(!/[\\:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(name)
        && name.replace(/\/$/, '').split('/').every(part => part && part !== '.' && part !== '..'),
        'Unexpected path in ZIP. Choose a different archive.');
      const key = name.normalize('NFC').toLowerCase();
      check(!seen.has(key), 'Duplicate names in ZIP. Open one design directly.');
      seen.add(key);

      // Compare local headers with the directory, including streamed archives
      // that record CRC and sizes in a trailing data descriptor (bit 3).
      check(local + 30 <= directory && u32(local) === 0x04034b50);
      check(u16(local + 6) === flags && u16(local + 8) === method && u16(local + 26) === length);
      const start = local + 30 + length + u16(local + 28);
      let stop = start + packed;
      check(stop <= directory && raw.every((b, j) => b === bytes[local + 30 + j]));
      const matches = (p, allowZeros) => [crc, packed, size].every((n, j) =>
        u32(p + 4*j) === n || (allowZeros && u32(p + 4*j) === 0));
      check(matches(local + 14, flags & 8));
      if (flags & 8) {
        check(stop + 12 <= directory);
        if (u32(stop) === 0x08074b50 && stop + 16 <= directory && matches(stop + 4)) stop += 4;
        check(matches(stop));
        stop += 12;
      }
      spans.push([local, stop]);
      if (/\.(dst|pes)$/i.test(name) && !/(^|\/)(__MACOSX\/|\._)/i.test(name)) {
        check(size <= 8 * MiB, 'Each DST or PES must be 8 MiB or smaller.');
        designs.push({name, read: () => unpack(bytes.subarray(start, start + packed), method, size, crc)});
      }
      pos = next;
    }
    spans.sort((a,b) => a[0] - b[0]);
    check(pos === end && spans.every(([start], i) => !i || start >= spans[i - 1][1]));
    check(designs.length, 'No DST or PES designs found in this ZIP.');
    return designs;
  }

  globalThis.StitchArchive = Object.freeze({MAX_BYTES, list});
})();
