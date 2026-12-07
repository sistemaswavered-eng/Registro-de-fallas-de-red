import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function copyFileEntry(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return 1;
}

function copyDirectoryRecursive(srcDir, destDir) {
  let count = 0;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      count += copyDirectoryRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      count += copyFileEntry(srcPath, destPath);
    }
  }
  return count;
}

/**
 * Packages only public static assets into a clean output directory.
 */
export function buildDist({
  rootDir = process.cwd(),
  outDir = path.join(rootDir, 'dist'),
} = {}) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  let filesCopied = 0;

  filesCopied += copyFileEntry(
    path.join(rootDir, 'index.html'),
    path.join(outDir, 'index.html')
  );

  const headersSrc = path.join(rootDir, 'public', '_headers');
  if (fs.existsSync(headersSrc)) {
    filesCopied += copyFileEntry(headersSrc, path.join(outDir, '_headers'));
  }

  for (const dirName of ['css', 'js']) {
    const srcDir = path.join(rootDir, dirName);
    if (fs.existsSync(srcDir)) {
      filesCopied += copyDirectoryRecursive(srcDir, path.join(outDir, dirName));
    }
  }

  return { filesCopied };
}

const isCliInvocation =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliInvocation) {
  const { filesCopied } = buildDist();
  console.log(`Built dist/ with ${filesCopied} static asset files.`);
}
