import assert from 'node:assert/strict';
import {test} from 'node:test';
import {archive} from './zip-fixture.mjs';
import '../stitch-archive.js';

const {list, MAX_BYTES} = globalThis.StitchArchive;
test('ZIP reads only requested designs and retains directory names and mixed case', async () => {
  const data = archive([
    {name:'chart.pdf'}, {name:'folder/'}, {name:'__MACOSX/._art.dst'}, {name:'._art.dst'},
    {name:'folder/a.dSt'}, {name:'sample/a.PES', deflate:true, data:'compressed', streamed:'signed'},
    {name:'another/a.PES', streamed:'unsigned'}
  ], 'archive comment');
  data[30 + 'chart.pdf'.length] ^= 1; // Bad CRC on unrelated file.
  const entries = list(data.buffer);
  assert.deepEqual(entries.map(e => e.name), ['folder/a.dSt','sample/a.PES','another/a.PES']);
  const texts = await Promise.all(entries.map(async e => new TextDecoder().decode(await e.read())));
  assert.deepEqual(texts, ['abc','compressed','abc']);
  (await entries[0].read())[0] = 0;
  assert.equal((await entries[0].read())[0], 97);
});

test('unsafe, ambiguous or unavailable entries fail clearly', () => {
  for (const name of ['/a.dst','../a.dst','a/./b.dst','x//b.pes','C:/b.pes','a\\b.pes','a\u0000.dst','\u202e.dst']) {
    assert.throws(() => list(archive([{name}]).buffer), /path/i);
  }
  assert.throws(() => list(archive([{name:'A.DST'}, {name:'a.dst'}]).buffer), /duplicate/i);
  assert.throws(() => list(archive([{name:'a.dst', flags:1}]).buffer), /unencrypted/i);
  assert.throws(() => list(archive([{name:'a.jpg'}]).buffer), /no dst/i);
});

test('rejects bad offsets, mismatched headers, data descriptors and truncated records', () => {
  const data = archive([{name:'a.pes', streamed:'signed'}]);
  const dir = new DataView(data.buffer).getUint32(data.length - 6, true);
  for (const pos of [0,6,8,18,26,28,30,dir-1,dir,dir+42,dir+46,data.length-6]) {
    const damaged = data.slice();
    damaged[pos] ^= 1;
    assert.throws(() => list(damaged.buffer), /ZIP/i);
  }
  for (const length of [0, 3, 22, dir, data.length - 1]) {
    assert.throws(() => list(data.slice(0,length).buffer), /ZIP/i);
  }
  data.fill(255, data.length - 6, data.length - 2);
  assert.throws(() => list(data.buffer), /ZIP64/);
});

test('declared archive, entry and total budgets prevent excessive allocations', () => {
  const MiB = 1024 * 1024;
  assert.throws(() => list(new ArrayBuffer(MAX_BYTES + 1)), /32 MiB/);
  assert.throws(() => list(archive(Array.from({length:257}, (_, i) => ({name:i+'.dst'}))).buffer), /256/);
  assert.throws(() => list(archive([{name:'huge.pes', deflate:true, advertised:8*MiB+1}]).buffer), /8 MiB/);
  assert.throws(() => list(archive([{name:'huge.pdf', deflate:true, advertised:64*MiB+1}]).buffer), /64 MiB/);
});

test('corrupt stored data and deflate size lies fail during selected entry read', async () => {
  const data = archive([{name:'a.pes'}]);
  data[35] ^= 1;
  await assert.rejects(list(data.buffer)[0].read(), /checksum/i);
  for (const advertised of [1024, 100001]) {
    const fake = archive([{name:'a.dst', deflate:true, data:'x'.repeat(100000), advertised}]);
    await assert.rejects(list(fake.buffer)[0].read(), /ZIP/i);
  }
});
