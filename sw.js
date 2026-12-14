// sw.js
const CACHE_NAME = 'smart-cnx-v2';
const ASSETS_ESSENCIAIS = [
    '/',
    '/index.html',
    '/admin/index.html',
    '/app/index.html',
    '/manifest.json',
    '/assets/imagens/Logo.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) =>
            Promise.allSettled(
                ASSETS_ESSENCIAIS.map((url) =>
                    cache.add(new Request(url, { cache: 'no-cache' }))
                )
            )
        )
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        Promise.all([
            caches.keys().then((keys) =>
                Promise.all(
                    keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
                )
            ),
            self.clients.claim()
        ])
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;

    // Ignora chamadas que não sejam GET e qualquer requisição externa (Supabase, CDNs, etc.)
    if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) {
        return;
    }

    // Evita erro do Chrome ao clonar Request com mode === 'navigate'
    const networkReq = req.mode === 'navigate'
        ? new Request(req.url, { cache: 'no-cache' })
        : new Request(req, { cache: 'no-cache' });

    // Network-First com revalidação forçada: busca na rede e usa o cache apenas offline
    event.respondWith(
        fetch(networkReq)
            .then((res) => {
                if (res && res.ok && res.type === 'basic') {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                }
                return res;
            })
            .catch(async () => {
                const cachedExact = await caches.match(req);
                if (cachedExact) return cachedExact;
                return caches.match(req, { ignoreSearch: true });
            })
    );
});