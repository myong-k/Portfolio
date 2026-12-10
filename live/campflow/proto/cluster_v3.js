/* 클러스터 v3(빛의 물결). 배경 = 사용자 시안(refs/ref_클러스터_주행*.png)에서 글자를 지운 그림. 숫자는 기준 시나리오 V1(정상)·V2(주의).
   CL3.mount(el, 에셋 폴더) → CL3.paint(el, 값, 상태) → CL3.guide(el, {ic, d, u, name, sig}) */
const CL3 = (() => {
  const DATA = {
    ok: { spd: 88, batt: 80, range: 320, arr: 70, ret: 17 },
    warn: { spd: 121, batt: 75, range: 300, arr: 62, ret: 9 }
  };
  const stateOf = v => Math.round(v.ret) < 10 ? 'warn' : 'ok';
  const ICON = {
    turn: '<path d="M6 21v-9a4 4 0 0 1 4-4h9"/><path d="M15 4l4 4-4 4"/>',
    turnL: '<path d="M18 21v-9a4 4 0 0 0-4-4H5"/><path d="M9 4 5 8l4 4"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
  };
  const sv = (p, w = 2.2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  function mount(el, base){
    el.className = 'cl3'; el.dataset.st = 'ok';
    el.innerHTML = `
      <img class="bg" src="${base}/wave_ok.jpg" alt=""><img class="bg wn" src="${base}/wave_warn.jpg" alt="">
      <div class="a clock"><span>−3°C</span><b>15:00</b></div>
      <div class="a gear">
        <svg class="sl" viewBox="0 0 25 21" fill="currentColor"><path d="M0 10.5 10 1v6h15v7H10v6z"/></svg>
        <b>D</b>
        <svg class="sr" viewBox="0 0 25 21" fill="currentColor"><path d="M25 10.5 15 1v6H0v7h15v6z"/></svg>
      </div>
      <div class="a spd" data-k="spd"></div>
      <div class="a kmh">km/h</div>
      <div class="a bat">
        <div class="v"><svg viewBox="0 0 46 24" fill="none" preserveAspectRatio="none"><rect x="1.2" y="1.2" width="39" height="21.6" rx="6" stroke="currentColor" stroke-width="2.4"/><rect x="42.5" y="8" width="3" height="8" rx="1.5" fill="currentColor"/><rect data-k="cell" x="5" y="5" width="25" height="14" rx="3" fill="currentColor"/></svg><span data-k="batt"></span><small>%</small></div>
        <div class="s">약 <span data-k="range"></span> km</div>
      </div>
      <div class="a tbt"><span data-k="tic"></span><div class="v"><span data-k="gd"></span><small data-k="gu"></small></div><div class="s" data-k="gn"></div></div>
      <div class="a cf"><div class="pill"><span class="w" role="img" aria-label="주의">${sv('<path d="M12 3.6 21.4 19.8H2.6z"/><path d="M12 9.6v4.8M12 17.1v.2"/>', 1.8)}</span><span>귀가 후 예상</span><em data-k="ret"></em></div></div>`;
  }
  const q = (el, k) => el.querySelector(`[data-k="${k}"]`);
  function paint(el, v, st){
    el.dataset.st = st;
    q(el, 'spd').textContent = Math.round(v.spd);
    q(el, 'batt').textContent = Math.round(v.batt);
    q(el, 'range').textContent = Math.round(v.range);
    q(el, 'cell').setAttribute('width', (31 * v.batt / 100).toFixed(1));
    q(el, 'ret').textContent = Math.round(v.ret) + '%';
  }
  function guide(el, g){
    const k = g.ic + g.d + g.u + g.name + g.sig;
    if (el._g === k) return; el._g = k;
    q(el, 'tic').innerHTML = sv(ICON[g.ic] || ICON.turn, 1.5).replace('<svg', '<svg style="position:absolute;left:-12.7px;top:4.7px;width:66px;height:66px"');
    q(el, 'gd').textContent = g.d; q(el, 'gu').textContent = g.u; q(el, 'gn').textContent = g.name;
    el.querySelector('.gear .sl').classList.toggle('on', g.sig < 0);
    el.querySelector('.gear .sr').classList.toggle('on', g.sig > 0);
  }
  return { DATA, stateOf, mount, paint, guide };
})();
