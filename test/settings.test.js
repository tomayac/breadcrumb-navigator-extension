/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal stand-ins for `chrome.storage.sync` and `localStorage`.
let syncStore;
let legacyStore;
globalThis.chrome = {
  storage: {
    sync: {
      get: async () => structuredClone(syncStore),
      set: async (items) => Object.assign(syncStore, structuredClone(items)),
    },
  },
};
globalThis.localStorage = {
  getItem: (key) => (key in legacyStore ? legacyStore[key] : null),
};

const { DEFAULT_SETTINGS, loadSettings } = await import('../settings.js');

beforeEach(() => {
  syncStore = {};
  legacyStore = {};
});

test('fresh installs get the defaults', async () => {
  const settings = await loadSettings();
  assert.equal(settings.lookFeel, 'breadcrumb');
  assert.equal(settings.openInForeground, false);
  assert.equal(settings.theme, 'nova-blue');
  assert.equal(syncStore.migrated, true);
});

test('1.x settings are migrated from localStorage once', async () => {
  legacyStore = {
    lookFeel: 'folder',
    selected: 'true',
    styleSheet: 'styles_black_green.css',
    version: '3',
  };
  const settings = await loadSettings();
  assert.equal(settings.lookFeel, 'folder');
  assert.equal(settings.openInForeground, true);
  assert.equal(settings.theme, 'discreet-black');
  assert.equal(syncStore.theme, 'discreet-black');

  // Later changes win over the legacy values.
  syncStore.theme = 'simple-white';
  assert.equal((await loadSettings()).theme, 'simple-white');
});

test('unknown legacy values are ignored', async () => {
  legacyStore = { lookFeel: 'tree', styleSheet: 'styles_gone.css' };
  const settings = await loadSettings();
  assert.equal(settings.lookFeel, DEFAULT_SETTINGS.lookFeel);
  assert.equal(settings.theme, DEFAULT_SETTINGS.theme);
});

test('partial custom themes are completed from the defaults', async () => {
  syncStore = { migrated: true, customTheme: { css: '.crumb{}' } };
  const settings = await loadSettings();
  assert.equal(settings.customTheme.css, '.crumb{}');
  assert.deepEqual(
    settings.customTheme.properties,
    DEFAULT_SETTINGS.customTheme.properties,
  );
});
