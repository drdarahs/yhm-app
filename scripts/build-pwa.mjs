// Builds the installable web app for iPhone (and any browser) into docs/app/,
// served by GitHub Pages at https://drdarahs.github.io/yhm-app/app/
// - the same page as the Android app (www/index.html), with the bundled offline fonts
// - a web app manifest, iPhone home-screen tags and icons
// - a service worker so it opens offline
// - an install pop-up: Android (Google Play / install), iPhone Safari (Add to Home Screen), other iPhone browsers (open in Safari)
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

const PLAY = 'https://play.google.com/store/apps/details?id=com.yavatmalhealthmarathon.coach';
const shareSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const plusSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="vertical-align:-3px"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
const dotsSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style="vertical-align:-3px"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
// Install pop-up shown when the link is opened: Android (install / Google Play), iPhone Safari (Add to Home Screen),
// iPhone in other browsers or in-app browsers (open in Safari). Hidden once installed; "Later" hides it for 2 days.
const installHint = `
<style>
#yhmInst{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,12,10,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);font:15px/1.45 Montserrat,system-ui,sans-serif;animation:yiF .25s ease}
#yhmInst[hidden]{display:none!important}
#yhmInst .sh{width:100%;max-width:480px;max-height:92vh;overflow:auto;background:#121512;color:#fff;border-radius:24px 24px 0 0;padding:0 0 calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 40px rgba(0,0,0,.4);animation:yiU .32s cubic-bezier(.2,.9,.3,1)}
@media(min-width:560px){#yhmInst{align-items:center}#yhmInst .sh{border-radius:24px;padding-bottom:18px}}
#yhmInst .top{background:#fff;border-radius:24px 24px 0 0;padding:16px 18px 12px;display:flex;flex-direction:column;align-items:center;gap:8px;position:relative}
#yhmInst .top img.y{width:min(78%,300px);height:auto}
#yhmInst .pw{display:flex;align-items:center;gap:8px;font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#5a6357}
#yhmInst .pw img{height:30px;width:auto}
#yhmInst .x{position:absolute;top:8px;right:10px;width:34px;height:34px;border:0;border-radius:50%;background:#eef1ea;color:#121512;font-size:20px;line-height:1;cursor:pointer}
#yhmInst .bd{padding:16px 20px 4px}
#yhmInst h2{margin:0 0 4px;font-size:20px;font-weight:800;color:#D7E21F}
#yhmInst p{margin:0 0 12px;color:#d9ddd5}
#yhmInst ol{margin:0 0 14px;padding:0;list-style:none;counter-reset:s}
#yhmInst li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;padding:10px 12px;margin-bottom:8px;background:#1d221c;border:1px solid #2c332b;border-radius:14px}
#yhmInst li:before{content:counter(s);flex:none;width:26px;height:26px;border-radius:50%;background:#AED432;color:#121512;font-weight:800;display:grid;place-items:center;font-size:14px}
#yhmInst li b{color:#fff}
#yhmInst .ic{display:inline-flex;align-items:center;justify-content:center;background:#2c332b;border-radius:8px;padding:2px 6px;color:#AED432;margin:0 2px}
#yhmInst .btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;border:0;border-radius:14px;padding:14px 16px;margin-bottom:10px;font:700 16px Montserrat,system-ui,sans-serif;cursor:pointer;text-decoration:none}
#yhmInst .pri{background:linear-gradient(90deg,#D7E21F,#7DC243);color:#121512}
#yhmInst .sec{background:#fff;color:#121512}
#yhmInst .gho{background:transparent;color:#AED432;border:1px solid #3a4338}
#yhmInst .note{font-size:12.5px;color:#a9b0a5;margin:2px 0 10px}
#yhmInst .arrow{position:fixed;left:50%;bottom:calc(6px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);color:#D7E21F;font-size:30px;animation:yiB 1s ease-in-out infinite;pointer-events:none}
#yhmInst .lnk{display:block;width:100%;border:0;background:none;color:#a9b0a5;font:600 14px Montserrat,system-ui,sans-serif;padding:10px;cursor:pointer;text-decoration:underline}
#yhmInst .or{display:flex;align-items:center;gap:10px;color:#7d857a;font-size:12px;margin:4px 0 10px}#yhmInst .or:before,#yhmInst .or:after{content:"";flex:1;height:1px;background:#2c332b}
#yhmInst .stp{background:#171b16;border:1px solid #AED432;border-radius:16px;padding:12px 12px 4px;margin:0 0 12px;animation:yiU .25s ease}
#yhmInst .bd:has(.arrow) .lnk{margin-bottom:30px}
#yhmInst .ben{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:6px}#yhmInst .ben li{all:unset;display:flex;gap:10px;align-items:center;color:#e8ebe4;font-size:14px}#yhmInst .ben li:before{content:"✓";flex:none;width:22px;height:22px;border-radius:50%;background:#2c332b;color:#D7E21F;display:grid;place-items:center;font-weight:800;font-size:12px}
#yhmInst .bell{font-size:40px;line-height:1;margin:0 0 6px}
#yhmInst .sh2{display:block;color:#D7E21F;margin:0 0 8px;font-size:14px}
#yhmInst .arrow.r{left:auto;right:18px;transform:none;animation:yiR 1s ease-in-out infinite}@keyframes yiR{50%{transform:translateY(6px)}}
@keyframes yiF{from{opacity:0}}@keyframes yiU{from{transform:translateY(40px);opacity:0}}@keyframes yiB{50%{transform:translate(-50%,6px)}}
</style>
<div id="yhmInst" hidden role="dialog" aria-modal="true" aria-labelledby="yhmInstT"><div class="sh">
  <div class="top"><button type="button" class="x" data-i="later" aria-label="Close">×</button>
    <img class="y" src="img/yhm-logo.webp" alt="Yavatmal Health Marathon 2027" width="1200" height="298">
    <div class="pw">Powered by <img src="img/avaada.webp" alt="Avaada Group" width="600" height="207"></div></div>
  <div class="bd" id="yhmInstB"></div>
</div></div>
<script>
(function(){
  var ua=navigator.userAgent||"", PLAY="${PLAY}", URL0=location.href.split("#")[0];
  var iOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  var android=/Android/i.test(ua);
  var inApp=/FBAN|FBAV|FB_IAB|Instagram|Line\\/|Snapchat|Twitter|LinkedInApp|GSA\\/|WhatsApp/i.test(ua)||(android&&/; wv\\)/.test(ua));
  var iosOther=iOS&&/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|DuckDuckGo/i.test(ua);
  var standalone=navigator.standalone||matchMedia("(display-mode: standalone)").matches;
  var box=document.getElementById("yhmInst"), body=document.getElementById("yhmInstB"), deferred=null;
  function get(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  var SHARE='${shareSvg}', PLUS='${plusSvg}', DOTS='${dotsSvg}';
  var safariV=+((ua.match(/Version\\/(\\d+)/)||[])[1]||0), newSafari=safariV>=26;
  var playBtn='<a class="btn sec" href="'+PLAY+'" target="_blank" rel="noopener">▶ Install from Play Store</a>';
  var later='<button type="button" class="lnk" data-i="later">Maybe later</button>';
  var mode="";
  function steps(){
    if(iOS&&inApp) return '<ol><li><span>Tap <b>Open in Safari</b> below (or copy the link and paste it in Safari).</span></li><li><span>In Safari tap <span class="ic">'+SHARE+'</span> <b>Share</b>, then <b>Add to Home Screen</b>.</span></li></ol>'+
      '<a class="btn sec" href="x-safari-'+URL0+'">Open in Safari</a><button type="button" class="btn gho" data-i="copy">Copy link</button>';
    if(iOS&&iosOther) return '<ol><li><span>Tap the <span class="ic">'+SHARE+'</span> <b>Share</b> button next to the address bar.</span></li><li><span>Tap <span class="ic">'+PLUS+'</span> <b>Add to Home Screen</b>, then <b>Add</b>.</span></li></ol>';
    if(iOS) return '<ol><li><span>'+(newSafari?'Tap <span class="ic">···</span> at the bottom right, then <span class="ic">'+SHARE+'</span> <b>Share</b>.':'Tap the <span class="ic">'+SHARE+'</span> <b>Share</b> button at the bottom of Safari.')+'</span></li>'+
      '<li><span>Scroll down, tap <span class="ic">'+PLUS+'</span> <b>Add to Home Screen</b>.</span></li><li><span>Tap <b>Add</b>. YHM Coach is now on your home screen.</span></li></ol>'+
      '<div class="arrow'+(newSafari?' r':'')+'" aria-hidden="true">⬇</div>';
    if(android&&inApp) return '<ol><li><span>This page is open inside another app. Tap <b>Open in Chrome</b>, then tap <b>Install Now</b> again.</span></li></ol>'+
      '<a class="btn sec" href="intent://'+URL0.replace(/^https?:\\/\\//,"")+'#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome</a>';
    return '<ol><li><span>Tap the <span class="ic">'+DOTS+'</span> menu at the top right of Chrome.</span></li><li><span>Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</span></li></ol>';
  }
  function render(){
    var h, phone=iOS||android;
    if(mode==="notify") h='<div class="bell" aria-hidden="true">🔔</div><h2 id="yhmInstT">Turn on push notifications</h2><p>Get your plan on your lock screen, even when the app is closed.</p>'+
      '<ul class="ben"><li>Today\\'s workout every morning</li><li>Tomorrow\\'s plan every evening</li><li>Water reminders through the day</li><li>Sleep reminder at night</li></ul>'+
      '<button type="button" class="btn pri" data-i="notifyOn">🔔 Turn on notifications</button><button type="button" class="lnk" data-i="notlater">Not now</button>';
    else if(mode==="notified") h='<div class="bell" aria-hidden="true">✅</div><h2 id="yhmInstT">Notifications are on</h2><p>A test notification is on its way. To change the times, tap your initials at the top, then <b>Reminders</b>.</p><button type="button" class="btn pri" data-i="close">Done</button>';
    else if(mode==="notifyNo") h='<h2 id="yhmInstT">Notifications are blocked</h2><p>Allow notifications for YHM Coach in your phone settings'+(iOS?' (Settings → Notifications → YHM Coach)':' (tap the lock icon or ⋮ → Site settings → Notifications)')+', then open the app again.</p><button type="button" class="btn pri" data-i="close">OK</button>';
    else if(mode==="done") h='<h2 id="yhmInstT">Installed ✓</h2><p>Open <b>YHM Coach</b> from your home screen.</p><button type="button" class="btn pri" data-i="close">Done</button>';
    else{
      var N=window.yhmNotify, canN=N&&N.push&&N.need();
      h='<h2 id="yhmInstT">Install the app for a better experience</h2>'+
        '<ul class="ben"><li>Opens full screen, works offline</li><li>Push notifications: workout, water &amp; sleep reminders</li><li>YHM 2027 race news and updates</li></ul>'+
        (phone?'<button type="button" class="btn pri" data-i="now">'+PLUS+' Install Now</button>':'<p>Open <b>drdarahs.github.io/yhm-app/app</b> on your phone to install.</p>'+(deferred?'<button type="button" class="btn pri" data-i="now">Install Now</button>':""))+
        (mode==="steps"?'<div class="stp"><b class="sh2">'+(iOS?"Two quick taps on iPhone:":"Install in two taps:")+'</b>'+steps()+'</div>':"")+
        (canN&&!iOS?'<button type="button" class="btn gho" data-i="notify">🔔 Turn on notifications</button>':"")+
        (iOS&&!inApp?'<p class="note">On iPhone, notifications work after you add YHM Coach to your Home Screen.</p>':"")+
        (iOS?"":'<div class="or"><span>or</span></div>'+playBtn+'<p class="note">The Play Store app also syncs Garmin and Health Connect.</p>')+later;
    }
    body.innerHTML=h;
  }
  function show(force){
    if(standalone&&!force) return;
    mode=""; render(); box.hidden=false;
  }
  function hide(){ box.hidden=true; set("yhm-inst-later",String(Date.now())); }
  box.addEventListener("click",function(e){
    if(e.target===box) return hide();
    var b=e.target.closest("[data-i]"); if(!b) return;
    var a=b.getAttribute("data-i");
    if(a==="later") hide();
    else if(a==="copy"){ (navigator.clipboard?navigator.clipboard.writeText(URL0):Promise.reject()).then(function(){b.textContent="Link copied ✓"},function(){prompt("Copy this link:",URL0)}); }
    else if(a==="close") box.hidden=true;
    else if(a==="notify"){ mode="notify"; render(); }
    else if(a==="notlater"){ box.hidden=true; set("yhm-notify-later",String(Date.now())); }
    else if(a==="notifyOn"&&window.yhmNotify){ b.disabled=true; b.textContent="Turning on…";
      Promise.resolve(window.yhmNotify.on()).then(function(){ mode=window.yhmNotify.need()?(window.Notification&&Notification.permission==="denied"?"notifyNo":"notify"):"notified"; render(); },function(){ mode="notifyNo"; render(); }); }
    else if(a==="now"){
      if(deferred&&!inApp){ var d=deferred; deferred=null; d.prompt(); d.userChoice.then(function(r){ if(r&&r.outcome==="accepted"){ set("yhm-installed","1"); mode="done"; render(); } else { mode="steps"; render(); } }); }
      else { mode="steps"; render(); var st=body.querySelector(".stp"); if(st&&st.scrollIntoView) st.scrollIntoView({behavior:"smooth",block:"nearest"}); }
    }
  });
  addEventListener("keydown",function(e){ if(e.key==="Escape"&&!box.hidden) hide(); });
  addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); deferred=e; if(!box.hidden&&!mode) render(); });
  addEventListener("appinstalled",function(){ set("yhm-installed","1"); if(!box.hidden){ mode="done"; render(); } });
  window.yhmShowInstall=show;
  function showNotify(){ var N=window.yhmNotify; if(!N||!N.push||!N.need()) return false; mode="notify"; render(); box.hidden=false; return true; }
  window.yhmShowNotify=showNotify;
  // In the installed app (or Android browser after the install pop-up), ask once for notifications.
  var nl=+get("yhm-notify-later")||0;
  if(standalone&&Date.now()-nl>2*864e5) setTimeout(showNotify,1200);
  var last=+get("yhm-inst-later")||0;
  if(!standalone&&(iOS||android)&&!get("yhm-installed")&&Date.now()-last>2*864e5&&!/[?&]noinstall/.test(location.search)) setTimeout(function(){show()},900);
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
// Push notifications (reminders sent by the YHM push service)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'YHM Coach', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'YHM Coach', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: d.tag || undefined, renotify: !!d.tag,
    data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
`);
console.log('Built', OUT, 'version', VERSION);
