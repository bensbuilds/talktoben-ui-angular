// Copy the built index.html to embed.html and keep the iframe route out of search.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const browserDir = join(repo, 'dist', 'talktoben-ui-angular', 'browser');
const indexPath = join(browserDir, 'index.html');
const embedPath = join(browserDir, 'embed.html');
const indexHtml = readFileSync(indexPath, 'utf8');

if (!/<head[^>]*>/i.test(indexHtml)) {
  throw new Error(`${indexPath} is missing a <head> tag`);
}

const embedHtml = indexHtml
  .replace(/<head[^>]*>/i, (head) => `${head}<meta name="robots" content="noindex, nofollow">`)
  .replace(/<link rel="canonical"[^>]*>/i, '');

writeFileSync(embedPath, embedHtml);
