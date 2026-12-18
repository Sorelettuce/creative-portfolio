import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../stitch-reader.js';

const { parse, MAX_BYTES, MAX_COMMANDS, MAX_COLORS } = globalThis.StitchReader;

// Hand-encoded command streams keep the suite independent of customer files.
const end = [0, 0, 0xf3];
function dst(records, tags = '') {
  const data = new Uint8Array(512 + records.length).fill(32);
  data.set(new TextEncoder().encode('LA:Test\rST: 999\r' + tags));
  data.set(records, 512);
  return data;
}

function pes(stream, indices = [5], offset = 28) {
  const block = offset + 512;
  const size = 20 + stream.length;
  const data = new Uint8Array(block + size + 30);
  data.set(new TextEncoder().encode('#PES0001'));
  new DataView(data.buffer).setUint32(8, offset, true);
  data.set([76, 65, 58], offset);
  data.set([indices.length - 1, ...indices], offset + 48);
  data.set([size, size >> 8, size >> 16, 0x31, 0xff, 0xf0], block + 2);
  data.set(stream, block + 20);
  data[block + size] = 0xff; // Thumbnail byte must never repair missing END.
  return data;
}

test('DST decodes every weight and sign, jumps, stops and extended thread headers', () => {
  const input = dst([0xa5, 0xa5, 0xa7, 0x5a, 0x5a, 0x1b, 0, 0, 0xc3, 0x42, 0, 3, ...end, 0x1a],
    'TC:#ABCDEF,Color one,1\rTC:invalid\r');
  const design = parse(input.buffer, 'example.DST');
  assert.equal(design.format, 'DST');
  assert.equal(design.colorSource, 'dst');
  assert.deepEqual(design.colors, ['#abcdef', null]);
  assert.deepEqual(design.commands, [
    {kind: 'jump', x: 12.1, y: 12.1, color: 0},
    {kind: 'stitch', x: 0, y: 0, color: 0},
    {kind: 'color', x: 0, y: 0, color: 1},
    {kind: 'stitch', x: -0.1, y: -0.1, color: 1}
  ]);
});

test('DST does not guess trims or colors and honors the legacy final byte', () => {
  const design = parse(dst([1, 0, 3, 1, 0, 131, 2, 0, 131, 0, 0, 131, 0x1a]), 'old.dst');
  assert.deepEqual(design.commands.map(c => c.kind), ['stitch', 'jump', 'jump', 'jump']);
  assert.deepEqual(design.colors, [null]);
  assert.equal(design.colorSource, 'none');
});

test('DST rejects conflicting bits, sequin mode, bad flags, absent END and empty designs', () => {
  const read = records => parse(dst(records), 'bad.dst');
  assert.throws(() => read([3, 0, 3, ...end]), /direction/i);
  assert.throws(() => read([0, 0, 0x43, ...end]), /sequin/i);
  assert.throws(() => read([1, 0, 2, ...end]), /record/i);
  assert.throws(() => read([1, 0, 3]), /end/i);
  assert.throws(() => read([1, 0, 3, 0, 0]), /end/i);
  assert.throws(() => read([1, 0, 131, ...end]), /no stitches/i);
});

test('PES honors offsets, signed long/short coordinates on either axis and palette indices', () => {
  const binary = pes([
    0x7f, 0x40,             // -1, -64 in screen coordinates
    0x90, 0x64, 3,          // jump +100, +3
    63, 0x8f, 0x38,         // stitch +63, -200
    0xfe, 0xb0, 2,          // color change
    0x8f, 0xff, 0xa0, 0x01, // trim then travel -1, +1
    0x88, 0x00, 0x87, 0xff, // stitch -2048, +2047
    0xff
  ], [5, 20], 70000);
  const wrapped = new Uint8Array(binary.length + 10);
  wrapped.set(binary, 5);
  const design = parse(wrapped.subarray(5, 5 + binary.length), 'test.PES');
  assert.equal(design.format, 'PES');
  assert.equal(design.colorSource, 'pec');
  assert.deepEqual(design.colors, ['#ec0000', '#000000']);
  assert.deepEqual(design.commands, [
    {kind: 'stitch', x: -0.1, y: 6.4, color: 0},
    {kind: 'jump', x: 9.9, y: 6.1, color: 0},
    {kind: 'stitch', x: 16.2, y: 26.1, color: 0},
    {kind: 'color', x: 16.2, y: 26.1, color: 1},
    {kind: 'trim', x: 16.2, y: 26.1, color: 1},
    {kind: 'jump', x: 16.1, y: 26, color: 1},
    {kind: 'stitch', x: -188.7, y: -178.7, color: 1}
  ]);
});

