import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseRedirects,
  matchRedirect,
  buildRedirectLocation,
  isHiddenMetaFile,
} from './redirects.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('parseRedirects skips comments, blank lines, and parses status codes', () => {
  const sample = `
    # Merged pages
    /old-page/ /new-page/ 301
    /temp /other 302
    /default-status /dest
    /invalid-status /fallback 999
  `;

  const rules = parseRedirects(sample);
  assert.deepEqual(rules, [
    { from: '/old-page/', to: '/new-page/', status: 301 },
    { from: '/temp', to: '/other', status: 302 },
    { from: '/default-status', to: '/dest', status: 301 },
    { from: '/invalid-status', to: '/fallback', status: 301 },
  ]);
});

test('matchRedirect handles exact paths and trailing-slash variants', () => {
  const rules = parseRedirects(`
    /tools/concrete-bag-calculator/ /tools/concrete-calculator/ 301
    /guides/3-4-5-rule/ /guides/squaring-a-foundation/ 301
  `);

  assert.deepEqual(matchRedirect('/tools/concrete-bag-calculator/', rules), {
    to: '/tools/concrete-calculator/',
    status: 301,
  });
  assert.deepEqual(matchRedirect('/tools/concrete-bag-calculator', rules), {
    to: '/tools/concrete-calculator/',
    status: 301,
  });
  assert.equal(matchRedirect('/tools/deck-calculator/', rules), null);
  assert.equal(matchRedirect('/', rules), null);
});

test('buildRedirectLocation preserves incoming query strings when target has none', () => {
  assert.equal(
    buildRedirectLocation('/tools/roof-area-calculator/', '?pitch=6'),
    '/tools/roof-area-calculator/?pitch=6',
  );
  assert.equal(
    buildRedirectLocation('/tools/roof-area-calculator/?unit=ft', '?pitch=6'),
    '/tools/roof-area-calculator/?unit=ft',
  );
  assert.equal(
    buildRedirectLocation('/tools/roof-area-calculator/', ''),
    '/tools/roof-area-calculator/',
  );
});

test('isHiddenMetaFile blocks Cloudflare Pages meta files', () => {
  assert.equal(isHiddenMetaFile('/_headers'), true);
  assert.equal(isHiddenMetaFile('/_redirects'), true);
  assert.equal(isHiddenMetaFile('/_HEADERS'), true);
  assert.equal(isHiddenMetaFile('/robots.txt'), false);
  assert.equal(isHiddenMetaFile('/tools/deck-calculator/'), false);
});

test('site/_redirects parses and resolves known merged routes', () => {
  const redirectsPath = path.resolve(__dirname, '../site/_redirects');
  const raw = fs.readFileSync(redirectsPath, 'utf8');
  const rules = parseRedirects(raw);

  assert.ok(rules.length >= 30);
  assert.deepEqual(matchRedirect('/tools/roofing-calculator/', rules), {
    to: '/tools/roof-area-calculator/',
    status: 301,
  });
  assert.deepEqual(matchRedirect('/tools/roofing-calculator', rules), {
    to: '/tools/roof-area-calculator/',
    status: 301,
  });
});
