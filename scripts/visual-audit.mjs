import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(root, 'artifacts/visual-audit');

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

const ALL_COMBOS = [
  { id: 'dark-en', theme: 'dark', lang: 'en' },
  { id: 'light-en', theme: 'light', lang: 'en' },
  { id: 'dark-ar', theme: 'dark', lang: 'ar' },
  { id: 'light-ar', theme: 'light', lang: 'ar' },
];

const DOC_COMBOS = [
  { id: 'dark-en', theme: 'dark', lang: 'en' },
  { id: 'light-en', theme: 'light', lang: 'en' },
  { id: 'dark-ar', theme: 'dark', lang: 'ar' },
];

const LIGHT_AR_COMBO = { id: 'light-ar', theme: 'light', lang: 'ar' };
const REPRESENTATIVE_LIGHT_AR_DOC_IDS = new Set(['activate', 'guide', 'privacy', 'support']);

const ARABIC_SSR_ROUTES = [
  { id: 'ar-home', route: '/ar/', expectedCanonicalSuffix: '/ar/' },
  { id: 'ar-tutorials', route: '/ar/tutorials/', expectedCanonicalSuffix: '/ar/tutorials/' },
  { id: 'ar-tutorial-detail', route: '/ar/tutorials/getting-started/', expectedCanonicalSuffix: '/ar/tutorials/getting-started/' },
];

const ARABIC_SSR_THEMES = ['dark', 'light'];

const DEGRADED_COMBOS = [
  { id: 'dark-en', theme: 'dark', lang: 'en' },
  { id: 'dark-ar', theme: 'dark', lang: 'ar' },
];

const BILINGUAL_ROUTES = [
  { id: 'home', route: '/', expectedStatus: 200 },
  { id: 'tutorials', route: '/tutorials/', expectedStatus: 200 },
  { id: 'tutorial-detail', route: '/tutorials/getting-started/', expectedStatus: 200 },
  { id: 'not-found', route: '/not-found-check/', expectedStatus: 404 },
];

const DOCUMENT_ROUTES = [
  { id: 'activate', route: '/activate/', expectedStatus: 200 },
  { id: 'guide', route: '/guide/', expectedStatus: 200 },
  { id: 'support', route: '/support/', expectedStatus: 200 },
  { id: 'privacy', route: '/privacy/', expectedStatus: 200 },
  { id: 'terms', route: '/terms/', expectedStatus: 200 },
  { id: 'takedown', route: '/takedown/', expectedStatus: 200 },
  { id: 'data-deletion', route: '/data-deletion/', expectedStatus: 200 },
];

async function loadPlaywright() {
  const packageName = 'playwright';
  try {
    return await import(packageName);
  } catch {
    // ESM import() ignores NODE_PATH; fall back to CommonJS resolution.
  }
  const require = createRequire(import.meta.url);
  try {
    return require(packageName);
  } catch {
    // Try explicit NODE_PATH directories.
  }
  const searchDirs = (process.env.NODE_PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of searchDirs) {
    const candidate = path.join(dir, packageName);
    try {
      return createRequire(path.join(candidate, 'package.json'))(candidate);
    } catch {
      // Try next directory.
    }
  }
  throw new Error('Playwright module not found. Set NODE_PATH=/tmp/pw/node_modules or install playwright.');
}

async function listen(server, port = 0) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

