/* Shared behaviour: header state, menu, contact dialog, footer mark. */
(() => {
  const doc = document.documentElement;
  const isMobile = () => matchMedia('(max-width:700px)').matches;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Adds .isReveal, then toggles .isIn when 35% of the element is on screen. */
  function reveal(el) {
    if (!el) return;
    el.classList.add('isReveal');
    if (reduced()) return el.classList.add('isIn');
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) el.classList.add('isIn');
        else if (!entry.isIntersecting) el.classList.remove('isIn');
      },
      { threshold: [0, 0.35] },
    );
    io.observe(el);
  }
  window.MK = { isMobile, reduced, reveal };

  /* ---------------------------------------------------------------- header */
  const gnb = document.querySelector('.gnb');
  if (!gnb) return;
  const isHome = document.body.dataset.page === 'home';
  const logo = gnb.querySelector('.gnbLogo');
  const pill = gnb.querySelector('.gnbPillToggle');
  const panel = gnb.querySelector('.gnbPanel');
  const sheet = gnb.querySelector('.gnbSheet');
  const menuButton = gnb.querySelector('.gnbMenuButton');
  let open = false;
  let openedByKeyboard = false;
  let dark = null;
  let frame = 0;

  function update() {
    frame = 0;
    // Theme follows the [data-gnb] section under the header's centre line.
    const under = document
      .elementsFromPoint(innerWidth / 2, gnb.offsetHeight / 2)
      .find((el) => !gnb.contains(el) && el.closest('[data-gnb]'));
    const section = under ? under.closest('[data-gnb]') : null;
    const main = document.querySelector('main');
    const start = main ? main.getAttribute('data-gnb-start') || main.getAttribute('data-gnb') : null;
    const sectionDark = section ? section.getAttribute('data-gnb') === 'dark' : scrollY <= 0 && start === 'dark';

    // Home: the big wordmark is the logo until the page scrolls.
    const shown = isHome ? Number(scrollY > 0) : 1;
    gnb.style.setProperty('--logo-o', String(shown));
    logo.classList.toggle('isHidden', isHome && !shown);

    // The header lifts away over the last 130px before the footer reaches it.
    const foot = document.querySelector('.siteFooterMain');
    const v = foot && foot.offsetParent !== null
      ? Math.min(1, Math.max(0, (foot.getBoundingClientRect().top - gnb.offsetHeight) / 130))
      : 1;
    gnb.style.setProperty('--gnb-p', String(1 - Math.pow(1 - v, 3)));
    gnb.style.setProperty('--gnb-o', String(Math.min(1, v / 0.4)));
    // While leaving, keep the theme it had; the footer below is light.
    if (v >= 1) dark = sectionDark;
    else if (dark === null) dark = start === 'dark';
    gnb.classList.toggle('isLight', !dark);
    gnb.classList.toggle('isLeaving', v < 1);
    gnb.classList.toggle('isGone', v === 0);
    if (v === 0) gnb.setAttribute('aria-hidden', 'true');
    else gnb.removeAttribute('aria-hidden');
    if (v === 0 && open) setOpen(false);
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  function setOpen(next) {
    if (open === next) return;
    open = next;
    gnb.classList.toggle('isOpen', open);
    panel.classList.toggle('isOpen', open);
    sheet.classList.toggle('isOpen', open);
    panel.inert = !open;
    sheet.inert = !open;
    pill.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-expanded', String(open));
    doc.classList.toggle('isMenuOpen', open && isMobile());
    if (open && openedByKeyboard && !isMobile()) {
      requestAnimationFrame(() => panel.querySelector('.gnbPanelNav a')?.focus());
    }
  }

  pill.addEventListener('click', (e) => {
    openedByKeyboard = e.detail === 0;
    setOpen(!open);
  });
  menuButton.addEventListener('click', () => setOpen(true));
  gnb.querySelector('.gnbSheetClose').addEventListener('click', () => setOpen(false));
  gnb.querySelector('.gnbPanelClose').addEventListener('click', () => {
    setOpen(false);
    setTimeout(() => pill.focus({ preventScroll: true }), 50);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open) return;
    setOpen(false);
    setTimeout(() => (isMobile() ? menuButton : pill).focus(), 50);
  });
  addEventListener('pointerdown', (e) => {
    if (!open || isMobile()) return;
    if (panel.contains(e.target) || pill.contains(e.target)) return;
    setOpen(false);
  });
  sheet.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  update();
  new ResizeObserver(schedule).observe(document.body);
  addEventListener('scroll', () => {
    schedule();
    if (open && !isMobile()) setOpen(false);
  }, { passive: true });
  addEventListener('resize', schedule);

  /* -------------------------------------------------------- contact dialog */
  const inq = document.getElementById('contact');
  let lastFocus = null;
  function setContact(next) {
    if (!inq) return;
    inq.classList.toggle('isOpen', next);
    inq.inert = !next;
    doc.classList.toggle('isInquiryOpen', next);
    if (next) {
      lastFocus = document.activeElement;
      setOpen(false);
      setTimeout(() => inq.querySelector('.inqCard').focus({ preventScroll: true }), 60);
    } else if (lastFocus) {
      lastFocus.focus?.({ preventScroll: true });
      lastFocus = null;
    }
  }
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-inquiry]');
    if (opener) return setContact(true);
    if (e.target.closest('[data-inquiry-close]')) return setContact(false);
    if (inq && inq.classList.contains('isOpen') && e.target.closest('.inqScroll') && !e.target.closest('.inqCard')) setContact(false);

    const top = e.target.closest('[data-scroll-top]');
    if (top) scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });

    const copy = e.target.closest('[data-copy]');
    if (copy) copyText(copy);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && inq && inq.classList.contains('isOpen')) setContact(false);
  });

  async function copyText(button) {
    const text = button.dataset.copy;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch {}
      area.remove();
    }
    const label = button.querySelector('small') || button;
    const original = button.dataset.copyLabel || label.textContent;
    button.dataset.copyLabel = original;
    label.textContent = ok ? 'Copied' : 'Press Ctrl+C';
    button.classList.toggle('isDone', ok);
    clearTimeout(button._t);
    button._t = setTimeout(() => {
      label.textContent = original;
      button.classList.remove('isDone');
    }, 1600);
  }

  /* ----------------------------------------------------------- footer mark */
  const mark = document.querySelector('.siteFooterMark');
  if (mark) {
    new IntersectionObserver(([entry]) => mark.classList.toggle('isPlaying', entry.isIntersecting && !reduced())).observe(mark);
  }

  /* ------------------------------------------------ VIEW ring (follows pointer) */
  // The ring is centred in its box (CSS translate -50%) and eased toward the pointer every frame (closes 20% of the gap
  // per frame, about 0.1s to catch up), so it trails the cursor a little and the cursor does not cover the "VIEW" text.
  // It starts on the pointer when entering, and on leave it fades out where it is.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const EASE = 0.2;
    document.querySelectorAll('.viewRing').forEach((ring) => {
      const box = ring.parentElement;
      const target = { x: 0, y: 0 };
      const pos = { x: 0, y: 0 };
      let frame = 0;
      const draw = () => {
        const r = box.getBoundingClientRect();
        // `translate` (not `transform`) so the pointer offset is not shrunk by the ring's `scale` while it grows in.
        ring.style.translate = `calc(-50% + ${(pos.x - r.left - r.width / 2).toFixed(1)}px) calc(-50% + ${(pos.y - r.top - r.height / 2).toFixed(1)}px)`;
      };
      const step = () => {
        const k = reduced() ? 1 : EASE;
        pos.x += (target.x - pos.x) * k;
        pos.y += (target.y - pos.y) * k;
        draw();
        frame = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.3 ? requestAnimationFrame(step) : 0;
      };
      box.addEventListener('pointerenter', (e) => {
        pos.x = target.x = e.clientX;
        pos.y = target.y = e.clientY;
        draw();
      });
      box.addEventListener('pointermove', (e) => {
        target.x = e.clientX;
        target.y = e.clientY;
        if (!frame) frame = requestAnimationFrame(step);
      }, { passive: true });
    });
  }
})();
