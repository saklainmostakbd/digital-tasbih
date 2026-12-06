// ⚠️ index.html আপডেট করলে এই VERSION সংখ্যাটা বাড়িয়ে দিন (যেমন v4 -> v5)।
// তখনই ব্যবহারকারীর স্ক্রিনে "নতুন আপডেট এসেছে" বার্তা দেখাবে।
const VERSION = 'v11';
const CACHE = 'tasbih-pro-' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  // skipWaiting ইচ্ছা করেই নেই: ব্যবহারকারী "রিফ্রেশ করুন" চাপলে তবেই নতুন সংস্করণ চালু হবে
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('tasbih-pro-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // পেজ: আগে নেটওয়ার্ক (যাতে নতুন সংস্করণ আসে), অফলাইনে ক্যাশ
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // আইকন, ম্যানিফেস্ট ও ফন্ট: ক্যাশ থেকে দ্রুত, পেছনে আপডেট
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (sameOrigin || isFont) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
