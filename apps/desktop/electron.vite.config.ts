import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin({ exclude: ['@krovex/shared'] })],
    build: {
      minify: 'esbuild',
      sourcemap: false,
    },
    esbuild: {
      drop: ['debugger'],
      legalComments: 'none',
    },
    resolve: {
      alias: {
        '@krovex/shared': resolve(__dirname, '../../packages/shared/src'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: ['@krovex/shared'] })],
    build: {
      minify: 'esbuild',
      sourcemap: false,
    },
    esbuild: {
      drop: ['debugger'],
      legalComments: 'none',
    },
    resolve: {
      alias: {
        '@krovex/shared': resolve(__dirname, '../../packages/shared/src'),
      },
    },
  },
  renderer: {
    build: {
      minify: 'esbuild',
      sourcemap: false,
    },
    esbuild: {
      drop: ['debugger'],
      legalComments: 'none',
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src/renderer/src'),
        '@krovex/shared': resolve(__dirname, '../../packages/shared/src'),
      },
    },
    plugins: [react()],
  },
});
