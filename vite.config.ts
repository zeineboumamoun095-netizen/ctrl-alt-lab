import { defineConfig } from 'vite';

// `vite build`             → site de démonstration (dist/)
// `vite build --mode lib`  → un seul fichier à intégrer dans le site du sujet national (dist-lib/et-si.js)
// `vite build --mode site` → version compilée publiée par GitHub Pages (app/, versionné avec le dépôt)
const lib = (outDir: string) => ({
  build: {
    outDir,
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
    lib: { entry: 'src/index.ts', name: 'EtSi', formats: ['es' as const], fileName: () => 'et-si.js' },
  },
});

export default defineConfig(({ mode }) =>
  mode === 'lib' ? lib('dist-lib') : mode === 'site' ? lib('app') : { base: './', build: { chunkSizeWarningLimit: 700 } },
);
