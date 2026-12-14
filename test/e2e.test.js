/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

// End-to-end tests that load the extension into Chrome and drive the real
// popup, service worker, and options page.
//
// By default, Playwright launches Chrome for Testing (`npx playwright install
// chromium`, or point `CHROME_PATH` at a binary). To use a running Chrome
// started with `--remote-debugging-port` and
// `--enable-unsafe-extension-debugging` instead, set `CDP_URL`, for example
// `CDP_URL=http://127.0.0.1:9222 npm run test:e2e`.
//
// The tests run a copy of the extension that also has the `tabs` permission:
// `chrome.action.openPopup()` does not grant `activeTab` the way a click on
// the toolbar button does, so without it the popup could not read the URL.
//
// `chrome.action.openPopup()` also needs a focused window. When the test
// window is not focused (in a shared browser, focusing it would pull the
// browser in front of the user's work), the tests open `popup.html` in a tab
// of a second window, and the test copy's popup reads the active tab of the
// test window from a `windowId` parameter.

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { NAVIGABLE_URL_PATTERNS } from '../navigable.js';
import { EXTENSION_FILES } from '../scripts/files.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const waitFor = async (check, message, timeout = 10_000) => {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    last = await check();
    if (last) {
      return last;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${message} (last: ${last})`);
};

let server;
let origin;
let tempDir;
let browser;
let context;
let cdp;
let extensionId;
let worker;
let windowId;
let harnessWindowId;

/** Evaluates `fn` in the extension's service worker. */
const inWorker = (fn, arg) => worker.evaluate(fn, arg);

/** Opens `url` in a new tab of the test window and returns its tab ID. */
const openTab = async (url, active = true) => {
  const tab = await inWorker(
    ({ url, active, windowId }) =>
      chrome.tabs.create({ url, active, windowId }),
    { url, active, windowId },
  );
  await waitFor(
    () =>
      inWorker(
        async (id) => (await chrome.tabs.get(id)).status === 'complete',
        tab.id,
      ),
    `${url} to load`,
  );
  return tab.id;
};

const getTab = (tabId) => inWorker((id) => chrome.tabs.get(id), tabId);

/** Finds the Playwright page for a tab by its URL. */
const findPage = (url) =>
  waitFor(() => context.pages().find((page) => page.url() === url), url);

/** Opens the popup for the active tab of the test window. */
const openPopup = async () => {
  const popupUrl = `chrome-extension://${extensionId}/popup.html`;
  const opened = await inWorker(async (windowId) => {
    try {
      await chrome.action.openPopup({ windowId });
      return true;
    } catch {
      return false;
    }
  }, windowId);
  let popup;
  if (opened) {
    popup = await findPage(popupUrl);
  } else {
    const url = `${popupUrl}?windowId=${windowId}`;
    await inWorker(
      ({ url, windowId }) => chrome.tabs.create({ url, windowId }),
      { url, windowId: harnessWindowId },
    );
    popup = await findPage(url);
  }
  await popup.waitForSelector('#crumbs > *');
  return popup;
};

const crumbTexts = (popup) =>
  popup
    .locator('a.crumb')
    .evaluateAll((links) => links.map((link) => link.textContent));