async function reservePort() {
  const probe = createServer();
  await listen(probe, 0);
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function buildMockFixture() {
  const mediaFiles = new Map();

  async function registerScreen(id, relativePath) {
    const buffer = await readFile(path.join(root, 'public/assets/app-screens', relativePath));
    const sha256 = createHash('sha256').update(buffer).digest('hex');
    mediaFiles.set(id, buffer);
    return {
      id,
      url: `/api/v1/tutorial-media/${id}`,
      contentType: 'image/jpeg',
      width: 589,
      height: 1280,
      sha256,
    };
  }

  async function buildMediaSlot(prefix, folder, fileBase, alt) {
    const [enLight, enDark, arLight, arDark] = await Promise.all([
      registerScreen(`${prefix}-en-light`, `${folder}/${fileBase}-en-light.jpeg`),
      registerScreen(`${prefix}-en-dark`, `${folder}/${fileBase}-en-dark.jpeg`),
      registerScreen(`${prefix}-ar-light`, `${folder}/${fileBase}-ar-light.jpeg`),
      registerScreen(`${prefix}-ar-dark`, `${folder}/${fileBase}-ar-dark.jpeg`),
    ]);
    return {
      default: enDark,
      alt,
      variants: { enLight, enDark, arLight, arDark },
    };
  }

  const [discoverSlot, librarySlot, detailsSlot, historySlot, notificationsSlot, settingsSlot] = await Promise.all([
    buildMediaSlot('discover', 'discover', 'discover', {
      en: 'Kira Discover screen showing featured manga catalog',
      ar: 'شاشة استكشاف كيرا التي تعرض كتالوج المانجا المميز',
    }),
    buildMediaSlot('library', 'library', 'library', {
      en: 'Kira Library screen showing saved series and unread badges',
      ar: 'شاشة مكتبة كيرا التي تعرض السلاسل المحفوظة وشارات غير المقروءة',
    }),
    buildMediaSlot('details', 'details', 'manga-details', {
      en: 'Kira Manga Details screen with chapter list and download controls',
      ar: 'شاشة تفاصيل المانجا في كيرا مع قائمة الفصول وخيارات التنزيل',
    }),
    buildMediaSlot('history', 'history', 'history', {
      en: 'Kira Reading History screen with quick resume',
      ar: 'شاشة سجل القراءة في كيرا للاستئناف السريع',
    }),
    buildMediaSlot('notifications', 'notifications', 'notifications', {
      en: 'Kira Notifications screen with recent chapter updates',
      ar: 'شاشة الإشعارات في كيرا لتحديثات الفصول الجديدة',
    }),
    buildMediaSlot('settings', 'settings', 'settings', {
      en: 'Kira Settings screen with theme, language, and reader controls',
      ar: 'شاشة الإعدادات في كيرا للتحكم في المظهر واللغة والقارئ',
    }),
  ]);

  const categories = [
    {
      id: 'cat-basics',
      slug: 'basics',
      label: { en: 'Basics', ar: 'الأساسيات' },
      iconCode: 'book',
      position: 0,
      revision: 1,
    },
    {
      id: 'cat-discovery',
      slug: 'discovery',
      label: { en: 'Discovery', ar: 'الاستكشاف' },
      iconCode: 'search',
      position: 1,
      revision: 1,
    },
    {
      id: 'cat-offline',
      slug: 'offline',
      label: { en: 'Offline', ar: 'دون اتصال' },
      iconCode: 'download',
      position: 2,
      revision: 1,
    },
    {
      id: 'cat-settings',
      slug: 'personalization',
      label: { en: 'Personalization', ar: 'التخصيص' },
      iconCode: 'settings',
      position: 3,
      revision: 1,
    },
  ];

  const tutorials = [
    {
      id: 'tut-getting-started',
      slug: 'getting-started',
      category: categories[0],
      title: { en: 'Getting started with Kira', ar: 'ابدأ القراءة مع كيرا' },
      summary: {
        en: 'Activate your reader, organize your library, and jump straight into high-contrast chapters.',
        ar: 'فعّل القارئ ونظّم مكتبتك وابدأ قراءة الفصول بوضوح عالٍ وسلاسة فورية.',
      },
      introduction: {
        en: 'Follow three quick steps to connect your catalog, pin your favorite series, and tune the reader layout to match your device.',
        ar: 'اتبع ثلاث خطوات سريعة لإعداد مكتبتك وتثبيت سلاسل المانجا المفضلة لديك وضبط وضع القراءة المناسب لجهازك.',
      },
      duration: { en: '3 min', ar: '3 دقائق' },
      level: { en: 'Beginner', ar: 'مبتدئ' },
      cover: discoverSlot,
      steps: [
        {
          id: 'open-discover',
          title: { en: 'Browse the Discover shelf', ar: 'تصفّح واجهة الاستكشاف' },
          body: {
            en: 'Open the Discover tab to explore curated recommendations, trending chapters, and genre filters without leaving the home bar.',
            ar: 'افتح تبويب الاستكشاف لاستعراض الترشيحات المختارة والفصول الرائجة وفلاتر التصنيفات مباشرة من الشريط الرئيسي.',
          },
          tip: {
            en: 'Pull down on Discover anytime to refresh the latest chapter drops.',
            ar: 'اسحب لأسفل في صفحة الاستكشاف في أي وقت لتحديث أحدث الفصول الصادرة.',
          },
          media: librarySlot,
        },
        {
          id: 'open-details',
          title: { en: 'Save series and queue chapters', ar: 'احفظ السلاسل ونظّم الفصول' },
          body: {
            en: 'Tap any cover to inspect synopsis, status, and chapter counts. Bookmark the title to track unread releases automatically.',
            ar: 'اضغط على أي غلاف لعرض القصة والحالة وعدد الفصول، ثم أضف العمل إلى المكتبة لمتابعة التحديثات تلقائياً.',
          },
          tip: null,
          media: detailsSlot,
        },
        {
          id: 'resume-history',
          title: { en: 'Resume from History in one tap', ar: 'استأنف القراءة بضغطة واحدة' },
          body: {
            en: 'Kira records your exact page locally on-device so you can pick up right where you left off across every chapter.',
            ar: 'يحفظ كيرا موضع صفحتك محلياً على جهازك لتستأنف القراءة من النقطة نفسها في كل فصل.',
          },
          tip: {
            en: 'All reading history stays private on your device with zero account required.',
            ar: 'يبقى سجل القراءة محفوظاً على جهازك بخصوصية تامة ودون الحاجة إلى حساب.',
          },
          media: null,
        },
      ],
      position: 0,
      featuredPosition: 0,
      revision: 1,
    },
    {
      id: 'tut-discover-manga',
      slug: 'discover-manga',
      category: categories[1],
      title: { en: 'Find new series fast', ar: 'اكتشف سلاسل جديدة بسرعة' },
      summary: {
        en: 'Filter by genre, completion status, and language to surface hidden gems in seconds.',
        ar: 'استخدم فلاتر التصنيف وحالة السلسلة واللغة للوصول إلى أعمال جديدة في ثوانٍ.',
      },
      introduction: {
        en: 'Use smart search and notification alerts to follow ongoing releases without manual checking.',
        ar: 'استفد من البحث الذكي وتنبيهات الفصول لمتابعة السلاسل المستمرة بسهولة.',
      },
      duration: { en: '2 min', ar: 'دقيقتان' },
      level: { en: 'Beginner', ar: 'مبتدئ' },
      cover: detailsSlot,
      steps: [
        {
          id: 'filter-genres',
          title: { en: 'Combine search and genre chips', ar: 'ادمج البحث مع التصنيفات' },
          body: {
            en: 'Select multiple genre chips and sort by recently updated to narrow large catalogs instantly.',
            ar: 'اختر أكثر من تصنيف ورتّب النتائج حسب الأحدث للوصول السريع إلى ما يناسب ذوقك.',
          },
          tip: null,
          media: notificationsSlot,
        },
      ],
      position: 1,
      featuredPosition: 1,
      revision: 1,
    },
    {
      id: 'tut-read-offline',
      slug: 'read-offline',
      category: categories[2],
      title: { en: 'Download chapters for offline reading', ar: 'نزّل الفصول للقراءة دون اتصال' },
      summary: {
        en: 'Queue chapters over Wi-Fi and read smoothly on flights or commutes with zero signal.',
        ar: 'احفظ الفصول عبر الواي فاي واستمتع بالقراءة السلسة أثناء السفر دون إنترنت.',
      },
      introduction: {
        en: 'Offline downloads store full-resolution pages locally so chapter transitions remain instant anywhere.',
        ar: 'يخزّن التنزيل المحلي الصفحات بدقتها الكاملة لضمان انتقال فوري بين الصفحات في أي مكان.',
      },
      duration: { en: '4 min', ar: '4 دقائق' },
      level: { en: 'Intermediate', ar: 'متوسط' },
      cover: historySlot,
      steps: [
        {
          id: 'queue-downloads',
          title: { en: 'Queue unread chapters in bulk', ar: 'أضف الفصول غير المقروءة دفعة واحدة' },
          body: {
            en: 'From the series page, choose the next five or ten chapters to cache automatically before you travel.',
            ar: 'من صفحة السلسلة، اختر الفصول التالية لحفظها محلياً قبل انقطاع الاتصال.',
          },
          tip: {
            en: 'Enable automatic cleanup in Settings to remove finished chapters.',
            ar: 'فعّل التنظيف التلقائي من الإعدادات لحذف الفصول المقروءة وتوفير المساحة.',
          },
          media: null,
        },
      ],
      position: 2,
      featuredPosition: 2,
      revision: 1,
    },
    {
      id: 'tut-personalize-kira',
      slug: 'personalize-kira',
      category: categories[3],
      title: { en: 'Tune themes and Arabic RTL layout', ar: 'خصص المظهر وواجهة العربية' },
      summary: {
        en: 'Switch between dark and light themes, Arabic or English UI, and vertical or paged reading.',
        ar: 'بدّل بين الوضع الداكن والفاتح واللغة العربية أو الإنجليزية وطريقة تقليب الصفحات.',
      },
      introduction: {
        en: 'Every preference updates immediately without restarting the app or losing your place.',
        ar: 'تُطبّق جميع التفضيلات فوراً دون إعادة تشغيل التطبيق أو فقدان صفحة القراءة.',
      },
      duration: { en: '2 min', ar: 'دقيقتان' },
      level: { en: 'Beginner', ar: 'مبتدئ' },
      cover: settingsSlot,
      steps: [
        {
          id: 'switch-appearance',
          title: { en: 'Choose appearance and reading direction', ar: 'اختر المظهر واتجاه القراءة' },
          body: {
            en: 'Open Settings to pick dark OLED surfaces, crisp light mode, or full Arabic right-to-left navigation.',
            ar: 'افتح الإعدادات لاختيار الوضع الداكن أو الفاتح أو واجهة عربية كاملة من اليمين إلى اليسار.',
          },
          tip: null,
          media: settingsSlot,
        },
      ],
      position: 3,
      featuredPosition: null,
      revision: 1,
    },
  ];

  return { categories, tutorials, mediaFiles };
}

function createMockApiServer({ categories, tutorials, mediaFiles }) {
  return createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    response.setHeader('Access-Control-Allow-Origin', '*');

    if (url.pathname === '/api/v1/tutorial-categories') {
      response.statusCode = 200;
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.end(JSON.stringify(categories));
      return;
    }

    if (url.pathname === '/api/v1/tutorials') {
      let list = [...tutorials];
      const categorySlug = url.searchParams.get('category');
      if (categorySlug) list = list.filter((item) => item.category.slug === categorySlug);
      if (url.searchParams.get('featured') === 'true') {
        list = list
          .filter((item) => item.featuredPosition !== null && item.featuredPosition !== undefined)
          .sort((a, b) => a.featuredPosition - b.featuredPosition);
      }
      response.statusCode = 200;
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.end(JSON.stringify(list));
      return;
    }

    if (url.pathname.startsWith('/api/v1/tutorials/')) {
      const slug = decodeURIComponent(url.pathname.slice('/api/v1/tutorials/'.length));
      const found = tutorials.find((item) => item.slug === slug);
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (!found) {
        response.statusCode = 404;
        response.end('{}');
        return;
      }
      response.statusCode = 200;
      response.end(JSON.stringify(found));
      return;
    }

    if (url.pathname.startsWith('/api/v1/tutorial-media/')) {
      const mediaId = decodeURIComponent(url.pathname.slice('/api/v1/tutorial-media/'.length));
      const buffer = mediaFiles.get(mediaId);
      if (!buffer) {
        response.statusCode = 404;
        response.end('Not Found');
        return;
      }
      response.statusCode = 200;
      response.setHeader('Content-Type', 'image/jpeg');
      response.setHeader('Cache-Control', 'public, max-age=300');
      response.end(buffer);
      return;
    }

    response.statusCode = 404;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end('{"error":"not-found"}');
  });
}

