'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseTouchstone: parse } = require('../core/touchstone.ts');
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('RI reads BOM, comments, units and arbitrary reference impedance', () => {
  const data = parse('\uFEFF! measured\r\n# MHz S RI R 75\r\n1000 .3 -.4 ! first\n2000 0 0', '日本語 test.s1p');
  assert.equal(data.reference, 75);
  assert.equal(data.count, 2);
  assert.deepEqual(data.traces.S11[0], { frequencyHz: 1e9, re: .3, im: -.4 });
  assert.equal(data.traces.S11[1].re, 0);
});
test('MA and DB angles are degrees; trailing omitted options use defaults', () => {
  const ma = parse('#\n1 .5 90', 'a.s1p');
  near(ma.traces.S11[0].re, 0); near(ma.traces.S11[0].im, .5);
  const db = parse('# kHz S DB R 50\n1 -20 -90', 'a.s1p');
  near(db.traces.S11[0].im, -.1);
  assert.equal(db.traces.S11[0].frequencyHz, 1000);
});
test('two ports use S11 S21 S12 S22, including wrapped lines', () => {
  const data = parse('# Hz S RI\n1 11 0 21 0\n12 0 22 0', 'a.s2p');
  for (const [name, expected] of Object.entries({ S11: 11, S21: 21, S12: 12, S22: 22 }))
    assert.equal(data.traces[name][0].re, expected);
});
test('four ports use row-major order rather than two-port order', () => {
  const rows = [];
  for (let row = 1; row <= 4; row++) rows.push(Array.from({length:4}, (_,col) => `${row * 10 + col + 1} 0`).join(' '));
  const data = parse('# Hz S RI R 50\n1 ' + rows.join('\n'), 'a.s4p');
  for (let row = 1; row <= 4; row++) for (let col = 1; col <= 4; col++)
    assert.equal(data.traces[`S${row}${col}`][0].re, row * 10 + col);
});
test('reject unsupported formats and malformed or ambiguous data', () => {
  const cases = [
    ['# GHz S RI\n1 0 0', 'a.txt'], ['[Version] 2.0', 'a.s1p'],
    ['1 0 0', 'a.s1p'], ['# GHz Z RI\n1 0 0', 'a.s1p'],
    ['# GHz S RI R 0\n1 0 0', 'a.s1p'], ['# GHz S RI R\n1 0 0', 'a.s1p'],
    ['# Hz S RI\n1 0', 'a.s1p'], ['# Hz S RI\n1 NaN 0', 'a.s1p'],
    ['# Hz S RI\n1 0 0\n1 0 0', 'a.s1p'], ['# Hz S RI\n2 0 0\n1 0 0', 'a.s1p'],
    ['# Hz S MA\n1 -1 0', 'a.s1p'], ['# Hz S DB\n1 10000 0', 'a.s1p'],
    ['# Hz S RI\n-1 0 0', 'a.s1p'], ['# Hz S RI\n1 0 0\n# Hz S RI', 'a.s1p'],
  ];
  for (const [text, name] of cases) assert.throws(() => parse(text, name), undefined, text);
});
test('resource limits reject oversized files and excessive point counts', () => {
  assert.throws(() => parse(' '.repeat(8 * 1024 * 1024 + 1), 'a.s1p'), /8 MiB/);
  assert.throws(() => parse('# Hz S RI\n' + Array.from({length:20001}, (_,i)=>`${i} 0 0`).join('\n'), 'a.s1p'), /20,000/);
});

test('single points, zero amplitude and 101-point traces preserve values and source', () => {
  const single = parse('# Hz S RI\n0 0 0', 'zero.s1p');
  assert.equal(single.sourceName, 'zero.s1p');
  assert.deepEqual(single.traces.S11, [{frequencyHz:0,re:0,im:0}]);
  const data = parse('# GHz S RI\n' + Array.from({length:101},(_,i)=>`${270+i/10} .1 0`).join('\n'), 'long.s1p');
  assert.equal(data.count, 101);
  assert.equal(data.traces.S11.at(-1).frequencyHz, 280e9);
});

test('reject numeric overflow in rendering and DB underflow rather than changing data', () => {
  assert.throws(() => parse('# Hz S RI\n1 1e308 0', 'a.s1p'), /数値範囲/);
  assert.throws(() => parse('# Hz S DB\n1 -10000 0', 'a.s1p'), /数値範囲/);
  assert.throws(() => parse('# GHz S RI\n1e308 0 0', 'a.s1p'), /周波数/);
});
