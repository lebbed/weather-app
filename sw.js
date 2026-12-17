const CACHE_NAME = 'weather-app-v1';
const STATIC_ASSETS = [
    './weather.html',
    './sw.js'
];

// Установка — кэшируем основные файлы
self.addEventListener('install', (event) => {
    console.log('[SW] Установка');
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[SW] Кэширование статики');
            return cache.addAll(STATIC_ASSETS);
        }).catch(err => console.log('[SW] Ошибка кэширования:', err))
    );
    self.skipWaiting();
});

// Активация — удаляем старые кэши
self.addEventListener('activate', (event) => {
    console.log('[SW] Активация');
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

// Перехват запросов
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    
    // Статические файлы — сначала кэш, потом сеть
    if (STATIC_ASSETS.some(asset => url.pathname.endsWith(asset.replace('./', '')))) {
        event.respondWith(
            caches.match(event.request).then((response) => {
                return response || fetch(event.request);
            })
        );
        return;
    }
    
    // API запросы — сначала сеть, потом кэш (свежие данные)
    if (url.hostname.includes('open-meteo.com') || url.hostname.includes('unsplash.com')) {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    // Кэшируем успешные ответы
                    if (response && response.status === 200) {
                        const responseClone = response.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(event.request, responseClone);
                        });
                    }
                    return response;
                })
                .catch(() => {
                    // Если сети нет — берём из кэша
                    return caches.match(event.request);
                })
        );
        return;
    }
    
    // Всё остальное — обычная загрузка
    event.respondWith(fetch(event.request));
});