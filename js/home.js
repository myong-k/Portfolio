/* Home: key visual (slideshow when home.kv has more than one image) and scroll reveals. About (main.home.about) only has the reveals. */
(() => {
  const home = document.querySelector('main.home');
  if (!home) return;
  const { reduced, reveal } = window.MK;

  /* ----------------------------------------------------- key visual (1.2s cuts) */
  const kv = home.querySelector('.homeKv');
  if (kv) {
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
    const step = () => {
      if (slides.length < 2) return;
      const next = (current + 1) % slides.length;
      if (!loaded[next]) return;
      slides[current].classList.remove('isActive');
      slides[next].classList.add('isActive');
      current = next;
    };
    const sync = () => {
      // Wait under the entry cover (templates.mjs INTRO) so the first image is the one revealed.
      const run = onScreen && !document.hidden && !reduced() && !document.documentElement.classList.contains('isIntro');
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
    document.addEventListener('mk:introend', sync);
  }

  /* ------------------------------------------------------------------ reveals */
  ['.homeInfo', '.homeProjects', '.homeSelected', '.homeAwards'].forEach((s) => reveal(home.querySelector(s)));
})();
