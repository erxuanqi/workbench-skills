import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const nonempty = s => typeof s === 'string' && s.trim().length > 0;
const validId = id => nonempty(id) && id === id.trim();
const frame = n => Number.isSafeInteger(n) && n >= 0;
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function frameRate(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  assert(typeof value === 'string' && /^[1-9]\d*\/[1-9]\d*$/.test(value), 'Invalid fps');
  const [p, q] = value.split('/').map(Number);
  assert(Number.isSafeInteger(p) && Number.isSafeInteger(q), 'Invalid fps');
  return p / q;
}

export function check(data) {
  assert(record(data), 'Expected an object');
  const { total_frames: total, duration_seconds: seconds, shots, assets,
    shared_assets: shared = [], titles, subtitles } = data;
  const fps = frameRate(data.fps);
  assert(frame(total) && total > 0, 'Invalid total_frames');
  assert(Number.isFinite(seconds) && seconds > 0 && Number.isFinite(seconds * fps), 'Invalid duration_seconds');
  assert(Array.isArray(shots) && shots.length, 'Expected shots');
  assert([assets, shared, titles, subtitles].every(Array.isArray), 'Expected arrays for assets and text tracks');

  const failures = [];
  const fail = (path, reason, detail = {}) => failures.push({ path, reason, ...detail });
  const target = seconds * fps;
  if (Math.abs(target - total) > 0.000001)
    fail('total_frames', 'duration-mismatch', { expected: target, actual: total });

  const catalog = new Set();
  const usage = new Map();
  for (const [i, row] of assets.entries()) {
    const path = 'assets[' + i + ']';
    assert(record(row) && validId(row.id), 'Invalid id at ' + path);
    if (catalog.has(row.id)) fail(path, 'duplicate-asset', { id: row.id });
    catalog.add(row.id);
    for (const field of ['title', 'author', 'source', 'license', 'evidence', 'changes']) {
      if (!nonempty(row[field]) || /^(?:unknown|tbd|todo|待补|未知|待确认|待定|未授权)$/i.test(row[field].trim()))
        fail(path + '.' + field, 'missing-record', { id: row.id });
    }
  }
  function link(ids, path, shot) {
    assert(Array.isArray(ids), 'Expected asset references at ' + path);
    for (const id of new Set(ids)) {
      assert(validId(id), 'Invalid asset id at ' + path);
      if (!catalog.has(id)) fail(path, 'unknown-asset', { id });
      if (!usage.has(id)) usage.set(id, { id, shared: false, shots: [] });
      if (shot === null) usage.get(id).shared = true;
      else usage.get(id).shots.push(shot);
    }
  }
  link(shared, 'shared_assets', null);
  let end = 0;
  const names = new Set();
  for (const [i, row] of shots.entries()) {
    const path = 'shots[' + i + ']';
    assert(record(row) && validId(row.id), 'Invalid id at ' + path);
    const { id, start, frames } = row;
    if (names.has(id)) fail(path, 'duplicate-shot', { id });
    names.add(id);
    if (row.assets == null || (Array.isArray(row.assets) && !row.assets.length))
      fail(path, 'uncredited-shot', { id });
    else link(row.assets, path + '.assets', id);
    assert(frame(start) && frame(frames) && frames > 0 && frame(start + frames), 'Invalid shot frames at ' + path);
    if (start !== end) fail(path, start > end ? 'gap' : 'overlap', { expected: end, actual: start, id });
    end = start + frames;
    if (end > total) fail(path, 'past-end', { end, total, id });
  }
  if (end !== total) fail('shots', 'tail-mismatch', { expected: total, actual: end });

  for (const [name, track] of Object.entries({ titles, subtitles })) {
    let last = 0;
    for (const [i, cue] of track.entries()) {
      const path = name + '[' + i + ']';
      assert(Array.isArray(cue) && cue.length === 3 && nonempty(cue[0]), 'Invalid cue at ' + path);
      const [, start, stop] = cue;
      if (!frame(start) || !frame(stop) || start >= stop || stop > total) {
        fail(path, 'cue-range', { start, stop, total });
        continue;
      }
      if (start < last) fail(path, 'cue-order-or-overlap', { earliest: last, start });
      last = Math.max(last, stop);
    }
  }
  return { frames: end, seconds: end / fps, references: [...usage.values()],
    unused: [...catalog].filter(id => !usage.has(id)), failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    assert(process.argv.length === 3, 'Usage: node scripts/check.mjs input.json');
    const report = check(JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')));
    console.log(JSON.stringify(report, null, 2));
    if (report.failures.length) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error.message);
    process.exitCode = 2;
  }
}
