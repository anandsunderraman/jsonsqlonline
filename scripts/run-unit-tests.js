'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const repositoryRoot = path.resolve(__dirname, '..');
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function getSpecFilter(args) {
  if (args.length === 0) {
    return undefined;
  }

  if (args.length === 1 && args[0].startsWith('--spec=')) {
    return args[0].slice('--spec='.length);
  }

  if (args.length === 2 && args[0] === '--spec' && args[1]) {
    return args[1];
  }

  throw new Error('Usage: npm test [-- --spec <name>]');
}

function createServer() {
  return http.createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405);
      response.end();
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {
      response.writeHead(400);
      response.end();
      return;
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
    const filePath = path.resolve(repositoryRoot, relativePath);
    const resolvedPath = path.relative(repositoryRoot, filePath);
    if (resolvedPath.startsWith('..') || path.isAbsolute(resolvedPath)) {
      response.writeHead(403);
      response.end();
      return;
    }

    try {
      const fileStat = await fs.promises.stat(filePath);
      if (!fileStat.isFile()) {
        response.writeHead(404);
        response.end();
        return;
      }

      response.writeHead(200, {
        'Content-Length': fileStat.size,
        'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff'
      });

      if (request.method === 'HEAD') {
        response.end();
      } else {
        fs.createReadStream(filePath).pipe(response);
      }
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
        response.writeHead(500);
        response.end();
        return;
      }

      response.writeHead(404);
      response.end();
    }
  });
}

async function run() {
  const specFilter = getSpecFilter(process.argv.slice(2));
  const server = createServer();
  let browser;

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });

    browser = await chromium.launch();
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const testUrl = new URL(
      '/lib/tests/jsTestRunner.html',
      `http://127.0.0.1:${server.address().port}`
    );
    if (specFilter) {
      testUrl.search = `?spec=${encodeURIComponent(specFilter)}`;
    }

    await page.goto(testUrl.href);
    await page.waitForFunction(
      () => window.__jasmineCiResults && window.__jasmineCiResults.complete,
      null,
      { timeout: 30000 }
    );

    const results = await page.evaluate(() => window.__jasmineCiResults);
    if (pageErrors.length > 0) {
      throw new Error(`Browser errors:\n${pageErrors.join('\n')}`);
    }
    if (results.total === 0) {
      throw new Error('Jasmine completed without running any specs.');
    }

    console.log(`Jasmine: ${results.total} specs, ${results.failed} failures.`);
    for (const failure of results.failures) {
      console.error(`\nFAIL: ${failure.fullName}`);
      for (const message of failure.messages) {
        console.error(message);
      }
    }

    if (results.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
