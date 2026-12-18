import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const get = name => readFileSync(new URL('../' + name, import.meta.url));
const page = get('visual-work.html').toString();
test('the production template is a downloadable workbook with no macro project or external links', () => {
  assert.ok(page.includes('href="Patch-Production-Tracker.xlsx" download'));
  const bytes = get('Patch-Production-Tracker.xlsx');
  assert.equal(bytes.readUInt32LE(0), 0x04034b50);
  assert.ok(bytes.includes('xl/worksheets/sheet1.xml'));
  assert.ok(!bytes.includes('xl/vbaProject.bin') && !bytes.includes('xl/externalLinks/'));
});
