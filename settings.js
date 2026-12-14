/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEFAULT_THEME, THEMES } from './themes.js';

export const DEFAULT_SETTINGS = {
  lookFeel: 'breadcrumb',
  openInForeground: false,
  theme: DEFAULT_THEME,
  customTheme: {
    properties: { ...THEMES[DEFAULT_THEME].properties },
    css: '',
  },
};

// Stylesheet file names that versions 1.x stored in `localStorage`.
const LEGACY_STYLESHEETS = {
  'styles_blue_yellow.css': 'nova-blue',
  'styles_black_green.css': 'discreet-black',
  'styles_simple_white.css': 'simple-white',
  'styles_simple_blue.css': 'simple-blue',
};

/**
 * Reads the settings that versions 1.x kept in the extension origin's
 * `localStorage`, which extension pages can still read after the update.
 * @returns {object} Only the settings that were present.
 */
const readLegacySettings = () => {
  const legacy = {};
  try {
    const lookFeel = localStorage.getItem('lookFeel');
    if (lookFeel === 'breadcrumb' || lookFeel === 'folder') {
      legacy.lookFeel = lookFeel;
    }
    const selected = localStorage.getItem('selected');
    if (selected !== null) {
      legacy.openInForeground = selected === 'true';
    }
    const theme = LEGACY_STYLESHEETS[localStorage.getItem('styleSheet')];
    if (theme) {
      legacy.theme = theme;
    }
  } catch {
    // `localStorage` is unavailable, for example in the service worker.
  }
  return legacy;
};

/**
 * Loads the settings from `chrome.storage.sync`, migrating the 1.x settings
 * from `localStorage` the first time.
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
export const loadSettings = async () => {
  const stored = await chrome.storage.sync.get(null);
  if (!stored.migrated) {
    const legacy = readLegacySettings();
    Object.assign(stored, legacy);
    await chrome.storage.sync.set({ ...legacy, migrated: true });
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    customTheme: { ...DEFAULT_SETTINGS.customTheme, ...stored.customTheme },
  };
};

/**
 * Saves a subset of the settings.
 * @param {Partial<typeof DEFAULT_SETTINGS>} changes
 */
export const saveSettings = (changes) => chrome.storage.sync.set(changes);
