/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCrumbs, getKeptCrumbs } from '../crumbs.js';
import { NAVIGABLE_URL_PATTERNS } from '../navigable.js';
import { THEME_PROPERTIES, THEMES, resolveTheme } from '../themes.js';

const summarize = (href) =>
  getCrumbs(href)?.crumbs.map(({ kind, text, href, separator }) => [
    kind,
    text,
    href,
    separator,
  ]);

test('registrable domain root is a single crumb', () => {
  assert.deepEqual(summarize('https://example.com/'), [
    ['host', 'example.com', 'https://example.com/', ''],
  ]);
});

test('each subdomain label links to the host from that label on', () => {
  assert.deepEqual(summarize('https://a.b.example.com/'), [
    ['host', 'a', 'https://a.b.example.com/', ''],
    ['host', 'b', 'https://b.example.com/', '.'],
    ['host', 'example.com', 'https://example.com/', '.'],
  ]);
});

test('multi-part public suffixes stay together', () => {
  assert.deepEqual(summarize('http://www.bbc.co.uk/news'), [
    ['host', 'www', 'http://www.bbc.co.uk/', ''],
    ['host', 'bbc.co.uk', 'http://bbc.co.uk/', '.'],
    ['path', 'news', 'http://www.bbc.co.uk/news', '/'],
  ]);
});

test('private suffixes like github.io count as public suffixes', () => {
  assert.deepEqual(summarize('https://tomayac.github.io/repo/'), [
    ['host', 'tomayac.github.io', 'https://tomayac.github.io/', ''],
    ['path', 'repo', 'https://tomayac.github.io/repo/', '/'],
  ]);
});

test('path crumbs keep the full host and the port', () => {
  assert.deepEqual(summarize('http://docs.example.com:8080/a/b/c.html'), [
    ['host', 'docs', 'http://docs.example.com:8080/', ''],
    ['host', 'example.com', 'http://example.com:8080/', '.'],
    ['path', 'a', 'http://docs.example.com:8080/a/', '/'],
    ['path', 'b', 'http://docs.example.com:8080/a/b/', '/'],
    ['path', 'c.html', 'http://docs.example.com:8080/a/b/c.html', '/'],
  ]);
});

test('a trailing slash is kept on the last crumb and flagged', () => {
  const { crumbs } = getCrumbs('https://example.com/a/b/');
  assert.equal(crumbs.at(-1).href, 'https://example.com/a/b/');
  assert.equal(crumbs.at(-1).trailingSlash, true);
  assert.equal(
    getCrumbs('https://example.com/a/b').crumbs.at(-1).trailingSlash,
    undefined,
  );
});

test('the query is the last crumb and the fragment is dropped', () => {
  assert.deepEqual(summarize('https://example.com/search?q=a%20b#top'), [
    ['host', 'example.com', 'https://example.com/', ''],
    ['path', 'search', 'https://example.com/search', '/'],
    ['query', 'q=a b', 'https://example.com/search?q=a%20b', '?'],
  ]);
  assert.deepEqual(summarize('https://example.com/?q=1'), [
    ['host', 'example.com', 'https://example.com/', ''],
    ['query', 'q=1', 'https://example.com/?q=1', '?'],
  ]);
  assert.equal(getCrumbs('https://example.com/?').crumbs.length, 1);
});

test('percent-encoded segments are decoded for display only', () => {
  const { crumbs } = getCrumbs('https://example.com/caf%C3%A9/%E0%A4%A');
  assert.deepEqual(
    crumbs.map(({ text }) => text),
    ['example.com', 'café', '%E0%A4%A'],
  );
  assert.equal(crumbs[1].href, 'https://example.com/caf%C3%A9/');
});

