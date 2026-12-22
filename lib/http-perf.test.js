import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isCompressiblePath, pickEncoding, getCacheControl } from './http-perf.js';

test('pickEncoding prefers Brotli over Gzip and returns null when unsupported', () => {
  assert.equal(pickEncoding('gzip, deflate, br'), 'br');
  assert.equal(pickEncoding('gzip, deflate'), 'gzip');
  assert.equal(pickEncoding('identity'), null);
  assert.equal(pickEncoding(''), null);
});

test('isCompressiblePath marks text/code assets compressible and skips binary images', () => {
  assert.equal(isCompressiblePath('/js/atelier/studio.js'), true);
  assert.equal(isCompressiblePath('/css/atelier.css'), true);
  assert.equal(isCompressiblePath('/index.html'), true);
  assert.equal(isCompressiblePath('/img/atelier-hero-craft.webp'), false);
  assert.equal(isCompressiblePath('/og/default.png'), false);
});

test('getCacheControl sets immutable caching for vendor Three.js and hashed bundles', () => {
  assert.match(getCacheControl('/vendor/three/build/three.module.js'), /immutable/);
  assert.match(getCacheControl('/css/site.543cf6d296.css'), /immutable/);
  assert.match(getCacheControl('/img/atelier-hero-craft.webp'), /max-age=604800/);
  assert.match(getCacheControl('/tools/concrete-calculator/index.html'), /max-age=120/);
});

test('all 11 calculator pages have non-blocking fonts, valid WebApplication + FAQPage JSON-LD, and zero duplicate FAQs', () => {
  const toolsRoot = path.join(process.cwd(), 'site', 'tools');
  const dirs = fs.readdirSync(toolsRoot).filter((d) => fs.statSync(path.join(toolsRoot, d)).isDirectory());
  assert.equal(dirs.length, 11);

  for (const slug of dirs) {
    const html = fs.readFileSync(path.join(toolsRoot, slug, 'index.html'), 'utf8');
    assert.ok(html.includes('rel="preload" as="style"'), `${slug} should preload Google Fonts non-blocking`);

    const ldScripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]),
    );
    const webApp = ldScripts.find((o) => o['@type'] === 'WebApplication');
    const faq = ldScripts.find((o) => o['@type'] === 'FAQPage');

    assert.ok(webApp, `${slug} missing WebApplication JSON-LD`);
    assert.equal(webApp.offers?.price, '0', `${slug} WebApplication missing free Offer`);
    assert.ok(faq && Array.isArray(faq.mainEntity) && faq.mainEntity.length >= 4, `${slug} missing >= 4 FAQPage entries`);

    const names = faq.mainEntity.map((q) => q.name.toLowerCase());
    assert.equal(new Set(names).size, names.length, `${slug} contains duplicate FAQ questions`);
  }
});

test('sitemap.xml is valid, maps every URL to a real page in site/, and excludes 404/500 pages', () => {
  const siteDir = path.join(process.cwd(), 'site');
  const xml = fs.readFileSync(path.join(siteDir, 'sitemap.xml'), 'utf8');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);

  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 23, 'sitemap.xml should list all substantive public routes');
  for (const excluded of ['/privacy/', '/terms/', '/cookies/', '/disclaimer/', '/dmca/', '/sitemap/']) {
    assert.ok(!locs.includes(`https://layoutmath.com${excluded}`), `legal/html-sitemap page should stay out of sitemap.xml: ${excluded}`);
  }
  assert.equal(new Set(locs).size, locs.length, 'sitemap.xml must not have duplicate URLs');

  for (const loc of locs) {
    assert.ok(loc.startsWith('https://layoutmath.com/'), `Unexpected origin in sitemap: ${loc}`);
    assert.ok(!/\/(404|500)\.html$/.test(loc), `Error page should not be in sitemap: ${loc}`);
    const rel = loc.replace('https://layoutmath.com', '');
    const target = rel === '/' ? path.join(siteDir, 'index.html') : path.join(siteDir, rel, 'index.html');
    assert.ok(fs.existsSync(target), `Missing HTML file for sitemap URL: ${loc}`);
  }
});

test('robots.txt allows crawling + CSS/JS/Three.js rendering, blocks error pages, and declares Sitemap', () => {
  const robots = fs.readFileSync(path.join(process.cwd(), 'site', 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent:\s*\*/);
  assert.match(robots, /Allow:\s*\//);
  assert.match(robots, /Disallow:\s*\/404\.html/);
  assert.match(robots, /Disallow:\s*\/500\.html/);
  assert.doesNotMatch(robots, /Disallow:\s*\/(css|js|vendor)/i);
  assert.match(robots, /Sitemap:\s*https:\/\/layoutmath\.com\/sitemap\.xml/);
});

test('homepage and all field guides have non-blocking fonts and complete ranking JSON-LD', () => {
  const siteDir = path.join(process.cwd(), 'site');
  const homeHtml = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
  const homeSchemas = [...homeHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1])['@type'],
  );
  assert.ok(homeSchemas.includes('Organization'), 'Homepage missing Organization schema');
  assert.ok(homeSchemas.includes('WebSite'), 'Homepage missing WebSite schema');
  assert.ok(homeSchemas.includes('WebApplication'), 'Homepage missing WebApplication schema');
  assert.ok(homeSchemas.includes('FAQPage'), 'Homepage missing FAQPage schema');

  const guidesHubHtml = fs.readFileSync(path.join(siteDir, 'guides', 'index.html'), 'utf8');
  assert.ok(guidesHubHtml.includes('rel="preload" as="style"'), '/guides/ should preload Google Fonts');
  assert.ok(guidesHubHtml.includes('"CollectionPage"'), '/guides/ missing CollectionPage JSON-LD');

  const guidesRoot = path.join(siteDir, 'guides');
  const guideDirs = fs.readdirSync(guidesRoot).filter((d) => fs.statSync(path.join(guidesRoot, d)).isDirectory());
  assert.ok(guideDirs.length >= 6, 'at least the original six guides');
  for (const slug of guideDirs) {
    const html = fs.readFileSync(path.join(guidesRoot, slug, 'index.html'), 'utf8');
    assert.ok(html.includes('rel="preload" as="style"'), `guide ${slug} should preload Google Fonts`);
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]),
    );
    const faq = schemas.find((s) => s['@type'] === 'FAQPage');
    assert.ok(faq && Array.isArray(faq.mainEntity) && faq.mainEntity.length >= 2, `guide ${slug} missing FAQPage JSON-LD`);
  }
});

