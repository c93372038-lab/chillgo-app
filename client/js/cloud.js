(function () {
  const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
  async function req(path, method, body) {
    const r = await fetch(DB + path + '.json', { method: method || 'GET', cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw new Error('Firebase ' + r.status);
    return r.json();
  }
  /* База відкрита для запису, тому все прочитане очищаємо перед вставкою в HTML */
  function clean(v, k) {
    if (typeof v === 'string') {
      if (k === 'photo') return /^([a-z0-9_]+|data:image\/jpeg;base64,[A-Za-z0-9+/=]+)$/.test(v) ? v : 'hero';
      return v.replace(/[<>]/g, '').replace(/"/g, '”').replace(/'/g, '’');
    }
    if (Array.isArray(v)) return v.filter((x) => x != null).map((x) => clean(x));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([a, b]) => [a, clean(b, a)]));
    return v;
  }
  /* /venues = { id: venue }. Порожня база: завантажуємо заклади з data.js */
  async function venues() {
    let data = await req('/venues');
    if (data === null) {
      data = Object.fromEntries(window.SEED_VENUES.map((v) => [v.id, v]));
      await req('/venues', 'PATCH', data);
    }
    return Object.values(clean(data)).filter((v) => v && /^[\w-]+$/.test(v.id)).map((v) => Object.assign(v, { menu: v.menu || [], cats: v.cats || [] }));
  }
  window.Cloud = { req, clean, venues };
})();
