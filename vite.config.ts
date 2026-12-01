import { defineConfig } from 'vite';

// `vite build`             → site de démonstration (dist/)
// `vite build --mode lib`  → un seul fichier à intégrer dans le site du sujet national (dist-lib/et-si.js)
export default defineConfig(({ mode }) =>
  mode === 'lib'
    ? {
        build: {
          outDir: 'dist-lib',
          chunkSizeWarningLimit: 700,
          lib: { entry: 'src/index.ts', name: 'EtSi', formats: ['es'], fileName: () => 'et-si.js' },
        },
      }
    : { base: './', build: { chunkSizeWarningLimit: 700 } },
);
