import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Register an in-process ESM loader hook so Node 20/22 can import the actual
// TS/TSX components and CSS modules using only existing repo dependencies.
const loaderHookSource = `
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = ${JSON.stringify(rootDir)};
const srcDir = path.join(rootDir, 'src');
const srcDirUrl = pathToFileURL(srcDir + path.sep).href;
const preferencesUrl = pathToFileURL(path.join(srcDir, 'components/ui/preferences.tsx')).href;
const reactShimUrl = preferencesUrl + '?kira-react-shim=1';
const require = createRequire(path.join(rootDir, 'package.json'));
const ts = require('typescript');

const reactShimSource = [
  "import React from 'react';",
  'export default React;',
  'export function useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) {',
  "  if (typeof document !== 'undefined') return getSnapshot();",
  '  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);',
  '}',
].join('\\n');

const cssModuleSource =
  "export default new Proxy({}, { get(_target, property) { return typeof property === 'string' && property !== 'then' ? property : undefined; } });";

function resolveCandidate(basePath) {
  for (const suffix of ['', '.ts', '.tsx', '.css', '.js', '.mjs', '/index.ts', '/index.tsx']) {
    const candidate = basePath + suffix;
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // Try the next extension candidate.
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'react' && context.parentURL === preferencesUrl) {
    return { url: reactShimUrl, shortCircuit: true };
  }

  if (specifier.startsWith('@/')) {
    const resolved = resolveCandidate(path.join(srcDir, specifier.slice(2)));
    if (resolved) return { url: pathToFileURL(resolved).href, shortCircuit: true };
  }

  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    const parentPath = fileURLToPath(context.parentURL);
    const candidate = resolveCandidate(path.resolve(path.dirname(parentPath), specifier));
    if (candidate && pathToFileURL(candidate).href.startsWith(srcDirUrl)) {
      return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url === reactShimUrl) {
    return { format: 'module', shortCircuit: true, source: reactShimSource };
  }

  if (url.startsWith(srcDirUrl)) {
    if (url.endsWith('.module.css')) {
      return { format: 'module', shortCircuit: true, source: cssModuleSource };
    }
    if (url.endsWith('.ts') || url.endsWith('.tsx')) {
      const filePath = fileURLToPath(url);
      const source = readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      }).outputText;
      return { format: 'module', shortCircuit: true, source: transpiled };
    }
  }

  return nextLoad(url, context);
}
`;

register(
  `data:text/javascript;base64,${Buffer.from(loaderHookSource).toString('base64')}`,
  import.meta.url,
);

const { LocaleProvider } = await import('../src/components/ui/locale-context.tsx');
const { PreferenceControls } = await import('../src/components/ui/preferences.tsx');
const { ReaderShowcase } = await import('../src/components/home/reader-showcase.tsx');
const { siteCopy } = await import('../src/content/site.ts');
const { homeCopy } = await import('../src/content/home.ts');
const { media } = await import('../src/content/media.ts');

function decodeHtml(value) {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function parseAttributes(tagSource) {
  const attrs = new Map();
  const body = tagSource.replace(/^<[a-zA-Z0-9-]+\b/, '').replace(/\/?>$/, '');
  const attrPattern = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of body.matchAll(attrPattern)) {
    const name = match[1].toLowerCase();
    const rawValue = match[2] ?? match[3] ?? match[4] ?? '';
    attrs.set(name, decodeHtml(rawValue));
  }
  return attrs;
}

function findOpeningTags(html, tagName) {
  const pattern = new RegExp(`<${tagName}(?=[\\s/>])[^>]*>`, 'gi');
  return [...html.matchAll(pattern)].map((match) => ({
    raw: match[0],
    index: match.index,
    attrs: parseAttributes(match[0]),
  }));
}

function renderWithPreferences(element, preferences) {
  const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document');
  const previousDocument = globalThis.document;
  try {
    if (preferences === null) {
      delete globalThis.document;
    } else {
      globalThis.document = {
        documentElement: {
          dataset: {
            theme: preferences.theme,
            lang: preferences.language,
          },
        },
      };
    }
    return ReactDOMServer.renderToStaticMarkup(element);
  } finally {
    if (hadDocument) globalThis.document = previousDocument;
    else delete globalThis.document;
  }
}

function assertLocalizedPair(entry, label) {
  assert.equal(typeof entry?.en, 'string', `${label}.en must be a string`);
  assert.equal(typeof entry?.ar, 'string', `${label}.ar must be a string`);
  assert.ok(entry.en.trim().length > 0, `${label}.en must be non-empty`);
  assert.ok(entry.ar.trim().length > 0, `${label}.ar must be non-empty`);
  assert.notEqual(entry.en.trim(), entry.ar.trim(), `${label} must provide distinct English and Arabic copy`);
}

