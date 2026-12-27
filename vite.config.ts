import { defineConfig } from 'vite';

export default defineConfig({
  // The licences of the libraries in the build ask for their texts to go along.
  build: { license: { fileName: 'licenses.txt' } },
});
