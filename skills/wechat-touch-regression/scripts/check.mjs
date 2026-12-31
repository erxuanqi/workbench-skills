import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const id = x => typeof x === 'string' && x.trim().length > 0;
const list = x => Array.isArray(x) && x.length > 0;
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);

const rect = r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[2] > 0 && r[3] > 0;
const contains = ([x,y,w,h], [a,b,c,d]) => x <= a && y <= b && x+w >= a+c && y+h >= b+d;
const overlap = ([x,y,w,h], [a,b,c,d]) => x < a+c && a < x+w && y < b+d && b < y+h;
const inside = ([x,y,w,h], [a,b]) => x <= a && a < x+w && y <= b && b < y+h;
const center = ([x,y,w,h]) => [x+w/2, y+h/2];

export function check({devices, scenes, samples}) {
  assert(list(devices) && record(scenes) && Object.keys(scenes).length && Array.isArray(samples), 'Invalid matrix');
  const screens = new Map(), pending = new Set(), failures = [];
  for (const [scene, required] of Object.entries(scenes)) {
    assert(id(scene) && list(required) && required.every(id) && new Set(required).size === required.length, 'Invalid scene');
  }
  for (const d of devices) {
    const frame = [0, 0, d.width, d.height];
    assert(id(d.id) && !screens.has(d.id) && rect(frame) && rect(d.safe) && contains(frame, d.safe), 'Invalid device');
    assert(Array.isArray(d.blocked) && d.blocked.every(r => rect(r) && contains(frame, r)), 'Invalid blocked area');
    screens.set(d.id, d);
    for (const scene of Object.keys(scenes)) pending.add(JSON.stringify([d.id, scene]));
  }
  for (const {device, scene, controls, taps} of samples) {
    assert(pending.delete(JSON.stringify([device, scene])), 'Unknown or repeated sample');
    assert(Array.isArray(controls) && Array.isArray(taps), 'Invalid sample');
    const d = screens.get(device), seen = new Map(), tested = new Set();
    const fail = (reason, detail) => failures.push({device, scene, reason, detail});
    for (const c of controls) {
      assert(id(c.id) && !seen.has(c.id) && rect(c.box) && rect(c.hit), 'Invalid control');
      for (const key of ['box', 'hit']) {
        if (!contains(d.safe, c[key])) fail('unsafe', [c.id, key]);
        if (d.blocked.some(r => overlap(r, c[key]))) fail('blocked', [c.id, key]);
      }
      if (!inside(c.hit, center(c.box))) fail('missed-center', c.id);
      for (const other of seen.values()) {
        if (overlap(c.hit, other.hit)) fail('overlap', [other.id, c.id]);
        if (overlap(c.box, other.box)) fail('visual-overlap', [other.id, c.id]);
      }
      seen.set(c.id, c);
    }
    for (const {want, at, got} of taps) {
      assert((want === null || seen.has(want)) && (got === null || id(got)), 'Invalid tap target');
      assert(Array.isArray(at) && at.length === 2 && at.every(Number.isFinite) &&
        inside([0,0,d.width,d.height], at), 'Invalid tap point');
      const hits = controls.filter(c => inside(c.hit, at)).map(c => c.id);
      if (want === null ? hits.length : hits.length !== 1 || hits[0] !== want) fail('geometry', {at, want, hits});
      if (got !== want) fail('event', {at, want, got});
      tested.add(want);
    }
    for (const name of scenes[scene]) {
      if (!seen.has(name)) fail('missing-control', name);
      else if (!tested.has(name)) fail('untested', name);
    }
  }
  for (const key of pending) {
    const [device, scene] = JSON.parse(key);
    failures.push({device, scene, reason:'missing-sample'});
  }
  return {checked:samples.length, planned:samples.length + pending.size, failures};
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
