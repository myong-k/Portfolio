/* Work detail: the "next project" preview grows into the next page's hero before navigating. */
(() => {
  const next = document.querySelector('.wdNext');
  if (!next) return;
  const { reduced } = window.MK;
  const link = next.querySelector('.wdNextLink');
  const kv = next.querySelector('.wdKv');

  new IntersectionObserver(([entry]) => next.classList.toggle('isEnd', entry.intersectionRatio >= 0.85), {
    threshold: [0, 0.85, 1],
  }).observe(kv);

  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || reduced() || !kv.animate) return;
    e.preventDefault();
    const first = kv.getBoundingClientRect();
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.classList.add('isNextLeaving');
    next.classList.add('isLeaving');
    const last = kv.getBoundingClientRect();
    kv.style.transformOrigin = '0 0';
    kv.animate(
      [
        {
          transform: `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${first.width / last.width}, ${first.height / last.height})`,
        },
        { transform: 'none' },
      ],
      { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)' },
    );
    requestAnimationFrame(() => next.classList.add('isShown'));
    setTimeout(() => location.assign(link.href), 760);
  });

  // Back/forward cache: undo the leaving state.
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    next.classList.remove('isLeaving', 'isShown');
    kv.style.transformOrigin = '';
    document.documentElement.style.overflow = '';
    document.documentElement.classList.remove('isNextLeaving');
  });
})();

/* CAMPFLOW stage blocks. Behaviour copied from campflow-web-showing.vercel.app (its js/site.js):
   - [data-cfrv] layers reveal once when they enter the viewport.
   - Displays (.cfLive) load their iframe one screen ahead and play only while visible. The prototype posts
     {cf:'ready'}; we answer {cf:'play'|'pause'} and {cf:'state', v}.
   - A stage with data-pin switches a (normal) -> b (warning) once its display's middle passes the middle of the screen:
     drive v1 -> v2 (high-speed driving), camp v3 -> v4 (heater + fan overuse). Scrolling back returns to a.
     (The showing site pins the display for one screen; here the Figma layout stays in place.)
   - Phone frames load one screen ahead and run their own reveal and interactions.
   - SHAPE card: the 12 icons are drawn one after another, 2.6 s each, only while the card is visible. */
