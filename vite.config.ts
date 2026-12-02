import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
// @ts-expect-error – plain JS module
import { relayMiddleware } from './server/relay.mjs';

/** Lokale relay beschikbaar tijdens `npm run dev` en `npm run preview`. */
function localRelay(): Plugin {
  return {
    name: 'nexus-local-relay',
    configureServer(server) { server.middlewares.use(relayMiddleware()); },
    configurePreviewServer(server) { server.middlewares.use(relayMiddleware()); },
  };
}

/** Schrijft na de build de precache-lijst en een build-versie in dist/sw.js. */
function swPrecache(): Plugin {
  return {
    name: 'nexus-sw-precache',
    apply: 'build',
    closeBundle() {
      const dist = join(process.cwd(), 'dist');
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const f of readdirSync(dir)) {
          const p = join(dir, f);
          if (statSync(p).isDirectory()) walk(p);
          else files.push(relative(dist, p).replace(/\\/g, '/'));
        }
      };
      walk(dist);
      const list = files.filter((f) => f !== 'sw.js' && !f.endsWith('.map'));
      list.unshift('./');
      const swPath = join(dist, 'sw.js');
      const sw = readFileSync(swPath, 'utf8')
        .replace('self.__PRECACHE__', JSON.stringify(list))
        .replace('__BUILD_VERSION__', Date.now().toString(36));
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), localRelay(), swPrecache()],
  build: { target: 'es2020', sourcemap: false },
});
