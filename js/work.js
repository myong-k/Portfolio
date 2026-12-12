/* Work index: category tabs and column layout. Cards are server rendered once and moved between columns. */
(() => {
  const root = document.querySelector('main.work');
  if (!root) return;
  const filters = JSON.parse(document.getElementById('workFilters').textContent);
  const keys = ['All', ...Object.keys(filters)];
  const path = location.pathname;

  const grid2 = root.querySelector(':scope > .workGrid2');
  const cards = [...grid2.querySelectorAll('.workCard')].sort(
    (a, b) => a.style.getPropertyValue('--i') - b.style.getPropertyValue('--i'),
  );
  const tabs = root.querySelector('.workTabs');
  const tabButtons = [...tabs.querySelectorAll('[data-filter]')];

  let filter = 'All';

  const fromSlug = (slug) => keys.find((k) => k !== 'All' && filters[k].slug === slug) || 'All';
  const visible = () => cards.filter((c) => filter === 'All' || c.dataset.cats.split('|').includes(filter));

  function fill(grid, count, list) {
    const cols = Array.from({ length: count }, () => {
      const col = document.createElement('div');
      col.className = 'workColumn';
      return col;
    });
    list.forEach((card, i) => {
      card.style.setProperty('--i', i);
      cols[i % count].appendChild(card);
    });
    grid.replaceChildren(...cols);
  }

  function render() {
    const list = visible();
    // Always two columns, as in the Figma Work frame (the grid scales with the page width).
    fill(grid2, 2, list);

    tabButtons.forEach((button) => {
      const on = button.dataset.filter === filter;
      button.parentElement.classList.toggle('isActive', on);
      button.setAttribute('aria-selected', String(on));
    });
  }

  function readUrl() {
    filter = fromSlug(new URLSearchParams(location.search).get('category'));
  }

  tabButtons.forEach((button) =>
    button.addEventListener('click', () => {
      filter = button.dataset.filter;
      history.replaceState(history.state, '', filter === 'All' ? path : `${path}?category=${filters[filter].slug}`);
      render();
      scrollTo({ top: 0, behavior: 'smooth' });
    }),
  );
  addEventListener('popstate', () => {
    readUrl();
    render();
  });

  readUrl();
  render();

  // work/#slug (About award links): bring that card into view once the columns are filled.
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target && target.classList.contains('workCard')) {
    requestAnimationFrame(() => target.scrollIntoView({ block: 'center', behavior: 'auto' }));
  }
})();
