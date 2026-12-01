/**
 * The build of the one HTML file of the prototype (card POKER-26).
 *
 * The build reads index.html, puts the style sheet into a <style> element, and
 * joins the entry module and each module that it imports into one inline
 * <script type="module">. The result opens from a file:// address with no web
 * server, because the browser does not have to load a different file.
 *
 * Method to join the modules: each source module becomes one function scope.
 * The modules run in the order of the ES module rules (each module after the
 * modules that it imports). An import statement becomes a constant that reads
 * the exports of the imported module. An exported name goes into a frozen
 * object at the end of its scope.
 *
 * The build supports the forms of import and export that the source uses. It
 * stops with a BuildError for a different form, so that a wrong file is never
 * made. The build uses only the built-in modules of Node.js.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/** The page that the build reads, relative to the root folder of the repository. */
export const SOURCE_PAGE = 'index.html';

/** The one HTML file that the build makes, relative to the root folder of the repository. */
export const OUTPUT_FILE = 'package/poker-prototype.html';

/** The variable of the joined script that keeps the exports of each module. */
const MODULE_TABLE = '__builtModules';

/**
 * The browser blocks each request of the one HTML file to a different address.
 * Only the inline script, the inline style, and data: images are permitted.
 */
const CONTENT_SECURITY_POLICY =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; " +
  "base-uri 'none'; form-action 'none'";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const STYLESHEET_TAG = /<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g;
const MODULE_SCRIPT_TAG = /<script\s+type="module"\s+src="([^"]+)"\s*><\/script>/g;
const CHARSET_META = '<meta charset="utf-8">';

