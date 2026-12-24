import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { test } from 'node:test';
import ts from 'typescript';

import nextConfig from '../next.config.mjs';

async function loadTypeScript(relativePath) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2017 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const {
  isValidTutorialSlug,
  MAX_TUTORIAL_SLUG_LENGTH,
  TUTORIAL_SLUG_PATTERN,
} = await loadTypeScript('../src/lib/tutorial-cache-key.ts');
const { buildSitemapEntries, formatSitemapUrl } = await loadTypeScript('../src/lib/sitemap-entries.ts');

test('tutorial slug validation enforces lowercase hyphenated pattern and 96-character bound', () => {
  assert.equal(MAX_TUTORIAL_SLUG_LENGTH, 96);
  assert.equal(TUTORIAL_SLUG_PATTERN.source, '^[a-z0-9]+(?:-[a-z0-9]+)*$');

  const validSlugs = [
    'a',
    '0',
    'getting-started',
    'read-offline-v2',
    'a1-b2-c3',
    'a'.repeat(96),
  ];
  for (const slug of validSlugs) {
    assert.equal(isValidTutorialSlug(slug), true, `Expected valid slug: ${slug}`);
  }

  const invalidSlugs = [
    '',
    'a'.repeat(97),
    'Upper-Case',
    '-leading-dash',
    'trailing-dash-',
    'double--dash',
    '../etc/passwd',
    'nested/slug',
    'slug?query=1',
    'slug#hash',
    'has space',
    'under_score',
    'slug.html',
    'شروحات',
  ];
  for (const slug of invalidSlugs) {
    assert.equal(isValidTutorialSlug(slug), false, `Expected invalid slug: ${slug}`);
  }
});