function createAlways503Server() {
  return createServer((request, response) => {
    request.resume();
    response.statusCode = 503;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end('{"error":"service unavailable"}');
  });
}

async function startStandaloneInstance(name, tutorialApiOrigin, publicApiOrigin) {
  const runtimeDir = await mkdtemp(path.join(tmpdir(), `kira-web-visual-${name}-`));
  const standaloneDir = path.join(root, '.next/standalone');
  await cp(standaloneDir, runtimeDir, {
    recursive: true,
    filter: (source) => source !== path.join(standaloneDir, '.next/cache'),
  });
  await cp(path.join(root, '.next/static'), path.join(runtimeDir, '.next/static'), { recursive: true });

  const port = await reservePort();
  const origin = `http://127.0.0.1:${port}`;
  let logs = '';
  let exitInfo = null;

  const child = spawn(process.execPath, ['server.js'], {
    cwd: runtimeDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      KIRA_TUTORIAL_API_URL: tutorialApiOrigin,
      NEXT_PUBLIC_KIRA_API_URL: publicApiOrigin,
      NEXT_TELEMETRY_DISABLED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (chunk) => { logs += chunk.toString(); });
  child.stderr.on('data', (chunk) => { logs += chunk.toString(); });
  child.once('exit', (code, signal) => { exitInfo = `${code}/${signal}`; });
  child.once('error', (error) => { exitInfo = error.message; });

  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    if (exitInfo !== null) {
      throw new Error(`Standalone server (${name}) exited prematurely (${exitInfo}):\n${logs.slice(-4000)}`);
    }
    try {
      const response = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(2000) });
      if (response.status === 200) {
        return {
          name,
          origin,
          runtimeDir,
          child,
          getLogs: () => logs,
        };
      }
    } catch {
      // Wait for startup.
    }
    await delay(150);
  }
  throw new Error(`Timed out waiting for standalone server (${name}) at ${origin}:\n${logs.slice(-4000)}`);
}

