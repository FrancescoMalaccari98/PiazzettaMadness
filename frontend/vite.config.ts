import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

/**
 * Anteprima su sottocartella (GitHub Pages: /PiazzettaMadness/).
 * Il codice usa percorsi assoluti verso public/ ("/assets/...", "/logo.png") e alcuni
 * <a href="/..."> interni: Vite riscrive da solo index.html e i url() del CSS, ma non
 * le stringhe in JS/TSX. Questo plugin antepone il base path a quelle stringhe, solo
 * quando base != "/" (in locale e nella build per Aruba non fa nulla).
 */
function basePathLiterals(base: string): Plugin {
  const prefix = base.replace(/\/$/, '');
  const re = /(["'`])\/(assets\/|logo\.png|favicon)/g;
  const hrefRe = /(\bhref=)(["'])\/(?![\/])/g;
  return {
    name: 'pm-base-path-literals',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/.*\.(t|j)sx?$/.test(id)) return null;
      const out = code.replace(re, `$1${prefix}/$2`).replace(hrefRe, `$1$2${prefix}/`);
      return out === code ? null : { code: out, map: null };
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  // "/" in locale e per Aruba; "/PiazzettaMadness/" nella build dell'anteprima GitHub Pages
  const base = env.VITE_BASE_PATH || '/';
  return {
    base,
    plugins: [react(), tailwindcss(), ...(base !== '/' ? [basePathLiterals(base)] : [])],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      proxy: {
        '/api-web': {
          target: env.VITE_BACKEND_URL || 'http://127.0.0.1:8080',
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Separa le dipendenze pesanti in chunk stabili: quando aggiorni il codice
          // dell'app, il browser ri-scarica solo il chunk della pagina cambiata,
          // non react/motion/lucide che sono identici tra un deploy e l'altro.
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-motion': ['motion'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
  };
});