test('IP addresses and localhost form a single host crumb', () => {
  assert.deepEqual(summarize('http://127.0.0.1:5173/app/'), [
    ['host', '127.0.0.1', 'http://127.0.0.1:5173/', ''],
    ['path', 'app', 'http://127.0.0.1:5173/app/', '/'],
  ]);
  assert.deepEqual(summarize('http://localhost:3000/'), [
    ['host', 'localhost', 'http://localhost:3000/', ''],
  ]);
  assert.deepEqual(summarize('http://[::1]:8000/x'), [
    ['host', '[::1]', 'http://[::1]:8000/', ''],
    ['path', 'x', 'http://[::1]:8000/x', '/'],
  ]);
});

test('URLs that cannot be navigated return null', () => {
  for (const href of [
    'chrome://extensions/',
    'about:blank',
    'file:///Users/me/file.txt',
    'data:text/plain,hi',
    'chrome-extension://abc/popup.html',
    'not a url',
    '',
  ]) {
    assert.equal(getCrumbs(href), null, href);
  }
});

test('HTML in URLs ends up as text, never as markup', () => {
  const { crumbs } = getCrumbs(
    'https://example.com/%3Cimg%20src=x%20onerror=alert(1)%3E?a="<b>"',
  );
  assert.equal(crumbs[1].text, '<img src=x onerror=alert(1)>');
  assert.equal(crumbs[2].text, 'a="<b>"');
});

test('getKeptCrumbs() returns the crumbs that a crumb URL keeps', () => {
  const { crumbs } = getCrumbs('https://a.b.example.com/x/y?q');
  // 0: a, 1: b, 2: example.com, 3: x, 4: y, 5: q
  assert.deepEqual([...getKeptCrumbs(crumbs, 0)], [0, 1, 2]);
  assert.deepEqual([...getKeptCrumbs(crumbs, 1)], [1, 2]);
  assert.deepEqual([...getKeptCrumbs(crumbs, 2)], [2]);
  assert.deepEqual([...getKeptCrumbs(crumbs, 3)], [0, 1, 2, 3]);
  assert.deepEqual([...getKeptCrumbs(crumbs, 5)], [0, 1, 2, 3, 4, 5]);
});

test('every built-in theme sets every theme property', () => {
  const names = THEME_PROPERTIES.map(({ name }) => name).sort();
  for (const [id, theme] of Object.entries(THEMES)) {
    assert.deepEqual(Object.keys(theme.properties).sort(), names, id);
  }
});

test('resolveTheme() falls back to the default and merges custom values', () => {
  assert.deepEqual(
    resolveTheme({ theme: 'gone' }).properties,
    THEMES['nova-blue'].properties,
  );
  const custom = resolveTheme({
    theme: 'custom',
    customTheme: { properties: { '--bn-crumb-color': 'red' }, css: 'a{}' },
  });
  assert.equal(custom.properties['--bn-crumb-color'], 'red');
  assert.equal(custom.properties['--bn-font-size'], '13px');
  assert.equal(custom.css, 'a{}');
});

test('the toolbar button rules match exactly the pages with crumbs to go up to', () => {
  const patterns = NAVIGABLE_URL_PATTERNS.map((pattern) => new RegExp(pattern));
  // What `urlMatches` sees: no fragment, no default port.
  const isNavigable = (href) => {
    const url = new URL(href);
    url.hash = '';
    return patterns.some((pattern) => pattern.test(url.href));
  };
  for (const href of [
    'https://example.com/a',
    'https://example.com/?q=1',
    'https://www.example.com/',
    'http://localhost:8080/app/',
    'https://example.com:8443/x',
  ]) {
    assert.equal(isNavigable(href), true, href);
    assert.ok(getCrumbs(href).crumbs.length > 1, href);
  }
  for (const href of [
    'https://example.com/',
    'https://example.com/#top',
    'https://example.com:443/',
    'http://localhost:3000/',
    'https://example.com/?',
  ]) {
    assert.equal(isNavigable(href), false, href);
    assert.equal(getCrumbs(href).crumbs.length, 1, href);
  }
});