test('AEO & GEO assets: llms.txt links llms-full.txt, step-by-step guides expose HowTo schema, and no TODO comments remain', () => {
  const siteDir = path.join(process.cwd(), 'site');
  const llms = fs.readFileSync(path.join(siteDir, 'llms.txt'), 'utf8');
  const llmsFull = fs.readFileSync(path.join(siteDir, 'llms-full.txt'), 'utf8');
  assert.ok(llms.includes('llms-full.txt'), 'llms.txt should reference llms-full.txt');
  assert.ok(llmsFull.includes('IRC R311.7') && llmsFull.includes('IRC R312.1.3'), 'llms-full.txt should include exact IRC citations');

  const homeHtml = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
  assert.ok(homeHtml.includes('id="field-numbers"'), 'Homepage missing AEO quick-reference #field-numbers section');
  assert.ok(homeHtml.includes('"SpeakableSpecification"'), 'Homepage missing SpeakableSpecification markup');

  for (const slug of ['how-to-build-deck-stairs', 'how-to-cut-rafters', 'squaring-a-foundation']) {
    const html = fs.readFileSync(path.join(siteDir, 'guides', slug, 'index.html'), 'utf8');
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]),
    );
    const howTo = schemas.find((s) => s['@type'] === 'HowTo');
    assert.ok(howTo && Array.isArray(howTo.step) && howTo.step.length >= 5, `guide ${slug} missing HowTo JSON-LD steps`);
  }

  for (const rel of ['about/index.html', 'editorial-policy/index.html']) {
    const html = fs.readFileSync(path.join(siteDir, rel), 'utf8');
    assert.ok(!html.includes('LM-TODO-TEXT'), `${rel} should not contain leftover TODO comments`);
  }
});

test('Studio card covers: all 11 WebP covers exist, stay compact, and render SSR across / and /tools/', () => {
  const siteDir = path.join(process.cwd(), 'site');
  const slugs = [
    'deck',
    'stair',
    'baluster',
    'roof-pitch',
    'roof-area',
    'rafter',
    'squaring',
    'feet-and-inches',
    'concrete',
    'gravel',
    'mulch',
  ];
  for (const slug of slugs) {
    const file = path.join(siteDir, 'img', 'covers', `${slug}.webp`);
    assert.ok(fs.existsSync(file), `missing cover image ${slug}.webp`);
    const bytes = fs.statSync(file).size;
    assert.ok(bytes > 5_000 && bytes < 110_000, `${slug}.webp should be 5KB-110KB (got ${bytes})`);
  }

  for (const rel of ['index.html', 'tools/index.html']) {
    const html = fs.readFileSync(path.join(siteDir, rel), 'utf8');
    for (const slug of slugs) {
      assert.ok(html.includes(`/img/covers/${slug}.webp`), `${rel} missing cover /img/covers/${slug}.webp`);
    }
    assert.ok(html.includes('referrerpolicy="no-referrer"'), `${rel} cover images missing referrerpolicy`);
  }
});

test('Static hosting readiness: Three.js ESM vendor files live inside site/vendor/three/ and _headers CSP allows Google Fonts', () => {
  const siteDir = path.join(process.cwd(), 'site');
  const requiredVendor = [
    'vendor/three/build/three.module.js',
    'vendor/three/build/three.core.js',
    'vendor/three/examples/jsm/controls/OrbitControls.js',
    'vendor/three/examples/jsm/environments/RoomEnvironment.js',
  ];
  for (const rel of requiredVendor) {
    const full = path.join(siteDir, rel);
    assert.ok(fs.existsSync(full), `missing static Three.js vendor file site/${rel}`);
    assert.ok(fs.statSync(full).size > 1_000, `site/${rel} appears empty`);
  }

  const headers = fs.readFileSync(path.join(siteDir, '_headers'), 'utf8');
  assert.ok(headers.includes('https://fonts.googleapis.com'), '_headers CSP must allow Google Fonts stylesheets');
  assert.ok(headers.includes('https://fonts.gstatic.com'), '_headers CSP must allow Google Fonts font files');
  assert.ok(headers.includes('/js/atelier/*'), '_headers should set short revalidating cache for unhashed /js/atelier/*');
  assert.ok(headers.includes('/vendor/three/*'), '_headers should cache /vendor/three/*');

  for (const rel of ['index.html', 'tools/index.html', 'tools/deck-calculator/index.html']) {
    const html = fs.readFileSync(path.join(siteDir, rel), 'utf8');
    assert.match(html, /\/js\/atelier\/studio\.js\?v=/, `${rel} must version studio.js to bust legacy immutable caches`);
    assert.match(html, /\/css\/atelier\.css\?v=/, `${rel} must version atelier.css to bust legacy immutable caches`);
  }
});



