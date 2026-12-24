import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

// Load the actual formatter and editable messages with the existing compiler; no build or server.
async function loadTypeScript(relativePath) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2017 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const { formatTutorialCount } = await loadTypeScript('../src/lib/tutorial-counts.ts');
const { homeCopy } = await loadTypeScript('../src/content/home.ts');
const { tutorialsPageCopy } = await loadTypeScript('../src/content/tutorials.ts');

test('guide, step, and home preview article messages cover English other and all Arabic cardinal forms with Arabic-Indic digits', () => {
  const messages = [
    tutorialsPageCopy.library.count,
    tutorialsPageCopy.library.steps,
    homeCopy.tutorials.articleCount,
  ];
  const cases = [
    [0, ['0 guides', '0 steps', '0 articles'], ['لا توجد شروحات', 'لا توجد خطوات', 'لا توجد مقالات']],
    [1, ['1 guide', '1 step', '1 article'], ['شرح واحد', 'خطوة واحدة', 'مقال واحد']],
    [2, ['2 guides', '2 steps', '2 articles'], ['شرحان', 'خطوتان', 'مقالان']],
    [3, ['3 guides', '3 steps', '3 articles'], ['٣ شروحات', '٣ خطوات', '٣ مقالات']],
    [11, ['11 guides', '11 steps', '11 articles'], ['١١ شرحًا', '١١ خطوة', '١١ مقالًا']],
    [100, ['100 guides', '100 steps', '100 articles'], ['١٠٠ شرح', '١٠٠ خطوة', '١٠٠ مقال']],
    [102, ['102 guides', '102 steps', '102 articles'], ['١٠٢ شرح', '١٠٢ خطوة', '١٠٢ مقال']],
  ];

  for (const [count, english, arabic] of cases) {
    for (const [language, expected] of [['en', english], ['ar', arabic]]) {
      for (const [index, message] of messages.entries()) {
        assert.equal(formatTutorialCount(count, language, message), expected[index], `${language}/${count}/${index}`);
      }
    }
  }
});
