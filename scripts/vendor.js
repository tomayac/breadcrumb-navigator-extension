/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

// Copies the browser builds of the runtime dependencies into `vendor/`, so
// the extension ships without a build step. Run `npm run vendor` after
// updating a dependency with `npm update`.

import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const files = [
  ['node_modules/tldts/dist/index.esm.min.js', 'vendor/tldts.js'],
  ['node_modules/tldts/LICENSE', 'vendor/tldts.LICENSE'],
];

await mkdir(new URL('vendor/', root), { recursive: true });
for (const [from, to] of files) {
  const contents = await readFile(new URL(from, root), 'utf8');
  // Drop the source map reference, since the map itself is not vendored.
  await writeFile(
    new URL(to, root),
    contents.replace(/\n\/\/# sourceMappingURL=\S+\s*$/, '\n'),
  );
}
const { version } = JSON.parse(
  await readFile(new URL('node_modules/tldts/package.json', root), 'utf8'),
);
console.log(`Vendored tldts ${version}.`);