test('PES allows large command blocks and keeps unknown thread values unassigned', () => {
  const stream = new Uint8Array(66001);
  stream.set([1, 2], 65998);
  stream[66000] = 0xff;
  const result = parse(pes(stream, [255]), 'wide.pes');
  assert.equal(result.commands.length, 33000);
  assert.equal(result.commands.at(-1).y, -0.2);
  assert.deepEqual(result.colors, [null]);
});

test('PES never decodes outside the declared stitch section', () => {
  const read = data => parse(data, 'broken.pes');
  const offset = pes([1, 1, 0xff]);
  offset[11] = 255;
  assert.throws(() => read(offset), /offset/i);
  const short = pes([0, 0, 0xff]);
  assert.throws(() => read(short.slice(0, -31)), /length/i);
  assert.throws(() => read(pes([1, 1])), /end/i);
  assert.throws(() => read(pes([1, 1, 0xfe, 0xb0])), /incomplete/i);
  assert.throws(() => read(pes([1, 1, 0x80])), /incomplete/i);
  assert.throws(() => read(pes([1, 1, 0, 0x80])), /incomplete/i);
  assert.throws(() => read(pes([1, 1, 0xc0, 0, 1, 0xff])), /unsupported/i);
});

test('rejects renamed files and enforces size, command and thread limits', () => {
  assert.throws(() => parse(pes([1, 0, 0xff]), 'renamed.dst'), /header/i);
  assert.throws(() => parse(dst(end), 'renamed.pes'), /header/i);
  assert.throws(() => parse(dst(end), 'renamed.exe'), /DST.*PES/i);
  assert.throws(() => parse(new Uint8Array(MAX_BYTES + 1), 'big.dst'), /8 MiB/);
  assert.throws(() => parse(pes(new Uint8Array((MAX_COMMANDS + 1) * 2)), 'big.pes'), /commands/i);
  assert.throws(() => parse(dst([...Array(MAX_COLORS).fill([0, 0, 0xc3]).flat(), ...end]), 'big.dst'), /color/i);
});

test('premature end markers cannot hide records, while normal padding and thumbnails work', () => {
  const file = dst([1,0,3, ...end, 0x1a,0,32]);
  assert.equal(parse(file,'ok.dst').commands.length, 1);
  const damaged = dst([1,0,3, ...end, 1,0,3, ...end]);
  assert.throws(() => parse(damaged,'partial.dst'), /DST.*after.*end/i);
  assert.throws(() => parse(dst([1,0,3,1]),'cut.dst'), /incomplete DST.*515.*end/i);
  assert.equal(parse(pes([1,0,255,0]),'ok.pes').commands.length,1);
  assert.throws(() => parse(pes([1,0,255,1,0,255]),'partial.pes'), /PES.*after.*end/i);
});

test('invalid PEC changes give a color-specific error instead of showing invented passes', () => {
  const change = flag => pes([1,0,254,176,flag,1,0,255], [5,20]);
  assert.throws(() => parse(change(99),'bad.pes'), /PES.*color/i);
  assert.throws(() => parse(pes([1,0,254,42,2,255]),'bad.pes'), /PES.*color/i);
  for (const flag of [1,2]) assert.equal(parse(change(flag),'good.pes').colors.length,2);
});