// Each form starts at the beginning of a line. The sticky flag (y) anchors a form at one position.
const IMPORT_FORMS = Object.freeze([
  { kind: 'named', pattern: /import\s*\{([^}]*)\}\s*from\s*(['"])([^'"\n]+)\2[ \t]*;?/y },
  { kind: 'namespace', pattern: /import\s*\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s*(['"])([^'"\n]+)\2[ \t]*;?/y },
  { kind: 'side-effect', pattern: /import\s*(['"])([^'"\n]+)\1[ \t]*;?/y },
]);
const EXPORT_DECLARATION = /export\s+((?:async\s+)?function\b\s*\*?\s*([A-Za-z_$][\w$]*)|class\s+([A-Za-z_$][\w$]*)|const\s+([A-Za-z_$][\w$]*)\s*=)/y;
const EXPORT_LIST = /export\s*\{([^}]*)\}[ \t]*;?/y;
const UNSUPPORTED_EXPORTS = Object.freeze([
  { pattern: /export\s+default\b/y, hint: 'Use a named export, for example "export function name() {}".' },
  { pattern: /export\s*\*/y, hint: 'Import the names, then export them.' },
  { pattern: /export\s*\{[^}]*\}\s*from\b/y, hint: 'Import the names, then export them.' },
  { pattern: /export\s+(?:let|var)\b/y, hint: 'Use "export const" or "export function". The build does not keep a live binding.' },
  { pattern: /export\s+const\s*[{[]/y, hint: 'Export each name with its own "export const name = ...".' },
]);

/**
 * An error that the developer must correct in the source before the build can make the file.
 */
export class BuildError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BuildError';
  }
}

/**
 * Makes the one HTML file from the source. The result is the same for the same source.
 * @param {string} rootDir - the root folder of the repository
 * @returns {string} the text of the one HTML file
 * @throws {BuildError} if the source has a form that the build does not support
 */
export function buildSingleFile(rootDir) {
  const page = readSourceFile(rootDir, SOURCE_PAGE);
  const entryIds = findAll(page, MODULE_SCRIPT_TAG).map((match) => match[1]);
  if (entryIds.length !== 1) {
    throw new BuildError(`${SOURCE_PAGE} must have exactly one <script type="module" src="...">. It has ${entryIds.length}.`);
  }
  assertNoFileReference(page.replace(STYLESHEET_TAG, '').replace(MODULE_SCRIPT_TAG, ''));
  const script = joinModules(rootDir, normalizeModuleId(entryIds[0], SOURCE_PAGE));
  return addHeadMetadata(page)
    .replace(STYLESHEET_TAG, (tag, href) => `<style>\n${readStyleSheet(rootDir, href)}</style>`)
    .replace(MODULE_SCRIPT_TAG, () => `<script type="module">\n${script}</script>`);
}

/**
 * Joins the entry module and each module that it imports into one script.
 * @param {string} rootDir - the root folder of the repository
 * @param {string} entryId - the path of the entry module, for example "js/app.js"
 * @returns {string} the joined script
 */
export function joinModules(rootDir, entryId) {
  const modules = collectModules((moduleId) => readSourceFile(rootDir, moduleId), entryId);
  const parts = modules.map(({ id, parsed }) => {
    const wrapped = wrapModule(id, parsed);
    assertValidScript(id, wrapped);
    return wrapped;
  });
  const header = [
    '// The modules of the prototype, joined by tools/build.js. Do not change this script here.',
    '// Change the source files, then run the build command: node tools/build.js',
    `const ${MODULE_TABLE} = new Map();`,
  ].join('\n');
  return escapeForScriptElement([header, ...parts].join('\n\n'));
}

/**
 * Reads the modules in the order in which they run: each module after the
 * modules that it imports, as the ES module rules say.
 * @param {(moduleId: string) => string} readModule - gives the source of a module
 * @param {string} entryId - the path of the entry module
 * @returns {{ id: string, parsed: object }[]} the modules in the order in which they run
 * @throws {BuildError} if a module imports itself through other modules
 */
export function collectModules(readModule, entryId) {
  const ordered = [];
  const doneIds = new Set();
  const activeIds = [];

  function visit(moduleId) {
    if (doneIds.has(moduleId)) {
      return;
    }
    if (activeIds.includes(moduleId)) {
      const cycle = [...activeIds.slice(activeIds.indexOf(moduleId)), moduleId].join(' -> ');
      throw new BuildError(`The modules import each other: ${cycle}. The build does not support a circular import.`);
    }
    activeIds.push(moduleId);
    const parsed = parseModule(readModule(moduleId), moduleId);
    for (const dependency of parsed.imports) {
      visit(dependency.moduleId);
    }
    activeIds.pop();
    doneIds.add(moduleId);
    ordered.push({ id: moduleId, parsed });
  }

  visit(entryId);
  return ordered;
}

/**
 * Finds the import statements and the exported names of one module.
 * @param {string} source - the source of the module
 * @param {string} moduleId - the path of the module, for example "js/app.js"
 * @returns {{ imports: object[], exportNames: { exported: string, local: string }[], body: string }}
 *   the imports, the exported names, and the source without the import and export keywords
 * @throws {BuildError} if the module has a form that the build does not support
 */
export function parseModule(source, moduleId) {
  const text = normalizeLineEnds(source);
  assertNoUnsupportedSyntax(text, moduleId);
  const imports = [];
  const exportNames = [];
  const edits = [];

  for (const start of lineStartsOf(text, 'import')) {
    const statement = readImport(text, start, moduleId);
    imports.push(statement);
    edits.push({ start, end: endOfRemovedLine(text, start + statement.length), replacement: '' });
  }
  for (const start of lineStartsOf(text, 'export')) {
    const statement = readExport(text, start, moduleId);
    exportNames.push(...statement.names);
    const end = start + statement.length;
    const isRemoved = statement.replacement === '';
    edits.push({ start, end: isRemoved ? endOfRemovedLine(text, end) : end, replacement: statement.replacement });
  }
  assertUniqueExports(exportNames, moduleId);
  return { imports, exportNames, body: applyEdits(text, edits) };
}

// ---- Modules ---------------------------------------------------------------

function wrapModule(moduleId, parsed) {
  const importLines = parsed.imports.map(importDeclaration);
  const exportList = parsed.exportNames
    .map(({ exported, local }) => (exported === local ? local : `${exported}: ${local}`))
    .join(', ');
  return [
    `// ---- ${moduleId}`,
    `${MODULE_TABLE}.set(${JSON.stringify(moduleId)}, (() => {`,
    ...importLines,
    parsed.body.trim(),
    `return Object.freeze({ ${exportList} });`,
    '})());',
  ].join('\n');
}

function importDeclaration(statement) {
  const source = `${MODULE_TABLE}.get(${JSON.stringify(statement.moduleId)})`;
  if (statement.kind === 'namespace') {
    return `const ${statement.namespace} = ${source};`;
  }
  if (statement.kind === 'side-effect' || statement.bindings.length === 0) {
    return `${source};`;
  }
  const names = statement.bindings
    .map(({ imported, local }) => (imported === local ? local : `${imported}: ${local}`))
    .join(', ');
  return `const { ${names} } = ${source};`;
}

function readImport(text, start, moduleId) {
  for (const form of IMPORT_FORMS) {
    form.pattern.lastIndex = start;
    const match = form.pattern.exec(text);
    if (!match) {
      continue;
    }
    const specifier = form.kind === 'side-effect' ? match[2] : match[3];
    return {
      kind: form.kind,
      length: match[0].length,
      moduleId: resolveSpecifier(specifier, moduleId),
      namespace: form.kind === 'namespace' ? match[1] : null,
      bindings: form.kind === 'named' ? readBindings(match[1], moduleId, lineOf(text, start)) : [],
    };
  }
  throw errorAt(moduleId, lineOf(text, start),
    'This import form is not supported. Use "import { name } from \'./file.js\';" or "import * as name from \'./file.js\';".');
}

function readExport(text, start, moduleId) {
  const line = lineOf(text, start);
  for (const unsupported of UNSUPPORTED_EXPORTS) {
    unsupported.pattern.lastIndex = start;
    if (unsupported.pattern.test(text)) {
      throw errorAt(moduleId, line, `This export form is not supported. ${unsupported.hint}`);
    }
  }
  EXPORT_DECLARATION.lastIndex = start;
  const declaration = EXPORT_DECLARATION.exec(text);
  if (declaration) {
    const name = declaration[2] ?? declaration[3] ?? declaration[4];
    return { length: declaration[0].length, replacement: declaration[1], names: [{ exported: name, local: name }] };
  }
  EXPORT_LIST.lastIndex = start;
  const list = EXPORT_LIST.exec(text);
  if (list) {
    const names = readBindings(list[1], moduleId, line).map(({ imported, local }) => ({ exported: local, local: imported }));
    return { length: list[0].length, replacement: '', names };
  }
  throw errorAt(moduleId, line, 'This export form is not supported. Use "export function", "export class", or "export const".');
}

/** Reads "a, b as c" into [{ imported: "a", local: "a" }, { imported: "b", local: "c" }]. */
function readBindings(list, moduleId, line) {
  return list
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
    .map((item) => {
      const parts = item.split(/\s+as\s+/);
      const [imported, local = imported] = parts;
      if (parts.length > 2 || !IDENTIFIER.test(imported) || !IDENTIFIER.test(local)) {
        throw errorAt(moduleId, line, `The name "${item}" is not supported. Use "name" or "name as otherName".`);
      }
      return { imported, local };
    });
}

/**
 * Gives the path of an imported module from the path of the module that imports it.
 * Only a relative path to a .js file inside the repository is permitted.
 */
function resolveSpecifier(specifier, moduleId) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
    throw new BuildError(`${moduleId}: the import "${specifier}" is not a relative path. Use a path that starts with "./" or "../".`);
  }
  return normalizeModuleId(path.posix.join(path.posix.dirname(moduleId), specifier), moduleId);
}

function normalizeModuleId(modulePath, fromFile) {
  const normalized = path.posix.normalize(modulePath).replace(/^\.\//, '');
  if (normalized.startsWith('../') || path.posix.isAbsolute(normalized) || !normalized.endsWith('.js')) {
    throw new BuildError(`${fromFile}: the module "${modulePath}" must be a .js file inside the repository.`);
  }
  return normalized;
}

function assertNoUnsupportedSyntax(text, moduleId) {
  if (text.includes(MODULE_TABLE)) {
    throw new BuildError(`${moduleId}: the name "${MODULE_TABLE}" is reserved for the build. Use a different name.`);
  }
  const dynamicImport = /\bimport\s*\(|\bimport\.meta\b/.exec(text);
  if (dynamicImport) {
    throw errorAt(moduleId, lineOf(text, dynamicImport.index),
      'A dynamic import and import.meta are not supported. Use a static import at the start of the module.');
  }
}

function assertUniqueExports(exportNames, moduleId) {
  const seen = new Set();
  for (const { exported } of exportNames) {
    if (seen.has(exported)) {
      throw new BuildError(`${moduleId}: the name "${exported}" is exported two times.`);
    }
    seen.add(exported);
  }
}

/**
 * Compiles one joined module without running it. A SyntaxError here shows an
 * import or an export that the build did not find, for example an indented one.
 */
function assertValidScript(moduleId, code) {
  try {
    new vm.Script(`'use strict';\n${code}`, { filename: moduleId });
  } catch (error) {
    throw new BuildError(
      `${moduleId}: the joined module has a syntax error (${error.message}). ` +
        'Start each import and each export statement at the beginning of a line.',
    );
  }
}

// ---- Page and style sheet --------------------------------------------------

function readStyleSheet(rootDir, href) {
  const fileId = normalizeFileId(href, SOURCE_PAGE);
  const css = readSourceFile(rootDir, fileId);
  if (/@import\b|url\(\s*(?!['"]?data:)/i.test(css)) {
    throw new BuildError(`${fileId}: the style sheet must not load a different file (@import or url()). Use a data: URL.`);
  }
  if (/<\/style/i.test(css)) {
    throw new BuildError(`${fileId}: the style sheet must not contain the text "</style".`);
  }
  return css.endsWith('\n') ? css : `${css}\n`;
}

/**
 * The one HTML file must not refer to a different file. Only data: URLs and
 * page anchors are permitted.
 * @param {string} template - the page without its style sheet links and its module script
 */
function assertNoFileReference(template) {
  if (/<script\b/i.test(template)) {
    throw new BuildError(`${SOURCE_PAGE}: use only one <script type="module" src="..."> for the code.`);
  }
  const references = findAll(template, /\b(?:src|href)\s*=\s*["']([^"']*)["']/gi).map((match) => match[1]);
  const fileReference = references.find((reference) => !reference.startsWith('data:') && !reference.startsWith('#'));
  if (fileReference !== undefined) {
    throw new BuildError(`${SOURCE_PAGE}: the reference "${fileReference}" loads a different file. Put the content into the page.`);
  }
}

function addHeadMetadata(html) {
  if (!html.includes(CHARSET_META)) {
    throw new BuildError(`${SOURCE_PAGE}: the page must have ${CHARSET_META}. The file:// address needs it.`);
  }
  const metadata = [
    CHARSET_META,
    `  <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">`,
    '  <!-- Built by tools/build.js from index.html, css/, and js/. Do not change this file.',
    '       Change the source files, then run the build command: node tools/build.js -->',
  ].join('\n');
  return html.replace(CHARSET_META, () => metadata);
}

/**
 * Makes the script safe inside a <script> element. "<\/" is the same text as
 * "</" in a JavaScript string, template, regular expression, and comment.
 */
function escapeForScriptElement(code) {
  if (code.includes('<!--')) {
    throw new BuildError('The modules must not contain the text "<!--". It changes how the browser reads a <script> element.');
  }
  return `${code.replace(/<\/(script)/gi, '<\\/$1')}\n`;
}

// ---- Text helpers ----------------------------------------------------------

function readSourceFile(rootDir, fileId) {
  const filePath = path.join(rootDir, ...fileId.split('/'));
  if (!existsSync(filePath)) {
    throw new BuildError(`The file "${fileId}" does not exist.`);
  }
  return normalizeLineEnds(readFileSync(filePath, 'utf8'));
}

function normalizeFileId(href, fromFile) {
  const normalized = path.posix.normalize(href).replace(/^\.\//, '');
  if (normalized.startsWith('../') || path.posix.isAbsolute(normalized) || /^[a-z]+:/i.test(href)) {
    throw new BuildError(`${fromFile}: the file "${href}" must be inside the repository.`);
  }
  return normalized;
}

/** Removes a byte order mark and changes each line end to "\n", so the result does not depend on the computer. */
function normalizeLineEnds(text) {
  return text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
}

function lineStartsOf(text, keyword) {
  const pattern = new RegExp(`^${keyword}\\b`, 'gm');
  return findAll(text, pattern).map((match) => match.index);
}

function findAll(text, pattern) {
  return [...text.matchAll(pattern)];
}

/** A removed statement also removes its line end, so the joined script has no empty line in its place. */
function endOfRemovedLine(text, end) {
  return text[end] === '\n' ? end + 1 : end;
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function errorAt(moduleId, line, message) {
  return new BuildError(`${moduleId}, line ${line}: ${message}`);
}

function applyEdits(text, edits) {
  const sorted = [...edits].sort((first, second) => first.start - second.start);
  let result = '';
  let position = 0;
  for (const edit of sorted) {
    result += text.slice(position, edit.start) + edit.replacement;
    position = edit.end;
  }
  return result + text.slice(position);
}