before(async () => {
  // A test page for any path. `/spa` changes its URL with `pushState()`.
  server = createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(
      `<!doctype html><title>${request.url.replace(/[<&]/g, '')}</title>` +
        '<p>Test page</p>',
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;

  tempDir = await mkdtemp(join(tmpdir(), 'bn-e2e-'));
  const extensionDir = join(tempDir, 'extension');
  for (const file of EXTENSION_FILES) {
    await cp(join(ROOT, file), join(extensionDir, file), { recursive: true });
  }
  const manifestPath = join(extensionDir, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.permissions.push('tabs');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  const popupPath = join(extensionDir, 'popup.js');
  const popup = await readFile(popupPath, 'utf8');
  const query = '{ active: true, currentWindow: true }';
  assert.ok(popup.includes(query), 'popup.js queries the active tab');
  await writeFile(
    popupPath,
    popup.replace(
      query,
      `(new URLSearchParams(location.search).has('windowId')
        ? { active: true, windowId: Number(new URLSearchParams(location.search).get('windowId')) }
        : ${query})`,
    ),
  );

  if (process.env.CDP_URL) {
    browser = await chromium.connectOverCDP(process.env.CDP_URL);
    context = browser.contexts()[0];
    cdp = await browser.newBrowserCDPSession();
    ({ id: extensionId } = await cdp.send('Extensions.loadUnpacked', {
      path: extensionDir,
    }));
  } else {
    context = await chromium.launchPersistentContext(join(tempDir, 'profile'), {
      executablePath: process.env.CHROME_PATH || undefined,
      headless: !process.env.HEADED,
      args: [
        `--disable-extensions-except=${extensionDir}`,
        `--load-extension=${extensionDir}`,
      ],
    });
  }

  worker = await waitFor(
    () =>
      context
        .serviceWorkers()
        .find((sw) =>
          extensionId
            ? sw.url().startsWith(`chrome-extension://${extensionId}/`)
            : sw.url().endsWith('/service-worker.js'),
        ),
    'the service worker',
  );
  extensionId ??= new URL(worker.url()).host;
  // A window of our own, so the tests never touch other tabs.
  ({ id: windowId } = await inWorker(() =>
    chrome.windows.create({ focused: false }),
  ));
  ({ id: harnessWindowId } = await inWorker(() =>
    chrome.windows.create({ focused: false }),
  ));
});

after(async () => {
  for (const id of [windowId, harnessWindowId]) {
    await inWorker((id) => chrome.windows.remove(id), id).catch(() => {});
  }
  if (cdp) {
    await cdp.send('Extensions.uninstall', { id: extensionId }).catch(() => {});
    // Only disconnects from the shared browser.
    await browser.close();
  } else {
    await context?.close();
  }
  server?.close();
  await rm(tempDir, { recursive: true, force: true });
});

describe('toolbar button', () => {
  // `chrome.action.isEnabled()` ignores state set by declarative rules, so
  // these tests check that the rules are installed and that the button is
  // disabled by default. `test/crumbs.test.js` checks which URLs the rules
  // match.
  test('is disabled by default', async () => {
    const tabId = await openTab(`${origin}/`);
    assert.equal(
      await inWorker((id) => chrome.action.isEnabled(id), tabId),
      false,
    );
    assert.equal(await inWorker(() => chrome.action.isEnabled()), false);
  });

  test('is enabled by a rule for every navigable URL pattern', async () => {
    const rules = await inWorker(
      () =>
        new Promise((resolve) =>
          chrome.declarativeContent.onPageChanged.getRules(resolve),
        ),
    );
    assert.equal(rules.length, 1);
    assert.deepEqual(
      rules[0].actions.map(({ instanceType }) => instanceType),
      ['declarativeContent.ShowAction'],
    );
    assert.deepEqual(
      rules[0].conditions.map(({ pageUrl }) => pageUrl.urlMatches),
      NAVIGABLE_URL_PATTERNS,
    );
  });
});

describe('popup', () => {
  test('shows the active tab, even after other tabs update', async () => {
    // The regression from version 1.x: the background page cached the URL of
    // whichever tab last fired `onUpdated`, so the popup showed the URL of a
    // background tab or an old URL of the current tab.
    const activeTabId = await openTab(`${origin}/alpha/beta`);
    const backgroundTabId = await openTab(`${origin}/gamma/delta`, false);
    await inWorker(
      ({ backgroundTabId, url }) =>
        chrome.tabs.update(backgroundTabId, { url }),
      { backgroundTabId, url: `${origin}/epsilon/zeta` },
    );
    await waitFor(
      async () => (await getTab(backgroundTabId)).status === 'complete',
      'the background tab to load',
    );
    assert.equal((await getTab(activeTabId)).active, true);

    const popup = await openPopup();
    assert.deepEqual(await crumbTexts(popup), [
      'http://127.0.0.1',
      'alpha',
      'beta',
    ]);
    await popup.close();
  });

  test('follows same-document URL changes', async () => {
    const tabId = await openTab(`${origin}/spa`);
    const page = await findPage(`${origin}/spa`);
    await page.evaluate(() => history.pushState({}, '', '/spa/view/42?tab=2'));
    await waitFor(
      async () => (await getTab(tabId)).url.endsWith('/spa/view/42?tab=2'),
      'the tab URL to change',
    );
    const popup = await openPopup();
    assert.deepEqual(await crumbTexts(popup), [
      'http://127.0.0.1',
      'spa',
      'view',
      '42',
      'tab=2',
    ]);
    await popup.close();
  });

  test('a click navigates the current tab and closes the popup', async () => {
    const tabId = await openTab(`${origin}/one/two/three.html`);
    const popup = await openPopup();
    const closed = popup.waitForEvent('close');
    await popup.getByText('two', { exact: true }).click();
    await closed;
    await waitFor(
      async () => (await getTab(tabId)).url === `${origin}/one/two/`,
      'the tab to navigate',
    );
  });

  test('a middle click opens a background tab next to the current one', async () => {
    const tabId = await openTab(`${origin}/four/five`);
    const { index } = await getTab(tabId);
    const popup = await openPopup();
    await popup.getByText('four', { exact: true }).click({ button: 'middle' });
    const newTab = await waitFor(
      () =>
        inWorker(
          async ({ windowId, url }) =>
            (await chrome.tabs.query({ windowId })).find(
              (tab) => (tab.pendingUrl || tab.url) === url,
            ),
          { windowId, url: `${origin}/four/` },
        ),
      'the new tab',
    );
    assert.equal(newTab.active, false);
    assert.equal(newTab.index, index + 1);
    assert.equal(newTab.openerTabId, tabId);
    assert.equal(popup.isClosed(), false, 'the popup stays open');
    assert.equal((await getTab(tabId)).url, `${origin}/four/five`);
    await popup.close();
  });

  test('hovering a crumb highlights the crumbs its URL keeps', async () => {
    const port = new URL(origin).port;
    await openTab(`http://a.b.localhost:${port}/x/y`);
    const popup = await openPopup();
    await popup.getByText('x', { exact: true }).hover();
    const highlighted = await popup
      .locator('a.crumb.hover')
      .evaluateAll((links) => links.map((link) => link.textContent));
    assert.deepEqual(highlighted, ['http://a', 'b.localhost', 'x']);
    await popup.close();
  });

  test('applies the selected theme and the custom CSS', async () => {
    await openTab(`${origin}/themed/page`);
    await inWorker(() => chrome.storage.sync.set({ theme: 'discreet-black' }));
    let popup = await openPopup();
    const crumbColor = () =>
      popup
        .locator('a.crumb')
        .first()
        .evaluate((link) => getComputedStyle(link).color);
    assert.equal(await crumbColor(), 'rgb(146, 197, 100)');
    await popup.close();

    await inWorker(() =>
      chrome.storage.sync.set({
        theme: 'custom',
        customTheme: {
          properties: { '--bn-crumb-color': '#ff0000' },
          css: '.crumb.path { text-transform: uppercase; }',
        },
      }),
    );
    popup = await openPopup();
    assert.equal(await crumbColor(), 'rgb(255, 0, 0)');
    const transform = await popup
      .locator('a.crumb.path')
      .first()
      .evaluate((link) => getComputedStyle(link).textTransform);
    assert.equal(transform, 'uppercase');
    await popup.close();
    await inWorker(() => chrome.storage.sync.remove(['theme', 'customTheme']));
  });

  test('shows a message on pages it cannot navigate', async () => {
    const url = `chrome-extension://${extensionId}/popup.html`;
    await openTab(url);
    const page = await findPage(url);
    // Opened as a tab, the popup's active tab is its own extension page.
    await page.waitForSelector('.message');
  });
});

describe('options page', () => {
  test('saves the navigation style, which the popup then uses', async () => {
    const url = `chrome-extension://${extensionId}/options.html`;
    await openTab(url);
    const page = await findPage(url);
    await page.locator('input[name="lookFeel"][value="folder"]').check();
    await waitFor(
      () =>
        inWorker(
          async () =>
            (await chrome.storage.sync.get('lookFeel')).lookFeel === 'folder',
        ),
      'the setting to be saved',
    );

    const port = new URL(origin).port;
    const host = `http://www.example.localhost:${port}`;
    await openTab(`${host}/folder/view?x=1`);
    const popup = await openPopup();
    const hrefs = await popup
      .locator('.folders a.crumb')
      .evaluateAll((links) => links.map((link) => link.textContent));
    assert.deepEqual(hrefs, [
      `${host}/folder/view?x=1`,
      `${host}/folder/view`,
      `${host}/folder/`,
      `${host}/`,
      `http://example.localhost:${port}/`,
    ]);
    await popup.close();
    await inWorker(() => chrome.storage.sync.remove('lookFeel'));
  });

  test('edits the custom theme with a debounced save', async () => {
    const url = `chrome-extension://${extensionId}/options.html`;
    await openTab(url);
    const page = await findPage(url);
    await page.locator('input[name="theme"][value="custom"]').check();
    await page.locator('#custom-theme').waitFor({ state: 'visible' });
    const input = page.locator('[id="property--bn-crumb-color"]');
    await input.fill('#00ff00');
    // The preview updates right away.
    const previewColor = await page
      .locator('#custom-preview .preview')
      .evaluate(
        (host) =>
          getComputedStyle(host.shadowRoot.querySelector('a.crumb')).color,
      );
    assert.equal(previewColor, 'rgb(0, 255, 0)');
    await waitFor(
      () =>
        inWorker(
          async () =>
            (await chrome.storage.sync.get('customTheme')).customTheme
              ?.properties['--bn-crumb-color'] === '#00ff00',
        ),
      'the custom theme to be saved',
    );
    await inWorker(() => chrome.storage.sync.remove(['theme', 'customTheme']));
  });

  test('migrates the 1.x settings from localStorage', async () => {
    const url = `chrome-extension://${extensionId}/options.html`;
    await openTab(url);
    const page = await findPage(url);
    await page.evaluate(async () => {
      localStorage.setItem('lookFeel', 'folder');
      localStorage.setItem('selected', 'true');
      localStorage.setItem('styleSheet', 'styles_simple_white.css');
      await chrome.storage.sync.clear();
    });
    await page.reload();
    await page.waitForSelector('input[name="theme"]:checked');
    const stored = await inWorker(() => chrome.storage.sync.get(null));
    assert.equal(stored.migrated, true);
    assert.equal(stored.lookFeel, 'folder');
    assert.equal(stored.openInForeground, true);
    assert.equal(stored.theme, 'simple-white');
    assert.equal(
      await page.locator('input[name="theme"]:checked').getAttribute('value'),
      'simple-white',
    );
  });
});
