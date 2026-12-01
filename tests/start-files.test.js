import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'package');
const PAGE_FILE = 'poker-prototype.html';
const MAC_START_FILE = 'start-macos.command';
const WINDOWS_START_FILE = 'start-windows.bat';
const PERL = '/usr/bin/perl';

function readPackageFile(name) {
  return readFileSync(path.join(PACKAGE_DIR, name), 'utf8');
}

/** Sends one request and gives the status and the body. */
function request(port, method, requestPath) {
  return new Promise((resolve, reject) => {
    const outgoing = http.request({ host: '127.0.0.1', port, method, path: requestPath }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

/** Starts the Perl server of the macOS start file and waits for the address of this computer. */
function startMacServer() {
  const server = spawn(PERL, ['-x', MAC_START_FILE], { cwd: PACKAGE_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  const port = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`The server did not start. Output: ${output}`)), 5000);
    server.stdout.on('data', (chunk) => {
      output += chunk;
      const address = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(output);
      if (address) {
        clearTimeout(timer);
        resolve(Number(address[1]));
      }
    });
    server.on('exit', () => reject(new Error(`The server stopped. Output: ${output}`)));
  });
  const stop = () =>
    new Promise((resolve) => {
      server.on('exit', () => resolve(output));
      server.kill('SIGINT');
    });
  return { port, stop };
}

describe('the package folder', () => {
  test('has the one HTML file, the two start files, and the instruction file', () => {
    for (const name of [PAGE_FILE, MAC_START_FILE, WINDOWS_START_FILE, 'HOW-TO-START.txt']) {
      assert.ok(existsSync(path.join(PACKAGE_DIR, name)), `The file package/${name} does not exist.`);
    }
  });

  test('no file of the package needs Python, Node.js, or a program from the network', () => {
    for (const name of [MAC_START_FILE, WINDOWS_START_FILE, 'HOW-TO-START.txt']) {
      assert.doesNotMatch(readPackageFile(name), /python|node(?:\.exe)?\s|npm|curl|wget|Invoke-WebRequest|DownloadFile/i, name);
    }
  });
});

describe('the start file for macOS', () => {
  const script = readPackageFile(MAC_START_FILE);

  test('uses only /bin/sh and the Perl of macOS', () => {
    assert.ok(script.startsWith('#!/bin/sh\n'));
    assert.match(script, /\/usr\/bin\/perl -x "\$script_path"/);
    assert.match(script, /\n#!\/usr\/bin\/perl\n/);
    assert.doesNotMatch(script, /\r/);
  });

  test('has the execute permission', { skip: process.platform === 'win32' }, () => {
    assert.ok(statSync(path.join(PACKAGE_DIR, MAC_START_FILE)).mode & 0o111);
  });

  test(
    'the server gives only the one HTML file, and 404 for each other path',
    { skip: !existsSync(PERL) && `${PERL} is not on this computer`, timeout: 15000 },
    async () => {
      const server = startMacServer();
      try {
        const port = await server.port;
        const page = readFileSync(path.join(PACKAGE_DIR, PAGE_FILE));
        for (const pagePath of ['/', `/${PAGE_FILE}`, '/?session=1']) {
          const answer = await request(port, 'GET', pagePath);
          assert.equal(answer.status, 200, pagePath);
          assert.equal(answer.headers['content-type'], 'text/html; charset=utf-8');
          assert.ok(answer.body.equals(page), `${pagePath} must give the one HTML file.`);
        }
        for (const otherPath of ['/index.html', '/start-macos.command', '/HOW-TO-START.txt', '/../README.md', '/package/']) {
          assert.equal((await request(port, 'GET', otherPath)).status, 404, otherPath);
        }
        assert.equal((await request(port, 'POST', '/')).status, 405);
      } finally {
        const output = await server.stop();
        assert.match(output, /The server stopped\./);
      }
    },
  );
});

describe('the start file for Windows', () => {
  const script = readPackageFile(WINDOWS_START_FILE);

  test('has only ASCII characters, so cmd.exe and Windows PowerShell 5.1 read it', () => {
    assert.doesNotMatch(script, /[^\x09\x0a\x0d\x20-\x7e]/);
  });

  test('is a batch part in a PowerShell comment, then the PowerShell part', () => {
    const lines = script.split(/\r?\n/);
    assert.equal(lines[0], '<# :');
    assert.equal(script.split('#>').length, 2, 'Only the end of the batch part can have the text "#>".');
    assert.match(script, /"%SystemRoot%\\System32\\WindowsPowerShell\\v1\.0\\powershell\.exe" -NoLogo -NoProfile -Command/);
    assert.doesNotMatch(script, /ExecutionPolicy|RunAs|-Verb/i);
  });

  test('uses TcpListener, which needs no administrator rights, and the port 8000', () => {
    assert.match(script, /\[System\.Net\.Sockets\.TcpListener\]::new\(\[System\.Net\.IPAddress\]::Any, \$port\)/);
    assert.doesNotMatch(script, /HttpListener\]|New-Object System\.Net\.HttpListener/);
    assert.match(script, /\$FirstPort = 8000/);
  });

  test('gives the one HTML file only for GET of "/" or "/poker-prototype.html"', () => {
    assert.match(script, /\$path -cne '\/' -and \$path -cne "\/\$PageFile"/);
    assert.match(script, /'404 Not Found'/);
    assert.match(script, /\$method -cne 'GET'/);
    assert.doesNotMatch(script, /Out-File|Set-Content|Add-Content|WriteAllText|WriteAllBytes/);
  });
});
