/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

// The toolbar button is disabled by default and enabled by declarative rules
// on pages that have something to navigate up to: a path, a query, or a
// subdomain. The rules run in the browser itself, so the extension needs no
// access to the URLs of tabs, and keeps no per-tab state that could go stale.

import { NAVIGABLE_URL_PATTERNS } from './navigable.js';

const installRules = () => {
  const { PageStateMatcher, ShowAction } = chrome.declarativeContent;
  chrome.action.disable();
  // The rule methods of events take callbacks and do not return promises.
  chrome.declarativeContent.onPageChanged.removeRules(undefined, () => {
    chrome.declarativeContent.onPageChanged.addRules([
      {
        id: 'navigable-page',
        conditions: NAVIGABLE_URL_PATTERNS.map(
          (urlMatches) =>
            new PageStateMatcher({
              pageUrl: { schemes: ['http', 'https'], urlMatches },
            }),
        ),
        actions: [new ShowAction()],
      },
    ]);
  });
};

chrome.runtime.onInstalled.addListener(installRules);
chrome.runtime.onStartup.addListener(() => chrome.action.disable());
