import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer';

const REACT_COMPILER_SOURCES = [
  '/src/components/ChatMessage.tsx',
  '/src/components/ChatMessageList.tsx',
  '/src/components/PlayerStatsOverlay.tsx',
  '/src/components/chat/',
  '/src/components/multichat/',
  '/src/components/settings/',
  '/src/components/ui/',
];
// Inside the list but not yet clean under eslint-plugin-react-hooks 7.1
// (optimistic grants in effects, a DOM lookup after mount). Kept out until
// those are reworked; eslint.config.js mirrors this boundary.
const REACT_COMPILER_EXCLUDES = [
  '/src/components/settings/ProfileSettings.tsx',
  '/src/components/settings/ProfileOverview.tsx',
  '/src/components/settings/PluginsSettings.tsx',
  // The pane keeps its own refs mutated during render (messagesRef, the pause
  // anchors), a deliberate cache the compiler's rules forbid.
  '/src/components/multichat/BlendedChatPane.tsx',
];

// A physical Android device cannot reach the host's localhost, so `tauri android
// dev` rewrites devUrl to the interface IP it detects and exports that IP as
// TAURI_DEV_HOST for this config to bind to. Without honouring it, Tauri waits
// forever on "Waiting for your frontend dev server to start".
// Unset on desktop `tauri dev`, where `host: false` keeps the current
// localhost-only binding, so desktop behaviour is unchanged.
const devHost = process.env.TAURI_DEV_HOST;

// Android runs on its own port so it can never collide with a desktop `tauri dev`
// (or a leftover preview server) already holding 1420. src-tauri/tauri.android.conf.json
// sets SN_DEV_PORT=1430 and points devUrl at it; desktop keeps the default.
// HMR gets port+1, which must differ per platform for the same reason.
const devPort = Number(process.env.SN_DEV_PORT ?? 1420);

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: [
          ['babel-plugin-react-compiler', {
            compilationMode: 'infer',
            panicThreshold: 'none',
            sources: (filename) => {
              const f = filename.replace(/\\/g, '/');
              return REACT_COMPILER_SOURCES.some((p) => f.includes(p)) && !REACT_COMPILER_EXCLUDES.some((p) => f.includes(p));
            },
          }],
        ],
      },
    }),
    ...(process.env.ANALYZE ? [visualizer({ filename: 'stats.html', gzipSize: true })] : []),
  ],
  clearScreen: false,
  server: {
    host: devHost || false,
    port: devPort,
    strictPort: true,
    // HMR needs its own explicit host when serving a device over the network;
    // the default derives the websocket URL from `location`, which is the phone.
    hmr: devHost ? { protocol: 'ws', host: devHost, port: devPort + 1 } : undefined,
    watch: {
      ignored: (filePath) => {
        const p = filePath.replace(/\\/g, '/');
        const idx = p.indexOf('/src-tauri');
        if (idx === -1) return false;
        const rest = p.slice(idx + '/src-tauri'.length);
        // Allow chokidar to descend only into Fluent locale catalogs so `.ftl?raw`
        // edits invalidate Vite's cache without watching `src-tauri/target`.
        if (
          rest === '' ||
          rest === '/crates' ||
          rest === '/crates/sn-i18n' ||
          rest === '/crates/sn-i18n/locales' ||
          rest.startsWith('/crates/sn-i18n/locales/')
        ) {
          return false;
        }
        return true;
      },
    },
  },
  build: {
    // The only runtime is Tauri's bundled WebView2, so target its engine
    // instead of a generic browser matrix.
    target: 'chrome110',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          // React 19 moved the DOM renderer out of react-dom's main entry into
          // react-dom/client; without listing the subpath the 180 KB renderer
          // lands in the entry chunk and vendor-core shrinks to a 4 KB shim.
          'vendor-core': ['react', 'react-dom', 'react-dom/client', 'zustand'],
          'vendor-hls': ['hls.js', 'plyr'],
          'vendor-motion': ['framer-motion'],
          'vendor-tauri': [
            '@tauri-apps/api',
            '@tauri-apps/plugin-shell',
            '@tauri-apps/plugin-dialog',
          ],
        }
      }
    }
  }
})
