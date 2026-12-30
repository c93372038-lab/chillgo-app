/* Чат кур’єр ↔ клієнт: /orders/{key}/chat. Спільний для courier_app і client_pwa */
(function () {
  const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
  let audio;
  document.addEventListener('pointerdown', () => { audio = audio || new AudioContext(); audio.resume(); });
  function beep() {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.value = 990; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.5);
  }
  const css = document.createElement('style');
  css.textContent = `.cg-chat{position:fixed;inset:auto 0 0;margin:0 auto;width:min(520px,100%);max-width:100%;height:75dvh;border:0;border-radius:20px 20px 0 0;padding:14px;background:#fff;color:#10231c;font:16px system-ui,sans-serif}
.cg-chat[open]{display:flex;flex-direction:column;gap:10px}.cg-chat::backdrop{background:#0007}
.cg-chat header{all:unset;display:flex;justify-content:space-between;align-items:center;font-weight:700}
.cg-chat button,.cg-chat input{font:inherit;width:auto;border:1px solid #dce5e1;border-radius:20px;padding:9px 14px;background:#fff;color:inherit}
.cg-list{flex:1;overflow:auto;display:flex;flex-direction:column;gap:6px}
.cg-list p{margin:0;padding:9px 13px;border-radius:16px;background:#f1f5f3;max-width:80%;align-self:flex-start;overflow-wrap:anywhere}
.cg-list p.mine{align-self:flex-end;background:#00a86b;color:#fff}
.cg-quick{display:flex;gap:6px;overflow-x:auto;flex:none}.cg-quick button{white-space:nowrap}
.cg-chat form{display:flex;gap:8px}.cg-chat form input{flex:1;min-width:0}
.cg-unread{position:relative}.cg-unread::after{content:"";position:absolute;top:0;right:0;width:14px;height:14px;border-radius:50%;background:#e5393b;border:2px solid #fff}
.cg-alert{position:fixed;top:12px;left:12px;right:12px;z-index:3000;background:#10231c;color:#fff;padding:12px;border-radius:12px;font:15px system-ui,sans-serif}`;
  document.head.append(css);

  /* role: 'courier' або 'customer'; button: кнопка відкриття чату. Повертає { stop } */
  function attach(key, role, button, presets = []) {
    if (!/^[\w-]+$/.test(String(key || ''))) return { stop() {} };
    const path = DB + '/orders/' + encodeURIComponent(key) + '/chat.json', store = 'cg_read_' + role + key;
    const box = document.createElement('dialog');
    box.className = 'cg-chat';
    box.innerHTML = `<header>${role === 'courier' ? 'Чат з клієнтом' : 'Чат з кур’єром'}<button type="button" data-close>Закрити</button></header>
      <div class="cg-list" aria-live="polite"></div><div class="cg-quick"></div>
      <form><input maxlength="500" placeholder="Повідомлення" aria-label="Повідомлення" required><button>Надіслати</button></form>`;
    document.body.append(box);
    const list = box.querySelector('.cg-list'), input = box.querySelector('input');
    let messages = [], known = null;

    const incoming = () => messages.filter((m) => m.from !== role);
    function badge() {
      if (box.open) localStorage.setItem(store, Math.max(0, ...incoming().map((m) => m.at)));
      button.classList.toggle('cg-unread', incoming().some((m) => m.at > +localStorage.getItem(store)));
    }
    function draw() {
      list.replaceChildren(...messages.map((m) => {
        const p = document.createElement('p');
        p.textContent = m.text;
        if (m.from === role) p.className = 'mine';
        return p;
      }));
      if (!messages.length) list.textContent = 'Повідомлень ще немає.';
      list.scrollTop = list.scrollHeight;
    }
    function notify(text) {
      const note = document.createElement('div');
      note.className = 'cg-alert'; note.setAttribute('role', 'alert'); note.textContent = '💬 ' + text;
      document.body.append(note);
      setTimeout(() => note.remove(), 4000);
    }
    async function load() {
      try {
        const data = await (await fetch(path, { cache: 'no-store' })).json();
        messages = Object.values(data || {}).filter((m) => m && typeof m.text === 'string').sort((a, b) => a.at - b.at);
        const last = incoming().pop();
        if (last && known !== null && last.at > known) { beep(); if (!box.open) notify(last.text); }
        known = last ? last.at : 0;
        draw(); badge();
      } catch (e) { console.warn('Чат не оновився', e); }
    }
    async function send(text) {
      try {
        const r = await fetch(path, { method: 'POST', body: JSON.stringify({ from: role, text, at: Date.now() }) });
        if (!r.ok) throw new Error(r.status);
        load();
        return true;
      } catch (e) { notify('Не надіслано. Перевірте інтернет і повторіть.'); return false; }
    }
    box.querySelector('.cg-quick').append(...presets.map((text) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; b.onclick = () => send(text);
      return b;
    }));
    box.querySelector('[data-close]').onclick = () => box.close();
    box.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (text && (await send(text))) input.value = '';
    };
    button.onclick = () => { box.showModal(); draw(); badge(); };
    const source = new EventSource(path);
    source.addEventListener('put', load); source.addEventListener('patch', load);
    return { stop() { source.close(); box.remove(); button.classList.remove('cg-unread'); } };
  }
  window.ChillGoChat = { attach };
})();
