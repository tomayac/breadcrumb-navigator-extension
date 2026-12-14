/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { getCrumbs } from './crumbs.js';
import { renderCrumbs } from './render.js';
import { loadSettings } from './settings.js';
import { applyTheme, resolveTheme } from './themes.js';

const container = document.getElementById('crumbs');

const showMessage = (key) => {
  const message = document.createElement('p');
  message.className = 'message';
  message.textContent = chrome.i18n.getMessage(key);
  container.replaceChildren(message);
};

/**
 * Opens `url` the way the click asks for: in a new tab for middle clicks and
 * Ctrl- or ⌘-clicks, in a new window for Shift-clicks, and in the current tab
 * otherwise.
 * @param {MouseEvent} event
 * @param {string} url
 * @param {chrome.tabs.Tab} tab The tab the popup was opened for.
 * @param {boolean} openInForeground
 */
const navigate = async (event, url, tab, openInForeground) => {
  if (event.button === 1 || event.ctrlKey || event.metaKey) {
    const active = openInForeground || event.shiftKey;
    await chrome.tabs.create({
      url,
      active,
      index: tab.index + 1,
      openerTabId: tab.id,
      windowId: tab.windowId,
    });
    // Keep the popup open for background tabs, so several crumbs can be
    // opened in a row.
    if (active) {
      window.close();
    }
  } else if (event.shiftKey) {
    await chrome.windows.create({ url });
    window.close();
  } else {
    await chrome.tabs.update(tab.id, { url });
    window.close();
  }
};

const init = async () => {
  const settings = await loadSettings();
  applyTheme(
    document.documentElement,
    document.getElementById('custom-css'),
    resolveTheme(settings),
  );

  // Always ask for the active tab of the popup's own window when the popup
  // opens. Version 1.x cached the URL of whichever tab last fired an update
  // event in the background page, so the popup could show a stale URL.
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const model = tab?.url ? getCrumbs(tab.url) : null;
  if (!model) {
    showMessage('unsupportedPage');
    return;
  }
  renderCrumbs(container, model, settings.lookFeel);

  const onClick = (event) => {
    const link = event.target.closest('a.crumb');
    if (!link || event.button > 1) {
      return;
    }
    event.preventDefault();
    navigate(event, link.href, tab, settings.openInForeground).catch(
      (error) => {
        console.error(error);
        window.close();
      },
    );
  };
  container.addEventListener('click', onClick);
  container.addEventListener('auxclick', onClick);
  // Keep middle clicks from starting autoscroll.
  container.addEventListener('mousedown', (event) => {
    if (event.button === 1) {
      event.preventDefault();
    }
  });
};

init();
