import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from './check.mjs';

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'));

test('synthetic example passes', () => assert.deepEqual(check(demo()).failures, []));
test('double grant and lost world flag both fail', () => {
  const d = demo();
  d.runs.upgrade[2].state.coins += 5;
  d.runs.upgrade[3].state.bridge = false;
  assert.deepEqual(check(d).failures.map(f => f.reason), ['delta','state','delta']);
});
test('reports timing separately, exact budget passes', () => {
  const d = demo();
  d.runs.upgrade[0].maxFrameMs = 100;
  d.runs.upgrade[1].maxFrameMs = 101;
  delete d.runs.upgrade[2].maxFrameMs;
  assert.deepEqual(check(d).failures.map(f => f.reason), ['slow-frame','no-timing']);
  delete d.plan.upgrade.budgetMs;
  assert.equal(check(d).timed, 0);
});
test('never computes deltas across a missing event', () => {
  const d = demo();
  d.runs.upgrade.splice(1,1);
  assert.deepEqual(check(d).failures.map(f => f.reason), ['sequence','no-baseline']);
});
test('requires real numbers and saved fields', () => {
  const d = demo();
  delete d.runs.upgrade[0].state.bridge;
  d.runs.upgrade[0].state.coins = '10';
  assert.deepEqual(check(d).failures.map(f => f.reason).sort(), ['missing','non-numeric','state']);
});
test('detects incomplete plans and duplicate ids', () => {
  const d = demo();
  d.runs.upgrade.push(d.runs.upgrade[0]);
  assert.throws(() => check(d));
  d.runs = {};
  assert.equal(check(d).failures[0].reason, 'sequence');
  d.plan.upgrade.steps[0].delta = {coins:10};
  assert.throws(() => check(d));
});
