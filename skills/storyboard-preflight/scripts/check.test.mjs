import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from './check.mjs';

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'));
const reasons = d => check(d).failures.map(f => f.reason);

test('adjacent subtitles, crossing cuts and simultaneous titles are allowed', () => {
  const result = check(demo());
  assert.deepEqual(result.failures, []);
  assert.equal(result.seconds, 6);
  assert.deepEqual(result.references.find(r => r.id === 'ridge').shots, ['wide', 'return']);
  assert.equal(result.references.find(r => r.id === 'wind').shared, true);
});
test('offsets do not cancel each other', () => {
  const d = demo();
  d.shots[1].start++;
  assert.deepEqual(reasons(d), ['gap', 'overlap']);
  d.shots[2].frames--;
  assert.ok(reasons(d).includes('tail-mismatch'));
});
test('rational frame rate preserves actual duration', () => {
  const d = demo();
  d.fps = '30000/1001';
  d.duration_seconds = 144 * 1001 / 30000;
  assert.deepEqual(reasons(d), []);
  d.duration_seconds = 4.8;
  assert.deepEqual(reasons(d), ['duration-mismatch']);
});
test('zero, negative, fractional and late cues are invalid', () => {
  for (const range of [[0,0], [-1,5], [3.3,6], [50,145]]) {
    const d = demo();
    d.subtitles = [['test', ...range]];
    assert.deepEqual(reasons(d), ['cue-range']);
  }
  const d = demo();
  d.titles[1][1] = 35;
  assert.deepEqual(reasons(d), ['cue-order-or-overlap']);
});
test('missing credit, detached asset, unresolved source and placeholder evidence are distinct', () => {
  const d = demo();
  d.assets[0].source = ' ';
  d.assets[0].evidence = 'TBD';
  d.shots[1].assets = [];
  d.shared_assets.push('sound2');
  assert.deepEqual(reasons(d), ['missing-record','missing-record','unknown-asset','uncredited-shot']);
  assert.deepEqual(check(d).unused, ['leaf']);
});
test('IDs must be unique per collection', () => {
  const d = demo();
  d.assets.push(d.assets[0]);
  d.shots[1].id = d.shots[0].id;
  assert.deepEqual(reasons(d), ['duplicate-asset','duplicate-shot']);
});
test('reject invalid frame units and absent tracks', () => {
  const d = demo();
  for (const fps of [0,'25','1/0',true]) assert.throws(() => check({...d, fps}), /fps/);
  assert.throws(() => check({...d, subtitles: undefined}), /arrays/);
  for (const length of [0,1.5,-1,'24']) {
    d.shots[0].frames = length;
    assert.throws(() => check(d), /shot frames/);
  }
});