test('PreferenceControls renders localized action labels without aria-pressed and hides decorative icons', () => {
  const cases = [
    {
      label: 'SSR default (dark/en)',
      preferences: null,
      expectedThemeLabel: siteCopy.preferences.useLightTheme.en,
      expectedLanguageLabel: siteCopy.preferences.switchToArabic.en,
      expectedToggleGlyph: siteCopy.preferences.languageToggle.arabic,
    },
    {
      label: 'en / dark',
      preferences: { language: 'en', theme: 'dark' },
      expectedThemeLabel: siteCopy.preferences.useLightTheme.en,
      expectedLanguageLabel: siteCopy.preferences.switchToArabic.en,
      expectedToggleGlyph: siteCopy.preferences.languageToggle.arabic,
    },
    {
      label: 'en / light',
      preferences: { language: 'en', theme: 'light' },
      expectedThemeLabel: siteCopy.preferences.useDarkTheme.en,
      expectedLanguageLabel: siteCopy.preferences.switchToArabic.en,
      expectedToggleGlyph: siteCopy.preferences.languageToggle.arabic,
    },
    {
      label: 'ar / dark',
      preferences: { language: 'ar', theme: 'dark' },
      expectedThemeLabel: siteCopy.preferences.useLightTheme.ar,
      expectedLanguageLabel: siteCopy.preferences.switchToEnglish.ar,
      expectedToggleGlyph: siteCopy.preferences.languageToggle.english,
    },
    {
      label: 'ar / light',
      preferences: { language: 'ar', theme: 'light' },
      expectedThemeLabel: siteCopy.preferences.useDarkTheme.ar,
      expectedLanguageLabel: siteCopy.preferences.switchToEnglish.ar,
      expectedToggleGlyph: siteCopy.preferences.languageToggle.english,
    },
  ];

  for (const compact of [false, true]) {
    for (const testCase of cases) {
      const context = `${testCase.label} (compact=${compact})`;
      const html = renderWithPreferences(
        React.createElement(PreferenceControls, { compact }),
        testCase.preferences,
      );

      assert.doesNotMatch(html, /aria-pressed/i, `${context}: action-labeled preference controls must never emit aria-pressed`);

      const buttons = findOpeningTags(html, 'button');
      assert.equal(buttons.length, 2, `${context}: expected exactly 2 preference buttons`);

      const [themeButton, languageButton] = buttons;
      assert.equal(themeButton.attrs.get('type'), 'button', `${context}: theme button must be type="button"`);
      assert.equal(languageButton.attrs.get('type'), 'button', `${context}: language button must be type="button"`);
      assert.equal(themeButton.attrs.has('aria-pressed'), false, `${context}: theme button must not set aria-pressed`);
      assert.equal(languageButton.attrs.has('aria-pressed'), false, `${context}: language button must not set aria-pressed`);
      assert.equal(themeButton.attrs.get('aria-label'), testCase.expectedThemeLabel, `${context}: theme button aria-label mismatch`);
      assert.equal(languageButton.attrs.get('aria-label'), testCase.expectedLanguageLabel, `${context}: language button aria-label mismatch`);
      assert.equal(languageButton.attrs.get('class'), 'languageToggle', `${context}: language button class mismatch`);
      assert.ok(
        html.includes(`<span>${testCase.expectedToggleGlyph}</span>`),
        `${context}: language toggle must display ${testCase.expectedToggleGlyph}`,
      );

      const icons = findOpeningTags(html, 'svg');
      assert.equal(icons.length, 3, `${context}: expected Moon, Sun, and Globe decorative icons`);
      for (const [index, icon] of icons.entries()) {
        assert.equal(
          icon.attrs.get('aria-hidden'),
          'true',
          `${context}: icon #${index} must carry aria-hidden="true"`,
        );
      }
    }
  }
});

