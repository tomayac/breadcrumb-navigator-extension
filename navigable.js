/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * RE2 patterns for `chrome.declarativeContent` `urlMatches` conditions that
 * match pages with something to navigate up to. `urlMatches` sees the URL
 * without its fragment and without a default port.
 */
export const NAVIGABLE_URL_PATTERNS = [
  // A path, or a non-empty query, after the first slash.
  '^https?://[^/]+/(?:[^?]|\\?.)',
  // At least three host labels, so most likely a subdomain. Hosts like
  // `example.co.uk` match too and then show a single crumb.
  '^https?://[^/.]+\\.[^/.]+\\.[^/]+/$',
];
