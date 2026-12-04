// Builds the installable web app for iPhone (and any browser) into docs/app/,
// served by GitHub Pages at https://drdarahs.github.io/yhm-app/app/
// - the same page as the Android app (www/index.html), with the bundled offline fonts
// - a web app manifest, iPhone home-screen tags and icons
// - a service worker so it opens offline
// - an "Add to Home Screen" hint for iPhone Safari
// Run: npm run build:pwa (assembles the page, builds docs/app, then draws the icons)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';

const OUT = 'docs/app';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const p of ['fonts', 'fonts.css', 'img', 'updates.json']) cpSync(`www/${p}`, `${OUT}/${p}`, { recursive: true });
cpSync('docs/privacypolicy.html', `${OUT}/privacypolicy.html`);

const VERSION = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
let page = readFileSync('www/index.html', 'utf8');
page = page.replace(/<link id="gfonts"[^>]*>/, '<link rel="stylesheet" href="fonts.css">');

const installHint = `
<div id="iosInstall" hidden style="position:fixed;left:12px;right:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:40;background:#121512;color:#fff;border:1px solid #AED432;border-radius:18px;padding:14px 14px 14px 16px;box-shadow:0 12px 32px rgba(0,0,0,.35);font:15px/1.4 Montserrat,system-ui,sans-serif;max-width:560px;margin:0 auto">
  <button type="button" id="iosInstallX" aria-label="Close" style="position:absolute;top:6px;right:8px;border:0;background:none;color:#AED432;font-size:22px;cursor:pointer">×</button>
  <b style="display:block;color:#D7E21F;margin-bottom:4px">Install YHM Coach on your iPhone</b>
  Tap <b>Share</b>
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D7E21F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>
  in Safari, then <b>Add to Home Screen</b>.
</div>
<script>
(function(){
  var ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  var standalone=window.navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
  var seen=false; try{ seen=localStorage.getItem("yhm-ios-hint")==="1"; }catch(e){}
  if(ios&&!standalone&&!seen){ var el=document.getElementById("iosInstall"); setTimeout(function(){ el.hidden=false; },1500);
    document.getElementById("iosInstallX").onclick=function(){ el.hidden=true; try{ localStorage.setItem("yhm-ios-hint","1"); }catch(e){} }; }
  if("serviceWorker" in navigator) addEventListener("load",function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); });
})();
</script>`;

const head = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<meta name="theme-color" content="#121512">' +
  '<meta name="description" content="YHM Coach: the free official training app of the Yavatmal Health Marathon 2027.">' +
  '<link rel="manifest" href="manifest.webmanifest">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' +
  '<meta name="apple-mobile-web-app-title" content="YHM Coach">' +
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">' +
  '<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">' +
  '<style>:root{color-scheme:light}' +
  'body{margin:0;font:14px system-ui,-apple-system,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>' +
  '</head><body>';
writeFileSync(`${OUT}/index.html`, head + page + installHint + '</body></html>');

writeFileSync(`${OUT}/manifest.webmanifest`, JSON.stringify({
  name: 'YHM Coach', short_name: 'YHM Coach',
  description: 'Training app of the Yavatmal Health Marathon 2027',
  start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#121512', theme_color: '#121512',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2));

const files = ['./', 'index.html', 'fonts.css', 'manifest.webmanifest', 'privacypolicy.html',
  ...readdirSync(`${OUT}/fonts`).map((f) => `fonts/${f}`), ...readdirSync(`${OUT}/img`).map((f) => `img/${f}`),
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];
writeFileSync(`${OUT}/sw.js`, `// YHM Coach offline cache, version ${VERSION}
const CACHE = 'yhm-${VERSION}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fresh = e.request.mode === 'navigate' || u.pathname.endsWith('updates.json') || u.pathname.endsWith('index.html');
  if (fresh) {   // network first, so updates arrive; cached copy when offline
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
  } else {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
  }
});
`);
console.log('Built', OUT, 'version', VERSION);
