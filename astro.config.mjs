import { defineConfig } from 'astro/config';
import expressiveCode from 'astro-expressive-code';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import { rehypeContent } from './src/lib/rehype-content.mjs';

const site = process.env.SITE_URL || 'https://ratuuul.github.io';
const base = process.env.BASE_PATH || '/etelabs';

// https://astro.build/config
export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  output: 'static',
  integrations: [expressiveCode(), sitemap()],
  markdown: {
    // The unified processor lets the small rehype plugin add callouts, table
    // wrappers, heading anchors and lazy images. Smart punctuation stays off so
    // straight quotes and hyphens in prose are left alone.
    processor: unified({
      rehypePlugins: [rehypeContent],
      smartypants: false,
      gfm: true,
    }),
  },
});