async function stopStandaloneInstance(instance) {
  if (!instance) return;
  const { child, runtimeDir } = instance;
  try {
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      await Promise.race([exited, delay(2500)]);
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
        await Promise.race([exited, delay(2000)]);
      }
    }
  } finally {
    await rm(runtimeDir, { recursive: true, force: true });
  }
}

async function waitForVisibleImagesAndFonts(page) {
  await page.evaluate(async () => {
    const height = document.documentElement.scrollHeight;
    const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < height; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    window.scrollTo(0, 0);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await document.fonts.ready;
  });

  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('img')].filter((img) => {
      const style = window.getComputedStyle(img);
      const rect = img.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    });
    return images.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 15_000 });

  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function assertNoStickyOverlap(page, selectors, label) {
  const result = await page.evaluate(async (selectorList) => {
    window.scrollTo(0, 900);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const nav = document.querySelector('header.siteHeader .nav');
    const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    const checked = selectorList.map((selector) => {
      const el = document.querySelector(selector);
      if (!el) return { selector, found: false, top: null, navBottom };
      const rect = el.getBoundingClientRect();
      return { selector, found: true, top: rect.top, navBottom };
    });
    window.scrollTo(0, 0);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return checked;
  }, selectors);

  for (const entry of result) {
    assert.equal(entry.found, true, `${label}: expected sticky element matching ${entry.selector}`);
    assert.ok(
      entry.top >= entry.navBottom - 1,
      `${label}: sticky element ${entry.selector} overlapped fixed header (top=${entry.top}, navBottom=${entry.navBottom})`,
    );
  }
}

async function captureScenario({
  browser,
  origin,
  instance,
  route,
  expectedStatus = 200,
  theme,
  lang,
  omitLangQuery = false,
  viewportName,
  relativeFile,
  action,
  verify,
  afterScreenshot,
}) {
  const viewport = VIEWPORTS[viewportName];
  const fullPath = path.join(outputDir, relativeFile);
  await mkdir(path.dirname(fullPath), { recursive: true });

  const context = await browser.newContext({
    viewport,
    reducedMotion: 'reduce',
    colorScheme: theme,
  });

  const pageErrors = [];
  const consoleErrors = [];
  const failedAssets = [];
  let closing = false;

  try {
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const text = message.text();
      const locUrl = message.location()?.url ?? '';
      const isExpectedNotFoundLog =
        expectedStatus === 404
        && /status of 404/i.test(text)
        && (!locUrl || locUrl.includes(route));
      if (!isExpectedNotFoundLog) {
        consoleErrors.push(text);
      }
    });
    page.on('requestfailed', (request) => {
      if (closing) return;
      const errorText = request.failure()?.errorText ?? 'requestfailed';
      const url = request.url();
      // Next.js App Router <Link> background RSC prefetches can be cancelled (ERR_ABORTED)
      // when scrolling or navigating before the prefetch completes; ignore only those.
      if (errorText === 'net::ERR_ABORTED' && /[?&]_rsc=/.test(url)) return;
      failedAssets.push(`FAILED(${errorText}) ${url}`);
    });
    page.on('response', (response) => {
      const status = response.status();
      if (status < 400) return;
      const url = response.url();
      const isExpectedDocumentNotFound =
        expectedStatus === 404
        && status === 404
        && response.request().isNavigationRequest()
        && url.includes(route);
      if (!isExpectedDocumentNotFound) {
        failedAssets.push(`${status} ${url}`);
      }
    });

    const query = omitLangQuery ? `?theme=${theme}` : `?theme=${theme}&lang=${lang}`;
    const targetUrl = `${origin}${route}${query}`;
    const response = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30_000 });
    assert.ok(response, `Navigation returned null response for ${targetUrl}`);
    assert.equal(response.status(), expectedStatus, `Unexpected status for ${relativeFile} (${targetUrl})`);

    const cspHeader = response.headers()['content-security-policy'] ?? '';
    const scriptSrcMatch = cspHeader.match(/script-src\s+([^;]+)/);
    assert.ok(scriptSrcMatch, `${relativeFile}: missing script-src in Content-Security-Policy header`);
    assert.ok(
      !scriptSrcMatch[1].includes("'unsafe-inline'"),
      `${relativeFile}: script-src must not include unsafe-inline (${cspHeader})`,
    );
    assert.match(
      scriptSrcMatch[1],
      /'nonce-[A-Za-z0-9+/=]+'/,
      `${relativeFile}: script-src must include a per-request nonce (${cspHeader})`,
    );
    assert.ok(
      scriptSrcMatch[1].includes("'strict-dynamic'"),
      `${relativeFile}: script-src must include strict-dynamic (${cspHeader})`,
    );

    if (action) {
      await action(page);
    }

    await waitForVisibleImagesAndFonts(page);

    const metrics = await page.evaluate(() => {
      const rootEl = document.documentElement;
      const visibleImages = [...document.querySelectorAll('img')].filter((img) => {
        const style = window.getComputedStyle(img);
        const rect = img.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
      });
      const brokenImages = visibleImages
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.currentSrc || img.getAttribute('src') || '<unknown>');
      return {
        theme: rootEl.dataset.theme ?? null,
        lang: rootEl.dataset.lang ?? null,
        dir: rootEl.dir ?? null,
        scrollWidth: rootEl.scrollWidth,
        innerWidth: window.innerWidth,
        visibleImageCount: visibleImages.length,
        brokenImages,
      };
    });

    const expectedDir = lang === 'ar' ? 'rtl' : 'ltr';
    assert.equal(metrics.theme, theme, `${relativeFile}: data-theme mismatch`);
    assert.equal(metrics.lang, lang, `${relativeFile}: data-lang mismatch`);
    assert.equal(metrics.dir, expectedDir, `${relativeFile}: dir mismatch`);
    assert.ok(
      metrics.scrollWidth <= metrics.innerWidth + 1,
      `${relativeFile}: horizontal overflow detected (scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth})`,
    );
    assert.deepEqual(metrics.brokenImages, [], `${relativeFile}: broken images detected`);

    if (verify) {
      await verify(page);
    }

    await page.screenshot({ path: fullPath, fullPage: true });

    if (afterScreenshot) {
      await afterScreenshot(page);
    }

    assert.deepEqual(pageErrors, [], `${relativeFile}: uncaught pageerror(s): ${pageErrors.join(' | ')}`);
    assert.deepEqual(consoleErrors, [], `${relativeFile}: unexpected console.error(s): ${consoleErrors.join(' | ')}`);
    assert.deepEqual(failedAssets, [], `${relativeFile}: failed asset response(s): ${failedAssets.join(' | ')}`);

    return {
      file: relativeFile,
      instance,
      route,
      expectedStatus,
      theme,
      lang,
      viewport: viewportName,
      metrics,
      ok: true,
    };
  } finally {
    closing = true;
    await context.close();
  }
}

