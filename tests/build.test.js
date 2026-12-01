import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

import { BuildError, buildSingleFile, joinModules, OUTPUT_FILE, parseModule } from '../tools/single-file-build.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY_MODULE = 'js/app.js';
const BUILD_COMMAND = 'node tools/build.js';

const temporaryDirs = [];
after(() => temporaryDirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** Makes a temporary repository with the given files, for example { 'js/a.js': '...' }. */
function makeRepository(files) {
  const rootDir = mkdtempSync(path.join(os.tmpdir(), 'poker-build-test-'));
  temporaryDirs.push(rootDir);
  for (const [fileId, content] of Object.entries(files)) {
    const filePath = path.join(rootDir, ...fileId.split('/'));
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content, 'utf8');
  }
  return rootDir;
}

/** Runs a joined script in a new context and gives the context. */
function runJoinedScript(script) {
  const sandbox = { order: [] };
  vm.runInNewContext(`'use strict';\n${script}`, sandbox);
  return sandbox;
}

function listModuleIds(dir) {
  return readdirSync(path.join(ROOT_DIR, dir)).flatMap((name) => {
    const fileId = `${dir}/${name}`;
    if (statSync(path.join(ROOT_DIR, fileId)).isDirectory()) {
      return listModuleIds(fileId);
    }
    return name.endsWith('.js') ? [fileId] : [];
  });
}

/** Removes the inline script and style, so only the markup of the page stays. */
function markupOf(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '');
}

