import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const id = x => typeof x === 'string' && x.trim().length > 0;
const list = x => Array.isArray(x) && x.length > 0;
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);

import { isDeepStrictEqual } from 'node:util';

const integer = Number.isSafeInteger;
const keyed = entries => Object.fromEntries(entries);
const flip = (value, min, max) => min + (max - value);

export function check({min, max, dimensions, observed}) {
  assert(integer(min) && integer(max) && min < max && integer(max - min), 'Invalid scale');
  assert(record(dimensions) && Object.keys(dimensions).length, 'Expected dimensions');
  const items = new Set();
  const groups = Object.entries(dimensions).map(([key, {direct, reverse, middle}]) => {
    assert(id(key) && Array.isArray(direct) && Array.isArray(reverse), 'Invalid dimension');
    const questions = [...direct, ...reverse];
    assert(list(questions), 'Empty dimension');
    for (const q of questions) {
      assert(id(q) && !items.has(q), 'Invalid or duplicate item');
      items.add(q);
    }
    const lo = min * questions.length, hi = max * questions.length;
    assert([lo, hi, hi-lo].every(integer), 'Score exceeds safe integer range');
    assert(Array.isArray(middle) && middle.length === 2 && middle.every(integer) &&
      lo <= middle[0] && middle[0] <= middle[1] && middle[1] <= hi, 'Invalid middle band');
    return {key, questions, reversed:new Set(reverse), lo, hi, middle};
  });
  const cases = [], failures = [];
  const generate = (name, answers) => {
    const valid = [...items].every(q => Object.hasOwn(answers,q) &&
      integer(answers[q]) && min <= answers[q] && answers[q] <= max);
    const expected = {valid};
    if (valid) {
      const scores = [], bands = [];
      for (const {key, questions, reversed, middle:[a,b]} of groups) {
        const score = questions.reduce((sum,q) =>
          sum + (reversed.has(q) ? flip(answers[q],min,max) : answers[q]), 0);
        scores.push([key,score]);
        bands.push([key,score < a ? 'low' : score > b ? 'high' : 'middle']);
      }
      expected.scores = keyed(scores);
      expected.bands = keyed(bands);
    }
    cases.push({name, answers, expected});
  };
  const constant = value => keyed([...items].map(q => [q, value]));
  generate('uniform-min', constant(min));
  generate('uniform-max', constant(max));
  for (const q of items) {
    const base = constant(min);
    generate('change:' + q, {...base, [q]:max});
    generate('under:' + q, {...base, [q]:min-1});
    generate('over:' + q, {...base, [q]:max+1});
    delete base[q];
    generate('omit:' + q, base);
  }
  function reach({questions, reversed, lo}, goal) {
    let remaining = goal - lo;
    return questions.map(q => {
      const amount = Math.min(max-min, remaining);
      remaining -= amount;
      const value = min + amount;
      return [q, reversed.has(q) ? flip(value,min,max) : value];
    });
  }
  const baseline = keyed(groups.flatMap(g => reach(g, g.middle[0])));
  for (const g of groups) {
    const [a,b] = g.middle;
    for (const target of new Set([g.lo, a-1, a, b, b+1, g.hi])) {
      if (target < g.lo || target > g.hi) continue;
      generate('total:' + g.key + ':' + target, {...baseline, ...keyed(reach(g,target))});
    }
  }
  let compared = 0;
  if (observed !== undefined) {
    assert(record(observed), 'Expected observed object');
    const names = new Set(cases.map(c => c.name));
    for (const name of Object.keys(observed)) if (!names.has(name)) failures.push({name, reason:'unknown'});
    for (const {name, expected} of cases) {
      if (!Object.hasOwn(observed, name)) {
        failures.push({name, reason:'missing'});
        continue;
      }
      compared++;
      if (!isDeepStrictEqual(observed[name], expected)) {
        failures.push({name, reason:'mismatch', expected, observed:observed[name]});
      }
    }
  }
  return {compared, failures, cases};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    assert(process.argv.length === 3, 'Usage: node scripts/check.mjs input.json');
    const result = check(JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')));
    console.log(JSON.stringify(result, null, 2));
    if (result.failures.length) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error.message);
    process.exitCode = 2;
  }
}
