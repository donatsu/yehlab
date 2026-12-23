import { defineConfig } from 'astro/config';

// GitHub tells the build where the site will live: under /yehlab at first,
// and at the top of yehlab.com once the domain is connected.
export default defineConfig({
  site: process.env.SITE_ORIGIN || 'https://yehlab.com',
  base: process.env.SITE_BASE || '/',
  devToolbar: { enabled: false },
});
