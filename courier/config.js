/* Оптимізована плавна карта Bolt Courier: чіткі Retina-тайли Esri World Street Map + авторезерв OSM (60fps, без лагів WebGL) */
function addBasemap(map) {
  map.setMaxZoom(19);
  map.setMinZoom(11);
  const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    detectRetina: true,
    keepBuffer: 4,
    updateWhenIdle: false,
    attribution: '© Esri · OpenStreetMap'
  });
  let fallback = false;
  esri.on('tileerror', () => {
    if (fallback) return;
    fallback = true;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      detectRetina: true,
      keepBuffer: 4,
      attribution: '© OpenStreetMap'
    }).addTo(map);
  });
  esri.addTo(map);
}
