/* Home: key visual (slideshow when home.kv has more than one image), intro, scroll reveals. */
(() => {
  const home = document.querySelector('main.home');
  if (!home) return;
  const { isMobile, reduced, reveal } = window.MK;
  const doc = document.documentElement;

  /* ----------------------------------------------------- key visual (1.2s cuts) */
  const kv = home.querySelector('.homeKv');
  const slides = [...kv.querySelectorAll(':scope > img')];
  const loaded = slides.map((img) => img.complete && img.naturalWidth > 0);
  slides.forEach((img, i) => {
    if (loaded[i]) return;
    img.loading = 'eager';
    const done = () => (loaded[i] = true);
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  });
  let current = 0;
  let timer = 0;
  let onScreen = true;
  let introRunning = doc.classList.contains('intro-on');
  const step = () => {
    if (slides.length < 2) return;
    const next = (current + 1) % slides.length;
    if (!loaded[next]) return;
    slides[current].classList.remove('isActive');
    slides[next].classList.add('isActive');
    current = next;
  };
  const sync = () => {
    const run = onScreen && !document.hidden && !introRunning && !reduced();
    if (run && !timer) timer = setInterval(step, 1200);
    if (!run && timer) {
      clearInterval(timer);
      timer = 0;
    }
  };
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(kv);
  document.addEventListener('visibilitychange', sync);

  /* ----------------------------------------------- wordmark slides away on scroll */
  const wmToggle = () => doc.classList.toggle('wmHide', !isMobile() && scrollY > 0 && !doc.classList.contains('intro-on'));
  wmToggle();
  addEventListener('scroll', wmToggle, { passive: true });
  addEventListener('resize', wmToggle);

  /* -------------------------------------------------------------------- intro */
  const intro = home.querySelector('.siteIntro');
  if (introRunning && intro) {
    setTimeout(() => intro.classList.add('isIn'), 80);
    setTimeout(() => intro.classList.add('isMove'), 1250);
    setTimeout(() => {
      doc.classList.remove('intro-on');
      introRunning = false;
      try {
        sessionStorage.setItem('mk-intro', '1');
      } catch {}
      sync();
      wmToggle();
    }, 2200);
  }

  /* ------------------------------------------------------------------ reveals */
  reveal(home.querySelector('.homeCapabilities ul'));
  reveal(home.querySelector('.homeViewAll'));
  reveal(home.querySelector('.homeLatestHead'));
})();
