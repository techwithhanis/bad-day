import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/score.js';
import { badge } from '../src/report.js';

const white = [255, 255, 255];
test('without glare, contrast matches WCAG', () => {
  assert.equal(s.contrast([0, 0, 0], white, 0.05).toFixed(0), '21');
  assert.equal(s.contrast([118, 118, 118], white, 0.05).toFixed(2), '4.54');
});
test('daylight lowers contrast and washes out pale grey, not black', () => {
  assert.ok(s.contrast([0, 0, 0], white) <= 5.01);
  assert.equal(s.washedOut({ color: [175, 185, 178], bg: white, size: 15 }), true);
  assert.equal(s.washedOut({ color: [0, 0, 0], bg: white, size: 15 }), false);
});
test('ramp is clamped at both ends', () => {
  assert.deepEqual([s.ramp(0, 10, 20), s.ramp(15, 10, 20), s.ramp(99, 10, 20)], [100, 50, 0]);
});
test('big buttons survive a bumpy bus and tiny links do not', () => {
  const [big, tiny] = s.shakyTaps([{ x: 0, y: 0, w: 200, h: 60 }, { x: 0, y: 300, w: 20, h: 14 }]);
  assert.ok(big.hit > 0.95);
  assert.ok(tiny.hit < 0.5);
});
test('crowded buttons cause wrong taps', () => {
  const [a] = s.shakyTaps([{ x: 0, y: 0, w: 20, h: 40 }, { x: 20, y: 0, w: 20, h: 40 }]);
  assert.ok(a.wrong > 0.1);
});
test('the same page always gets the same result', () => {
  const t = [{ x: 0, y: 0, w: 30, h: 30 }];
  assert.deepEqual(s.shakyTaps(t), s.shakyTaps(t));
});
test('only fixed buttons can be stuck under the crack', () => {
  const screen = { w: 390, h: 844 };
  assert.equal(s.underCrack({ y: 790, h: 40, fixed: true }, screen), true);
  assert.equal(s.underCrack({ y: 790, h: 40, fixed: false }, screen), false);
});
test('an empty page does not divide by zero', () => {
  assert.equal(s.share(0, 0), 100);
  assert.equal(s.average([]), 0);
});
test('the badge shows the score', () => {
  assert.match(badge(92), /92\/100/);
  assert.notEqual(badge(92).match(/fill="(#[0-9a-f]{6})"\/><g/)[1], badge(20).match(/fill="(#[0-9a-f]{6})"\/><g/)[1]);
});
