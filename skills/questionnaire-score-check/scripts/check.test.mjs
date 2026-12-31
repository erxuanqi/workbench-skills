import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from './check.mjs';

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'));

test('synthetic example passes', () => assert.deepEqual(check(demo()).failures, []));
const byName = spec => new Map(check(spec).cases.map(c => [c.name, c]));
test('reverse changes direction and generated frames hit boundaries', () => {
  const cases = byName(demo());
  assert.equal(cases.get('change:p1').expected.scores.pace, 10);
  assert.equal(cases.get('change:p2').expected.scores.pace, 2);
  for (const [score,band] of [[4,'low'],[5,'middle'],[7,'middle'],[8,'high']]) {
    const expected = cases.get('total:pace:'+score).expected;
    assert.deepEqual(expected.scores, {pace:score,focus:9});
    assert.equal(expected.bands.pace, band);
  }
});
test('zero-based scale rejects omissions without rejecting zero', () => {
  const cases = byName({min:0, max:4, dimensions:{x:{direct:[],reverse:['a'],middle:[2,2]}}});
  assert.equal(cases.get('uniform-min').expected.scores.x, 4);
  for (const name of ['omit:a','under:a','over:a']) assert.equal(cases.get(name).expected.valid,false);
});
test('detects a faulty implementation, missing results and stale observations', () => {
  const d = demo();
  const {cases,compared} = check(d);
  assert.equal(compared, 0);
  d.observed = Object.fromEntries(cases.map(({name,answers:a}) => {
    if (Object.keys(a).length !== 5 || Object.values(a).some(v => v < 1 || v > 5)) return [name,{valid:false}];
    const pace = a.p1+6-a.p2, focus = a.f1+a.f2+6-a.f3;
    return [name,{valid:true, scores:{pace,focus},bands:{
      pace:pace < 5 ? 'low' : pace > 7 ? 'high' : 'middle',
      focus:focus < 9 ? 'low' : focus > 9 ? 'high' : 'middle'
    }}];
  }));
  assert.equal(check(d).compared, cases.length);
  assert.deepEqual(check(d).failures, []);
  d.observed['uniform-min'].scores.pace = 2;
  delete d.observed['omit:f1'];
  d.observed.old = {};
  assert.deepEqual(check(d).failures.map(f => f.reason).sort(), ['mismatch','missing','unknown']);
});
test('rejects double-keyed items and impossible thresholds', () => {
  const d = demo();
  d.dimensions.pace.direct.push('f1');
  assert.throws(() => check(d));
  const e = demo();
  e.dimensions.pace.middle = [5,11];
  assert.throws(() => check(e));
});