(() => {
  const lives = [...document.querySelectorAll('.cfLive')].map((el) => ({ el, fr: el.querySelector('iframe'), ready: false, vis: false }));
  const phones = [...document.querySelectorAll('.cfPhonesFrame iframe')];
  const reveals = [...document.querySelectorAll('[data-cfrv], .cfShape')];
  const pins = [...document.querySelectorAll('.cfStage[data-pin]')].map((z) => ({ z, st: 'a', kind: z.dataset.pin, live: null }));
  if (!lives.length && !phones.length && !reveals.length) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IO = 'IntersectionObserver' in window;
  document.documentElement.classList.add('cfJs');

  if (RM || !IO) reveals.forEach((e) => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
    );
    reveals.forEach((e) => io.observe(e));
  }

  const ahead = (els, fn) => {
    if (!IO) return els.forEach(fn);
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }),
      { rootMargin: '100% 0px 100% 0px' },
    );
    els.forEach((el) => io.observe(el));
  };
  ahead(phones, (f) => { if (!f.src) f.src = f.dataset.src; });

  // Normal / warning state
  const STV = { drive: { a: 'v1', b: 'v2' }, camp: { a: 'v3', b: 'v4' } };
  const post = (o, msg) => { if (o && o.ready && o.fr.contentWindow) o.fr.contentWindow.postMessage(msg, '*'); };
  const tell = (o) => post(o, { cf: o.vis && !document.hidden ? 'play' : 'pause' });
  pins.forEach((p) => { p.live = lives.find((o) => p.z.contains(o.el)) || null; if (p.live) p.live.pin = p; });
  const tellState = (o) => { if (o && o.pin) post(o, { cf: 'state', v: STV[o.pin.kind][o.pin.st] }); };
  function pinScroll() {
    pins.forEach((p) => {
      // Decide on the display itself so both states are seen while it is fully on screen.
      const r = (p.live ? p.live.el : p.z).getBoundingClientRect();
      if (r.bottom < -innerHeight || r.top > innerHeight * 2) return;
      const st = r.top + r.height / 2 < innerHeight / 2 ? 'b' : 'a';
      if (st === p.st) return;
      p.st = st;
      p.z.dataset.st = st;
      tellState(p.live);
    });
  }
  if (pins.length) {
    let queued = false;
    const req = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; pinScroll(); }); } };
    addEventListener('scroll', req, { passive: true });
    addEventListener('resize', req);
    pinScroll();
  }

  // SHAPE card
  const shape = document.querySelector('.cfShape');
  const stage = shape && shape.querySelector('.cfShapeIcon');
  const srcs = shape ? [...shape.querySelectorAll('template')] : [];
  if (stage && srcs.length > 1 && !RM && IO) {
    const SIDE = 131.364, FADE = 300, STAY = 2600;
    let at = 0, timer = 0, running = false;
    const clearGhosts = () => shape.querySelectorAll('.cfShapeIcon.ghost').forEach((g) => g.remove());
    const put = (n) => {
      const t = srcs[n], [, , w, h] = t.dataset.vb.split(' ').map(Number);
      stage.setAttribute('viewBox', `${((w - SIDE) / 2).toFixed(2)} ${((h - SIDE) / 2).toFixed(2)} ${SIDE} ${SIDE}`);
      stage.innerHTML = t.innerHTML;
      [...stage.children].forEach((c, k) => { c.setAttribute('pathLength', '1'); c.style.setProperty('--n', k); });
      stage.setAttribute('aria-label', `${t.dataset.name} 형태`);
    };
    const step = () => {
      clearGhosts();
      const ghost = stage.cloneNode(true);
      ghost.classList.add('ghost');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.removeAttribute('aria-label');
      stage.before(ghost);
      stage.classList.add('out');
      at = (at + 1) % srcs.length;
      put(at);
      void stage.getBoundingClientRect();
      stage.classList.remove('out');
      ghost.classList.add('go');
      setTimeout(() => ghost.remove(), FADE + 60);
      timer = setTimeout(step, STAY);
    };
    const run = (on) => {
      if (on === running) return;
      running = on;
      clearTimeout(timer);
      if (on) timer = setTimeout(step, shape.classList.contains('in') ? 1400 : STAY);
      else { stage.classList.remove('out'); clearGhosts(); }
    };
    let seen = false;
    new IntersectionObserver((es) => { seen = es[0].isIntersecting; run(seen && !document.hidden); }, { threshold: 0.35 }).observe(shape);
    document.addEventListener('visibilitychange', () => run(seen && !document.hidden));
  }

  // Reduced motion: keep the posters (they still follow the state), never load the 3D prototypes.
  if (!lives.length || RM || !IO) return;
  addEventListener('message', (ev) => {
    if (!ev.data || ev.data.cf !== 'ready') return;
    const o = lives.find((x) => x.fr.contentWindow === ev.source);
    if (!o) return;
    o.ready = true;
    tell(o);
    tellState(o);
    requestAnimationFrame(() => o.el.classList.add('on'));
  });
  ahead(lives.map((o) => o.el), (el) => { const o = lives.find((x) => x.el === el); if (!o.fr.src) o.fr.src = o.fr.dataset.src; });
  const see = new IntersectionObserver(
    (es) => es.forEach((e) => { const o = lives.find((x) => x.el === e.target); o.vis = e.isIntersecting; tell(o); }),
    { threshold: 0.08 },
  );
  lives.forEach((o) => see.observe(o.el));
  document.addEventListener('visibilitychange', () => lives.forEach(tell));
})();

/* Screen recordings in a mockup screen (FEELD laptop): play while visible, not with reduced motion. */
(() => {
  const videos = [...document.querySelectorAll('.wdScreenVideo')];
  if (!videos.length) return;
  const { reduced } = window.MK;
  const io = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting && !reduced()) {
        if (v.preload === 'none') v.preload = 'auto';
        v.play().catch(() => {});
      } else v.pause();
    }),
  );
  videos.forEach((v) => io.observe(v));
})();

/* Auto-scrolling screens (DIPTYQUE laptop and phones).
   - The laptop screen layer is drawn at 1128 x 705 and mapped onto the photo by a matrix in photo pixels;
     --k scales that matrix to the rendered width of the photo.
   - Each screen scrolls like a person reading a site with a smooth-scroll wheel: hold on a section, glide to the
     next one (slow start, quick middle, long settle), and after the last section glide back to the top.
     Stops come from data-stops (px at data-base width). The animation runs only while the screen is visible. */
