import {crc32, deflateRawSync} from 'node:zlib';

// Construct the records explicitly so malformed headers can be tested
// independently of whichever ZIP writer happens to be installed.
export function archive(files, comment = '') {
  const local = [], central = [];
  let offset = 0;
  for (const {name, data = 'abc', deflate, streamed, advertised, flags = 0} of files) {
    const path = Buffer.from(name);
    const raw = Buffer.from(data);
    const packed = deflate ? deflateRawSync(raw) : raw;
    const header = Buffer.alloc(30);
    const sizes = Buffer.alloc(12);
    sizes.writeUInt32LE(crc32(raw));
    sizes.writeUInt32LE(packed.length, 4);
    sizes.writeUInt32LE(advertised ?? raw.length, 8);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(flags | (streamed ? 8 : 0), 6);
    header.writeUInt16LE(deflate ? 8 : 0, 8);
    if (!streamed) sizes.copy(header, 14);
    header.writeUInt16LE(path.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50);
    header.copy(entry, 6, 4);
    sizes.copy(entry, 16);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, path);
    local.push(header, path, packed);
    offset += header.length + path.length + packed.length;
    if (streamed) {
      const signature = streamed === 'signed' ? Buffer.from([80,75,7,8]) : Buffer.alloc(0);
      local.push(signature, sizes);
      offset += signature.length + sizes.length;
    }
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(Buffer.concat(central).length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(Buffer.byteLength(comment), 20);
  return Uint8Array.from(Buffer.concat([...local, ...central, end, Buffer.from(comment)]));
}
