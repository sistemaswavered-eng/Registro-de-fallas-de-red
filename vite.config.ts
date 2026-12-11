import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';

function nocStaticCompatibilityPlugin() {
  return {
    name: 'noc-static-compatibility',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace(/(href="css\/[^"?]+\.css)\?v=\d+"/g, '$1"')
          .replace(/(src="js\/main\.js)\?v=\d+"/g, '$1"');
      },
    },
    generateBundle() {
      if (this.environment?.name && this.environment.name !== 'client') {
        return;
      }
      const versionScriptPath = path.resolve(process.cwd(), 'js', 'version.js');
      if (fs.existsSync(versionScriptPath)) {
        this.emitFile({
          type: 'asset',
          fileName: 'js/version.js',
          source: fs.readFileSync(versionScriptPath, 'utf8'),
        });
      }
      const soundPath = path.resolve(process.cwd(), 'audio', 'noc-notification.mp3');
      if (fs.existsSync(soundPath)) {
        this.emitFile({
          type: 'asset',
          fileName: 'audio/noc-notification.mp3',
          source: fs.readFileSync(soundPath),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [nocStaticCompatibilityPlugin(), cloudflare()],
});
