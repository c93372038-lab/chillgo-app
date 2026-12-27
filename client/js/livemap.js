/* Вулична карта (MapLibre GL): миттєвий старт на чітких тайлах Esri/OSM + оновлення на векторний OpenFreeMap (uk).
   Екземпляри зберігаються у E.MapCache.items, щоб UI.render() не руйнував WebGL-канвас. */
(function () {
  'use strict';
  var E = window.Eco;
  var offline = E.MapCache.attach.bind(E.MapCache);
  var vectorStyle = null;
  var liveInstances = [];

  function rasterStyle(tiles, attr) {
    return {
      version: 8,
      sources: {
        base: {
          type: 'raster',
          tiles: tiles,
          tileSize: 256,
          maxzoom: 19,
          attribution: attr
        }
      },
      layers: [{ id: 'base', type: 'raster', source: 'base' }]
    };
  }

  var ESRI_STYLE = rasterStyle(
    ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
    '© Esri, OpenStreetMap'
  );
  var OSM_STYLE = rasterStyle(
    ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    '© OpenStreetMap'
  );

  function ll(p) { return [p.lng != null ? p.lng : p[1], p.lat != null ? p.lat : p[0]]; }

  function Live() {
    var self = this;
    this._isLive = true;
    this.el = document.createElement('div');
    this.el.className = 'livemap';
    this.lat = E.CENTER.lat;
    this.lng = E.CENTER.lng;
    this.zoom = 14;
    this.marks = {};
    this.cfg = { polygon: null, routes: [] };
    this._pendingFit = null;
    this._usedFallback = false;

    var initialStyle = vectorStyle ? JSON.parse(vectorStyle) : ESRI_STYLE;
    this.map = new maplibregl.Map({
      container: this.el,
      style: initialStyle,
      center: [this.lng, this.lat],
      zoom: 13,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: { compact: true }
    });
    this.map.touchZoomRotate.disableRotation();

    this.map.on('move', function () {
      var c = self.map.getCenter();
      self.lat = c.lat;
      self.lng = c.lng;
      self.zoom = self.map.getZoom() + 1;
    });
    this.map.on('click', function (e) {
      if (self.cfg.onClick) self.cfg.onClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });
    this.map.on('load', function () {
      self.ready = true;
      self.layers();
      self._flushFit();
    });
    this.map.on('style.load', function () {
      self.ready = true;
      self.layers();
    });
    this.map.on('error', function () {
      if (!self._usedFallback && !vectorStyle) {
        self._usedFallback = true;
        try { self.map.setStyle(OSM_STYLE); } catch (e) {}
      }
    });

    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(function () {
        if (self.el.offsetWidth > 0 && self.el.offsetHeight > 0) {
          self.map.resize();
          if (self._pendingFit) self._flushFit();
        }
      });
      this._ro.observe(this.el);
    }

    liveInstances.push(this);
  }

  Object.defineProperty(Live.prototype, 'w', {
    get: function () { return this.el.offsetWidth || 0; }
  });

  Live.prototype.project = function (pt) {
    var p = this.map.project(ll(pt));
    return { x: p.x, y: p.y };
  };

  Live.prototype.layers = function () {
    if (!this.ready || !this.map.isStyleLoaded()) return;
    var m = this.map, z = this.cfg.polygon;
    var f = (this.cfg.routes || []).filter(function (r) { return r && r.points && r.points.length > 1; }).map(function (r) {
      return {
        type: 'Feature',
        properties: { k: r.dash ? 'dash' : 'route', color: r.color || '#00A86B', width: r.width || 5 },
        geometry: { type: 'LineString', coordinates: r.points.map(ll) }
      };
    });
    if (z && z.length > 2) {
      f.push({
        type: 'Feature',
        properties: { k: 'zone' },
        geometry: { type: 'Polygon', coordinates: [z.concat([z[0]]).map(ll)] }
      });
    }
    var data = { type: 'FeatureCollection', features: f };
    if (m.getSource('app')) {
      m.getSource('app').setData(data);
      return;
    }
    m.addSource('app', { type: 'geojson', data: data });
    m.addLayer({
      id: 'zone-fill', type: 'fill', source: 'app',
      filter: ['==', ['get', 'k'], 'zone'],
      paint: { 'fill-color': '#00A86B', 'fill-opacity': 0.06 }
    });
    m.addLayer({
      id: 'zone', type: 'line', source: 'app',
      filter: ['==', ['get', 'k'], 'zone'],
      paint: { 'line-color': '#00A86B', 'line-width': 2.5, 'line-dasharray': [4, 2] }
    });
    m.addLayer({
      id: 'route-casing', type: 'line', source: 'app',
      filter: ['==', ['get', 'k'], 'route'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': 0.85 }
    });
    m.addLayer({
      id: 'route', type: 'line', source: 'app',
      filter: ['==', ['get', 'k'], 'route'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#00A86B', 'line-width': 5 }
    });
    m.addLayer({
      id: 'route-dash', type: 'line', source: 'app',
      filter: ['==', ['get', 'k'], 'dash'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#2F313F', 'line-width': 3.5, 'line-dasharray': [2, 2] }
    });
  };

  Live.prototype.set = function (cfg) {
    var self = this;
    ['polygon', 'routes', 'onClick'].forEach(function (k) { if (k in cfg) self.cfg[k] = cfg[k]; });
    if ('markers' in cfg) {
      Object.keys(this.marks).forEach(function (id) { self.marks[id].remove(); });
      this.marks = {};
      (cfg.markers || []).forEach(function (d) {
        if (d.lat == null || d.lng == null) return;
        var w = document.createElement('div');
        w.className = 'live-pin-wrap';
        w.innerHTML = d.html;
        w.style.zIndex = d.z || 1;
        self.marks[d.id] = new maplibregl.Marker({ element: w, anchor: 'center' })
          .setLngLat(ll(d))
          .addTo(self.map);
      });
    }
    this.layers();
  };

  Live.prototype._flushFit = function () {
    if (!this._pendingFit) return;
    if (!this.el.offsetWidth || !this.el.offsetHeight) return;
    var req = this._pendingFit;
    this._pendingFit = null;
    var b = new maplibregl.LngLatBounds();
    req.pts.forEach(function (p) { b.extend(ll(p)); });
    this.map.resize();
    try {
      this.map.fitBounds(b, { padding: req.pad, maxZoom: 16, duration: 0 });
    } catch (e) {}
  };

  Live.prototype.fit = function (pts, pad) {
    if (!pts || !pts.length) return;
    var valid = pts.filter(function (p) { return p && p.lat != null && p.lng != null; });
    if (!valid.length) return;
    this._pendingFit = { pts: valid, pad: pad == null ? 48 : pad };
    if (this.el.offsetWidth > 0 && this.el.offsetHeight > 0) {
      this._flushFit();
    } else {
      var self = this;
      requestAnimationFrame(function () { self._flushFit(); });
    }
  };

  Live.prototype.moveMarker = function (id, lat, lng) {
    if (this.marks[id]) this.marks[id].setLngLat([lng, lat]);
  };

  Live.prototype.redraw = function () {
    this.map.jumpTo({ center: [this.lng, this.lat], zoom: Math.max(10, this.zoom - 1) });
  };

  Live.prototype.resize = function () {
    var self = this;
    try { this.map.resize(); } catch (e) {}
    requestAnimationFrame(function () {
      try { self.map.resize(); } catch (e) {}
      if (self._pendingFit) self._flushFit();
    });
  };

  Live.prototype.zoomBy = function () {};

  E.MapCache.attach = function (key, slot) {
    if (!window.maplibregl) return offline(key, slot);
    var m = E.MapCache.items[key];
    if (!m || !m._isLive) {
      try {
        m = new Live();
        E.MapCache.items[key] = m;
      } catch (e) {
        return offline(key, slot);
      }
    }
    if (slot && m.el.parentNode !== slot) {
      slot.innerHTML = '';
      slot.appendChild(m.el);
    }
    m.resize();
    setTimeout(function () { m.resize(); }, 160);
    return m;
  };

  /* Фоново підвантажуємо векторний OpenFreeMap із українськими підписами */
  fetch('https://tiles.openfreemap.org/styles/liberty')
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (s) {
      (s.layers || []).forEach(function (l) {
        if (l.layout && l.layout['text-field'] && /name/.test(JSON.stringify(l.layout['text-field']))) {
          l.layout['text-field'] = ['coalesce', ['get', 'name:uk'], ['get', 'name']];
        }
      });
      vectorStyle = JSON.stringify(s);
      liveInstances.forEach(function (inst) {
        try {
          inst.ready = false;
          inst.map.setStyle(JSON.parse(vectorStyle));
        } catch (e) {}
      });
    })
    .catch(function () {});
})();
