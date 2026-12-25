import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { register } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import nextConfig from '../next.config.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const tutorialApiLoaderSource = `
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = ${JSON.stringify(rootDir)};
const libDir = path.join(rootDir, 'src/lib');
const libDirUrl = pathToFileURL(libDir + path.sep).href;
const require = createRequire(path.join(rootDir, 'package.json'));
const ts = require('typescript');

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'next/cache') return { url: 'kira-stub://next/cache', shortCircuit: true };
  if (specifier === 'next/server') return { url: 'kira-stub://next/server', shortCircuit: true };
  if (specifier === 'react' && context.parentURL?.startsWith(libDirUrl)) {
    return { url: 'kira-stub://react', shortCircuit: true };
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith(libDirUrl)) {
    const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    for (const suffix of ['', '.ts']) {
      try {
        if (statSync(base + suffix).isFile()) {
          return { url: pathToFileURL(base + suffix).href, shortCircuit: true };
        }
      } catch {
        // Continue to next suffix.
      }
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url === 'kira-stub://next/cache') {
    return { format: 'module', shortCircuit: true, source: 'export function unstable_cache(fn) { return fn; }' };
  }
  if (url === 'kira-stub://next/server') {
    return { format: 'module', shortCircuit: true, source: 'export async function connection() {}' };
  }
  if (url === 'kira-stub://react') {
    return { format: 'module', shortCircuit: true, source: 'export function cache(fn) { return fn; }' };
  }
  if (url.startsWith(libDirUrl) && url.endsWith('.ts')) {
    const filePath = fileURLToPath(url);
    const source = readFileSync(filePath, 'utf8');
    const transpiled = ts.transpileModule(source, {
      fileName: filePath,
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    return { format: 'module', shortCircuit: true, source: transpiled };
  }
  return nextLoad(url, context);
}
`;

register(
  `data:text/javascript;base64,${Buffer.from(tutorialApiLoaderSource).toString('base64')}`,
  import.meta.url,
);

const { tutorial: validateTutorial, validateMediaAssetUrl } = await import('../src/lib/tutorial-api.ts');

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

function makeValidTutorialFixture(overrides = {}) {
  const asset = {
    id: 'cover-1',
    url: '/api/v1/tutorial-media/cover-1',
    contentType: 'image/jpeg',
    width: 589,
    height: 1280,
    sha256: 'a'.repeat(64),
  };
  return {
    id: 'tut-1',
    slug: 'getting-started',
    category: {
      id: 'cat-1',
      slug: 'basics',
      label: { en: 'Basics', ar: 'الأساسيات' },
      iconCode: 'book',
      position: 0,
      revision: 1,
    },
    title: { en: 'Getting started', ar: 'البداية' },
    summary: { en: 'Quick start summary', ar: 'ملخص البداية' },
    introduction: { en: 'Intro text', ar: 'مقدمة' },
    duration: { en: '2 min', ar: 'دقيقتان' },
    level: { en: 'Beginner', ar: 'مبتدئ' },
    cover: {
      default: { ...asset },
      alt: { en: 'Cover', ar: 'غلاف' },
      variants: { enDark: { ...asset } },
    },
    steps: [
      {
        id: 'step-1',
        title: { en: 'Step 1', ar: 'الخطوة 1' },
        body: { en: 'Step body', ar: 'نص الخطوة' },
        media: null,
      },
    ],
    position: 0,
    featuredPosition: 0,
    revision: 1,
    ...overrides,
  };
}

test('tutorial media URLs, positive dimensions, and inbound slugs are strictly validated (MEDIUM-5)', () => {
  const httpsBase = 'https://api.kiramanga.me';
  const httpBase = 'http://127.0.0.1:18080';

  assert.equal(
    validateMediaAssetUrl('/api/v1/tutorial-media/cover-1', 'cover.default', httpsBase),
    'https://api.kiramanga.me/api/v1/tutorial-media/cover-1',
  );
  assert.equal(
    validateMediaAssetUrl('https://api.kiramanga.me/api/v1/tutorial-media/cover-1', 'cover.default', httpsBase),
    'https://api.kiramanga.me/api/v1/tutorial-media/cover-1',
  );
  assert.equal(
    validateMediaAssetUrl('http://127.0.0.1:18080/api/v1/tutorial-media/cover-1', 'cover.default', httpBase),
    'http://127.0.0.1:18080/api/v1/tutorial-media/cover-1',
  );

  const rejectedUrls = [
    '//evil.example/api/v1/tutorial-media/cover-1',
    '//api.kiramanga.me/api/v1/tutorial-media/cover-1',
    '/api/v1/tutorial-media/',
    '/api/v1/tutorial-media/../../secret',
    '/api/v1/tutorial-media/..\\evil',
    '/api/v1/tutorial-media/cover-1?token=1',
    '/api/v1/tutorial-media/cover-1#frag',
    '/other-path/image.jpeg',
    'data:image/svg+xml,<svg onload=alert(1)>',
    'javascript:alert(1)',
    'https://evil.example/api/v1/tutorial-media/cover-1',
    'http://api.kiramanga.me/api/v1/tutorial-media/cover-1',
    'https://user:pass@api.kiramanga.me/api/v1/tutorial-media/cover-1',
    'https://api.kiramanga.me/admin/secret',
    'https://api.kiramanga.me/api/v1/tutorial-media/',
    'https://api.kiramanga.me/api/v1/tutorial-media/../../secret',
    'https://api.kiramanga.me/api/v1/tutorial-media/..\\evil',
    'https://api.kiramanga.me/api/v1/tutorial-media/cover-1?token=1',
    'https://api.kiramanga.me/api/v1/tutorial-media/cover-1#frag',
    'relative/path.jpeg',
    'api/v1/tutorial-media/cover-1',
  ];
  for (const badUrl of rejectedUrls) {
    assert.throws(
      () => validateMediaAssetUrl(badUrl, 'cover.default', httpsBase),
      `Expected media URL to be rejected: ${badUrl}`,
    );
  }

  const parsed = validateTutorial(makeValidTutorialFixture(), 'tutorial', httpsBase);
  assert.equal(parsed.slug, 'getting-started');
  assert.equal(parsed.cover.default.url, 'https://api.kiramanga.me/api/v1/tutorial-media/cover-1');

  for (const badDimensions of [
    { width: 0, height: 100 },
    { width: 100, height: 0 },
    { width: -1, height: 100 },
    { width: 100, height: 1.5 },
  ]) {
    const fixture = makeValidTutorialFixture();
    Object.assign(fixture.cover.default, badDimensions);
    assert.throws(
      () => validateTutorial(fixture, 'tutorial', httpsBase),
      `Expected invalid dimensions to be rejected: ${JSON.stringify(badDimensions)}`,
    );
  }

  for (const badSlug of ['../etc', 'Upper-Case', 'nested/slug', 'slug?q=1', 'a'.repeat(97), 'has space']) {
    const fixture = makeValidTutorialFixture({ slug: badSlug });
    assert.throws(
      () => validateTutorial(fixture, 'tutorial', httpsBase),
      `Expected invalid inbound slug to be rejected: ${badSlug}`,
    );
  }
});

test('CSP, HSTS, CORP, caching, redirect, and NEXT_PUBLIC_KIRA_API_URL validation in next.config.mjs', async () => {
  const originalProd = process.env.KIRA_WEB_PRODUCTION;
  const originalPublicUrl = process.env.NEXT_PUBLIC_KIRA_API_URL;
  const loadConfig = async (query) => {
    const mod = await import(`../next.config.mjs?${query}`);
    return mod.default;
  };
  const getHeadersMap = async (query, source = '/:path*') => {
    const config = await loadConfig(query);
    const rules = await config.headers();
    const rule = rules.find((entry) => entry.source === source);
    assert.ok(rule, `Expected headers rule for ${source}`);
    return new Map(rule.headers.map((header) => [header.key, header.value]));
  };

  try {
    delete process.env.KIRA_WEB_PRODUCTION;
    process.env.NEXT_PUBLIC_KIRA_API_URL = 'http://127.0.0.1:18080';
    const localHeaders = await getHeadersMap('case=local-http');
    const localHttpCsp = localHeaders.get('Content-Security-Policy');
    assert.doesNotMatch(localHttpCsp, /\bupgrade-insecure-requests\b/);
    assert.match(localHttpCsp, /img-src 'self' data: http:\/\/127\.0\.0\.1:18080/);
    assert.match(localHttpCsp, /connect-src 'self';/);
    assert.match(localHttpCsp, /base-uri 'none';/);
    assert.equal(localHeaders.has('Strict-Transport-Security'), false);

    const ogHeaders = await getHeadersMap('case=og', '/opengraph-image');
    assert.equal(ogHeaders.get('Cross-Origin-Resource-Policy'), 'cross-origin');
    assert.equal(ogHeaders.get('Cache-Control'), 'public, max-age=86400');

    const iconHeaders = await getHeadersMap('case=icon', '/icon.svg');
    assert.equal(iconHeaders.get('Cross-Origin-Resource-Policy'), 'cross-origin');

    const assetHeaders = await getHeadersMap('case=assets', '/assets/:path*');
    assert.equal(assetHeaders.get('Cache-Control'), 'public, max-age=86400, stale-while-revalidate=604800');

    const config = await loadConfig('case=redirects');
    const redirects = await config.redirects();
    assert.ok(
      redirects.some((r) => r.source === '/video/help_video.mp4' && r.destination === '/tutorials/' && r.permanent === true),
      'Expected permanent redirect from /video/help_video.mp4 to /tutorials/',
    );

    process.env.KIRA_WEB_PRODUCTION = 'true';
    const prodHeaders = await getHeadersMap('case=prod-flag');
    assert.match(prodHeaders.get('Content-Security-Policy'), /\bupgrade-insecure-requests\b/);
    assert.equal(prodHeaders.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains');

    delete process.env.KIRA_WEB_PRODUCTION;
    process.env.NEXT_PUBLIC_KIRA_API_URL = 'https://api.kiramanga.me';
    const httpsHeaders = await getHeadersMap('case=https-origin');
    assert.match(httpsHeaders.get('Content-Security-Policy'), /\bupgrade-insecure-requests\b/);
    assert.equal(httpsHeaders.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains');

    for (const [index, badOrigin] of [
      'ftp://api.kiramanga.me',
      'https://user:pass@api.kiramanga.me',
      'https://api.kiramanga.me/v1',
      'https://api.kiramanga.me/?q=1',
      'https://api.kiramanga.me/#frag',
      'http://api.kiramanga.me',
    ].entries()) {
      process.env.KIRA_WEB_PRODUCTION = 'true';
      process.env.NEXT_PUBLIC_KIRA_API_URL = badOrigin;
      await assert.rejects(
        () => loadConfig(`case=bad-origin-${index}`),
        `Expected invalid NEXT_PUBLIC_KIRA_API_URL to throw: ${badOrigin}`,
      );
    }
  } finally {
    if (originalProd === undefined) delete process.env.KIRA_WEB_PRODUCTION;
    else process.env.KIRA_WEB_PRODUCTION = originalProd;
    if (originalPublicUrl === undefined) delete process.env.NEXT_PUBLIC_KIRA_API_URL;
    else process.env.NEXT_PUBLIC_KIRA_API_URL = originalPublicUrl;
  }
});

test('pre-paint preferenceScript tolerates localStorage SecurityError (MEDIUM-4)', async () => {
  const layoutSource = await readFile(new URL('../src/app/layout.tsx', import.meta.url), 'utf8');
  assert.match(
    layoutSource,
    /try\s*\{\s*storedTheme\s*=\s*localStorage\.getItem\('kira-theme'\);\s*storedLanguage\s*=\s*localStorage\.getItem\('kira-language'\);\s*\}\s*catch\s*\(_\)\s*\{\}/,
  );
});

test('audit layout, anchor, and RTL CSS regressions remain enforced (HIGH-2, MEDIUM-6, MEDIUM-7)', async () => {
  const [tutorialsPage, slugPage, tutorialsCss, homeCss, globalsCss] = await Promise.all([
    readFile(new URL('../src/app/tutorials/page.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/app/tutorials/[slug]/page.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/tutorials/tutorials.module.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/home/home.module.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8'),
  ]);

  assert.match(tutorialsPage, /<section\s+id="tutorial-library-title"\s+className=\{styles\.emptyState\}/);
  assert.match(slugPage, /styles\.articleUnavailable/);
  assert.match(tutorialsCss, /\.articleUnavailable\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/);
  assert.match(tutorialsCss, /\.emptyState\s+h1,\s*\.emptyState\s+h2,\s*\.emptyState\s+h3\s*\{/);
  assert.match(tutorialsCss, /\.cardIndex\s*\{\s*inset-inline-start:\s*0\.75rem;\s*\}/);
  assert.match(tutorialsCss, /\.cardDuration\s*\{\s*inset-inline-end:\s*0\.75rem;\s*\}/);

  assert.match(homeCss, /:global\(html\[dir="rtl"\]\)\s+\.releasePill\s*>\s*svg/);

  assert.match(globalsCss, /\.skipLink\s*\{[^}]*inset-inline-start:\s*1rem;/);
  assert.match(
    globalsCss,
    /html\[dir="rtl"\]\s+\.headerCta:hover\s+svg,\s*html\[dir="rtl"\]\s+\.footerBottom\s+a:hover\s+svg\s*\{\s*transform:\s*translateX\(-0\.22rem\)\s+scaleX\(-1\);\s*\}/,
  );
});
