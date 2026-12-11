import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

function siteMetaPlugin(siteUrl: string): Plugin {
  const normalizedUrl = siteUrl.replace(/\/+$/, '');
  return {
    name: 'lpq-site-meta',
    transformIndexHtml(html) {
      const canonicalTag = normalizedUrl
        ? `<link rel="canonical" href="${normalizedUrl}/" />`
        : '';
      const ogUrlTag = normalizedUrl
        ? `<meta property="og:url" content="${normalizedUrl}/" />`
        : '';
      const ogImageUrl = normalizedUrl
        ? `${normalizedUrl}/og-image.png`
        : '/og-image.png';

      return html
        .replace('<!-- __CANONICAL__ -->', canonicalTag)
        .replace('<!-- __OG_URL__ -->', ogUrlTag)
        .replaceAll('__OG_IMAGE__', ogImageUrl);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = env.VITE_SITE_URL?.trim() ?? '';

  return {
    plugins: [svelte(), siteMetaPlugin(siteUrl)],
    build: {
      target: 'es2022',
      sourcemap: false,
    },
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  };
});
