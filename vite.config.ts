import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localApiPlugin(): Plugin {
  return {
    name: 'waslo-local-api',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (!k.startsWith('VITE_') && !(k in process.env)) {
          process.env[k] = v;
        }
      }
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          next();
          return;
        }
        try {
          const url = new URL(req.url, 'http://localhost');
          const route = url.pathname.replace(/^\/api\//, '').replace(/[^a-z0-9_-]/gi, '');
          const mod = await server.ssrLoadModule(`/api/${route}.ts`);
          await mod.default(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'API middleware error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/zustand')) return 'vendor-react';
          if (id.includes('node_modules/qr-code-styling') || id.includes('node_modules/qrcode.react') || id.includes('node_modules/jsqr')) return 'vendor-qr';
          if (id.includes('node_modules/')) return 'vendor-ui';
        },
      },
    },
  },
});
