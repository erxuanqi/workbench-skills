import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const id = x => typeof x === 'string' && x.trim().length > 0;
const list = x => Array.isArray(x) && x.length > 0;
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);

import { isDeepStrictEqual } from 'node:util';

const numeric = x => Number.isFinite(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER;
const nonempty = x => record(x) && Object.keys(x).length && Object.keys(x).every(id);
const unique = a => a.every(s => id(s.id)) && new Set(a.map(s => s.id)).size === a.length;

export function check({plan, runs}) {
  assert(nonempty(plan) && record(runs), 'Expected plan and runs');
  const failures = [];
  let checked = 0, timed = 0;
  for (const key of Object.keys(runs)) {
    if (!Object.hasOwn(plan, key)) failures.push({route:key, reason:'unplanned'});
  }
  for (const [route, spec] of Object.entries(plan)) {
    const {steps, budgetMs} = spec;
    assert(list(steps) && unique(steps), 'Invalid plan steps');
    if (budgetMs !== undefined) assert(numeric(budgetMs) && budgetMs > 0, 'Invalid frame budget');
    const trace = Object.hasOwn(runs, route) ? runs[route] : [];
    assert(Array.isArray(trace) && unique(trace) && trace.every(s => record(s.state)), 'Invalid run');
    const actual = new Map(trace.map((s, i) => [s.id, i]));
    const order = steps.map(s => s.id);
    if (!isDeepStrictEqual(order, trace.map(s => s.id))) {
      failures.push({route, reason:'sequence', expected:order, observed:trace.map(s => s.id)});
    }
    for (const [i, step] of steps.entries()) {
      const {expect = {}, delta = {}} = step;
      assert(record(expect) && record(delta) && (nonempty(expect) || nonempty(delta)) &&
        [...Object.keys(expect), ...Object.keys(delta)].every(id), 'Missing or invalid assertion');
      assert(!Object.keys(delta).length || (i > 0 && Object.values(delta).every(numeric)), 'Invalid delta');
      const pos = actual.get(step.id);
      if (pos === undefined) continue;
      const {state, maxFrameMs} = trace[pos];
      const fail = (reason, field, expected, observed) =>
        failures.push({route, step:step.id, reason, field, expected, observed});
      checked++;
      for (const [field, expected] of Object.entries(expect)) {
        if (!Object.hasOwn(state, field)) fail('missing', field, expected);
        else if (!isDeepStrictEqual(state[field], expected)) fail('state', field, expected, state[field]);
      }
      for (const [field, change] of Object.entries(delta)) {
        if (!pos || trace[pos-1].id !== steps[i-1].id) {
          fail('no-baseline', field, change);
          continue;
        }
        const before = trace[pos-1].state[field], after = state[field];
        if (!numeric(before) || !numeric(after)) fail('non-numeric', field, change);
        else if (after - before !== change) fail('delta', field, change, after - before);
      }
      if (budgetMs !== undefined) {
        if (!numeric(maxFrameMs) || maxFrameMs < 0) fail('no-timing', 'maxFrameMs', budgetMs);
        else {
          timed++;
          if (maxFrameMs > budgetMs) fail('slow-frame', 'maxFrameMs', budgetMs, maxFrameMs);
        }
      }
    }
  }
  return {checked, timed, failures};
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
