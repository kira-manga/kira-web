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
const {
  LOCALE_HEADER,
  parseLocaleHeader,
  localeFromPathname,
  stripLocalePrefix,
  localizePath,
  buildAlternates,
} = await loadTypeScript('../src/lib/locale.ts');
const {
  NONCE_HEADER,
  parseNonceHeader,
  resolvePublicApiOrigin,
  shouldUpgradeInsecureRequests,
  generateNonce,
  buildContentSecurityPolicy,
} = await loadTypeScript('../src/lib/csp.ts');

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

test('sitemap appends trailing slashes, includes /ar/ locale routes with hreflang alternates, and next.config disables X-Powered-By', () => {
  assert.equal(nextConfig.trailingSlash, true);
  assert.equal(nextConfig.poweredByHeader, false);

  assert.equal(formatSitemapUrl('https://kiramanga.me', ''), 'https://kiramanga.me');
  assert.equal(formatSitemapUrl('https://kiramanga.me', '/ar'), 'https://kiramanga.me/ar/');
  assert.equal(formatSitemapUrl('https://kiramanga.me/', '/activate'), 'https://kiramanga.me/activate/');
  assert.equal(formatSitemapUrl('https://kiramanga.me', '/tutorials/read-offline'), 'https://kiramanga.me/tutorials/read-offline/');

  const entries = buildSitemapEntries('https://kiramanga.me', ['getting-started', 'read-offline']);
  assert.equal(entries[0].url, 'https://kiramanga.me');
  assert.equal(entries[0].priority, 1);
  assert.equal(entries[0].changeFrequency, 'weekly');
  assert.deepEqual(entries[0].alternates?.languages, {
    en: 'https://kiramanga.me',
    ar: 'https://kiramanga.me/ar/',
    'x-default': 'https://kiramanga.me',
  });

  const arHome = entries.find((entry) => entry.url === 'https://kiramanga.me/ar/');
  assert.ok(arHome, 'Sitemap must include /ar/ home entry');
  assert.deepEqual(arHome.alternates?.languages, entries[0].alternates?.languages);

  const nonRoot = entries.slice(1);
  assert.ok(nonRoot.length >= 21);
  for (const entry of nonRoot) {
    assert.ok(entry.url.endsWith('/'), `Non-root sitemap URL must end with '/': ${entry.url}`);
    assert.ok(entry.alternates?.languages?.en, `Missing en alternate for ${entry.url}`);
    assert.ok(entry.alternates?.languages?.ar, `Missing ar alternate for ${entry.url}`);
    assert.ok(entry.alternates?.languages?.['x-default'], `Missing x-default alternate for ${entry.url}`);
  }
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/activate/')?.priority, 0.9);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/ar/activate/')?.priority, 0.9);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/tutorials/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/ar/tutorials/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/tutorials/getting-started/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/ar/tutorials/getting-started/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/tutorials/read-offline/')?.priority, 0.8);
  assert.equal(entries.find((entry) => entry.url === 'https://kiramanga.me/ar/tutorials/read-offline/')?.priority, 0.8);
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
      readFile(new URL('../src/components/tutorials/tutorial-detail-view.tsx', import.meta.url), 'utf8'),
    ]);

  assert.match(errorSource, /^'use client';/);
  assert.match(errorSource, /onClick=\{reset\}/);
  assert.match(errorSource, /href=\{localizePath\('\/',\s*preferences\.language\)\s+as\s+Route\}/);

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
    assert.equal(localHeaders.has('Content-Security-Policy'), false, 'HTML CSP is emitted dynamically per-request by src/proxy.ts without duplicate static header');
    assert.equal(localHeaders.get('X-Frame-Options'), 'DENY');
    assert.equal(localHeaders.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(localHeaders.has('Strict-Transport-Security'), false);

    const ogHeaders = await getHeadersMap('case=og', '/opengraph-image');
    assert.equal(ogHeaders.get('Cross-Origin-Resource-Policy'), 'cross-origin');
    assert.equal(ogHeaders.get('Cache-Control'), 'public, max-age=86400');
    assert.doesNotMatch(ogHeaders.get('Content-Security-Policy') ?? '', /\bupgrade-insecure-requests\b/);

    const iconHeaders = await getHeadersMap('case=icon', '/icon.svg');
    assert.equal(iconHeaders.get('Cross-Origin-Resource-Policy'), 'cross-origin');
    assert.match(iconHeaders.get('Content-Security-Policy') ?? '', /default-src 'none'/);

    const assetHeaders = await getHeadersMap('case=assets', '/assets/:path*');
    assert.equal(assetHeaders.get('Cache-Control'), 'public, max-age=86400, stale-while-revalidate=604800');
    assert.match(assetHeaders.get('Content-Security-Policy') ?? '', /default-src 'none'/);

    for (const metadataRoute of ['/robots.txt', '/sitemap.xml', '/manifest.webmanifest']) {
      const metaHeaders = await getHeadersMap(`case=meta-${metadataRoute.slice(1)}`, metadataRoute);
      assert.match(metaHeaders.get('Content-Security-Policy') ?? '', /default-src 'none'/);
      assert.doesNotMatch(metaHeaders.get('Content-Security-Policy') ?? '', /\bupgrade-insecure-requests\b/);
    }

    const config = await loadConfig('case=redirects');
    const redirects = await config.redirects();
    assert.ok(
      redirects.some((r) => r.source === '/video/help_video.mp4' && r.destination === '/tutorials/' && r.permanent === true),
      'Expected permanent redirect from /video/help_video.mp4 to /tutorials/',
    );

    process.env.KIRA_WEB_PRODUCTION = 'true';
    const prodHeaders = await getHeadersMap('case=prod-flag');
    assert.equal(prodHeaders.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains');
    const prodAssetHeaders = await getHeadersMap('case=prod-assets', '/assets/:path*');
    assert.match(prodAssetHeaders.get('Content-Security-Policy') ?? '', /\bupgrade-insecure-requests\b/);

    delete process.env.KIRA_WEB_PRODUCTION;
    process.env.NEXT_PUBLIC_KIRA_API_URL = 'https://api.kiramanga.me';
    const httpsHeaders = await getHeadersMap('case=https-origin');
    assert.equal(httpsHeaders.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains');
    const httpsAssetHeaders = await getHeadersMap('case=https-assets', '/assets/:path*');
    assert.match(httpsAssetHeaders.get('Content-Security-Policy') ?? '', /\bupgrade-insecure-requests\b/);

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
    readFile(new URL('../src/components/tutorials/tutorials-hub-view.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/tutorials/tutorial-detail-view.tsx', import.meta.url), 'utf8'),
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

test('Wave 3 #14: Gellix fonts are WOFF2 via next/font/local and AppScreen/TutorialMediaImage avoid eager duplicate fetches', async () => {
  const [layoutSource, globalsCss, preferencesSource, showcaseSource, mediaImageSource] = await Promise.all([
    readFile(new URL('../src/app/layout.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ui/preferences.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/home/reader-showcase.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/tutorials/tutorial-media-image.tsx', import.meta.url), 'utf8'),
  ]);

  for (const weight of ['regular', 'semibold', 'bold']) {
    const buffer = await readFile(new URL(`../src/assets/fonts/gellix-${weight}.woff2`, import.meta.url));
    assert.equal(buffer.subarray(0, 4).toString('ascii'), 'wOF2', `gellix-${weight}.woff2 must have WOFF2 signature`);
    assert.ok(buffer.length < 60_000, `gellix-${weight}.woff2 must stay under 60 KB (got ${buffer.length})`);
    await assert.rejects(
      readFile(new URL(`../public/assets/fonts/gellix-${weight}.ttf`, import.meta.url)),
      `Legacy TTF public/assets/fonts/gellix-${weight}.ttf must be removed`,
    );
  }

  assert.match(layoutSource, /import\s+localFont\s+from\s+'next\/font\/local'/);
  assert.match(layoutSource, /variable:\s*'--font-gellix'/);
  assert.match(layoutSource, /gellix-regular\.woff2/);
  assert.match(layoutSource, /gellix-semibold\.woff2/);
  assert.match(layoutSource, /gellix-bold\.woff2/);
  assert.match(layoutSource, /className=\{gellix\.variable\}/);

  assert.doesNotMatch(globalsCss, /@font-face/);
  assert.doesNotMatch(globalsCss, /\.ttf/);
  assert.match(globalsCss, /--font-sans:\s*var\(--font-gellix\),/);

  assert.match(preferencesSource, /export function useHydrated\(/);
  assert.match(preferencesSource, /loading="lazy"/);
  assert.match(preferencesSource, /decoding="async"/);
  assert.doesNotMatch(preferencesSource, /style=\{\{\s*backgroundImage:\s*`url\("/);
  assert.match(showcaseSource, /load=\{loadedScreens\.has\(screen\)\}/);

  assert.match(mediaImageSource, /useHydrated\(\)/);
  assert.match(mediaImageSource, /loading=\{priority \? 'eager' : 'lazy'\}/);
  assert.match(mediaImageSource, /decoding="async"/);
});

test('Wave 3 #15: /ar/ locale routes, path helpers, and bidirectional hreflang alternates are wired', async () => {
  assert.equal(LOCALE_HEADER, 'x-kira-locale');
  assert.equal(localeFromPathname('/'), 'en');
  assert.equal(localeFromPathname('/tutorials/'), 'en');
  assert.equal(localeFromPathname('/ar'), 'ar');
  assert.equal(localeFromPathname('/ar/'), 'ar');
  assert.equal(localeFromPathname('/ar/tutorials/getting-started/'), 'ar');

  assert.equal(stripLocalePrefix('/ar'), '/');
  assert.equal(stripLocalePrefix('/ar/'), '/');
  assert.equal(stripLocalePrefix('/ar/tutorials/'), '/tutorials/');
  assert.equal(stripLocalePrefix('/privacy/'), '/privacy/');

  assert.equal(localizePath('/', 'ar'), '/ar/');
  assert.equal(localizePath('/#features', 'ar'), '/ar/#features');
  assert.equal(localizePath('/tutorials', 'ar'), '/ar/tutorials');
  assert.equal(localizePath('/ar/tutorials', 'en'), '/tutorials');
  assert.equal(localizePath('/ar/', 'en'), '/');

  assert.deepEqual(buildAlternates('/', 'en'), {
    canonical: '/',
    languages: { en: '/', ar: '/ar/', 'x-default': '/' },
  });
  assert.deepEqual(buildAlternates('/', 'ar'), {
    canonical: '/ar/',
    languages: { en: '/', ar: '/ar/', 'x-default': '/' },
  });
  assert.deepEqual(buildAlternates('/tutorials/getting-started', 'ar'), {
    canonical: '/ar/tutorials/getting-started/',
    languages: {
      en: '/tutorials/getting-started/',
      ar: '/ar/tutorials/getting-started/',
      'x-default': '/tutorials/getting-started/',
    },
  });

  const expectedArRoutes = [
    '../src/app/ar/page.tsx',
    '../src/app/ar/tutorials/page.tsx',
    '../src/app/ar/tutorials/[slug]/page.tsx',
    '../src/app/ar/activate/page.tsx',
    '../src/app/ar/guide/page.tsx',
    '../src/app/ar/support/page.tsx',
    '../src/app/ar/privacy/page.tsx',
    '../src/app/ar/terms/page.tsx',
    '../src/app/ar/takedown/page.tsx',
    '../src/app/ar/data-deletion/page.tsx',
  ];
  for (const routeFile of expectedArRoutes) {
    const content = await readFile(new URL(routeFile, import.meta.url), 'utf8');
    assert.match(content, /'ar'|"ar"/, `${routeFile} must configure Arabic locale`);
  }
});

test('Wave 3 #16: nonce-based CSP removes script-src unsafe-inline and npm-audit workflow is isolated and non-blocking', async () => {
  assert.equal(NONCE_HEADER, 'x-nonce');
  const nonceA = generateNonce();
  const nonceB = generateNonce();
  assert.notEqual(nonceA, nonceB);
  assert.match(nonceA, /^[A-Za-z0-9+/=]{20,}$/);

  assert.equal(resolvePublicApiOrigin('https://api.kiramanga.me', true), 'https://api.kiramanga.me');
  assert.equal(resolvePublicApiOrigin('http://127.0.0.1:18080', false), 'http://127.0.0.1:18080');
  assert.throws(() => resolvePublicApiOrigin('http://api.kiramanga.me', true));
  assert.equal(shouldUpgradeInsecureRequests('https://api.kiramanga.me', false), true);
  assert.equal(shouldUpgradeInsecureRequests('http://127.0.0.1:18080', false), false);
  assert.equal(shouldUpgradeInsecureRequests('http://127.0.0.1:18080', true), true);

  const prodCsp = buildContentSecurityPolicy({
    nonce: nonceA,
    publicApiOrigin: 'https://api.kiramanga.me',
    upgradeInsecureRequests: true,
    isDevelopment: false,
  });
  assert.match(prodCsp, new RegExp(`script-src 'self' 'nonce-${nonceA.replace(/[+/=]/g, '\\$&')}' 'strict-dynamic';`));
  const scriptSrcDirective = prodCsp.split('; ').find((part) => part.startsWith('script-src '));
  assert.ok(scriptSrcDirective);
  assert.doesNotMatch(scriptSrcDirective, /'unsafe-inline'/);
  assert.doesNotMatch(scriptSrcDirective, /'unsafe-eval'/);
  assert.match(prodCsp, /img-src 'self' data: https:\/\/api\.kiramanga\.me;/);
  assert.match(prodCsp, /connect-src 'self';/);
  assert.match(prodCsp, /base-uri 'none';/);
  assert.match(prodCsp, /\bupgrade-insecure-requests\b/);

  const localCsp = buildContentSecurityPolicy({
    nonce: nonceB,
    publicApiOrigin: 'http://127.0.0.1:18080',
    upgradeInsecureRequests: false,
    isDevelopment: false,
  });
  assert.doesNotMatch(localCsp, /\bupgrade-insecure-requests\b/);

  const [proxySource, layoutSource, auditWorkflowSource] = await Promise.all([
    readFile(new URL('../src/proxy.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/app/layout.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../.github/workflows/npm-audit.yml', import.meta.url), 'utf8'),
  ]);

  assert.match(proxySource, /export function proxy\(/);
  assert.match(proxySource, /requestHeaders\.set\(NONCE_HEADER,\s*nonce\)/);
  assert.match(proxySource, /requestHeaders\.set\(LOCALE_HEADER,\s*locale\)/);
  assert.match(proxySource, /requestHeaders\.set\('Content-Security-Policy',\s*contentSecurityPolicy\)/);
  assert.match(proxySource, /response\.headers\.set\('Content-Security-Policy',\s*contentSecurityPolicy\)/);

  assert.match(layoutSource, /requestHeaders\.get\(NONCE_HEADER\)/);
  assert.match(layoutSource, /<script nonce=\{nonce\}/);

  assert.match(auditWorkflowSource, /runs-on:\s*ubuntu-24\.04/);
  assert.match(auditWorkflowSource, /continue-on-error:\s*true/);
  assert.match(auditWorkflowSource, /npm audit/);
  assert.doesNotMatch(auditWorkflowSource, /macos-/);
  assert.doesNotMatch(auditWorkflowSource, /: write/);
});

test('Post-closure audit (#20, #21): full language navigation, localized 404/error, proxy/header hardening, runtime Docker env, a11y & CI concurrency', async () => {
  const validNonce = generateNonce();
  assert.equal(parseNonceHeader(validNonce), validNonce);
  assert.equal(parseNonceHeader('a'.repeat(22)), 'a'.repeat(22));
  assert.equal(parseNonceHeader('evil'), undefined);
  assert.equal(parseNonceHeader('a'.repeat(25)), undefined);
  assert.equal(parseNonceHeader('bad nonce with spaces!!'), undefined);
  assert.equal(parseNonceHeader(null), undefined);

  assert.equal(parseLocaleHeader('ar'), 'ar');
  assert.equal(parseLocaleHeader('en'), 'en');
  assert.equal(parseLocaleHeader('fr'), 'en');
  assert.equal(parseLocaleHeader(null), 'en');

  const [
    preferencesSource,
    librarySource,
    notFoundSource,
    proxySource,
    dockerfileSource,
    tutorialsCss,
    verifyWorkflow,
    visualWorkflow,
    auditWorkflow,
    driftWorkflow,
  ] = await Promise.all([
    readFile(new URL('../src/components/ui/preferences.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/tutorials/tutorial-library.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/app/not-found.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/proxy.ts', import.meta.url), 'utf8'),
    readFile(new URL('../Dockerfile', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/tutorials/tutorials.module.css', import.meta.url), 'utf8'),
    readFile(new URL('../.github/workflows/verify.yml', import.meta.url), 'utf8'),
    readFile(new URL('../.github/workflows/visual-audit.yml', import.meta.url), 'utf8'),
    readFile(new URL('../.github/workflows/npm-audit.yml', import.meta.url), 'utf8'),
    readFile(new URL('../.github/workflows/production-policy.yml', import.meta.url), 'utf8'),
  ]);

  assert.match(preferencesSource, /window\.location\.assign\(nextUrl\)/);
  assert.doesNotMatch(preferencesSource, /window\.history\.replaceState/);

  assert.match(librarySource, /localizePath\(`\/tutorials\/\$\{tutorial\.slug\}`,\s*language\)/);

  assert.match(notFoundSource, /export async function generateMetadata\(/);
  assert.match(notFoundSource, /export default async function NotFound\(/);
  assert.match(notFoundSource, /LOCALE_HEADER/);
  assert.match(notFoundSource, /href=\{localizePath\('\/',\s*locale\)\s+as\s+Route\}/);

  assert.match(proxySource, /robots\\\\\.txt\|sitemap\\\\\.xml\|manifest\\\\\.webmanifest\|icon\\\\\.svg\|opengraph-image\)\$/);
  assert.doesNotMatch(proxySource, /favicon/);

  const runtimeStage = dockerfileSource.slice(dockerfileSource.indexOf('AS runtime'));
  assert.match(runtimeStage, /^ARG KIRA_WEB_PRODUCTION=false$/m);
  assert.match(runtimeStage, /KIRA_WEB_PRODUCTION=\$KIRA_WEB_PRODUCTION/);

  assert.match(tutorialsCss, /\.searchBox input\s*\{[^}]*outline:\s*2px solid transparent;/);
  assert.doesNotMatch(tutorialsCss, /\.searchBox input\s*\{[^}]*outline:\s*0;/);
  assert.match(tutorialsCss, /\.mediaImage :global\(\.tutorialMediaPlaceholder\)/);

  for (const [name, workflow] of [
    ['verify.yml', verifyWorkflow],
    ['visual-audit.yml', visualWorkflow],
    ['npm-audit.yml', auditWorkflow],
    ['production-policy.yml', driftWorkflow],
  ]) {
    assert.match(workflow, /^concurrency:\n\s+group:/m, `${name} must declare a top-level concurrency block`);
  }
});