test('tutorial detail API validates slugs and checks live list membership before caching', async () => {
  const apiSource = await readFile(new URL('../src/lib/tutorial-api.ts', import.meta.url), 'utf8');
  const getTutorialBody = apiSource.slice(
    apiSource.indexOf('export async function getTutorial('),
    apiSource.indexOf('type TutorialFailureKind'),
  );
  assert.match(getTutorialBody, /if\s*\(!isValidTutorialSlug\(slug\)\)\s*\{\s*return\s*\{\s*status:\s*'not-found'\s*\};/);
  assert.match(getTutorialBody, /const\s+tutorials\s*=\s*await\s+getTutorials\(\);/);
  assert.match(getTutorialBody, /if\s*\(tutorials\.status\s*===\s*'unavailable'\)\s*\{\s*return\s*\{\s*status:\s*'unavailable'\s*\};/);
  assert.match(getTutorialBody, /tutorials\.data\.some\(\(item\)\s*=>\s*item\.slug\s*===\s*slug\)/);
  assert.ok(
    getTutorialBody.indexOf('isValidTutorialSlug(slug)') < getTutorialBody.indexOf('getTutorials()'),
    'Slug validation must occur before calling getTutorials()',
  );
  assert.ok(
    getTutorialBody.indexOf('getTutorials()') < getTutorialBody.indexOf("request({ kind: 'tutorial', slug }"),
    'List membership check must occur before creating a per-slug cache entry',
  );
});

test('server tutorial transport refuses HTTP redirects with redirect: error', async () => {
  const transportSource = await readFile(new URL('../src/lib/server-tutorial-transport.ts', import.meta.url), 'utf8');
  assert.match(transportSource, /redirect:\s*'error'/);

  const { fetchTutorialJson, TutorialTransportFailure } = await loadTypeScript('../src/lib/server-tutorial-transport.ts');
  let targetHit = false;
  const server = createServer((request, response) => {
    if (request.url === '/redirect') {
      response.statusCode = 302;
      response.setHeader('Location', '/target');
      response.end();
      return;
    }
    if (request.url === '/target') {
      targetHit = true;
    }
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/json');
    response.end('{"ok":true}');
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const url = `http://127.0.0.1:${address.port}/redirect`;
    await assert.rejects(
      fetchTutorialJson(url, false),
      (error) => error instanceof TutorialTransportFailure && error.kind === 'network',
    );
    assert.equal(targetHit, false, 'Redirect target must never be requested');
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('preferences storage writes are guarded by try/catch before dispatching events', async () => {
  const source = await readFile(new URL('../src/components/ui/preferences.tsx', import.meta.url), 'utf8');
  const applyStart = source.indexOf('function applyPreferences(');
  const applyEnd = source.indexOf('function preferenceSnapshot(');
  assert.ok(applyStart !== -1 && applyEnd > applyStart);
  const applyBody = source.slice(applyStart, applyEnd);
  assert.match(
    applyBody,
    /try\s*\{[\s\S]*?localStorage\.setItem\('kira-theme'[\s\S]*?localStorage\.setItem\('kira-language'[\s\S]*?\}\s*catch\s*\{[\s\S]*?\}\s*window\.dispatchEvent\(/,
  );
});

test('sitemap appends trailing slashes to all non-root routes and next.config disables X-Powered-By', () => {
  assert.equal(nextConfig.trailingSlash, true);
  assert.equal(nextConfig.poweredByHeader, false);

  assert.equal(formatSitemapUrl('https://kiramanga.me', ''), 'https://kiramanga.me');
  assert.equal(formatSitemapUrl('https://kiramanga.me/', '/activate'), 'https://kiramanga.me/activate/');
  assert.equal(formatSitemapUrl('https://kiramanga.me', '/tutorials/read-offline'), 'https://kiramanga.me/tutorials/read-offline/');

  const entries = buildSitemapEntries('https://kiramanga.me', ['getting-started', 'read-offline']);
  assert.equal(entries[0].url, 'https://kiramanga.me');
  assert.equal(entries[0].priority, 1);
  assert.equal(entries[0].changeFrequency, 'weekly');

  const nonRoot = entries.slice(1);
  assert.ok(nonRoot.length >= 10);
  for (const entry of nonRoot) {
    assert.ok(entry.url.endsWith('/'), `Non-root sitemap URL must end with '/': ${entry.url}`);
  }
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/activate/')?.priority, 0.9);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/tutorials/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/tutorials/getting-started/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/tutorials/read-offline/')?.priority, 0.8);
});

test('error boundary, UX keyboard shortcuts, mobile menu close, RTL flip, and aria-current are wired', async () => {
  const [errorSource, librarySource, headerSource, mobileMenuSource, previewSource, cssSource, slugPageSource] =
    await Promise.all([
      readFile(new URL('../src/app/error.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/components/tutorials/tutorial-library.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/components/layout/site-header.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/components/layout/mobile-menu.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/components/home/tutorial-preview.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/components/tutorials/tutorials.module.css', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/tutorials/[slug]/page.tsx', import.meta.url), 'utf8'),
    ]);

  assert.match(errorSource, /^'use client';/);
  assert.match(errorSource, /onClick=\{reset\}/);
  assert.match(errorSource, /href="\/"/);

  assert.match(librarySource, /event\.key !== '\/'/);
  assert.match(librarySource, /isContentEditable/);
  assert.match(librarySource, /searchInputRef\.current\?\.focus\(\)/);

  assert.match(headerSource, /<MobileMenu>/);
  assert.match(mobileMenuSource, /^'use client';/);
  assert.match(mobileMenuSource, /event\.key === 'Escape'/);
  assert.match(mobileMenuSource, /closest\('a\[href\]'\)/);

  assert.match(previewSource, /formatTutorialCount\(/);
  assert.doesNotMatch(previewSource, /articlesLabel/);

  assert.match(cssSource, /:global\(html\[dir="rtl"\]\)\s+\.sidebarSupport\s+svg\s*\{\s*transform:\s*scaleX\(-1\);\s*\}/);

  assert.match(slugPageSource, /aria-current=\{isActive \? 'page' : undefined\}/);
});
