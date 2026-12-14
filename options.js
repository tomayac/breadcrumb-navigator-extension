/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { getCrumbs } from './crumbs.js';
import { renderCrumbs } from './render.js';
import { loadSettings, saveSettings } from './settings.js';
import {
  THEME_PROPERTIES,
  THEMES,
  applyTheme,
  resolveTheme,
} from './themes.js';

const SAMPLE_URL =
  'https://docs.example.com/guide/getting-started/install.html?lang=en';
const sampleModel = getCrumbs(SAMPLE_URL);
const msg = (key) => chrome.i18n.getMessage(key);

for (const element of document.querySelectorAll('[data-i18n]')) {
  element.textContent = msg(element.dataset.i18n);
}

const settings = await loadSettings();
/** Every preview, so they can be re-rendered when a setting changes. */
const previews = [];

const status = document.getElementById('status');
let statusTimeout;
const showStatus = (text) => {
  status.textContent = text;
  status.classList.add('visible');
  clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => status.classList.remove('visible'), 1500);
};

const persist = async (changes) => {
  try {
    await saveSettings(changes);
    showStatus(msg('saved'));
  } catch (error) {
    // For example, the additional CSS exceeds the per-item sync quota.
    console.error(error);
    showStatus(msg('saveFailed'));
  }
};

const save = (changes) => {
  Object.assign(settings, changes);
  return persist(changes);
};

// `chrome.storage.sync` allows 120 writes per minute, so typing in the custom
// theme editor updates the previews right away and saves once typing pauses.
let saveTimeout;
const saveDebounced = (changes) => {
  Object.assign(settings, changes);
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => persist(changes), 500);
};

/**
 * Creates a live preview of the popup in a shadow root, so that the theme's
 * styles stay isolated from the options page.
 * @param {() => object} getSettings Returns the settings to preview with.
 * @returns {HTMLElement}
 */
const createPreview = (getSettings) => {
  const host = document.createElement('div');
  host.className = 'preview';
  const shadow = host.attachShadow({ mode: 'open' });
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = 'popup.css';
  const customCss = document.createElement('style');
  const page = document.createElement('div');
  page.className = 'page';
  shadow.append(stylesheet, customCss, page);
  page.addEventListener('click', (event) => event.preventDefault());

  const update = () => {
    const previewSettings = getSettings();
    applyTheme(host, customCss, resolveTheme(previewSettings));
    renderCrumbs(page, sampleModel, previewSettings.lookFeel);
  };
  update();
  previews.push(update);
  return host;
};

const updatePreviews = () => previews.forEach((update) => update());

/**
 * Creates a radio button card with a label and a preview.
 * @returns {HTMLLabelElement}
 */
const createChoice = (name, value, label, checked, getSettings) => {
  const choice = document.createElement('label');
  choice.className = 'choice';
  const title = document.createElement('span');
  title.className = 'label';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = name;
  input.value = value;
  input.checked = checked;
  title.append(input, label);
  choice.append(title, createPreview(getSettings));
  return choice;
};

// Navigation style.
const lookFeelChoices = document.getElementById('look-feel');
for (const lookFeel of ['breadcrumb', 'folder']) {
  lookFeelChoices.append(
    createChoice(
      'lookFeel',
      lookFeel,
      msg(lookFeel === 'breadcrumb' ? 'lookFeelBreadcrumb' : 'lookFeelFolder'),
      settings.lookFeel === lookFeel,
      () => ({ ...settings, lookFeel }),
    ),
  );
}
lookFeelChoices.addEventListener('change', async (event) => {
  await save({ lookFeel: event.target.value });
  updatePreviews();
});

// New tabs.
for (const input of document.querySelectorAll(
  'input[name="openInForeground"]',
)) {
  input.checked = String(settings.openInForeground) === input.value;
  input.addEventListener('change', () =>
    save({ openInForeground: input.value === 'true' }),
  );
}

// Themes.
const themeChoices = document.getElementById('themes');
const customSection = document.getElementById('custom-theme');
const themeIds = [...Object.keys(THEMES), 'custom'];
for (const theme of themeIds) {
  themeChoices.append(
    createChoice(
      'theme',
      theme,
      msg(theme === 'custom' ? 'themeCustom' : THEMES[theme].nameKey),
      settings.theme === theme,
      () => ({ ...settings, theme, lookFeel: 'breadcrumb' }),
    ),
  );
}
customSection.hidden = settings.theme !== 'custom';
themeChoices.addEventListener('change', async (event) => {
  customSection.hidden = event.target.value !== 'custom';
  await save({ theme: event.target.value });
});

// Custom theme editor.
document
  .getElementById('custom-preview')
  .append(createPreview(() => ({ ...settings, theme: 'custom' })));

const baseTheme = document.getElementById('base-theme');
for (const [id, theme] of Object.entries(THEMES)) {
  baseTheme.append(new Option(msg(theme.nameKey), id));
}

const saveCustomTheme = (changes) => {
  saveDebounced({ customTheme: { ...settings.customTheme, ...changes } });
  updatePreviews();
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const propertyInputs = new Map();
const properties = document.getElementById('properties');
for (const { name, labelKey, color } of THEME_PROPERTIES) {
  const id = `property${name}`;
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = msg(labelKey);
  const wrapper = document.createElement('div');
  wrapper.className = 'property';
  const text = document.createElement('input');
  text.type = 'text';
  text.id = id;
  text.spellcheck = false;
  wrapper.append(text);
  let picker = null;
  if (color) {
    picker = document.createElement('input');
    picker.type = 'color';
    picker.setAttribute('aria-label', msg(labelKey));
    picker.addEventListener('input', () => {
      text.value = picker.value;
      text.dispatchEvent(new Event('input'));
    });
    wrapper.append(picker);
  }
  text.addEventListener('input', () => {
    if (picker && HEX_COLOR.test(text.value)) {
      picker.value = text.value;
    }
    saveCustomTheme({
      properties: { ...settings.customTheme.properties, [name]: text.value },
    });
  });
  propertyInputs.set(name, { text, picker });
  properties.append(label, wrapper);
}

const customCss = document.getElementById('custom-css');
customCss.addEventListener('input', () =>
  saveCustomTheme({ css: customCss.value }),
);

const fillCustomTheme = () => {
  const { properties: values } = resolveTheme({
    ...settings,
    theme: 'custom',
  });
  for (const [name, { text, picker }] of propertyInputs) {
    text.value = values[name] ?? '';
    if (picker && HEX_COLOR.test(text.value)) {
      picker.value = text.value;
    }
  }
  customCss.value = settings.customTheme.css ?? '';
};
fillCustomTheme();

document.getElementById('apply-base').addEventListener('click', () => {
  saveCustomTheme({
    properties: { ...THEMES[baseTheme.value].properties },
  });
  fillCustomTheme();
});

// Keyboard shortcut.
document.getElementById('open-shortcuts').addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});
