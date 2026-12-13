// Simply Bánh Mì: progressive enhancement only. The page works without this file.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const data = JSON.parse($('#sbm-data')?.textContent || '{}');
  const motionOK = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const io = (cb, opts) => ('IntersectionObserver' in window ? new IntersectionObserver(cb, opts) : null);

  /* ---- open-now status, computed in America/New_York ---- */
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fmt = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h >= 12 ? 'pm' : 'am'}`; };
  function nowNY() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { day: DAYS.indexOf(p.weekday.toLowerCase().slice(0, 3)), min: (+p.hour % 24) * 60 + +p.minute };
  }
  // -> [state, main text, secondary text]
  function status() {
    const hours = data.hours || [];
    const byDay = (d) => hours.find((h) => h.d === d);
    const { day, min } = nowNY();
    const today = byDay(day);
    if (today && !today.closed) {
      const o = toMin(today.open), c = toMin(today.close);
      if (min >= o && min < c) return c - min <= 45 ? ['soon', 'closing soon', `at ${fmt(today.close)}`] : ['open', 'open now', `until ${fmt(today.close)}`];
      if (min < o) return ['closed', 'closed', `opens today ${fmt(today.open)}`];
    }
    for (let i = 1; i <= 7; i++) {
      const d = (day + i) % 7, h = byDay(d);
      if (h && !h.closed) return ['closed', 'closed', `opens ${i === 1 ? 'tomorrow' : DAYS[d]} ${fmt(h.open)}`];
    }
    return null;
  }
  function paintStatus() {
    const s = status();
    if (!s) return;
    $$('[data-status]').forEach((el) => { el.dataset.state = s[0]; $('.status-main', el).textContent = s[1]; $('.status-sub', el).textContent = s[2]; });
    const { day } = nowNY();
    $$('.hours tr').forEach((tr) => tr.classList.toggle('today', +tr.dataset.day === day));
  }
  paintStatus();
  setInterval(paintStatus, 60000);

  /* ---- header divider after 8px of scroll (sentinel, no scroll listener) ---- */
  const header = $('.site-header'), sentinel = $('.top-sentinel');
  const hs = io(([e]) => header.classList.toggle('scrolled', !e.isIntersecting));
  header && sentinel && hs?.observe(sentinel);

  /* ---- bottom action bar: shown once the hero buttons leave the viewport ---- */
  const bar = $('.actionbar'), ctas = $('#hero-ctas');
  if (bar && ctas) {
    const o = io(([e]) => bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0));
    o ? o.observe(ctas) : bar.classList.add('on');
  }

  /* ---- menu chips: scroll-spy (cleared once you leave the menu) ---- */
  const chips = $$('.chip');
  const rowEl = $('.chips ul');
  const setActive = (id) => chips.forEach((c) => {
    const on = c.getAttribute('href') === '#' + id;
    if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    if (on && rowEl && rowEl.scrollWidth > rowEl.clientWidth) {
      rowEl.scrollTo({ left: c.parentElement.offsetLeft - rowEl.offsetLeft - 20, behavior: motionOK ? 'smooth' : 'auto' });
    }
  });
  const cats = chips.map((c) => document.getElementById(c.getAttribute('href').slice(1))).filter(Boolean);
  const spy = io((entries) => {
    const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (vis[0]) setActive(vis[0].target.id);
  }, { rootMargin: '-35% 0px -55% 0px' });
  cats.forEach((c) => spy?.observe(c));
  const band = $('#menu');
  const leave = io(([e]) => { if (!e.isIntersecting) setActive(null); });
  band && leave?.observe(band);

  /* ---- desktop nav: mark the section in view ---- */
  const navLinks = $$('.nav a');
  const secs = navLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  const navSpy = io((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navLinks.forEach((a) => (a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }), { rootMargin: '-40% 0px -55% 0px' });
  secs.forEach((s) => navSpy?.observe(s));

  /* ---- click-to-load map (nothing heavy on page load) ---- */
  const mapBtn = $('[data-map-load]');
  mapBtn?.addEventListener('click', (ev) => {
    ev.preventDefault();
    const card = $('[data-map]');
    const f = document.createElement('iframe');
    f.title = 'Map: Simply Banh Mi, 801 N Quincy St, Arlington VA';
    f.loading = 'lazy';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.openstreetmap.org/export/embed.html?bbox=-77.1123%2C38.8778%2C-77.1023%2C38.8830&layer=mapnik&marker=38.880369%2C-77.107316';
    const actions = document.createElement('div');
    actions.className = 'map-actions';
    const a = document.createElement('a');
    a.className = 'btn btn-secondary btn-sm'; a.href = mapBtn.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'open in Google Maps';
    actions.append(a);
    card.replaceChildren(f, actions);
    f.tabIndex = 0; f.focus();
  });

  /* ---- pitch notes: only with ?notes=1 ---- */
  const root = document.documentElement;
  const banner = $('.notes-banner');
  if (root.classList.contains('notes-on') && banner) {
    banner.hidden = false;
    $('.notes-off', banner).addEventListener('click', () => {
      root.classList.remove('notes-on');
      $$('.pn-pop').forEach((p) => p.remove());
      const u = new URL(location.href); u.searchParams.delete('notes'); history.replaceState(null, '', u.pathname + u.search + u.hash);
      const m = $('#main'); m.tabIndex = -1; m.focus({ preventScroll: true });
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.pn');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const open = b.nextElementSibling?.classList.contains('pn-pop') ? b.nextElementSibling : null;
      if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
      const n = data.notes?.[b.dataset.note];
      if (!n) return;
      const pop = document.createElement('span');
      pop.className = 'pn-pop'; pop.setAttribute('role', 'note'); pop.id = 'pn-' + b.dataset.note + '-' + Math.random().toString(36).slice(2, 6);
      const t = document.createElement('strong'); t.textContent = `${n.n}. ${n.title}`;
      pop.append(t, document.createTextNode(n.text));
      b.after(pop); b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', pop.id);
    }, true);
  }
})();
