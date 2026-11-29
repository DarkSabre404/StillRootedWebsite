const CACHE_VERSION = 'asvattha-shell-v1';
const APP_SHELL = [
    '/',
    '/index.html',
    '/offline.html',
    '/manifest.webmanifest',
    '/images/apple-touch-icon.png',
    '/images/favicon.svg',
    '/images/og-image.jpg',
    '/images/pwa-icon-192.png',
    '/images/pwa-icon-512.png',
    '/css/accessibility.css',
    '/css/chatbot.css',
    '/css/components.css',
    '/css/events.css',
    '/css/foundation.css',
    '/css/motion.css',
    '/css/navigation.css',
    '/css/pages.css',
    '/css/refinements.css',
    '/js/admin-content.js',
    '/js/chatbot.js',
    '/js/events.js',
    '/js/firebase-config.js',
    '/js/form-submissions.js',
    '/js/main.js',
    '/js/media-uploads.js'
];
const CACHEABLE_PAGES = new Set([
    '/',
    '/index.html',
    '/about.html',
    '/blog.html',
    '/calendar.html',
    '/contact.html',
    '/gallery.html',
    '/get-involved.html',
    '/model.html',
    '/programs.html',
    '/research.html'
]);

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_VERSION)
            .then(function (cache) { return cache.addAll(APP_SHELL); })
            .then(function () { return self.skipWaiting(); })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys()
            .then(function (keys) {
                return Promise.all(keys
                    .filter(function (key) { return key.indexOf('asvattha-shell-') === 0 && key !== CACHE_VERSION; })
                    .map(function (key) { return caches.delete(key); }));
            })
            .then(function () { return self.clients.claim(); })
    );
});

function isAppAsset(pathname) {
    return pathname.indexOf('/css/') === 0
        || (pathname.indexOf('/js/') === 0 && pathname !== '/js/service-worker.js')
        || pathname.indexOf('/images/') === 0
        || pathname === '/manifest.webmanifest'
        || pathname === '/favicon.ico';
}

async function cacheResponse(cache, request, response) {
    if (response.ok && response.type === 'basic') {
        try {
            await cache.put(request, response.clone());
        } catch (error) {
            console.warn('Asvattha could not cache a response for offline use:', error);
        }
    }
}

async function fetchAndCache(request, cache) {
    const response = await fetch(request);
    await cacheResponse(cache, request, response);
    return response;
}

self.addEventListener('fetch', function (event) {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin || url.pathname.indexOf('/api/') === 0) return;

    if (request.mode === 'navigate') {
        event.respondWith((async function () {
            const cache = await caches.open(CACHE_VERSION);
            try {
                const response = await fetch(request);
                if (response.ok && CACHEABLE_PAGES.has(url.pathname)) {
                    await cacheResponse(cache, request, response);
                }
                return response;
            } catch (error) {
                if (CACHEABLE_PAGES.has(url.pathname)) {
                    const cachedPage = await cache.match(request);
                    if (cachedPage) return cachedPage;
                }
                const offlinePage = await cache.match('/offline.html');
                if (offlinePage) return offlinePage;
                throw error;
            }
        })());
        return;
    }

    if (!isAppAsset(url.pathname)) return;
    event.respondWith((async function () {
        const cache = await caches.open(CACHE_VERSION);
        try {
            return await fetchAndCache(request, cache);
        } catch (error) {
            const cachedAsset = await cache.match(request);
            if (cachedAsset) return cachedAsset;
            throw error;
        }
    })());
});
