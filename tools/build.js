/**
 * The build command of the prototype: node tools/build.js
 *
 * It makes the one HTML file package/poker-prototype.html from index.html,
 * css/, and js/. Run it after each change of the source, and commit the new
 * file. Only the developer needs Node.js. A person who uses the prototype does not.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BuildError, buildSingleFile, OUTPUT_FILE } from './single-file-build.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  const html = buildSingleFile(ROOT_DIR);
  const outputPath = path.join(ROOT_DIR, ...OUTPUT_FILE.split('/'));
  mkdirSync(path.dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, html, 'utf8');
  const sizeKb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
  console.log(`The build made ${OUTPUT_FILE} (${sizeKb} KB).`);
} catch (error) {
  if (!(error instanceof BuildError)) {
    throw error;
  }
  console.error(`The build stopped: ${error.message}`);
  process.exitCode = 1;
}
