import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildDist } from '../scripts/build-dist.mjs';

describe('buildDist static asset packager', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length) {
      fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('copies public site assets cleanly into dist and excludes dev/private files', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noc-dist-test-'));
    tempDirs.push(tmp);

    const outDir = path.join(tmp, 'dist');
    // Seed a stale file that must be wiped on rebuild
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'stale.txt'), 'old');

    const rootDir = process.cwd();
    const result = buildDist({ rootDir, outDir });

    assert.ok(result.filesCopied > 0);
    assert.equal(fs.existsSync(path.join(outDir, 'stale.txt')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'index.html')), true);
    assert.equal(fs.existsSync(path.join(outDir, '_headers')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'css', 'variables.css')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'css', 'layout.css')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'css', 'components.css')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'js', 'main.js')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'js', 'domain', 'records.js')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'js', 'ui', 'gestionView.js')), true);

    assert.equal(fs.existsSync(path.join(outDir, 'tests')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'package.json')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'fondo.jpg')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'scripts')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'docs')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'api')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'database')), false);
    assert.equal(fs.existsSync(path.join(outDir, '.htaccess')), false);
    assert.equal(fs.existsSync(path.join(outDir, '.gitignore')), false);
    assert.equal(fs.existsSync(path.join(outDir, '.superpowers')), false);
  });
});
