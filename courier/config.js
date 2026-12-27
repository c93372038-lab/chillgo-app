/* Фон карти: швидкий Esri World Street Map + OpenStreetMap fallback, із плавним підключенням OpenFreeMap */
let glLoading;
function addBasemap(map) {
  map.setMaxZoom(19);
  const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: '© Esri, OpenStreetMap'
  });
  let fallbackAdded = false;
  esri.on('tileerror', () => {
    if (fallbackAdded) return;
    fallbackAdded = true;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(map);
  });
  esri.addTo(map);

  /* Спроба підвантажити векторний OpenFreeMap поверх растру; якщо не завантажиться — лишається чіткий Esri/OSM */
  const add = (tag, attrs) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), attrs, { onload: ok, onerror: no })));
  const cdn = 'https://cdn.jsdelivr.net/npm/';
  glLoading = glLoading || (async () => {
    add('link', { rel: 'stylesheet', href: cdn + 'maplibre-gl@4.7.1/dist/maplibre-gl.css' }).catch(() => {});
    await add('script', { src: cdn + 'maplibre-gl@4.7.1/dist/maplibre-gl.js' });
    await add('script', { src: cdn + '@maplibre/maplibre-gl-leaflet@0.1.3/leaflet-maplibre-gl.js' });
  })();
  glLoading.then(() => {
    if (map.getContainer().isConnected && window.L && L.maplibreGL) {
      L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty' }).addTo(map);
    }
  }).catch(() => { glLoading = null; });
}
