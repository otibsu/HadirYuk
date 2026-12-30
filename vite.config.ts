import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {normalizeBase} from './src/deployment-path.mjs';
export default defineConfig({
  plugins:[react()],
  base:normalizeBase(process.env.HADIRYUK_BASE_PATH)
});
