/* Hover thumbnails for lists marked [data-previews] (Home awards and projects).
   As on minkfolio.com's project list, the row's data-preview image floats below-right of the pointer. */
(() => {
  const lists = [...document.querySelectorAll('[data-previews]')];
  const preview = document.querySelector('.awardPreview');
  if (!lists.length || !preview || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const img = preview.querySelector('img');
  // Move it out of .siteLayer: the footer stacks above that layer and would cut off the lower part of the thumbnail.
  document.body.appendChild(preview);
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  let active = false;
  let frame = 0;

  const follow = () => {
    const ease = window.MK.reduced() ? 1 : 0.18;
    current.x += (target.x - current.x) * ease;
    current.y += (target.y - current.y) * ease;
    // 24px below-right of the pointer; flips side so it never leaves the window.
    const gap = 24 * (parseFloat(getComputedStyle(preview).width) / 280);
    const edge = 16;
    const w = preview.offsetWidth;
    const h = preview.offsetHeight;
    let left = current.x + gap;
    let top = current.y + gap;
    if (left + w > innerWidth - edge) left = current.x - gap - w;
    if (top + h > innerHeight - edge) top = current.y - gap - h;
    preview.style.transform = `translate(${Math.max(edge, left).toFixed(1)}px, ${Math.max(edge, top).toFixed(1)}px)`;
    const moving = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) > 0.5;
    frame = active || moving ? requestAnimationFrame(follow) : 0;
  };

  lists.forEach((list) => {
    list.addEventListener('pointermove', (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!frame) frame = requestAnimationFrame(follow);
    });
    list.querySelectorAll('[data-preview]').forEach((row) => {
      row.addEventListener('pointerenter', (e) => {
        if (!active) {
          current.x = target.x = e.clientX;
          current.y = target.y = e.clientY;
        }
        img.src = row.dataset.preview;
        preview.classList.toggle('isKv', 'previewKv' in row.dataset);
        active = true;
        preview.classList.add('isOn');
        if (!frame) frame = requestAnimationFrame(follow);
      });
      row.addEventListener('pointerleave', () => {
        active = false;
        preview.classList.remove('isOn');
      });
    });
  });
})();
