# Breadcrumb Navigator

A Chrome extension to navigate any URL breadcrumb-style. Click the toolbar
button and every part of the current URL becomes a link: each subdomain label,
each folder of the path, and the query. One click takes you up to that level.

![The popup on a documentation page, with the crumbs up to "getting-started"
highlighted](store-assets/screenshot-1-breadcrumbs.png)

## Features

- **Breadcrumb style**: the URL as a one-line trail. Hovering a crumb highlights
  everything that its link keeps.
- **Folder style**: a list of all parent URLs, most specific first.
- **Subdomains**: `a.b.example.com` gets crumbs for `a.b.example.com`,
  `b.example.com`, and `example.com`. The registrable domain comes from the
  [Public Suffix List](https://publicsuffix.org/), so `bbc.co.uk` and
  `you.github.io` stay in one piece.
- **New tabs and windows**: middle-click, Ctrl-click, or ⌘-click a crumb to open
  it in a new tab (in the background by default), Shift-click for a new window.
- **Themes**: four built-in themes, plus a custom theme you can edit with live
  preview on the options page.
- **Keyboard shortcut**: assign one at `chrome://extensions/shortcuts`.

The toolbar button is active on pages that have something to navigate up to: a
path, a query, or a subdomain.

## Privacy

Breadcrumb Navigator collects no data and makes no network requests. It reads
the URL of the current tab only when you open its popup (through the `activeTab`
permission) and saves your options with `chrome.storage.sync`, which Chrome
syncs across your devices if you have sync turned on.

## Custom themes

Pick **Custom** under **Theme** on the options page. Every theme is a set of CSS
custom properties, which you can edit with any CSS value:

| Property                 | Applies to                              |
| ------------------------ | --------------------------------------- |
| `--bn-page-background`   | The popup background                    |
| `--bn-font-family`       | The font of the crumbs                  |
| `--bn-font-size`         | The font size of the crumbs             |
| `--bn-crumb-color`       | The text color of the crumbs            |
| `--bn-crumb-background`  | The crumb background, gradients welcome |
| `--bn-crumb-border`      | The crumb border color                  |
| `--bn-crumb-radius`      | The crumb corner radius                 |
| `--bn-crumb-shadow`      | The crumb `box-shadow`                  |
| `--bn-crumb-text-shadow` | The crumb `text-shadow`                 |
| `--bn-hover-color`       | The text color of highlighted crumbs    |
| `--bn-hover-background`  | The background of highlighted crumbs    |
| `--bn-hover-border`      | The border color of highlighted crumbs  |
| `--bn-hover-text-shadow` | The `text-shadow` of highlighted crumbs |
| `--bn-separator-color`   | The `.`, `/`, and `?` between crumbs    |

For anything else, the **Additional CSS** field takes CSS that targets these
classes:

- `.crumbs`: the breadcrumb trail.
- `.crumb`: every link, with `.host`, `.path`, or `.query` in the trail and
  `.folder` in the folder list.
- `.crumb.hover`: the crumbs that the hovered crumb's link keeps.
- `.separator`: the `.`, `/`, and `?` between crumbs, with
  `.separator.highlight` for the slash between the host and the path.
- `.folders`: the folder list.

For example, to show the path in uppercase:

```css
.crumb.path {
  text-transform: uppercase;
}
```

Made a theme you like? Open a pull request that adds it to
[`themes.js`](themes.js). The options page replaces the former
[Breadcrumb Navigator Theming Kit](https://github.com/tomayac/Breadcrumb-Navigator-Theming-Kit).

## Development

The extension has no build step: load the repository folder as an unpacked
extension at `chrome://extensions`. Node.js 22.12 or later runs the scripts.

```sh
npm install
npm test          # Unit and end-to-end tests.
npm run test:unit # Unit tests only.
npm run zip       # Packs dist/breadcrumb-navigator-<version>.zip.
```

The end-to-end tests load the extension into Chrome for Testing with Playwright.
Install it with `npx playwright-core install chromium`, or point `CHROME_PATH`
at a Chrome for Testing or Chromium binary (branded Chrome ignores
`--load-extension`). To run them in a browser that is already running with
`--remote-debugging-port=9222` and `--enable-unsafe-extension-debugging`, use
`CDP_URL=http://127.0.0.1:9222 npm run test:e2e`.

[tldts](https://github.com/remusao/tldts) provides the Public Suffix List. Its
browser build lives in [`vendor/`](vendor/). After `npm update`, run
`npm run vendor` to copy the new version there.

### Publishing

`npm run publish-store` uploads the package to the Chrome Web Store with the
[Chrome Web Store API](https://developer.chrome.com/docs/webstore/using-api) and
submits it for review. It authenticates as a service account that is linked to
the publisher in the Developer Dashboard (**Account** > **Service accounts**).
Copy `.env.example` to `.env` and fill in the publisher ID, the item ID, and one
of the service account options.

`npm run publish-store -- status` shows the item's status,
`npm run publish-store -- upload` uploads a draft without submitting it,
`npm run publish-store -- submit` submits the uploaded draft for review, and
`npm run publish-store -- cancel` cancels a submission pending review.

## License

[Apache 2.0](LICENSE). tldts is MIT-licensed, see
[`vendor/tldts.LICENSE`](vendor/tldts.LICENSE).
