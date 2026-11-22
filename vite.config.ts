import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'zustand'],
          'vendor-ui': ['lucide-react', 'sonner', 'vaul', '@radix-ui/react-dialog', '@radix-ui/react-switch'],
          'vendor-qr': ['qr-code-styling', 'qrcode.react', 'jsqr'],
          'vendor-neon': ['@neondatabase/serverless'],
          'vendor-s3': ['@aws-sdk/client-s3'],
        },
      },
    },
  },
});
