import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HtmlValidate } from 'html-validate';

const root = new URL('../', import.meta.url);
const validator = new HtmlValidate({
  extends: ['html-validate:recommended'],
  rules: { 'doctype-style': ['error', { style: 'lowercase' }] },
});

test('the validator catches competing labelable controls and sourceless images', async () => {
  const bad = '<label>Zoom <input type="range"><output>1</output></label><img alt="">';
  const report = await validator.validateString(bad);
  const errors = report.results.flatMap(entry => entry.messages);
  assert.ok(errors.some(message => message.ruleId === 'multiple-labeled-controls'));
  assert.ok(errors.some(message => message.message.includes('src')));
});

test('validate the static HTML source before the browser can repair it', async () => {
  const issues = [];
  for (const page of readdirSync(root).filter(file => file.endsWith('.html'))) {
    const report = await validator.validateString(readFileSync(new URL(page, root), 'utf8'), page);
    for (const entry of report.results) {
      for (const { line, column, message } of entry.messages) {
        issues.push(page + ':' + line + ':' + column + ' ' + message);
      }
    }
  }
  assert.deepEqual(issues, []);
});
