import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const FONT_INLINE_LIMIT_BYTES = 64 * 1024

const classicScripts = (): Plugin => ({
  name: 'daily-classic-scripts',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html.replace(/<script type="module" crossorigin/g, '<script defer').replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
  },
})

export default defineConfig({
  base: './',
  root: 'src/web',
  plugins: [react(), classicScripts()],
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    modulePreload: false,
    assetsInlineLimit: FONT_INLINE_LIMIT_BYTES,
    rollupOptions: {
      output: { format: 'iife' },
    },
  },
})