describe('the committed one HTML file', () => {
  test('is the same as a new build of the source', () => {
    const committed = readFileSync(path.join(ROOT_DIR, OUTPUT_FILE), 'utf8');
    const isCurrent = committed === buildSingleFile(ROOT_DIR);
    assert.ok(isCurrent, `${OUTPUT_FILE} is not the same as a new build. Run the build command "${BUILD_COMMAND}", then commit the file.`);
  });

  test('the build gives the same result for the same source', () => {
    assert.equal(buildSingleFile(ROOT_DIR), buildSingleFile(ROOT_DIR));
  });

  test('has the style and the code inline, and no link to a different file', () => {
    const html = buildSingleFile(ROOT_DIR);
    const markup = markupOf(html);
    assert.match(html, /<style>\n[\s\S]*--color-text[\s\S]*<\/style>/);
    assert.match(html, /<script type="module">\n[\s\S]*__builtModules\.set\("js\/app\.js"/);
    assert.doesNotMatch(markup, /<script[^>]*\bsrc=/);
    assert.doesNotMatch(markup, /rel="stylesheet"/);
    const references = [...markup.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((match) => match[1]);
    assert.deepEqual(references.filter((reference) => !reference.startsWith('data:')), []);
  });

  test('blocks each network request with a content security policy', () => {
    const html = buildSingleFile(ROOT_DIR);
    const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
    assert.ok(policy, 'The one HTML file has no content security policy.');
    assert.match(policy[1], /default-src 'none'/);
    assert.doesNotMatch(policy[1], /connect-src|https?:/);
    assert.ok(html.indexOf('<meta charset="utf-8">') < 1024, 'The charset must be in the first 1024 bytes.');
  });
});

describe('the modules of the source', () => {
  // js/app.js is the entry. It uses the page when it loads, so Node.js cannot import it.
  const moduleIds = listModuleIds('js').filter((moduleId) => moduleId !== ENTRY_MODULE).sort();

  for (const moduleId of moduleIds) {
    test(`the build finds the same exports as Node.js in ${moduleId}`, async () => {
      const source = readFileSync(path.join(ROOT_DIR, moduleId), 'utf8');
      const namespace = await import(pathToFileURL(path.join(ROOT_DIR, moduleId)).href);
      const parsedNames = parseModule(source, moduleId).exportNames.map(({ exported }) => exported).sort();
      assert.deepEqual(parsedNames, Object.keys(namespace).sort());
    });
  }

  test('the entry module has no export', () => {
    const source = readFileSync(path.join(ROOT_DIR, ENTRY_MODULE), 'utf8');
    assert.deepEqual(parseModule(source, ENTRY_MODULE).exportNames, []);
  });
});

describe('the build of sample modules', () => {
  const SAMPLE_FILES = {
    'js/entry.js': [
      "import { add as plus, TEN } from './lib/math.js';",
      "import * as names from './lib/names.js';",
      "import './lib/side-effect.js';",
      'order.push("entry");',
      'globalThis.result = { sum: plus(TEN, 5), greeting: names.greet("Jay"), tag: names.CLOSING_TAG };',
      '',
    ].join('\n'),
    'js/lib/math.js': [
      "import {",
      "  shared,",
      "} from './shared.js';",
      'order.push("math");',
      'export const TEN = 10;',
      'export function add(first, second) {',
      '  return first + second + shared;',
      '}',
      '',
    ].join('\n'),
    'js/lib/names.js': [
      "import { shared } from './shared.js';",
      'order.push("names");',
      'function greet(name) { return `Hello ${name}${shared}`; }',
      "const CLOSING_TAG = '</script>';",
      'export { greet, CLOSING_TAG };',
      '',
    ].join('\n'),
    'js/lib/shared.js': 'order.push("shared");\r\nexport const shared = 0;\r\n',
    'js/lib/side-effect.js': 'order.push("side-effect");\n',
  };

  test('each module runs once, after the modules that it imports', () => {
    const rootDir = makeRepository(SAMPLE_FILES);
    const sandbox = runJoinedScript(joinModules(rootDir, 'js/entry.js'));
    assert.deepEqual(sandbox.order, ['shared', 'math', 'names', 'side-effect', 'entry']);
  });

  test('named imports, a renamed import, a namespace import, and an export list operate', () => {
    const rootDir = makeRepository(SAMPLE_FILES);
    const sandbox = runJoinedScript(joinModules(rootDir, 'js/entry.js'));
    assert.deepEqual({ ...sandbox.result }, { sum: 15, greeting: 'Hello Jay0', tag: '</script>' });
  });

  test('the text "</script" cannot end the script element early', () => {
    const rootDir = makeRepository(SAMPLE_FILES);
    const script = joinModules(rootDir, 'js/entry.js');
    assert.doesNotMatch(script, /<\/script/i);
    assert.match(script, /<\\\/script>/);
  });

  test('a module that a later card adds is in the build with no change of the build script', () => {
    const rootDir = makeRepository({
      ...SAMPLE_FILES,
      'js/entry.js': `import { NEW_PAGE } from './pages/p20-new-page.js';\n${SAMPLE_FILES['js/entry.js']}`,
      'js/pages/p20-new-page.js': "order.push('new page');\nexport const NEW_PAGE = 'P20';\n",
    });
    const script = joinModules(rootDir, 'js/entry.js');
    assert.match(script, /__builtModules\.set\("js\/pages\/p20-new-page\.js"/);
    assert.equal(runJoinedScript(script).order[0], 'new page');
  });

  test('a full page gets the style sheet and the script inline', () => {
    const rootDir = makeRepository({
      ...SAMPLE_FILES,
      'index.html': [
        '<!doctype html>',
        '<html lang="en">',
        '<head>',
        '  <meta charset="utf-8">',
        '  <link rel="icon" href="data:,">',
        '  <link rel="stylesheet" href="css/style.css">',
        '  <script type="module" src="js/entry.js"></script>',
        '</head>',
        '<body></body>',
        '</html>',
        '',
      ].join('\n'),
      'css/style.css': 'body { color: #222; }\n',
    });
    const html = buildSingleFile(rootDir);
    assert.match(html, /<style>\nbody \{ color: #222; \}\n<\/style>/);
    assert.match(html, /<script type="module">\n\/\/ The modules of the prototype/);
    assert.doesNotMatch(markupOf(html), /css\/style\.css|js\/entry\.js/);
  });
});

describe('the build stops for a form that it does not support', () => {
  const cases = [
    ['a default export', 'export default function page() {}\n', /named export/],
    ['an export of all names', "export * from './b.js';\n", /Import the names/],
    ['a re-export', "export { b } from './b.js';\n", /Import the names/],
    ['an exported let', 'export let count = 0;\n', /export const/],
    ['an exported destructuring', 'export const { a, b } = {};\n', /own "export const/],
    ['a default import', "import page from './b.js';\n", /import form is not supported/],
    ['a dynamic import', "const page = import('./b.js');\n", /dynamic import/],
    ['import.meta', 'const address = import.meta.url;\n', /import\.meta/],
    ['an import that is not a relative path', "import { b } from 'b';\n", /not a relative path/],
    ['an import outside the repository', "import { b } from '../../b.js';\n", /inside the repository/],
    ['an indented export', "if (true) {\n  export const b = 1;\n}\n", /syntax error/],
  ];

  for (const [name, source, message] of cases) {
    test(name, () => {
      const rootDir = makeRepository({ 'js/a.js': source, 'js/b.js': 'export const b = 1;\n' });
      assert.throws(() => joinModules(rootDir, 'js/a.js'), (error) => error instanceof BuildError && message.test(error.message));
    });
  }

  test('a circular import', () => {
    const rootDir = makeRepository({
      'js/a.js': "import { b } from './b.js';\nexport const a = 1;\n",
      'js/b.js': "import { a } from './a.js';\nexport const b = 2;\n",
    });
    assert.throws(() => joinModules(rootDir, 'js/a.js'), /import each other: js\/a\.js -> js\/b\.js -> js\/a\.js/);
  });

  test('a module that does not exist', () => {
    const rootDir = makeRepository({ 'js/a.js': "import { b } from './missing.js';\n" });
    assert.throws(() => joinModules(rootDir, 'js/a.js'), /"js\/missing\.js" does not exist/);
  });

  test('a page with a second script', () => {
    const rootDir = makeRepository({
      'index.html': '<meta charset="utf-8">\n<script type="module" src="js/a.js"></script>\n<script src="js/b.js"></script>\n',
      'js/a.js': 'export const a = 1;\n',
    });
    assert.throws(() => buildSingleFile(rootDir), /only one <script/);
  });

  test('a style sheet that loads a different file', () => {
    const rootDir = makeRepository({
      'index.html': '<meta charset="utf-8">\n<link rel="stylesheet" href="css/style.css">\n<script type="module" src="js/a.js"></script>\n',
      'css/style.css': 'body { background: url("image.png"); }\n',
      'js/a.js': 'export const a = 1;\n',
    });
    assert.throws(() => buildSingleFile(rootDir), /must not load a different file/);
  });
});
