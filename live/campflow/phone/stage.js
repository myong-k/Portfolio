/* Reveal phones when the frame scrolls into the top-level viewport (same timing as the showing site). */
(function(){
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const els = Array.from(document.querySelectorAll('.phw'));
  if (RM || !('IntersectionObserver' in window)) els.forEach(e => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
    }), { threshold: .18, rootMargin: '0px 0px -6% 0px' });
    els.forEach(e => io.observe(e));
  }
})();
