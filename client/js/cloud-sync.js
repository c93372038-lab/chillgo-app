(function () {
  const Store = window.Eco.Store, C = window.Cloud;
  let venuesBusy = false, ordersBusy = false, ordersAgain = false, last = 0;

  async function syncVenues() {
    if (venuesBusy) return;
    venuesBusy = true; last = Date.now();
    try {
      const list = await C.venues();
      Store.update((s) => {
        // видалені заклади лишаємо прихованими, бо на них посилаються старі замовлення
        const gone = s.venues.filter((v) => !list.some((n) => n.id === v.id)).map((v) => Object.assign({}, v, { status: 'deleted', menu: [] }));
        const next = list.concat(gone).sort((a, b) => a.id.localeCompare(b.id));
        if (JSON.stringify(next) === JSON.stringify(s.venues)) return false;
        s.venues = next;
      });
    } catch (e) { console.warn(e); } finally { venuesBusy = false; }
  }

  const edit = (id, fn) => Store.update((s) => { const o = s.orders.find((x) => x.id === id); if (!o || fn(o) === false) return false; });

  /* Статуси з Firebase → статуси, які розуміє клієнтський додаток */
  function localStatus(r) {
    if (!r || !r.status) return null;
    if (r.status === 'paid_new') return 'new';
    if (r.status === 'cooking' || r.status === 'ready_for_pickup') {
      if (r.courierStage === 'picked_up') return 'delivering';
      if (r.courierStage === 'arrived_at_client') return 'near';
      if (r.status === 'ready_for_pickup' || r.kitchenReady) return 'ready';
      return 'cooking';
    }
    if (['delivered', 'rejected', 'cancelled'].includes(r.status)) return r.status;
    return null;
  }

  function courierFields(x, r) {
    const spot = r.courierLocation, old = x.courierLocation;
    /* останнє повідомлення кур’єра: для червоної крапки, звуку та сповіщення */
    const msg = Object.values(r.chat || {}).filter((m) => m && m.from === 'courier' && typeof m.text === 'string').sort((a, b) => a.at - b.at).pop();
    return C.clean({
      courierMsgAt: msg ? msg.at : 0,
      courierMsgText: msg ? msg.text.slice(0, 200) : '',
      courierId: r.courierId || null,
      courierName: r.courierName || '',
      courierPhone: r.courierPhone || '',
      courierTransport: r.courierTransport || '',
      courierStage: r.courierStage || '',
      paid: !!r.paidAt,
      paidAt: r.paidAt || 0,
      kitchenReady: !!r.kitchenReady,
      /* якщо кур’єр стоїть на місці, не перемальовуємо екран лише через новий updatedAt */
      courierLocation: !spot ? null : old && old.lat === spot.lat && old.lng === spot.lng ? old : spot
    });
  }

  async function syncOrders() {
    if (ordersBusy) { ordersAgain = true; return; }
    ordersBusy = true;
    try {
      const state = Store.get();
      const venuesById = Object.fromEntries((state.venues || []).map((v) => [v.id, v]));
      for (const o of state.orders.filter((x) => x.send && !x.done)) {
        try {
          if (!o.cloudKey) {
            const v = venuesById[o.venueId] || {};
            const initStatus = o.status === 'cancelled'
              ? 'cancelled'
              : (o.payment === 'transfer' ? 'awaiting_payment' : 'new');
            const body = Object.assign({}, o, {
              status: initStatus,
              claimed: o.status === 'pay_check',
              venueAddress: v.address || '',
              customerAddress: (o.customer && o.customer.address) || ''
            });
            body.items = (o.items || []).map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty }));
            const res = await C.req('/orders', 'POST', body);
            edit(o.id, (x) => { x.cloudKey = res.name; if (o.status === 'cancelled') x.done = true; });
            continue;
          }

          if (o.cloudKey && !/^[\w-]+$/.test(String(o.cloudKey))) continue;
          const path = '/orders/' + o.cloudKey, r = await C.req(path);
          if (!r) continue;

          const pendingRemote = r.status === 'new' || r.status === 'awaiting_payment';
          if (o.status === 'cancelled' && pendingRemote) {
            await C.req(path, 'PATCH', { status: 'cancelled', reason: o.reason || 'Скасовано клієнтом' });
            edit(o.id, (x) => { x.done = true; });
            continue;
          }
          if (o.status === 'pay_check' && !r.claimed && pendingRemote) {
            await C.req(path, 'PATCH', { claimed: true, claimedAt: o.claimedAt || Date.now() });
          }
          if (o.payment === 'cash' && r.payment === 'transfer' && pendingRemote) {
            await C.req(path, 'PATCH', { payment: 'cash', status: 'new', claimed: false });
          }

          edit(o.id, (x) => {
            const next = courierFields(x, r);
            const mapped = localStatus(r);
            if (mapped) {
              Object.assign(next, C.clean({
                status: mapped,
                acceptedAt: r.acceptedAt || x.acceptedAt || x.createdAt,
                prepMin: r.prepMin || x.prepMin || 20,
                reason: r.reason || x.reason || ''
              }), {
                done: ['delivered', 'cancelled', 'rejected'].includes(mapped)
              });
            }
            if (Object.keys(next).every((k) => JSON.stringify(x[k]) === JSON.stringify(next[k]))) return false;
            Object.assign(x, next);
          });
        } catch (e) { console.warn(e); }
      }
    } finally {
      ordersBusy = false;
      if (ordersAgain) { ordersAgain = false; syncOrders(); }
    }
  }

  /* Миттєва відправка нових замовлень, натискання «Я оплатив» або скасування */
  let pushTimer = null;
  Store.subscribe(() => {
    const needPush = Store.get().orders.some((x) => x.send && !x.done && (!x.cloudKey || x.status === 'pay_check' || x.status === 'cancelled'));
    if (!needPush) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(syncOrders, 60);
  });

  window.CloudSync = { syncOrders, syncVenues };
  syncVenues(); syncOrders();
  setInterval(syncVenues, 10000);
  setInterval(syncOrders, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncVenues(); syncOrders(); } });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-act]') && Date.now() - last > 3000) syncVenues(); });
})();
