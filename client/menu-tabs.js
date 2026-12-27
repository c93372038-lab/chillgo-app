/* Липка панель розділів меню для екрана закладу в client_pwa */
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  let off = () => {};
  /* container: куди малювати меню; renderDish(d): ваша картка страви (HTML); top: висота вашої фіксованої шапки */
  function mount(container, venue, renderDish, top = 0) {
    off();
    const menu = Object.values(venue.menu || {}).filter(Boolean);
    const cat = (d) => d.cat || 'Основні';
    const names = [...new Set([...Object.values(venue.menuCats || {}), ...menu.map(cat)])].filter((n) => menu.some((d) => cat(d) === n));
    container.innerHTML = `<nav class="mt-bar" style="top:${top}px">${names.map((n, i) => `<button type="button" data-i="${i}">${esc(n)}</button>`).join('')}</nav>` +
      names.map((n) => `<section class="mt-sec"><h2>${esc(n)}</h2>${menu.filter((d) => cat(d) === n).map(renderDish).join('')}</section>`).join('');
    const bar = container.querySelector('.mt-bar'), tabs = [...bar.children], secs = [...container.querySelectorAll('.mt-sec')];
    let active = -1;
    function mark() {
      const line = bar.getBoundingClientRect().bottom + 12;
      let i = 0;
      secs.forEach((s, n) => { if (s.getBoundingClientRect().top <= line) i = n; });
      if (i === active || !tabs[i]) return;
      active = i;
      tabs.forEach((t, n) => { t.classList.toggle('on', n === i); t.setAttribute('aria-current', n === i); });
      bar.scrollTo({ left: tabs[i].offsetLeft - 16, behavior: 'smooth' });
    }
    bar.onclick = (e) => {
      const s = secs[e.target.dataset.i];
      if (!s) return;
      s.style.scrollMarginTop = bar.offsetHeight + top + 'px';
      s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.addEventListener('scroll', mark, true);
    off = () => document.removeEventListener('scroll', mark, true);
    mark();
  }
  /* Живе оновлення відкритого закладу; повертає функцію зупинки. Потребує cloud.js */
  function watch(id, onVenue) {
    const source = new EventSource('https://chill-go-4efcf-default-rtdb.firebaseio.com/venues/' + encodeURIComponent(id) + '.json');
    const load = async () => {
      try { const v = window.Cloud.clean(await window.Cloud.req('/venues/' + id)); if (v && source.readyState !== 2) onVenue(v); }
      catch (e) { console.warn('Меню не оновилося', e); }
    };
    source.addEventListener('put', load);
    source.addEventListener('patch', load);
    return () => source.close();
  }
  window.ChillGoMenuTabs = { mount, watch };
})();
