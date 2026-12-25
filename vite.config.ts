import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relatív útvonalak: a GitHub Pages alkönyvtárából (/xmas-bingo/) is működik.
  base: './',
  plugins: [react()],
});
