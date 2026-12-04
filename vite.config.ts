import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BUILD_ID = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isDevServer = command === 'serve';
  return {
    base: './',
    // `vite build --mode demo` builds only the offline demo page (fixture.html) for GitHub Pages.
    build: mode === 'demo' ? { outDir: 'dist-demo', rollupOptions: { input: resolve(process.cwd(), 'fixture.html') } } : undefined,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'version-file',
        apply: 'build',
        writeBundle(options) {
          writeFileSync(resolve(options.dir ?? 'dist', 'version.json'), JSON.stringify({ build: BUILD_ID }));
        },
      },
    ],
    define: {
      // The token only exists for the local dev server; production builds get `undefined`.
      __DEV_HA_URL__: JSON.stringify(isDevServer ? env.HA_URL : undefined),
      __DEV_HA_TOKEN__: JSON.stringify(isDevServer ? env.HA_TOKEN : undefined),
      __BUILD_ID__: JSON.stringify(isDevServer ? '' : BUILD_ID),
    },
  };
});
