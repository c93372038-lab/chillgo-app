/* Живий статус замовлення для client_pwa */
(function () {
  const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
  function text(o) {
    if (o.status === 'cancelled') return 'Замовлення скасовано';
    if (o.status === 'delivered') return 'Замовлення доставлено. Смачного!';
    if (o.courierStage === 'arrived_at_client') return 'Кур’єр уже біля вас';
    if (o.courierStage === 'picked_up') return 'Кур’єр везе замовлення';
    if (o.kitchenReady) return 'Заклад приготував замовлення';
    if (o.status === 'cooking') return o.courierStage === 'arrived_at_venue' ? 'Готується, кур’єр уже в закладі' : 'Заклад готує замовлення';
    if (o.status === 'paid_new') return 'Оплату отримано, чекаємо на заклад';
    return 'Очікуємо підтвердження оплати';
  }
  /* key: ключ у /orders; onChange(text, order, changed). Повертає функцію зупинки.
     Дані order не очищені: не вставляйте їх у HTML напряму. */
  function watch(key, onChange) {
    const path = DB + '/orders/' + encodeURIComponent(key) + '.json';
    const source = new EventSource(path);
    let last = null;
    async function load() {
      try {
        const o = await (await fetch(path, { cache: 'no-store' })).json();
        if (!o || source.readyState === 2) return;
        const now = text(o), changed = last !== null && now !== last;
        last = now;
        onChange(now, o, changed);
        if (changed && window.Notification && Notification.permission === 'granted') {
          const reg = await navigator.serviceWorker?.getRegistration();
          if (reg) reg.showNotification('ChillGo', { body: now }); else new Notification('ChillGo', { body: now });
        }
      } catch (e) { console.warn('Статус не оновився', e); }
    }
    source.addEventListener('put', load);
    source.addEventListener('patch', load);
    return () => source.close();
  }
  window.ChillGoOrder = { watch, text };
})();
