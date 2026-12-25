import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Tartalombiztonsági szabály: csak a saját fájlok futhatnak, és csak a saját szerverrel lehet beszélni. */
function contentSecurityPolicy(): Plugin {
  const api = process.env.VITE_API_URL ? new URL(process.env.VITE_API_URL).origin : '';
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' blob:",
    `connect-src 'self' ${api}`.trim(),
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  // Relatív útvonalak: a GitHub Pages alkönyvtárából (/xmas-bingo/) is működik.
  base: './',
  plugins: [react(), contentSecurityPolicy()],
});
