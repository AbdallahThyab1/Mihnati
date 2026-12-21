// Expo's single-page export uses the web template, not +html.
const fs = require('node:fs'), path = require('node:path');
const flag = process.argv.indexOf('--output-dir');
const dir = flag >= 0 ? process.argv[flag + 1] : 'dist';
const file = path.join(dir, 'index.html');
let html = fs.readFileSync(file, 'utf8').replace('<html lang="en">', '<html lang="ar" dir="rtl">');
html = html.replace(
  '</head>',
  `<meta name="description" content="مهنتي من ADREEM — اكتشف المهنيين والخدمات المحلية في فلسطين">
<meta name="theme-color" content="#0B0F19">
<style>html{background:#0B0F19;color-scheme:dark} :focus-visible{outline:3px solid #A78BFA;outline-offset:2px} @media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}</style>
<link rel="apple-touch-icon" href="/touch.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta property="og:title" content="مهنتي · Mihnati">
<meta property="og:description" content="خدمات محلية في فلسطين">
</head>`,
);
fs.writeFileSync(file, html);
for (const name of ['touch', 'icon', 'mark']) {
  fs.copyFileSync('assets/brand/' + name + '.png', path.join(dir, name + '.png'));
}
fs.writeFileSync(
  path.join(dir, 'manifest.webmanifest'),
  JSON.stringify({
    name: 'Mihnati | مهنتي',
    short_name: 'Mihnati',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0F19',
    theme_color: '#0B0F19',
    icons: [{ src: '/icon.png', sizes: '1024x1024', type: 'image/png' }, {
      src: '/mark.png',
      sizes: '192x192',
      type: 'image/png',
    }],
  }),
);
const site = process.env.EXPO_PUBLIC_SITE_URL;
if (site && new URL(site).protocol === 'https:') {
  const origin = new URL(site).origin;
  fs.writeFileSync(
    path.join(dir, 'sitemap.xml'),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + origin +
      '/</loc></url></urlset>',
  );
  fs.writeFileSync(
    path.join(dir, 'robots.txt'),
    'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nSitemap: ' + origin +
      '/sitemap.xml\n',
  );
} else fs.writeFileSync(path.join(dir, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
