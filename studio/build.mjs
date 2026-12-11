// Builds studio/dist/app.js from studio/src/app.tsx. Only needed after changing the studio's code;
// the built file is saved in the repository so your computer never has to build it.
import {build} from 'esbuild';
await build({
  entryPoints: ['studio/src/app.tsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  jsx: 'automatic',
  target: 'es2020',
  outfile: 'studio/dist/app.js',
  define: {'process.env.NODE_ENV': '"production"'},
  logLevel: 'info',
});
