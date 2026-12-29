// @ts-check
import markdoc from '@astrojs/markdoc';
import sitemap from '@astrojs/sitemap';
import carapace from '@carapace-cms/astro';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://carapace-cms.com',
  // One CSS file for the whole site, never inlined into a page.
  build: { inlineStylesheets: 'never' },
  integrations: [
    // Before markdoc(), so the pages get this site's own blocks, in src/blocks.mjs.
    carapace({
      layout: './src/layouts/Page.astro',
      // Cloudflare Web Analytics. The token is public: it is in every page's HTML.
      analytics: { cloudflare: '4e4d87b6f6b54a068f5c622c5436ed66' },
    }),
    markdoc(),
    sitemap(),
  ],
});