test('ReaderShowcase renders group switcher semantics, 6 native buttons, and non-interactive figures with aria-hidden', () => {
  const cases = [
    { label: 'SSR default (dark/en)', preferences: null, language: 'en' },
    { label: 'en / dark', preferences: { language: 'en', theme: 'dark' }, language: 'en' },
    { label: 'en / light', preferences: { language: 'en', theme: 'light' }, language: 'en' },
    { label: 'ar / dark', preferences: { language: 'ar', theme: 'dark' }, language: 'ar' },
    { label: 'ar / light', preferences: { language: 'ar', theme: 'light' }, language: 'ar' },
  ];

  for (const testCase of cases) {
    const context = testCase.label;
    const html = renderWithPreferences(React.createElement(ReaderShowcase), testCase.preferences);

    assert.ok(
      html.includes(`<span class="windowTitle">${homeCopy.screens.windowTitle[testCase.language]}</span>`),
      `${context}: showcase window title must be localized`,
    );

    const screenTabsMatch = html.match(/<div\b[^>]*\bclass="[^"]*\bscreenTabs\b[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(screenTabsMatch, `${context}: expected .screenTabs container`);

    const screenTabsTag = findOpeningTags(screenTabsMatch[0], 'div')[0];
    assert.equal(screenTabsTag.attrs.get('role'), 'group', `${context}: .screenTabs must use role="group"`);
    assert.equal(
      screenTabsTag.attrs.get('aria-label'),
      homeCopy.screens.switcherLabel[testCase.language],
      `${context}: .screenTabs must expose localized aria-label`,
    );
    assert.doesNotMatch(html, /\brole="(?:tablist|tab|tabpanel)"/i, `${context}: showcase must not emit incomplete ARIA tab roles`);

    const tabButtons = findOpeningTags(screenTabsMatch[1], 'button');
    const allButtons = findOpeningTags(html, 'button');
    assert.equal(tabButtons.length, 6, `${context}: .screenTabs must render exactly 6 native buttons`);
    assert.equal(allButtons.length, 7, `${context}: showcase must render 6 screen switcher buttons plus 1 pause/resume toggle`);

    const pauseToggle = allButtons.find((button) => button.attrs.get('class') === 'tourToggle');
    assert.ok(pauseToggle, `${context}: showcase must render a pause/resume toggle button`);
    assert.equal(pauseToggle.attrs.get('type'), 'button', `${context}: pause/resume toggle must have type="button"`);
    assert.equal(pauseToggle.attrs.get('aria-pressed'), 'false', `${context}: pause/resume toggle must start unpressed`);

    for (const [index, button] of tabButtons.entries()) {
      assert.equal(button.attrs.get('type'), 'button', `${context}: switcher button #${index} must have type="button"`);
      assert.ok(
        button.attrs.get('aria-pressed') === 'true' || button.attrs.get('aria-pressed') === 'false',
        `${context}: switcher button #${index} must expose boolean aria-pressed`,
      );
    }

    const pressedButtons = tabButtons.filter((button) => button.attrs.get('aria-pressed') === 'true');
    const unpressedButtons = tabButtons.filter((button) => button.attrs.get('aria-pressed') === 'false');
    assert.equal(pressedButtons.length, 1, `${context}: exactly 1 switcher button must have aria-pressed="true"`);
    assert.equal(unpressedButtons.length, 5, `${context}: exactly 5 switcher buttons must have aria-pressed="false"`);
    assert.equal(pressedButtons[0].attrs.get('class'), 'activeScreenTab', `${context}: active switcher button must carry activeScreenTab`);

    const figures = findOpeningTags(html, 'figure');
    assert.equal(figures.length, 6, `${context}: expected 6 showcase <figure> panels`);

    const interactiveRoleFigures = figures.filter((figure) => figure.attrs.get('role') === 'button' || figure.attrs.has('role'));
    const tabbableFigures = figures.filter((figure) => figure.attrs.has('tabindex'));
    const pressedFigures = figures.filter((figure) => figure.attrs.has('aria-pressed'));
    assert.equal(interactiveRoleFigures.length, 0, `${context}: 0 <figure> elements may carry role="button" or any role`);
    assert.equal(tabbableFigures.length, 0, `${context}: 0 <figure> elements may carry tabindex`);
    assert.equal(pressedFigures.length, 0, `${context}: 0 <figure> elements may carry aria-pressed`);

    const visibleFigures = figures.filter((figure) => figure.attrs.get('aria-hidden') === 'false');
    const hiddenFigures = figures.filter((figure) => figure.attrs.get('aria-hidden') === 'true');
    assert.equal(visibleFigures.length, 1, `${context}: exactly 1 active <figure> must have aria-hidden="false"`);
    assert.equal(hiddenFigures.length, 5, `${context}: exactly 5 non-active <figure> panels must have aria-hidden="true"`);
    assert.equal(visibleFigures[0].attrs.get('data-position'), 'center', `${context}: active <figure> must be centered`);
    assert.ok(
      hiddenFigures.every((figure) => figure.attrs.get('data-position') !== 'center'),
      `${context}: non-active <figure> panels must not be centered`,
    );

    const screenImages = findOpeningTags(html, 'span').filter((span) => span.attrs.get('role') === 'img');
    assert.equal(screenImages.length, 6, `${context}: expected 6 AppScreen role="img" previews`);
    for (const [index, tab] of homeCopy.screens.tabs.entries()) {
      assert.equal(
        screenImages[index].attrs.get('aria-label'),
        media.appScreens[tab.key].alt[testCase.language],
        `${context}: AppScreen #${index} (${tab.key}) must have localized alt text`,
      );
    }
  }
});

test('Arabic LocaleProvider SSR renders localized PreferenceControls and ReaderShowcase without document', () => {
  for (const compact of [false, true]) {
    const html = renderWithPreferences(
      React.createElement(
        LocaleProvider,
        { locale: 'ar' },
        React.createElement(PreferenceControls, { compact }),
      ),
      null,
    );
    const buttons = findOpeningTags(html, 'button');
    assert.equal(buttons.length, 2, `Arabic SSR PreferenceControls (compact=${compact}) must render 2 buttons`);
    assert.equal(buttons[0].attrs.get('aria-label'), siteCopy.preferences.useLightTheme.ar);
    assert.equal(buttons[1].attrs.get('aria-label'), siteCopy.preferences.switchToEnglish.ar);
    assert.ok(html.includes(`<span>${siteCopy.preferences.languageToggle.english}</span>`));
    assert.doesNotMatch(html, /aria-pressed/i);
  }

  const showcaseHtml = renderWithPreferences(
    React.createElement(
      LocaleProvider,
      { locale: 'ar' },
      React.createElement(ReaderShowcase),
    ),
    null,
  );
  assert.ok(showcaseHtml.includes(`<span class="windowTitle">${homeCopy.screens.windowTitle.ar}</span>`));
  const screenTabsMatch = showcaseHtml.match(/<div\b[^>]*\bclass="[^"]*\bscreenTabs\b[^"]*"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(screenTabsMatch, 'Arabic SSR ReaderShowcase must render .screenTabs container');
  const screenTabsTag = findOpeningTags(screenTabsMatch[0], 'div')[0];
  assert.equal(screenTabsTag.attrs.get('role'), 'group');
  assert.equal(screenTabsTag.attrs.get('aria-label'), homeCopy.screens.switcherLabel.ar);

  const screenImages = findOpeningTags(showcaseHtml, 'span').filter((span) => span.attrs.get('role') === 'img');
  assert.equal(screenImages.length, 6);
  for (const [index, tab] of homeCopy.screens.tabs.entries()) {
    assert.equal(screenImages[index].attrs.get('aria-label'), media.appScreens[tab.key].alt.ar);
  }
});

test('siteCopy and homeCopy provide non-empty English and Arabic labels for preferences and showcase', () => {
  const { preferences } = siteCopy;
  for (const key of ['useLightTheme', 'useDarkTheme', 'switchToEnglish', 'switchToArabic', 'liveScreenAlt']) {
    assertLocalizedPair(preferences[key], `siteCopy.preferences.${key}`);
  }
  assert.notEqual(preferences.useLightTheme.en, preferences.useDarkTheme.en);
  assert.notEqual(preferences.useLightTheme.ar, preferences.useDarkTheme.ar);
  assert.notEqual(preferences.switchToEnglish.en, preferences.switchToArabic.en);
  assert.notEqual(preferences.switchToEnglish.ar, preferences.switchToArabic.ar);
  assert.ok(preferences.languageToggle.english.trim().length > 0);
  assert.ok(preferences.languageToggle.arabic.trim().length > 0);
  assert.notEqual(preferences.languageToggle.english.trim(), preferences.languageToggle.arabic.trim());

  const { screens } = homeCopy;
  assertLocalizedPair(screens.eyebrow, 'homeCopy.screens.eyebrow');
  assertLocalizedPair(screens.title.lead, 'homeCopy.screens.title.lead');
  assertLocalizedPair(screens.title.accent, 'homeCopy.screens.title.accent');
  assertLocalizedPair(screens.windowTitle, 'homeCopy.screens.windowTitle');
  assertLocalizedPair(screens.switcherLabel, 'homeCopy.screens.switcherLabel');
  assertLocalizedPair(screens.pauseTour, 'homeCopy.screens.pauseTour');
  assertLocalizedPair(screens.resumeTour, 'homeCopy.screens.resumeTour');

  assert.equal(screens.tabs.length, 6, 'homeCopy.screens.tabs must define 6 screen tabs');
  const keys = screens.tabs.map((tab) => tab.key);
  assert.equal(new Set(keys).size, 6, 'homeCopy.screens.tabs keys must be unique');
  assert.deepEqual(Object.keys(screens.stories).sort(), [...keys].sort(), 'stories must match screen tabs 1:1');

  for (const tab of screens.tabs) {
    assert.ok(tab.number.trim().length > 0, `tab ${tab.key} number must be non-empty`);
    assertLocalizedPair(tab.label, `homeCopy.screens.tabs.${tab.key}.label`);

    const story = screens.stories[tab.key];
    assert.equal('buttonLabel' in story, false, `story ${tab.key} must not reintroduce deprecated figure buttonLabel`);
    assertLocalizedPair(story.label, `homeCopy.screens.stories.${tab.key}.label`);
    assertLocalizedPair(story.title, `homeCopy.screens.stories.${tab.key}.title`);
    assertLocalizedPair(story.description, `homeCopy.screens.stories.${tab.key}.description`);
    assertLocalizedPair(story.caption, `homeCopy.screens.stories.${tab.key}.caption`);
    assert.ok(Array.isArray(story.signals) && story.signals.length > 0, `story ${tab.key} must define signals`);
    for (const [index, signal] of story.signals.entries()) {
      assertLocalizedPair(signal, `homeCopy.screens.stories.${tab.key}.signals[${index}]`);
    }
    assertLocalizedPair(media.appScreens[tab.key].alt, `media.appScreens.${tab.key}.alt`);
  }
});

test('ReaderShowcase TSX and home.module.css keep hover/focus pause decoupled without interactive figure styles', async () => {
  const [tsxSource, cssSource] = await Promise.all([
    readFile(path.join(rootDir, 'src/components/home/reader-showcase.tsx'), 'utf8'),
    readFile(path.join(rootDir, 'src/components/home/home.module.css'), 'utf8'),
  ]);

  // Decoupled manual, hover & focus-within pause state so leaving hover does not unpause keyboard focus or manual pause.
  assert.match(tsxSource, /const\s+\[isManuallyPaused,\s*setIsManuallyPaused\]\s*=\s*useState\(false\);/);
  assert.match(tsxSource, /const\s+\[isHovered,\s*setIsHovered\]\s*=\s*useState\(false\);/);
  assert.match(tsxSource, /const\s+\[isFocusWithin,\s*setIsFocusWithin\]\s*=\s*useState\(false\);/);
  assert.match(tsxSource, /const\s+isPaused\s*=\s*isManuallyPaused\s*\|\|\s*isHovered\s*\|\|\s*isFocusWithin;/);
  assert.match(tsxSource, /onMouseEnter=\{\(\)\s*=>\s*setIsHovered\(true\)\}/);
  assert.match(tsxSource, /onMouseLeave=\{\(\)\s*=>\s*setIsHovered\(false\)\}/);
  assert.match(tsxSource, /onFocusCapture=\{\(\)\s*=>\s*setIsFocusWithin\(true\)\}/);
  assert.match(
    tsxSource,
    /onBlurCapture=\{\(event\)\s*=>\s*\{\s*if\s*\(!event\.currentTarget\.contains\(event\.relatedTarget\)\)\s*setIsFocusWithin\(false\);\s*\}\}/,
  );
  assert.match(tsxSource, /prefers-reduced-motion:\s*reduce/);

  const figureHeaderMatch = tsxSource.match(/<figure\b[\s\S]*?(?=<div\b)/);
  assert.ok(figureHeaderMatch, 'Expected <figure> panel markup in reader-showcase.tsx');
  assert.doesNotMatch(
    figureHeaderMatch[0],
    /\b(?:role|tabIndex|tabindex|aria-pressed|onClick|onKeyDown)\b/,
    '<figure> panel must remain purely presentational with no interactive handlers or ARIA button props',
  );

  // CSS must pause the progress indicator via [data-paused] and avoid interactive affordances on .appPanel.
  assert.match(cssSource, /\.productWindow\[data-paused\]\s+\.activeScreenTab::after\s*\{[^}]*animation:\s*none;/);
  assert.doesNotMatch(
    cssSource,
    /\.appPanel(?:\[[^\]]*\])?:(?:focus-visible|focus|hover)\b/,
    '.appPanel must not style interactive :hover, :focus, or :focus-visible states',
  );

  const cssRulePattern = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of cssSource.matchAll(cssRulePattern)) {
    const selector = match[1];
    const declarations = match[2];
    if (/\.appPanel\b/.test(selector)) {
      assert.doesNotMatch(
        declarations,
        /\bcursor\s*:\s*pointer\b/i,
        `.appPanel CSS rule (${selector.trim()}) must not set cursor: pointer`,
      );
    }
  }
});
