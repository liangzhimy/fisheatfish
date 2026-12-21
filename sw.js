const CACHE_NAME = 'abyssal-mutation-pwa-v3';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './styles/main.css',
  './manifest.webmanifest',
  './src/main.js',
  './src/config/balance.js',
  './src/config/biomes.js',
  './src/config/species.js',
  './src/config/evolutions.js',
  './src/config/events.js',
  './src/core/save.js',
  './src/core/state.js',
  './src/core/camera.js',
  './src/core/input.js',
  './src/audio/sound.js',
  './src/systems/world.js',
  './src/systems/movement.js',
  './src/systems/combat.js',
  './src/systems/ai.js',
  './src/systems/evolution.js',
  './src/systems/abilities.js',
  './src/systems/boss.js',
  './src/systems/events.js',
  './src/systems/oceanElements.js',
  './src/systems/effects.js',
  './src/render/sprites.js',
  './src/render/backdrop.js',
  './src/render/playerRenderer.js',
  './src/render/creatureRenderer.js',
  './src/render/bossRenderer.js',
  './src/render/worldRenderer.js',
  './src/ui/hud.js',
  './src/ui/evoModal.js',
  './src/ui/codexModal.js',
  './src/ui/metaModal.js',
  './src/ui/debugPanel.js',
  './assets/world_sheet.webp',
  './assets/hero_boss.webp',
  './assets/extra_creatures.webp',
  './assets/gene_creatures.webp',
  './assets/deep_fish_1.webp',
  './assets/deep_fish_2.webp',
  './assets/deep_fish_3.webp',
  './assets/elite_genes.webp',
  './assets/hero_mutations.webp',
  './assets/zone_bosses.webp',
  './assets/bg_shallows.webp',
  './assets/bg_kelp.webp',
  './assets/bg_ruins.webp',
  './assets/bg_shipwreck.webp',
  './assets/bg_abyss.webp',
  './assets/title_logo_abyss.webp',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((res) => res || caches.match('./index.html')))
  );
});
