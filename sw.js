// 圏外でも動くようにアプリのファイルを保存する。data.js などを直したら CACHE の番号を上げる
const CACHE = "lab-v9";
const FILES = ["./", "./index.html", "./style.css", "./data.js", "./app.js", "./haunt.js", "./haunt.css", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./img/opening.jpg",
  "./fonts/noto-400.woff", "./fonts/noto-700.woff", "./fonts/noto-900.woff"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

// 部屋の写真は data.js の photo から拾う（写真を足すたびにこの一覧を直さなくてよい）
self.window = self;
let PHOTOS = [];
try { importScripts("./data.js"); PHOTOS = Object.values(self.LAB.ROOMS).flatMap(r => [].concat(r.photo || [])).map(p => "./" + p); } catch {}

self.addEventListener("install", e => {
  // 写真が1枚欠けても、アプリ本体の保存は止めない
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES).then(() => Promise.all(PHOTOS.map(p => c.add(p).catch(() => {}))))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const isFont = FONT_HOSTS.includes(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, {ignoreSearch: !isFont});
    // フォントは一度取れたら保存したものを使う。アプリのファイルは保存した方をすぐ返し、裏で新しい版を取りにいく
    if (hit && isFont) return hit;
    const net = fetch(e.request).then(res => {
      if (res.ok || res.type === "opaque") cache.put(e.request, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
