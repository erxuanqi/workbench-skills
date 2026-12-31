import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from './check.mjs';

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'));

test('synthetic example passes', () => assert.deepEqual(check(demo()).failures, []));
test('reports omitted devices and missing probes', () => {
  const d = demo();
  d.samples.pop();
  d.samples[0].taps.shift();
  assert.deepEqual(check(d).failures.map(f => f.reason), ['untested', 'missing-sample']);
});
test('flags blocked, unsafe and detached controls together', () => {
  const d = demo();
  d.samples[0].controls[0].hit = [280, 10, 50, 42];
  assert.deepEqual(check(d).failures.map(f => f.reason), ['unsafe','blocked','missed-center','geometry']);
});
test('records overlap and a wrong event even if a probe hits both', () => {
  const d = demo();
  d.samples[1].controls[1].hit = [14, 63, 46, 720];
  d.samples[1].taps[0].got = 'pause';
  assert.deepEqual(check(d).failures.map(f => f.reason), ['overlap', 'geometry', 'event']);
});
test('rejects duplicate samples and missing observations', () => {
  const d = demo();
  d.samples.push(d.samples[0]);
  assert.throws(() => check(d));
  d.samples.pop();
  delete d.samples[0].taps[0].got;
  assert.throws(() => check(d));
});
