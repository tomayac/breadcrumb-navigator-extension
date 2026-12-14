/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { getKeptCrumbs } from './crumbs.js';

const createSeparator = (text, highlight) => {
  const separator = document.createElement('span');
  separator.className = highlight ? 'separator highlight' : 'separator';
  separator.textContent = text;
  return separator;
};

/**
 * Renders the breadcrumb model from `getCrumbs()` into `container`, either as
 * a one-line breadcrumb trail or as a list of folder URLs.
 * @param {HTMLElement} container
 * @param {{scheme: string, crumbs: Array<object>}} model
 * @param {'breadcrumb' | 'folder'} lookFeel
 */
export const renderCrumbs = (container, model, lookFeel) => {
  const { scheme, crumbs } = model;
  container.replaceChildren();

  if (lookFeel === 'folder') {
    const list = document.createElement('ul');
    list.className = 'folders';
    // Most specific first: the path and query from the deepest up, then the
    // hosts from the full host down to the registrable domain.
    const folders = [
      ...crumbs.filter(({ kind }) => kind !== 'host').toReversed(),
      ...crumbs.filter(({ kind }) => kind === 'host'),
    ];
    for (const crumb of folders) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'crumb folder';
      link.href = crumb.href;
      link.textContent = crumb.href;
      item.append(link);
      list.append(item);
    }
    container.append(list);
    return;
  }

  const trail = document.createElement('div');
  trail.className = 'crumbs';
  const links = crumbs.map((crumb, i) => {
    if (crumb.separator) {
      // Highlight the slash between the host and the path.
      const highlight = crumb.kind === 'path' && crumbs[i - 1].kind === 'host';
      trail.append(createSeparator(crumb.separator, highlight));
    }
    const link = document.createElement('a');
    link.className = `crumb ${crumb.kind}`;
    link.href = crumb.href;
    link.title = crumb.href;
    link.dataset.index = i;
    link.textContent = i === 0 ? `${scheme}${crumb.text}` : crumb.text;
    trail.append(link);
    if (crumb.trailingSlash) {
      trail.append(createSeparator('/', false));
    }
    return link;
  });

  // On hover, highlight all crumbs that the target URL keeps.
  trail.addEventListener('mouseover', (event) => {
    const target = event.target.closest('a.crumb');
    const kept = target
      ? getKeptCrumbs(crumbs, Number(target.dataset.index))
      : new Set();
    links.forEach((link, i) => link.classList.toggle('hover', kept.has(i)));
  });
  trail.addEventListener('mouseleave', () => {
    links.forEach((link) => link.classList.remove('hover'));
  });

  container.append(trail);
};
