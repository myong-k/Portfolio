/* CAMPFLOW 웹쇼잉 — 휴대폰 3대(M1 캠핑 계획, M2 에너지 예상, M3 여행 리포트 + M4 구간별 결과).
   숫자 기준: 01_기획정리/CAMPFLOW_기획정리.md 3장, 문구: 카피덱.md (모두 예시 가정).
   산식
     주행(왕복) = 편도 100 km ÷ 5.0 km/kWh = 20 kWh = 25% × 2 = 50%
     캠핑 = 박 수 × (밤 12시간 × 시간당 사용 + 낮 기타 2%)   (당일이면 낮 기타 2%만)
       시간당 사용: 보통 1.0%(기획정리), 강 1.25%(차량 히터 1.0 kW ÷ 0.8 kWh, 기획정리 V4), 약 0.75%(0.6 kW, 이 페이지의 가정)
     귀가 후 예상 = 출발 95% − 주행 50% − 캠핑
     상태: 10% 이상 정상, 0% 이상 10% 미만 주의, 0% 미만 위험("N% 부족")
     거리 환산: 1% ≈ 4 km */
(function(){
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const START = 95, DRIVE = 50, RESERVE = 10;
  const RATE = { low: .75, mid: 1, high: 1.25 }, HEAT = { low: '약', mid: '보통', high: '강' }, HN = { low: 0, mid: 1, high: 2 };
  const WK = ['일', '월', '화', '수', '목', '금', '토'];
  const DAY = 864e5, MAXN = 6;
  const dt = (y, m, d) => new Date(y, m, d).getTime();
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()}`; };
  const wk = t => WK[new Date(t).getDay()];

  const P = {
    plan: { s: dt(2026, 11, 12), e: dt(2026, 11, 14), heat: 'mid' }, /* M1에서 고르는 중인 값 */
    month: [2026, 11],
    fc: null, sent: false
  };
  function calc(p){
    const n = p.e ? Math.round((p.e - p.s) / DAY) : 0;
    const camp = n ? n * (12 * RATE[p.heat] + 2) : 2;
    const ret = START - DRIVE - camp;
    return { n, camp, ret, heat: p.heat, s: p.s, e: p.e, st: ret >= RESERVE ? 'ok' : ret >= 0 ? 'warn' : 'bad' };
  }
  const whenM1 = p => p.e ? `${Math.round((p.e - p.s) / DAY)}박 ${Math.round((p.e - p.s) / DAY) + 1}일 · ${md(p.s)} (${wk(p.s)}) – ${md(p.e)} (${wk(p.e)})` : `당일 · ${md(p.s)} (${wk(p.s)})`;
  const rangeTxt = f => f.e ? `${md(f.s)}(${wk(f.s)})–${md(f.e)}(${wk(f.e)})` : `${md(f.s)}(${wk(f.s)})`;

  /* 아이콘: Figma에서 내려받은 path(svg_phone, svg_cockpit). road, send는 내려받기 한도 밖이라 같은 선 굵기로 그렸다 */
  const I = {
    chevL: '<svg class="pi" viewBox="0 0 6.19 10.98"><path d="M5.49 10.28L.7 5.49 5.49.7"/></svg>',
    chevR: '<svg class="pi" viewBox="0 0 6.19 10.98"><path d="M.7 10.28l4.79-4.79L.7.7"/></svg>',
    menu: '<svg class="pi menu" viewBox="0 0 14.17 6.19"><path d="M.7.7h12.77M.7 5.49h12.77"/></svg>',
    logo: '<svg class="pi" viewBox="0 0 13.24 6.92"><path d="M.8 6.12L4.13.8l2.39 3.59 1.73-2.4 4.19 4.13"/></svg>',
    cal: '<svg class="pi" viewBox="0 0 15 16.2"><rect x=".7" y="2.4" width="13.57" height="12.38" rx="2"/><path d="M4.29.7v3.2M10.68.7v3.2M.7 6.99h13.57"/></svg>',
    pin: '<svg class="pi" viewBox="0 0 11.78 15.37"><path d="M5.89 14.67S.7 9.88.7 5.89a5.19 5.19 0 0 1 10.38 0c0 3.99-5.19 8.78-5.19 8.78Z"/><circle cx="5.89" cy="5.89" r="1.92"/></svg>',
    moon: '<svg class="pi" viewBox="0 0 12.96 12.96"><path d="M12.27 8.76A6.2 6.2 0 0 1 4.2.7a6.2 6.2 0 1 0 8.07 8.06Z"/></svg>',
    road: '<svg class="pi" viewBox="0 0 16 16"><path d="M5.2 2L2.6 14M10.8 2l2.6 12M8 2.6v1.8M8 7.1v1.8M8 11.6v1.8"/></svg>',
    tent: '<svg class="pi" viewBox="0 0 14.53 13.07"><path d="M10.19 12.39h3.66L7.27.68.68 12.39h3.66M7.27.68v6.59M4.34 12.39h2.93M4.34 12.39l2.93-5.12M7.27 12.39h2.92M7.27 12.39V7.27M10.19 12.39L7.27 7.27"/></svg>',
    batt: '<svg class="pi" viewBox="0 0 14.9 8.68"><rect x=".68" y=".68" width="11.71" height="7.32" rx="1.83"/><path d="M14.22 3.24v2.2M3.24 2.87V5.8M5.8 2.87V5.8"/></svg>',
    lock: '<svg class="pi" viewBox="0 0 11.6 13.07"><rect x=".68" y="5.8" width="10.25" height="6.59" rx="1.46"/><path d="M2.88 5.8V3.61a2.93 2.93 0 0 1 5.85 0V5.8"/></svg>',
    send: '<svg class="pi" viewBox="0 0 16 16"><path pathLength="1" d="M2 8h8.5M7.6 4.6L11 8l-3.4 3.4M14 3.2v9.6"/></svg>',
    done: '<svg class="pi" viewBox="0 0 16 16"><circle pathLength="1" cx="8" cy="8" r="6.2"/><path pathLength="1" d="M5.2 8.3l1.9 1.9 3.6-3.9"/></svg>',
    ok: '<svg class="pi" viewBox="0 0 8.58 8.58"><circle cx="4.29" cy="4.29" r="3.89"/><path d="M2.56 4.46l1.21 1.21 2.25-2.42"/></svg>',
    warn: '<svg class="pi" viewBox="0 0 21.79 21.79"><path d="M10.9 3.45l8.35 14.35H2.54L10.9 3.45Z"/><path d="M10.9 9.08v4.18M10.9 15.62v.18"/></svg>'
  };
  const SB = `<div class="sb"><b>9:41</b><svg viewBox="0 0 60.7 10.4" fill="#fff"><rect y="6.4" width="2.4" height="3.2" rx=".5"/><rect x="4" y="4.8" width="2.4" height="4.8" rx=".5"/><rect x="8" y="2.8" width="2.4" height="6.8" rx=".5"/><rect x="12" y=".8" width="2.4" height="8.8" rx=".5"/>
    <path d="M25 4.4a7 7 0 0 1 9.4 0M27 6.5a4.1 4.1 0 0 1 5.4 0" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><circle cx="29.7" cy="8.5" r="1"/>
    <rect x="40" y="1.2" width="17.2" height="8.4" rx="2.4" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".8"/><rect x="41.6" y="2.8" width="14" height="5.2" rx="1.2"/><rect x="58.4" y="3.9" width="1.2" height="2.7" rx=".6" opacity=".5"/></svg></div>`;
  const HOME = '<div class="home"></div>';
  const nav = t => `<div class="nav"><button class="back" type="button" aria-label="뒤로">${I.chevL}</button><b>${t}</b></div>`;
  const chip = st => `<span class="pchip">${st === 'ok' ? I.ok : I.warn}<span>${st === 'ok' ? '정상' : st === 'warn' ? '주의' : '위험'}</span></span>`;
  const scale = () => `<div class="scale">${Array.from({ length: 11 }, (_, i) => `<i class="${i % 2 ? '' : 'M'}" style="--p:${i * 10}"></i>`).join('')}${[0, 20, 40, 60, 80, 100].map(v => `<span style="left:${v}%">${v}</span>`).join('')}</div>`;
  const tile = (cls, ic, v, l, d) => `<div class="tile ${cls}">${I[ic]}<b class="tv">${v}</b><span class="tl">${l}</span><span class="td">${d}</span></div>`;
  const shell = (cls, inner) => `<div class="scr ${cls}" data-view="main" data-st="ok"><div class="pbg"></div>${inner}</div><img class="bezel" src="assets/bezel.webp" alt="" loading="lazy" decoding="async">`;
  const $ = (r, s) => r.querySelector(s);
  const flip = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  function tween(el, to, ms){
    const from = parseFloat(el.textContent) || 0;
    if (RM || from === to){ el.textContent = String(to); return; }
    const t0 = performance.now();
    (function f(now){ const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = String(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(f); })(t0);
  }
  function centerOn(el){
    const r = el.getBoundingClientRect(), y = window.scrollY + r.top + r.height / 2 - innerHeight / 2;
    window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
  }

  /* ───────── M1 캠핑 계획 ───────── */
  const el = {};
  function buildPlan(root){
    el.plan = root;
    root.innerHTML = shell('v-plan', `<div class="view v-main">${SB}
      <div class="nav1">${I.menu}<div class="logo">${I.logo}<span>CAMPFLOW</span></div></div>
      <h4 class="ttl">캠핑 계획</h4><p class="sub">일정과 목적지를 정하면 에너지 계획을 만들어요.</p>
      <div class="cal glass"><div class="mon"><button type="button" class="prev" aria-label="이전 달">${I.chevL}</button><b></b><button type="button" class="next" aria-label="다음 달">${I.chevR}</button></div>
        <div class="wk">${WK.map(w => `<span>${w}</span>`).join('')}</div><div class="days"></div></div>
      <div class="sum glass"><div class="row">${I.cal}<div><small>일정</small><b class="when"></b></div></div><hr>
        <div class="row">${I.pin}<div><small>목적지</small><b>홍천 숲속 오토캠핑장(가상) · 편도 100 km</b></div></div></div>
      <div class="heat"><div class="hd">${I.moon}<b>밤 난방 수준</b><span>예상 최저 −3℃</span></div>
        <div class="seg3 glass" role="group" aria-label="밤 난방 수준"><i class="pill"></i>${Object.keys(HEAT).map(h => `<button type="button" data-h="${h}">${HEAT[h]}</button>`).join('')}</div></div>
      <button type="button" class="cta">다음</button>${HOME}</div>`);
    drawMonth(0); drawPlan(false);
    $(root, '.prev').addEventListener('click', () => drawMonth(-1));
    $(root, '.next').addEventListener('click', () => drawMonth(1));
    $(root, '.days').addEventListener('click', ev => {
      const b = ev.target.closest('.d'); if (!b) return;
      const t = +b.dataset.t, p = P.plan;
      /* 첫 번째 누름 = 출발일, 두 번째 누름(출발일 뒤, 최대 6박) = 돌아오는 날 */
      if (!p.e && t > p.s && (t - p.s) / DAY <= MAXN) p.e = t; else { p.s = t; p.e = null; }
      paintDays(); drawPlan(true);
      const nb = $(root, `.d[data-t="${t}"]`); flip(nb, 'pop');
    });
    $(root, '.seg3').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      P.plan.heat = b.dataset.h; drawPlan(true);
    });
    $(root, '.cta').addEventListener('click', () => {
      P.fc = calc(P.plan); P.sent = false;
      drawForecast(true);
      pathOn('fl-plan');
      if (el.fc){ setTimeout(() => { centerOn(el.fc); flip($(el.fc, '.scr'), 'fc-pulse'); }, RM ? 0 : 350); }
    });
  }
  function drawMonth(step){
    const root = el.plan, days = $(root, '.days');
    if (step){ const d = new Date(P.month[0], P.month[1] + step, 1); P.month = [d.getFullYear(), d.getMonth()]; }
    const [y, m] = P.month, first = new Date(y, m, 1).getDay(), cnt = new Date(y, m + 1, 0).getDate(), rows = Math.ceil((first + cnt) / 7);
    $(root, '.mon b').textContent = `${y}년 ${m + 1}월`;
    days.style.setProperty('--rh', rows > 5 ? '2.5rem' : '3.03rem');
    days.style.setProperty('--rg', rows > 5 ? '.3rem' : '.325rem');
    days.innerHTML = '<span></span>'.repeat(first) + Array.from({ length: cnt }, (_, i) => `<button type="button" class="d" data-t="${dt(y, m, i + 1)}">${i + 1}</button>`).join('');
    paintDays();
    if (step){ days.style.setProperty('--dir', step > 0 ? '1.2rem' : '-1.2rem'); flip(days, 'swap'); }
  }
  function paintDays(){
    const p = P.plan, end = p.e || p.s;
    el.plan.querySelectorAll('.d').forEach(b => {
      const t = +b.dataset.t, inr = t >= p.s && t <= end, dow = new Date(t).getDay(), dom = new Date(t).getDate();
      const last = new Date(new Date(t).getFullYear(), new Date(t).getMonth() + 1, 0).getDate();
      b.classList.toggle('in', inr);
      b.classList.toggle('s', inr && (t === p.s || dow === 0 || dom === 1));   /* 줄이 바뀌면 알약이 다시 시작한다 */
      b.classList.toggle('e', inr && (t === end || dow === 6 || dom === last));
      b.setAttribute('aria-pressed', String(inr));
    });
  }
  function drawPlan(anim){
    const root = el.plan, p = P.plan, w = $(root, '.when');
    const txt = whenM1(p);
    if (w.textContent !== txt){ w.textContent = txt; if (anim) flip(w, 'flip'); }
    $(root, '.seg3 .pill').style.setProperty('--n', HN[p.heat]);
    root.querySelectorAll('.seg3 button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.h === p.heat)));
  }

  /* ───────── M2 에너지 예상 ───────── */
  function buildForecast(root){
    el.fc = root;
    root.innerHTML = shell('v-fc', `<div class="view v-main">${SB}${nav('에너지 예상')}
      <span class="hero-l">귀가 후 예상 잔량</span><span class="chipw abs" style="left:1.6rem;top:11.66rem"></span>
      <div class="hero-v num"><span class="rv">17</span><small>%</small><em></em></div>
      <img class="pcar" src="assets/phone_car.webp" alt="" loading="lazy" decoding="async">
      <div class="guide">${I.warn}<span></span></div>
      <div class="brow"><span class="v num">95<small>%</small></span><span class="cap">현재 배터리</span><span class="nt"></span><span class="n">홍천 숲속 오토캠핑장, 편도 100 km</span></div>
      <div class="bar"><i style="background:#FFFFFF"></i><i style="background:#83A7EE"></i><i style="background:#B4BDD6"></i></div>${scale()}
      ${tile('t1', 'road', '50%', '주행(왕복)', '약 200 km')}${tile('t2', 'tent', '', '', '')}${tile('t3', 'batt', '', '남는 양', '')}${tile('t4', 'lock', '10%', '안전 여유', '')}
      <button type="button" class="send">${I.send}<span>차량으로 보내기</span></button>${HOME}</div>`);
    P.fc = calc(P.plan);
    drawForecast(false);
    $(root, '.back').addEventListener('click', () => { if (el.plan) centerOn(el.plan); });
    $(root, '.send').addEventListener('click', send);
  }
  function drawForecast(anim){
    const root = el.fc; if (!root) return;
    const f = P.fc, scr = $(root, '.scr'), bad = f.ret < 0;
    scr.dataset.st = f.st;
    $(root, '.chipw').innerHTML = chip(f.st);
    const rv = $(root, '.rv');
    if (anim) tween(rv, Math.abs(f.ret), 900); else rv.textContent = String(Math.abs(f.ret));
    $(root, '.hero-v em').textContent = bad ? '부족' : '';
    $(root, '.brow .nt').textContent = `${rangeTxt(f)} ${f.n ? `${f.n}박 ${f.n + 1}일` : '당일'}`;
    /* 막대: 100% 눈금 위에 주행, 캠핑, 남는 양. 부족하면 캠핑이 출발 배터리(95%)에서 잘린다 */
    const bars = root.querySelectorAll('.bar i'), campW = Math.min(f.camp, START - DRIVE), rest = Math.max(f.ret, 0);
    [DRIVE, campW, rest].forEach((v, i) => { bars[i].style.width = v > 0 ? `calc(${v}% - .16rem)` : '0'; bars[i].style.marginRight = v > 0 ? '' : '0'; });
    const t2 = $(root, '.t2'), t3 = $(root, '.t3'), t4 = $(root, '.t4');
    $(t2, '.tv').textContent = `${f.camp}%`; $(t2, '.tl').textContent = f.n ? `캠핑(${f.n}박)` : '캠핑(당일)'; $(t2, '.td').textContent = f.n ? `밤 난방 ${HEAT[f.heat]}` : '낮 사용';
    $(t3, '.tv').textContent = bad ? `−${-f.ret}%` : `${f.ret}%`; $(t3, '.td').textContent = bad ? `${-f.ret}% 부족` : `약 ${f.ret * 4} km`;
    $(t4, '.td').textContent = f.st === 'ok' ? '남는 양에 포함' : bad ? '확보하지 못해요' : `${RESERVE - f.ret}% 부족`;
    t4.classList.toggle('alert', f.st !== 'ok');
    /* 정상이 아닐 때만 충전 안내(M2-B). 필요 = 주행 + 캠핑 + 안전 여유 */
    const need = DRIVE + f.camp + RESERVE, g = $(root, '.guide span');
    g.textContent = f.st === 'ok' ? '' : need <= 100 ? `출발 전 ${Math.ceil(need)}% 이상 충전하면 안전 여유 ${RESERVE}%를 지킬 수 있어요.` : `100%까지 충전해도 안전 여유 ${RESERVE}%에 ${Math.ceil(need - 100)}% 모자라요.`;
    const b = $(root, '.send'); b.dataset.s = P.sent ? 'sent' : ''; b.innerHTML = P.sent ? `${I.done}<span>차량으로 보냈어요</span>` : `${I.send}<span>차량으로 보내기</span>`;
    if (anim) [t2, t3, t4].forEach(t => flip($(t, '.tv'), 'flip'));
  }
  function send(){
    const b = $(el.fc, '.send'); if (b.dataset.s) return;
    b.dataset.s = 'sending';
    setTimeout(() => {
      P.sent = true; drawForecast(false);
      const f = P.fc;
      if (window.HMI) HMI.receive({ date: `${md(f.s)}(${wk(f.s)})`, range: rangeTxt(f), ret: f.ret, st: f.st });
      pathOn('fl-send'); pathOn('fl-send2', true);
    }, RM ? 0 : 800);
  }
  function pathOn(id, second){
    const p = document.getElementById(id); if (!p || RM) return;
    p.classList.remove('on', 'd2'); void p.getBoundingClientRect(); p.classList.add('on'); if (second) p.classList.add('d2');
  }

  /* ───────── M3 여행 리포트 + M4 구간별 결과 ───────── */
  const LEGS = [
    ['가는 길', 25, 30, '출발 후 60 km 고속·급가속'],
    ['캠핑', 28, 30, '1일차 밤 온풍기를 함께 쓴 2시간'],
    ['귀가', 25, 23, '정속 주행']
  ];
  function buildReport(root){
    el.rp = root;
    const leg = ([nm, p, a, why], i) => { const d = a - p; return `<div class="tile leg l${i + 1}" style="--i:${i};--p:${p};--a:${Math.min(a, p)};--x:${Math.max(a, p)}">
      <span class="nm">${nm}</span><span class="vv">${p} → ${a}%<em>(${d > 0 ? '+' : '−'}${Math.abs(d)}%p)</em></span>
      <div class="tr">${`<i></i>`}${d > 0 ? '<u></u>' : ''}<b></b></div><span class="why">${why}</span></div>`; };
    root.innerHTML = shell('v-report', `<div class="view v-main">${SB}${nav('여행 리포트')}
      <span class="hero-l">현재 귀가 후 배터리</span><span class="chipw abs" style="left:1.6rem;top:11.66rem">${chip('ok')}</span>
      <div class="hero-v num"><span class="rv">12</span><small>%</small></div>
      <img class="pcar" src="assets/phone_car.webp" alt="" loading="lazy" decoding="async">
      <div class="brow"><span class="v num"><span class="uv">83</span><small>%</small></span><span class="cap">실제 사용</span><span class="nt" style="font-weight:700">예상보다 5%p 더 썼어요</span><span class="n" style="font-size:1.04rem">약 20 km, 밤 난방 5시간만큼</span></div>
      <div class="bar"><i style="background:#DDE3E5;width:78%;margin:0"></i><i style="background:#8A90FF;width:5%;margin:0"></i></div><div class="bar-mark"></div>${scale()}
      ${tile('t1', 'cal', '78%', '예상 사용', '출발 95% 기준')}${tile('t2', 'batt', '83%', '실제 사용', '예상 대비 +5%p')}
      <div class="tile rowt r1">${I.road}<span class="tl">가장 큰 차이</span><span class="td">가는 길 고속 주행</span><b class="tv">+5%p</b></div>
      <button type="button" class="tile rowt r2"><span class="td">구간별 결과 보기</span>${I.chevR}</button>${HOME}</div>
      <div class="view v-detail">${SB}${nav('구간별 결과')}
      <div class="hd1">예상 78% → 실제 83%<em>(+5%p)</em></div><div class="hd2">출발 95% 기준</div>
      <div class="lg"><i></i>예상(눈금)<u></u>실제(막대)</div>
      ${LEGS.map(leg).join('')}
      <div class="tile tip">같은 조건이라면 출발 배터리를 100%로 맞추거나 가는 길을 정속으로 달려 보세요. 약 5%p(20 km) 여유가 생겨요.</div>${HOME}</div>`);
    const scr = $(root, '.scr'), det = $(root, '.v-detail');
    det.inert = true;
    const go = v => { scr.dataset.view = v; det.inert = v !== 'detail'; $(root, '.v-main').inert = v === 'detail'; };
    $(root, '.r2').addEventListener('click', () => go('detail'));
    $(det, '.back').addEventListener('click', () => go('main'));
    $(root, '.v-main .back').addEventListener('click', ev => flip(ev.currentTarget, 'pop'));
    /* 화면에 들어오면 숫자가 올라간다 */
    if (!RM) new IntersectionObserver((es, io) => {
      if (!es[0].isIntersecting) return; io.disconnect();
      [['.rv', 12], ['.uv', 83]].forEach(([s, v]) => { const n = $(root, s); n.textContent = '0'; tween(n, v, 1200); });
    }, { threshold: .5 }).observe(root);
  }

  document.querySelectorAll('.phone[data-app]').forEach(r => ({ plan: buildPlan, forecast: buildForecast, report: buildReport })[r.dataset.app](r));
  if (!RM && el.fc) new IntersectionObserver((es, io) => {
    if (!es[0].isIntersecting) return; io.disconnect();
    const n = $(el.fc, '.rv'), v = Math.abs(P.fc.ret); n.textContent = '0'; tween(n, v, 1200);
  }, { threshold: .5 }).observe(el.fc);

  window.PHONE = { P, calc };
})();
