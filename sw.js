// Trackee service worker: keeps the app shell available offline.
// Live data (routes, search, traffic, map tiles) is never cached, so it is never stale.
var VERSION = 'trackee-v1';
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-180.png', 'icons/favicon-48.png'];
var LIVE = /nominatim\.openstreetmap\.org|router\.project-osrm\.org|tomtom\.com|basemaps\.cartocdn\.com|tile\.openstreetmap\.org/;

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(VERSION).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== VERSION; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

function put(req, res){
  if (res && (res.ok || res.type === 'opaque')) { var copy = res.clone(); caches.open(VERSION).then(function(c){ c.put(req, copy); }); }
  return res;
}
// network first, fall back to the saved copy (used for the page itself, so updates arrive quickly)
function networkFirst(req){
  return fetch(req).then(function(res){ return put(req, res); })
    .catch(function(){ return caches.match(req).then(function(m){ return m || caches.match('index.html'); }); });
}
// saved copy first, refresh in the background (libraries, scanner files)
function staleWhileRevalidate(req){
  return caches.match(req).then(function(m){
    var net = fetch(req).then(function(res){ return put(req, res); }).catch(function(){ return m; });
    return m || net;
  });
}

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET' || LIVE.test(req.url)) return;     // let the browser handle it directly
  var url = new URL(req.url);
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req)); return; }
  if (url.origin === location.origin || /unpkg\.com/.test(url.host)) e.respondWith(staleWhileRevalidate(req));
});
