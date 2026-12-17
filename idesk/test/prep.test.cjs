'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { allowFrameNavigation, windowPreferences } = require('../desktop/policy.cjs');

const app = 'file:///opt/Test%20App/renderer/index.html';
test('only the exact local document plus anchors can navigate the main window', () => {
  for (const target of [app, app + '#smith']) assert.equal(allowFrameNavigation(target, true, app), true);
  for (const target of ['https://example.org', 'file:///tmp/other.html', 'about:srcdoc', app + '?q=1', app + '/remote'])
    assert.equal(allowFrameNavigation(target, true, app), false);
});
test('only inline about pages can navigate subframes', () => {
  assert.equal(allowFrameNavigation('about:srcdoc', false, app), true);
  assert.equal(allowFrameNavigation('about:blank', false, app), true);
  for (const target of [app, 'https://example.org', 'data:text/html,test'])
    assert.equal(allowFrameNavigation(target, false, app), false);
});
test('the renderer is sandboxed and test storage is non-persistent', () => {
  const p = windowPreferences();
  assert.equal(p.nodeIntegration, false);
  assert.equal(p.contextIsolation, true);
  assert.equal(p.sandbox, true);
  assert.equal(p.webSecurity, true);
  assert.equal(windowPreferences(true).partition.startsWith('persist:'), false);
});
test('v13 preview entry remains intact and isolated from user data', () => {
  const html = fs.readFileSync(join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  assert.equal((html.match(/<button type="button" data-tab=/g) || []).length, 8);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /sandbox="allow-scripts allow-downloads"/);
  assert.match(html, /Pick Max\/Min/);
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:/i);
});
