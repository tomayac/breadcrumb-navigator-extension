/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { getDomain } from './vendor/tldts.js';

/**
 * Decodes a percent-encoded URL component for display, falling back to the
 * raw value when it is not valid UTF-8.
 * @param {string} value
 * @returns {string}
 */
const safeDecode = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/**
 * Splits a URL into breadcrumbs, from the left-most subdomain label to the
 * query string. Each crumb links to the URL that results from cutting the
 * original URL off after that crumb (for subdomain labels: from that label to
 * the registrable domain).
 *
 * @param {string} href The URL of the current page.
 * @returns {{scheme: string, crumbs: Array<{kind: 'host' | 'path' | 'query',
 *     text: string, href: string, separator: string, trailingSlash?: boolean}>}
 *     | null} `null` for URLs that cannot be navigated this way.
 */
export const getCrumbs = (href) => {
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }
  const { protocol, hostname, port, pathname, search } = url;
  if (!hostname) {
    return null;
  }
  const scheme = `${protocol}//`;
  const portSuffix = port ? `:${port}` : '';
  // `getDomain()` returns `null` for IP addresses and hosts without a public
  // suffix (like `localhost`), which then form a single crumb.
  const domain = getDomain(hostname, { allowPrivateDomains: true }) || hostname;
  const subdomain = hostname.endsWith(`.${domain}`)
    ? hostname.slice(0, -domain.length - 1)
    : '';
  const labels = subdomain ? subdomain.split('.') : [];

  const crumbs = [];
  labels.forEach((label, i) => {
    crumbs.push({
      kind: 'host',
      text: label,
      href: `${scheme}${[...labels.slice(i), domain].join('.')}${portSuffix}/`,
      separator: i === 0 ? '' : '.',
    });
  });
  crumbs.push({
    kind: 'host',
    text: domain,
    href: `${scheme}${domain}${portSuffix}/`,
    separator: labels.length ? '.' : '',
  });

  const origin = `${scheme}${hostname}${portSuffix}`;
  const segments = pathname.split('/').slice(1);
  const trailingSlash = segments.length > 0 && segments.at(-1) === '';
  if (trailingSlash) {
    segments.pop();
  }
  segments.forEach((segment, i) => {
    const isLast = i === segments.length - 1;
    crumbs.push({
      kind: 'path',
      text: safeDecode(segment),
      href: `${origin}/${segments.slice(0, i + 1).join('/')}${
        !isLast || trailingSlash ? '/' : ''
      }`,
      separator: '/',
      ...(isLast && trailingSlash ? { trailingSlash: true } : {}),
    });
  });

  if (search.length > 1) {
    crumbs.push({
      kind: 'query',
      text: safeDecode(search.slice(1)),
      href: `${origin}${pathname}${search}`,
      separator: '?',
    });
  }

  return { scheme, crumbs };
};

/**
 * Returns the indices of the crumbs that the URL of the crumb at `index`
 * keeps: for a subdomain label, that label and all labels to its right; for
 * a path segment or the query, all host crumbs and everything up to it.
 * @param {Array<{kind: string}>} crumbs
 * @param {number} index
 * @returns {Set<number>}
 */
export const getKeptCrumbs = (crumbs, index) => {
  const target = crumbs[index];
  const kept = new Set();
  crumbs.forEach((crumb, i) => {
    if (crumb.kind === 'host') {
      if (target.kind !== 'host' || i >= index) {
        kept.add(i);
      }
    } else if (target.kind !== 'host' && i <= index) {
      kept.add(i);
    }
  });
  return kept;
};