async function main() {
  const { chromium } = await loadPlaywright();
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  const configuredPublicUrl = process.env.NEXT_PUBLIC_KIRA_API_URL ?? 'http://127.0.0.1:18080';
  const parsedPublicUrl = new URL(configuredPublicUrl);
  const mockPort = parsedPublicUrl.port ? Number(parsedPublicUrl.port) : 18080;

  const fixture = await buildMockFixture();
  const mockApiServer = createMockApiServer(fixture);
  const downApiServer = createAlways503Server();

  let healthyInstance = null;
  let unavailableInstance = null;
  let browser = null;

  const manifest = {
    generatedAt: new Date().toISOString(),
    viewports: VIEWPORTS,
    captures: [],
    opengraphImage: null,
    status: 'running',
    error: null,
  };

  try {
    await listen(mockApiServer, mockPort);
    await listen(downApiServer, 0);

    const mockOrigin = `http://127.0.0.1:${mockApiServer.address().port}`;
    const downOrigin = `http://127.0.0.1:${downApiServer.address().port}`;

    console.log(`Visual audit mock API listening on ${mockOrigin}; 503 mock listening on ${downOrigin}`);

    [healthyInstance, unavailableInstance] = await Promise.all([
      startStandaloneInstance('healthy', mockOrigin, mockOrigin),
      startStandaloneInstance('unavailable', downOrigin, mockOrigin),
    ]);

    console.log(`Standalone healthy: ${healthyInstance.origin}; unavailable: ${unavailableInstance.origin}`);

    browser = await chromium.launch({ headless: true });

    const tasks = [];

    // 1. All 4 fully bilingual routes x 4 combos x 2 viewports = 32 PNGs
    for (const entry of BILINGUAL_ROUTES) {
      for (const combo of ALL_COMBOS) {
        for (const viewportName of ['desktop', 'mobile']) {
          const checkTutorialSticky =
            entry.id === 'tutorial-detail'
            && viewportName === 'desktop'
            && (combo.id === 'dark-en' || combo.id === 'light-ar');
          tasks.push({
            origin: healthyInstance.origin,
            instance: 'healthy',
            route: entry.route,
            expectedStatus: entry.expectedStatus,
            theme: combo.theme,
            lang: combo.lang,
            viewportName,
            relativeFile: `healthy/${entry.id}--${combo.id}--${viewportName}.png`,
            verify: checkTutorialSticky
              ? async (page) => {
                  await assertNoStickyOverlap(
                    page,
                    ['aside[class*="articleSidebar"]', 'aside[class*="articleToc"]'],
                    `tutorial-detail (${combo.id})`,
                  );
                }
              : undefined,
          });
        }
      }
    }

    // 2. All 7 document routes x 3 combos (+ light-ar on representative doc routes) x 2 viewports = 50 PNGs
    for (const entry of DOCUMENT_ROUTES) {
      const combos = REPRESENTATIVE_LIGHT_AR_DOC_IDS.has(entry.id)
        ? [...DOC_COMBOS, LIGHT_AR_COMBO]
        : DOC_COMBOS;
      for (const combo of combos) {
        for (const viewportName of ['desktop', 'mobile']) {
          const checkPrivacySticky =
            entry.id === 'privacy'
            && viewportName === 'desktop'
            && (combo.id === 'dark-en' || combo.id === 'light-ar');
          tasks.push({
            origin: healthyInstance.origin,
            instance: 'healthy',
            route: entry.route,
            expectedStatus: entry.expectedStatus,
            theme: combo.theme,
            lang: combo.lang,
            viewportName,
            relativeFile: `healthy/${entry.id}--${combo.id}--${viewportName}.png`,
            verify: checkPrivacySticky
              ? async (page) => {
                  await assertNoStickyOverlap(
                    page,
                    ['.tableOfContents'],
                    `privacy (${combo.id})`,
                  );
                }
              : undefined,
          });
        }
      }
    }

    // 2b. Representative crawlable /ar/ SSR routes (3 routes x 2 themes x 2 viewports = 12 PNGs)
    for (const entry of ARABIC_SSR_ROUTES) {
      for (const theme of ARABIC_SSR_THEMES) {
        for (const viewportName of ['desktop', 'mobile']) {
          tasks.push({
            origin: healthyInstance.origin,
            instance: 'healthy-ar-ssr',
            route: entry.route,
            expectedStatus: 200,
            theme,
            lang: 'ar',
            omitLangQuery: true,
            viewportName,
            relativeFile: `healthy/${entry.id}--${theme}-ar--${viewportName}.png`,
            verify: async (page) => {
              const seo = await page.evaluate(() => {
                const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '';
                const alternates = Object.fromEntries(
                  [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((el) => [
                    el.getAttribute('hreflang'),
                    el.getAttribute('href'),
                  ]),
                );
                return {
                  title: document.title,
                  canonical,
                  alternates,
                  lang: document.documentElement.lang,
                  dir: document.documentElement.dir,
                  dataLang: document.documentElement.dataset.lang,
                };
              });
              assert.equal(seo.lang, 'ar', `${entry.route}: expected html[lang="ar"]`);
              assert.equal(seo.dir, 'rtl', `${entry.route}: expected html[dir="rtl"]`);
              assert.equal(seo.dataLang, 'ar', `${entry.route}: expected html[data-lang="ar"]`);
              assert.match(seo.title, /[\u0600-\u06FF]/, `${entry.route}: expected Arabic <title>, got ${seo.title}`);
              assert.ok(
                seo.canonical.endsWith(entry.expectedCanonicalSuffix),
                `${entry.route}: expected canonical ending with ${entry.expectedCanonicalSuffix}, got ${seo.canonical}`,
              );
              assert.ok(seo.alternates.en, `${entry.route}: missing hreflang="en" alternate`);
              assert.ok(seo.alternates.ar, `${entry.route}: missing hreflang="ar" alternate`);
              assert.ok(seo.alternates['x-default'], `${entry.route}: missing hreflang="x-default" alternate`);
            },
          });
        }
      }
    }

    // 3. Interactive states (8 PNGs) + interactive behavior assertions
    for (const combo of [
      { id: 'dark-en', theme: 'dark', lang: 'en' },
      { id: 'light-ar', theme: 'light', lang: 'ar' },
    ]) {
      tasks.push({
        origin: healthyInstance.origin,
        instance: 'healthy-interactive',
        route: '/',
        expectedStatus: 200,
        theme: combo.theme,
        lang: combo.lang,
        viewportName: 'mobile',
        relativeFile: `interactive/home-mobile-drawer--${combo.id}--mobile.png`,
        action: async (page) => {
          await page.locator('details.mobileMenu > summary').click();
          await page.locator('details.mobileMenu[open] .mobileMenuPanel').waitFor({ state: 'visible' });
        },
        verify: async (page) => {
          const isOpen = await page.locator('details.mobileMenu').evaluate((el) => el.hasAttribute('open'));
          assert.equal(isOpen, true, 'Mobile drawer must remain open for interactive screenshot');
        },
        afterScreenshot: async (page) => {
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => !document.querySelector('details.mobileMenu')?.hasAttribute('open'));
          await page.locator('details.mobileMenu > summary').click();
          await page.locator('details.mobileMenu[open] .mobileMenuPanel').waitFor({ state: 'visible' });
          const panelBox = await page.locator('details.mobileMenu[open] .mobileMenuPanel').boundingBox();
          assert.ok(panelBox, 'Expected visible mobile menu panel bounding box');
          await page.mouse.click(
            Math.round(VIEWPORTS.mobile.width / 2),
            Math.min(VIEWPORTS.mobile.height - 20, Math.ceil(panelBox.y + panelBox.height + 40)),
          );
          await page.waitForFunction(() => !document.querySelector('details.mobileMenu')?.hasAttribute('open'));
        },
      });

      tasks.push({
        origin: healthyInstance.origin,
        instance: 'healthy-interactive',
        route: '/',
        expectedStatus: 200,
        theme: combo.theme,
        lang: combo.lang,
        viewportName: 'desktop',
        relativeFile: `interactive/home-showcase-tab4--${combo.id}--desktop.png`,
        action: async (page) => {
          const tab4 = page.locator('#inside-kira [role="group"] button').nth(3);
          await tab4.scrollIntoViewIfNeeded();
          await tab4.click();
          await page.waitForFunction(() => {
            const buttons = document.querySelectorAll('#inside-kira [role="group"] button');
            return buttons[3]?.getAttribute('aria-pressed') === 'true';
          });
        },
        verify: async (page) => {
          const pressed = await page.locator('#inside-kira [role="group"] button').nth(3).getAttribute('aria-pressed');
          assert.equal(pressed, 'true', 'ReaderShowcase tab 4 must be active');
        },
        afterScreenshot: async (page) => {
          const pauseButton = page.locator('#inside-kira button[class*="tourToggle"]');
          assert.equal(await pauseButton.getAttribute('aria-pressed'), 'false', 'Pause toggle must start unpressed');
          await pauseButton.click();
          assert.equal(await pauseButton.getAttribute('aria-pressed'), 'true', 'Pause toggle must reflect paused state');
          const hasPausedAttr = await page
            .locator('#inside-kira [class*="productWindow"]')
            .evaluate((el) => el.hasAttribute('data-paused'));
          assert.equal(hasPausedAttr, true, 'Product window must expose data-paused when manually paused');
          await pauseButton.click();
          assert.equal(await pauseButton.getAttribute('aria-pressed'), 'false', 'Pause toggle must resume cleanly');

          if (combo.id === 'dark-en') {
            const prefButtons = page.locator('.headerActions .preferenceControls button');
            await prefButtons.nth(0).click();
            await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

            await Promise.all([
              page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15_000 }),
              prefButtons.nth(1).click(),
            ]);

            const arState = await page.evaluate(() => ({
              pathname: window.location.pathname,
              lang: document.documentElement.lang,
              dataLang: document.documentElement.dataset.lang,
              dir: document.documentElement.dir,
              theme: document.documentElement.dataset.theme,
              title: document.title,
              canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
              navHrefs: [...document.querySelectorAll('.desktopNav a')].map((a) => a.getAttribute('href')),
            }));
            assert.equal(arState.pathname, '/ar/', 'Language toggle EN -> AR must navigate to /ar/');
            assert.equal(arState.lang, 'ar', 'Language toggle EN -> AR must set html[lang="ar"]');
            assert.equal(arState.dataLang, 'ar', 'Language toggle EN -> AR must set data-lang="ar"');
            assert.equal(arState.dir, 'rtl', 'Language toggle EN -> AR must set dir="rtl"');
            assert.equal(arState.theme, 'light', 'Language toggle EN -> AR must preserve toggled light theme');
            assert.match(arState.title, /[\u0600-\u06FF]/, `Expected Arabic <title> after toggle, got ${arState.title}`);
            assert.ok(arState.canonical.endsWith('/ar/'), `Expected /ar/ canonical after toggle, got ${arState.canonical}`);
            assert.ok(
              arState.navHrefs.length > 0 && arState.navHrefs.every((href) => href?.startsWith('/ar/')),
              `Expected Arabic header nav hrefs after toggle, got ${JSON.stringify(arState.navHrefs)}`,
            );

            await Promise.all([
              page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15_000 }),
              page.locator('.headerActions .preferenceControls button').nth(1).click(),
            ]);

            const enState = await page.evaluate(() => ({
              pathname: window.location.pathname,
              lang: document.documentElement.lang,
              dataLang: document.documentElement.dataset.lang,
              dir: document.documentElement.dir,
              theme: document.documentElement.dataset.theme,
              title: document.title,
              canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
              navHrefs: [...document.querySelectorAll('.desktopNav a')].map((a) => a.getAttribute('href')),
            }));
            assert.equal(enState.pathname, '/', 'Language toggle AR -> EN must navigate back to /');
            assert.equal(enState.lang, 'en', 'Language toggle AR -> EN must set html[lang="en"]');
            assert.equal(enState.dataLang, 'en', 'Language toggle AR -> EN must set data-lang="en"');
            assert.equal(enState.dir, 'ltr', 'Language toggle AR -> EN must set dir="ltr"');
            assert.equal(enState.theme, 'light', 'Language toggle AR -> EN must preserve light theme');
            assert.match(enState.title, /Kira Manga/, `Expected English <title> after toggle back, got ${enState.title}`);
            assert.equal(new URL(enState.canonical).pathname, '/', `Expected / canonical after toggle back, got ${enState.canonical}`);
            assert.ok(
              enState.navHrefs.length > 0 && enState.navHrefs.every((href) => href && !href.startsWith('/ar/')),
              `Expected English header nav hrefs after toggle back, got ${JSON.stringify(enState.navHrefs)}`,
            );
          }
        },
      });
    }

    for (const combo of DEGRADED_COMBOS) {
      for (const viewportName of ['desktop', 'mobile']) {
        tasks.push({
          origin: healthyInstance.origin,
          instance: 'healthy-interactive',
          route: '/tutorials/',
          expectedStatus: 200,
          theme: combo.theme,
          lang: combo.lang,
          viewportName,
          relativeFile: `interactive/tutorials-empty-search--${combo.id}--${viewportName}.png`,
          action: async (page) => {
            const cardLinkSelector = combo.lang === 'ar' ? 'a[href^="/ar/tutorials/"]' : 'a[href^="/tutorials/"]';
            const initialCardCount = await page.locator(`[data-kira-tutorials="available"] ${cardLinkSelector}`).count();
            assert.equal(initialCardCount, 4, `Expected 4 localized tutorial cards matching ${cardLinkSelector} before search`);
            const searchInput = page.locator('input[type="search"]');
            await searchInput.fill('zzznomatch999');
            await page.waitForFunction((selector) => {
              const container = document.querySelector('[data-kira-tutorials="available"]');
              return container !== null && container.querySelectorAll(selector).length === 0;
            }, cardLinkSelector);
          },
          verify: async (page) => {
            const cardLinkSelector = combo.lang === 'ar' ? 'a[href^="/ar/tutorials/"]' : 'a[href^="/tutorials/"]';
            const cardCount = await page.locator(`[data-kira-tutorials="available"] ${cardLinkSelector}`).count();
            assert.equal(cardCount, 0, 'Empty search must show 0 tutorial cards');
          },
          afterScreenshot:
            combo.id === 'dark-en' && viewportName === 'desktop'
              ? async (page) => {
                  await page.locator('[data-kira-tutorials="available"] [class*="emptyState"] button').click();
                  await page.waitForFunction(() => {
                    const container = document.querySelector('[data-kira-tutorials="available"]');
                    return container !== null && container.querySelectorAll('a[href^="/tutorials/"]').length === 4;
                  });
                  const filterButtons = page.locator('[data-kira-tutorials="available"] [role="group"] button');
                  await filterButtons.nth(1).click();
                  assert.equal(await filterButtons.nth(1).getAttribute('aria-pressed'), 'true');
                  await page.waitForFunction(() => {
                    const container = document.querySelector('[data-kira-tutorials="available"]');
                    return container !== null && container.querySelectorAll('a[href^="/tutorials/"]').length === 1;
                  });
                  await filterButtons.nth(0).click();
                  assert.equal(await filterButtons.nth(0).getAttribute('aria-pressed'), 'true');
                  await page.waitForFunction(() => {
                    const container = document.querySelector('[data-kira-tutorials="available"]');
                    return container !== null && container.querySelectorAll('a[href^="/tutorials/"]').length === 4;
                  });
                }
              : undefined,
        });
      }
    }

    // 4. Unavailable degraded states from Instance B (3 routes x 2 combos x 2 viewports = 12 PNGs)
    const unavailableRoutes = [
      { id: 'home', route: '/' },
      { id: 'tutorials', route: '/tutorials/' },
      { id: 'tutorial-detail', route: '/tutorials/getting-started/' },
    ];

    for (const entry of unavailableRoutes) {
      for (const combo of DEGRADED_COMBOS) {
        for (const viewportName of ['desktop', 'mobile']) {
          tasks.push({
            origin: unavailableInstance.origin,
            instance: 'unavailable',
            route: entry.route,
            expectedStatus: 200,
            theme: combo.theme,
            lang: combo.lang,
            viewportName,
            relativeFile: `unavailable/${entry.id}--${combo.id}--${viewportName}.png`,
            verify: async (page) => {
              if (entry.id === 'tutorials') {
                const state = await page.locator('[data-kira-tutorials]').getAttribute('data-kira-tutorials');
                assert.equal(state, 'unavailable', 'Tutorials unavailable marker must be set');
                const anchorCount = await page.locator('#tutorial-library-title').count();
                assert.equal(anchorCount, 1, 'Unavailable tutorials section must expose #tutorial-library-title');
              }
              if (entry.id === 'tutorial-detail' && viewportName === 'desktop') {
                const box = await page.locator('main article [aria-live="polite"]').boundingBox();
                assert.ok(
                  box && box.width > 600,
                  `Unavailable tutorial detail card must span full width on desktop (got width=${box?.width})`,
                );
              }
            },
          });
        }
      }
    }

    for (const task of tasks) {
      const result = await captureScenario({ browser, ...task });
      manifest.captures.push(result);
      console.log(`CAPTURED ${result.file} (images=${result.metrics.visibleImageCount}, scrollWidth=${result.metrics.scrollWidth}/${result.metrics.innerWidth})`);
    }

    // 5. OpenGraph image PNG (1 PNG)
    const ogResponse = await fetch(`${healthyInstance.origin}/opengraph-image`, {
      signal: AbortSignal.timeout(15_000),
    });
    assert.equal(ogResponse.status, 200, `Expected 200 from /opengraph-image, got ${ogResponse.status}`);
    const ogContentType = ogResponse.headers.get('content-type') ?? '';
    assert.ok(ogContentType.startsWith('image/png'), `Expected image/png from /opengraph-image, got ${ogContentType}`);
    const ogBytes = Buffer.from(await ogResponse.arrayBuffer());
    assert.ok(ogBytes.length > 8, 'OpenGraph PNG must be non-empty');
    assert.deepEqual(
      [...ogBytes.subarray(0, 8)],
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      'OpenGraph image must start with valid PNG signature',
    );
    await writeFile(path.join(outputDir, 'opengraph-image.png'), ogBytes);
    manifest.opengraphImage = {
      file: 'opengraph-image.png',
      status: ogResponse.status,
      contentType: ogContentType,
      bytes: ogBytes.length,
    };
    console.log(`CAPTURED opengraph-image.png (${ogBytes.length} bytes)`);

    manifest.totalPngs = manifest.captures.length + 1;
    manifest.status = 'passed';
    console.log(`PASS visual audit: ${manifest.totalPngs} PNGs verified with 0 pageerrors, 0 console.errors, 0 broken images, 0 horizontal overflow.`);
  } catch (error) {
    manifest.status = 'failed';
    manifest.error = error instanceof Error ? error.stack ?? error.message : String(error);
    if (healthyInstance) {
      console.error('Healthy standalone logs (tail):\n', healthyInstance.getLogs().slice(-4000));
    }
    if (unavailableInstance) {
      console.error('Unavailable standalone logs (tail):\n', unavailableInstance.getLogs().slice(-4000));
    }
    throw error;
  } finally {
    await writeFile(path.join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    if (browser) await browser.close();
    await Promise.all([
      stopStandaloneInstance(healthyInstance),
      stopStandaloneInstance(unavailableInstance),
    ]);
    mockApiServer.closeAllConnections();
    downApiServer.closeAllConnections();
    await Promise.all([
      new Promise((resolve) => mockApiServer.close(resolve)),
      new Promise((resolve) => downApiServer.close(resolve)),
    ]);
  }
}

await main();
