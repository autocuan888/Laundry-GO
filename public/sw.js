// Service worker minimal agar aplikasi bisa dipasang di layar utama. Tidak menyimpan data (cache) apa pun.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
