import { defineConfig } from 'vite';

export default defineConfig({
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: 'dist/widget',
    lib: {
      entry: 'src/widget.jsx',
      formats: ['iife'],
      name: 'FlowAnimator',
      fileName: () => 'flow-animator.js',
      cssFileName: 'flow-animator',
    },
  },
});