(() => {
  const wides = [...document.querySelectorAll('.workDetailWide.hasScreen')];
  const autos = [...document.querySelectorAll('.wdAuto')];
  if (!wides.length && !autos.length) return;
  const fit = (el) => el.style.setProperty('--k', el.clientWidth / +el.dataset.w);
  wides.forEach(fit);

  const HOLD = 2100; // ms on each section
  const MOVE = 1100; // ms between sections
  const BACK = 1700; // ms back to the top
  const EASE = 'cubic-bezier(.65, 0, .2, 1)';
  const { reduced } = window.MK;

  const build = (s) => {
    const img = s.el.querySelector('img');
    if (!img.complete || !img.naturalWidth) {
      img.addEventListener('load', () => build(s), { once: true });
      return;
    }
    const scale = img.offsetWidth / +s.el.dataset.base;
    const max = Math.max(0, img.offsetHeight - s.el.clientHeight);
    if (!scale || !max) return;
    const ys = [...new Set(s.el.dataset.stops.split(',').map((v) => Math.min(Math.round(+v * scale), max)))];
    const steps = ys.slice(1).map((y) => [y, MOVE]); // [target y, duration of the move]
    steps.push([0, BACK]);
    const total = steps.reduce((t, [, d]) => t + HOLD + d, 0);
    const frames = [{ offset: 0, transform: 'translateY(0px)', easing: 'linear' }];
    let t = 0;
    let from = 0;
    for (const [y, d] of steps) {
      t += HOLD;
      frames.push({ offset: t / total, transform: `translateY(${-from}px)`, easing: EASE });
      t += d;
      frames.push({ offset: t / total, transform: `translateY(${-y}px)`, easing: 'linear' });
      from = y;
    }
    frames[frames.length - 1].offset = 1;
    const at = s.anim ? s.anim.currentTime : 0;
    if (s.anim) s.anim.cancel();
    s.anim = img.animate(frames, { duration: total, iterations: Infinity, delay: (+s.el.dataset.delay || 0) * 1000 });
    s.anim.currentTime = at;
    if (!s.vis) s.anim.pause();
  };

  const screens = autos.map((el) => ({ el, anim: null, vis: false }));
  const io = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      const s = screens.find((x) => x.el === e.target);
      s.vis = e.isIntersecting;
      if (reduced()) return;
      if (!s.anim) build(s);
      else if (s.vis) s.anim.play();
      else s.anim.pause();
    }),
  );
  screens.forEach((s) => io.observe(s.el));

  let raf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      wides.forEach(fit);
      if (!reduced()) screens.forEach((s) => s.anim && build(s));
    });
  }).observe(document.documentElement);
})();

// Rolling letters on a pair card (data: pair item glyphs, MONTSERRAT O → C → Q → G). The shown letter rises out of its
// line-high window while the next one rises in from below, then holds. Runs only while the card is on screen and not
// with reduced motion (the first letter then stays).
(() => {
  const boxes = [...document.querySelectorAll('.wdGlyphLine')];
  if (!boxes.length || !Element.prototype.animate) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const HOLD = 1400;
  const MOVE = 900;
  const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';
  boxes.forEach((box) => {
    const letters = [...box.children];
    if (letters.length < 2) return;
    let i = 0;
    let timer = 0;
    let vis = false;
    const step = () => {
      timer = 0;
      if (!vis || reduced.matches || document.hidden) return;
      const out = letters[i];
      i = (i + 1) % letters.length;
      const inn = letters[i];
      out.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: MOVE, easing: EASE, fill: 'forwards' }).onfinish = (e) => {
        out.classList.remove('isOn');
        e.target.cancel();
      };
      inn.classList.add('isOn');
      inn.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: MOVE, easing: EASE });
      timer = setTimeout(step, MOVE + HOLD);
    };
    new IntersectionObserver(([en]) => {
      vis = en.isIntersecting;
      if (vis && !timer) timer = setTimeout(step, HOLD);
      if (!vis && timer) {
        clearTimeout(timer);
        timer = 0;
      }
    }).observe(box);
  });
})();
