import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import type { ProxyOptions } from 'vite';

const site = 'https://oi-debug.mywwzh.top';
const auth = 'https://auth.mywwzh.top';
const prefix = '/__oi_proxy';

function proxy(route: 'site' | 'auth', target: string): ProxyOptions {
  const base = `${prefix}/${route}`;
  return {
    target,
    changeOrigin: true,
    rewrite: (path) => path.slice(base.length) || '/',
    configure(server) {
      server.on('proxyReq', (proxyReq, req) => {
        if (req.headers.origin) proxyReq.setHeader('origin', target);
        if (req.headers.referer) proxyReq.setHeader('referer', `${target}/`);
      });
      server.on('proxyRes', (response, req) => {
        if (response.headers.location) {
          const requestPath = req.url?.startsWith(base) ? req.url.slice(base.length) : req.url;
          const destination = new URL(response.headers.location, `${target}${requestPath || '/'}`);
          const destinationRoute = destination.origin === site ? 'site' : destination.origin === auth ? 'auth' : null;
          response.headers.location = destinationRoute
            ? `${prefix}/${destinationRoute}${destination.pathname}${destination.search}${destination.hash}`
            : '/__blocked_external_redirect';
        }
        if (response.headers['set-cookie']) {
          response.headers['set-cookie'] = response.headers['set-cookie'].map((cookie) => {
            const parts = cookie.split(';').filter((part, index) => index === 0 || !/^\s*(domain|path|secure|samesite)\s*(=|$)/i.test(part));
            return `${parts.join(';')}; Path=${base}/; SameSite=Lax`;
          });
        }
      });
    },
  };
}

const extensions = ['.web.tsx', '.web.ts', '.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'];

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  define: { __DEV__: 'true' },
  optimizeDeps: {
    esbuildOptions: {
      resolveExtensions: extensions,
      // The SVG touch mixin requires this TurboModule only on Android.
      plugins: [{ name: 'skip-native-svg-sound', setup(build) {
        build.onResolve({ filter: /\/NativeSvgSoundModule$/ }, () => ({ external: true }));
      } }],
    },
  },
  resolve: {
    extensions,
    alias: [
      { find: '@react-native/assets-registry/registry', replacement: fileURLToPath(new URL('./node_modules/react-native-web/dist/modules/AssetRegistry/index.js', import.meta.url)) },
      { find: 'react-native', replacement: fileURLToPath(new URL('./node_modules/react-native-web/dist/index.js', import.meta.url)) },
    ],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    host: '127.0.0.1',
    fs: { allow: [
      fileURLToPath(new URL('./', import.meta.url)),
      fileURLToPath(new URL('../App.tsx', import.meta.url)),
      fileURLToPath(new URL('../src/', import.meta.url)),
      fileURLToPath(new URL('../node_modules/', import.meta.url)),
    ] },
    proxy: {
      [`${prefix}/site`]: proxy('site', site),
      [`${prefix}/auth`]: proxy('auth', auth),
    },
  },
});
