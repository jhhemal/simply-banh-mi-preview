// Simply Banh Mi: progressive enhancement only. The page works without this file.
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
  function status() {
    const hours = data.hours || [];
    const byDay = (d) => hours.find((h) => h.d === d);
    const { day, min } = nowNY();
    const today = byDay(day);
    if (today && !today.closed) {
      const o = toMin(today.open), c = toMin(today.close);
      if (min >= o && min < c) return c - min <= 45 ? ['soon', `closing soon, ${fmt(today.close)}`] : ['open', `open now, closes ${fmt(today.close)}`];
      if (min < o) return ['closed', `closed, opens today ${fmt(today.open)}`];
    }
    for (let i = 1; i <= 7; i++) {
      const d = (day + i) % 7, h = byDay(d);
      if (h && !h.closed) return ['closed', `closed, opens ${i === 1 ? 'tomorrow' : DAYS[d]} ${fmt(h.open)}`];
    }
    return null;
  }
  function paintStatus() {
    const s = status();
    if (!s) return;
    $$('[data-status]').forEach((el) => { el.dataset.state = s[0]; $('.status-text', el).textContent = s[1]; });
    const { day } = nowNY();
    $$('.hours tr').forEach((tr) => tr.classList.toggle('today', +tr.dataset.day === day));
  }
  paintStatus();
  setInterval(paintStatus, 60000);

  /* ---- header border after scroll ---- */
  const header = $('.site-header');
  const onScroll = () => header?.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- bottom action bar: show once the hero buttons leave the viewport ---- */
  const bar = $('.actionbar'), ctas = $('#hero-ctas');
  if (bar && ctas) {
    const o = io(([e]) => bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0));
    o ? o.observe(ctas) : bar.classList.add('on');
  }

  /* ---- the strike: a pen stroke drawn over each rendered line ---- */
  const strike = $('[data-strike]');
  const PATH = 'M2 13 C40 10 75 15 115 11 S205 15 298 10';
  const t0 = performance.now();
  let lastW = 0;
  function splitStrike() {
    if (!strike) return;
    const text = strike.textContent.trim();
    strike.textContent = '';
    const words = text.split(/\s+/).map((w, i, a) => { const s = document.createElement('span'); s.textContent = w + (i < a.length - 1 ? ' ' : ''); strike.append(s); return s; });
    const lines = [];
    words.forEach((w) => { const top = w.offsetTop; const l = lines[lines.length - 1]; if (l && Math.abs(l.top - top) < 4) l.words.push(w); else lines.push({ top, words: [w] }); });
    strike.textContent = '';
    const el = Math.round(performance.now() - t0);
    strike.style.setProperty('--el', el + 'ms');
    if (el > 1400) strike.classList.add('static');
    lines.forEach((l, i) => {
      const s = document.createElement('span');
      s.className = 'sl'; s.style.setProperty('--i', i);
      s.textContent = l.words.map((w) => w.textContent).join('');
      s.insertAdjacentHTML('beforeend', `<svg class="sl-svg" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="${PATH}"/></svg>`);
      strike.append(s);
      if (i < lines.length - 1) strike.append(' ');
    });
    // draw in real pixels (1:1 viewBox) so the dash animation and stroke width stay true at any line length
    strike.querySelectorAll('.sl-svg').forEach((svg) => {
      const { width: w, height: h } = svg.getBoundingClientRect();
      if (!w || !h) return;
      let k = 0;
      const d = PATH.replace(/-?\d+(\.\d+)?/g, (n) => (k++ % 2 === 0 ? (n * w) / 300 : (n * h) / 24).toFixed(1));
      svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
      svg.querySelector('path').setAttribute('d', d);
    });
    lastW = strike.parentElement.clientWidth;
  }
  splitStrike();
  if (document.fonts) {
    const again = () => {
      if (!strike) return;
      const sls = [...strike.querySelectorAll('.sl')];
      const bad = sls.some((x) => x.getClientRects().length > 1) || sls.some((x, i) => i && Math.abs(x.offsetTop - sls[i - 1].offsetTop) < 4);
      if (bad || !sls.length) splitStrike();
    };
    [250, 700, 1500, 3000].forEach((t) => setTimeout(again, t));
    document.fonts.load('400 1em Chonburi').then(again, () => {});
    document.fonts.ready.then(again);
    document.fonts.addEventListener?.('loadingdone', again);
  }
  let rT;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (strike && strike.parentElement.clientWidth !== lastW) splitStrike(); }, 150); });

  /* ---- menu chips: scroll-spy (cleared once you leave the menu) ---- */
  const chips = $$('.chip');
  const row = $('.chips ul');
  const setActive = (id) => chips.forEach((c) => {
    const on = c.getAttribute('href') === '#' + id;
    if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    if (on && row && row.scrollWidth > row.clientWidth) {
      const li = c.parentElement;
      row.scrollTo({ left: li.offsetLeft - row.offsetLeft - 8, behavior: motionOK ? 'smooth' : 'auto' });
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

  /* ---- looping illustrations only run while on screen ---- */
  const play = io((entries) => entries.forEach((e) => e.target.classList.toggle('playing', e.isIntersecting)));
  $$('.mascot, .pho-doodle').forEach((el) => play?.observe(el));

  /* ---- small reveals + the banh mi that builds itself (opacity/transform only) ---- */
  const rev = io((entries, obs) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add(e.target.hasAttribute('data-build') ? 'built' : 'in'); obs.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' });
  $$('[data-reveal], [data-build]').forEach((el) => (rev ? rev.observe(el) : el.classList.add('in', 'built')));

  /* ---- the dumpster eats the old website ---- */
  const old = $('.oldsite'), dump = $('#dumpster');
  old?.querySelector('summary').addEventListener('click', (e) => {
    if (old.classList.contains('closing')) { e.preventDefault(); return; }
    if (!old.open) return;
    e.preventDefault();
    const done = () => {
      old.classList.remove('closing'); old.open = false;
      dump.classList.remove('fed'); void dump.offsetWidth; dump.classList.add('fed');
      setTimeout(() => dump.classList.remove('fed'), 800);
    };
    if (!motionOK) return done();
    old.classList.add('closing');
    setTimeout(done, 420);
  });

  /* ---- the dumpster pair (old site + mascot) winks once when ~40% of it is on screen ---- */
  const pair = $('[data-dump]');
  const seen = io(([e], obs) => { if (e.isIntersecting) { pair.classList.add('seen'); obs.disconnect(); } }, { threshold: 0.4 });
  pair && seen?.observe(pair);
  // phones: when the old site opens, bring the whole pair (phone + dumpster under it) on screen
  old?.addEventListener('toggle', () => {
    if (old.open && pair && matchMedia('(max-width: 767px)').matches) pair.scrollIntoView({ block: 'end', behavior: motionOK ? 'smooth' : 'auto' });
  });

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
    const bar = document.createElement('div');
    bar.className = 'map-actions';
    const a = document.createElement('a');
    a.className = 'btn btn-ghost map-load'; a.href = mapBtn.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'open in Google Maps';
    bar.append(a);
    card.replaceChildren(f, bar);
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
