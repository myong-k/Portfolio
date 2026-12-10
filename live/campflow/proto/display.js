/* CAMPFLOW 전체 디스플레이 프로토타입 (display.html)
   와이드 화면 3000 × 700 = 클러스터 1400(보는 곳) + 센터 1600(누르는 곳).
   주행(21_와이드_3D) → P 캠핑장 도착(V3 다시 계산) → 캠핑(22_캠핑모드) V4 위험 → V5 정상을 한 화면으로 잇는다.
   - 차량 화면은 제어 장치가 아니다(11/30 규칙 1·2). 독 탭은 화면 전환만, 차량 시트는 상태만 보여 준다.
   - 에너지 숫자는 "시연 조작"(실제 상황 흉내)으로만 바뀐다. 화면을 눌러서 바뀌지 않는다(규칙 3).
   - 전환 시간은 15번 프로토타입과 같다: 모드 0.9초, 시트 0.35초(SkyUI 카드 확장 레시피). */
(() => {
  const $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = { mode: RM ? 0 : 900, sheet: RM ? 0 : 350 };
  const E = {
    io3: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    in: t => t * t * t,
    out: t => 1 - Math.pow(1 - t, 3)
  };
  const clamp = t => Math.min(1, Math.max(0, t));
  const iv = (t, a, b, f = x => x) => f(clamp((t - a) / (b - a)));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = ms => sleep(RM ? 0 : ms);
  function animate(ms, step){
    step(0);
    if (!ms){ step(1); return Promise.resolve(); }
    return new Promise(res => {
      const t0 = performance.now();
      const f = now => { const t = clamp((now - t0) / ms); step(t); t < 1 ? requestAnimationFrame(f) : res(); };
      requestAnimationFrame(f);
    });
  }
  const tween = (ms, fn) => animate(RM ? 0 : ms, t => fn(E.io3(t)));
  const op = (els, v) => els.forEach(e => { e.style.opacity = v; });

  const IC = {
    home: '<path d="M4 11.5 12 4.5l8 7V20h-5.5v-5.5h-5V20H4z"/>', navi: '<path d="M12 3.5 19.5 20 12 16.5 4.5 20z"/>',
    music: '<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
    car: '<path d="M5 16V12.5l1.8-4.5a2 2 0 0 1 1.9-1.3h6.6a2 2 0 0 1 1.9 1.3L19 12.5V16M3.5 16h17v2.5h-17zM7.5 13.5h2M14.5 13.5h2"/>',
    apps: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    turn: '<path d="M6 21v-9a4 4 0 0 1 4-4h9"/><path d="M15 4l4 4-4 4"/>', turnL: '<path d="M18 21v-9a4 4 0 0 0-4-4H5"/><path d="M9 4 5 8l4 4"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.8 2.8L16 9.6"/>',
    warn: '<path d="M12 3.8 21.2 19.6H2.8z"/><path d="M12 10v4.6M12 17.2v.2"/>',
    risk: '<circle cx="12" cy="12" r="9"/><path d="M12 7.2v6M12 16.6v.2"/>',
    tip: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/>',
    heat: '<path d="M8 4c-1.5 2 1.5 3.5 0 6M12 4c-1.5 2 1.5 3.5 0 6M16 4c-1.5 2 1.5 3.5 0 6"/><rect x="4" y="13" width="16" height="7" rx="2"/>',
    fan: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.6"/><path d="M12 10.4c0-3 1-4.6 3-4.6M13.6 12c3 0 4.6 1 4.6 3M12 13.6c0 3-1 4.6-3 4.6M10.4 12c-3 0-4.6-1-4.6-3"/>',
    idea: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2v.2h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    bolt: '<path d="M13.2 3 5.5 13.4h5.8L10.6 21l7.9-10.6h-5.9z"/>',
    tent: '<path d="M12 4 3 20h18zM12 4v16M12 13l-4 7M12 13l4 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>', pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    prev: '<path d="M7 5v14M19 5.5v13L9.5 12z"/>', next: '<path d="M17 5v14M5 5.5v13L14.5 12z"/>',
    bt: '<path d="M7 7.5l10 9-5 4.5V3l5 4.5-10 9"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.5 3.5-5.5 7-5.5s6.2 2 7 5.5"/>',
    batt: '<rect x="3" y="7" width="16" height="10" rx="2.5"/><path d="M21.5 10.5v3M6.5 10v4M10 10v4"/>',
    set: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    trunk: '<path d="M3 15.5h18v3H3zM5 15.5l2-6h7l5 3.5M14 9.5 20 5"/>',
    port: '<rect x="4" y="5" width="12" height="14" rx="3"/><path d="M8.5 10v2M11.5 10v2M10 15v-1M16 9h2.5a1.5 1.5 0 0 1 1.5 1.5V17"/>',
    plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4"/>',
    lamp: '<path d="M6 13a6 6 0 1 1 12 0H6zM9 17h6M10.5 20h3"/>',
    mirror: '<path d="M4 8.5a3 3 0 0 1 3-3h6.5a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM16.5 10H20v4h-3.5"/>',
    window: '<path d="M4 18V9.5L9 5h9.5A1.5 1.5 0 0 1 20 6.5V18zM4 12.5h16"/>',
    utility: '<path d="M12 4 3 20h18zM12 4v16M12 13l-4 7M12 13l4 7"/>'
  };
  const ic = (n, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

  /* 지금 상태. mode = drive | camp, drive = v1 | v2, camp = v3 | v4 | v5 */
  const S = { mode: 'drive', view: 'navi', drive: 'v1', camp: 'v3', sheet: null, busy: false, stopping: false, arrived: false,
              rD: true, rC: false, hk: 0, demo: 0, playing: true, track: 0, pos: 42, call: 'idle', callT0: 0 };
  window.CFDISP = S;   /* 확인용 */
  /* 끼워 넣기(웹쇼잉 페이지용): 주소 끝 #embed=cluster | center | camp
     한 구역만 화면에 꽉 차게 보이고 그 구역에 필요한 3D만 켠다. 부모 창이 {cf:'play'|'pause'}를 보내 화면에 보일 때만 그린다 */
  const EMB = (location.hash.match(/embed=(cluster|center|camp)/) || [])[1] || '';
  const VIEWR = { cluster: { x: 0, w: 1400 }, center: { x: 1400, w: 1600 } }[EMB] || { x: 0, w: 3000 };
  const SIM = EMB === 'cluster';   /* 클러스터만 보일 때는 3D 지도 없이 주행 값만 계산한다 */
  const lyD = $('lyD'), lyC = $('lyC'), clDw = $('clDw'), clCw = $('clCw');

  /* ───────── 주행(21_와이드_3D와 같은 그림과 값) ───────── */
  const clD = $('clD');
  CL3.mount(clD, 'assets');
  const spdEl = clD.querySelector('[data-k="spd"]'), gearEl = clD.querySelector('.gear b');
  const WHY = { ok: '지금처럼 달리면 예상한 일정을 지킬 수 있어요', warn: '가는 길에 예상보다 8% 더 썼어요' };
  $('pin').innerHTML = ic('pin', 1.9);
  $('ti').innerHTML = ic('turn', 2);
  let val = { ...CL3.DATA.ok }, dst = 'ok', draf = 0;
  /* 실시간 소비: 달린 거리만큼 배터리가 줄어든다. 효율은 속도에 따라(88 km/h = 1%당 4 km, 121 km/h ≈ 2.9 km).
     예상대로 달리면(plan = 1%당 4 km) 도착·귀가 후 예상은 그대로이고, 더 쓰면 그만큼 내려간다 */
  const use = { d: 0, plan: 0 };
  const kpp = v => 4 * 88 / Math.max(60, v);
  const DEMO = 5;   /* 시연용: 배터리가 실제보다 5배 빨리 준다(눈에 보이게). 도착 예상 아래로는 내려가지 않는다 */
  function live(){
    const extra = use.d - use.plan, arr = val.arr - extra, b = Math.max(arr, val.batt - use.d);
    return { spd: val.spd, batt: b, range: val.range * b / val.batt, arr, ret: val.ret - extra };
  }
  /* 속도는 도로 흐름에 따라 천천히 오르내린다(±6 km/h). 회전 전후 감속은 NAV가 한다 */
  const wob = t => 3.4 * Math.sin(t * .31) + 1.9 * Math.sin(t * .83 + 1.3) + .9 * Math.sin(t * 2.1 + .4);

  /* 여행 에너지 막대(주행). 가는 길 · 캠핑 2박 28 · 귀가 25 · 남는 양 · 충전 안 된 5 */
  const BW = 436, XD = u => u * BW / 100;
  const COL = { lav: '#B9AEFF', blue: '#7C90F6', pale: '#EEEAFF', amb: '#F88330' };
  /* 색은 둘만: 쓴 양 = 라벤더, 앞으로 쓸 양 = 옅은 흰색. 주의일 때만 더 쓴 칸이 상태색 */
  const FUT = 'rgba(255,255,255,.13)';
  function drawBarD(v, st){
    const used = 95 - v.batt, go = 95 - v.arr, cEnd = go + 28, hEnd = cEnd + 25;
    const Y = 30, Hh = 16, g = 1.5;
    let s = '<defs>';
    [[0, go], [go, cEnd], [cEnd, hEnd], [hEnd, 95], [95, 100]].forEach(([a, b], k) => { s += `<clipPath id="dg${k}"><rect x="${XD(a) + (k ? g : 0)}" y="${Y}" width="${Math.max(0, XD(b) - XD(a) - (k ? g : 0) - (k < 4 ? g : 0))}" height="${Hh}" rx="5"/></clipPath>`; });
    s += '</defs>';
    s += `<rect x="0" y="${Y + 2}" width="${XD(used)}" height="${Hh - 4}" rx="5" fill="${COL.lav}" opacity=".75" style="filter:blur(5px)"/>`;
    const r = (k, a, b, fill, o = 1) => `<rect clip-path="url(#dg${k})" x="${XD(a)}" y="${Y}" width="${Math.max(0, XD(b) - XD(a))}" height="${Hh}" fill="${fill}" fill-opacity="${o}"/>`;
    s += r(0, 0, Math.min(go, 25), COL.lav, .35) + (go > 25.05 ? r(0, 25, go, COL.amb, .7) : '') + r(0, 0, used, COL.lav);
    s += r(1, go, cEnd, FUT) + r(2, cEnd, hEnd, FUT) + r(3, hEnd, 95, FUT) + r(4, 95, 100, '#FFFFFF', .05);
    s += `<rect class="sbox" x="${XD(85)}" y="${Y - 5}" width="${XD(10)}" height="${Hh + 10}" rx="7" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.5" stroke-dasharray="4 4"/>`;   /* 홈에서는 숨긴다 */
    s += `<text x="${XD(95)}" y="${Y + Hh + 28}" text-anchor="end" font-size="14" fill="rgba(228,222,255,.6)">안전 여유 10%</text>`;
    const lab = (u, name) => `<text x="${XD(u) + (u ? 5 : 0)}" y="16" font-size="14" fill="rgba(228,222,255,.62)">${name}</text>`;
    s += lab(0, '가는 길') + lab(go, '캠핑 2박') + lab(cEnd, '귀가');
    s += `<circle cx="${XD(used)}" cy="${Y + Hh / 2}" r="10" fill="#FFFFFF" opacity=".6" style="filter:blur(5px)"/>`;
    s += `<line x1="${XD(used)}" x2="${XD(used)}" y1="${Y - 7}" y2="${Y + Hh + 7}" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>`;
    s += `<text x="${XD(used)}" y="${Y + Hh + 28}" text-anchor="middle" font-size="15" fill="#F3F0FF">지금 <tspan font-weight="600">${Math.round(v.batt)}%</tspan></text>`;
    $('barD').innerHTML = s;
  }
  function paintDrive(){
    const L = live();
    dst = CL3.stateOf(L);
    CL3.paint(clD, L, dst);
    spdEl.textContent = Math.round(NAV.st.cur);
    lyD.dataset.st = dst; NAV.tone(dst);
    const q = k => lyD.querySelector(`[data-k="${k}"]`);
    q('chip').innerHTML = `${ic(dst)}<span>${dst === 'ok' ? '정상' : '주의'}</span>`;
    q('arr').textContent = $('arr2').textContent = Math.round(L.arr) + '%';
    q('why').textContent = WHY[dst];
    q('ret').innerHTML = `${Math.round(L.ret)}<small>%</small>`;
    drawBarD(L, dst);
  }
  /* V1 ↔ V2: 값이 굴러가며 바뀐다. 고속 주행은 2.6초, 돌아올 때 1.2초 */
  function driveTo(key){
    if (S.mode !== 'drive' || S.stopping) return;
    S.drive = key; cancelAnimationFrame(draf);
    /* 끼운 클러스터(지도 없음): 주의(고속 주행)에서는 다음 회전을 10 km 앞에 둬서 121 km/h가 오래 간다. 정상으로 돌아오면 1.2 km 앞 */
    if (EMB === 'cluster'){ if (key === 'v2') NAV.far(10000); else NAV.far(1200, 'less'); }
    const from = { ...val }, to = CL3.DATA[key === 'v2' ? 'warn' : 'ok'], t0 = performance.now(), ms = RM ? 0 : key === 'v2' ? 2600 : 1200;
    const step = now => {
      const t = ms ? Math.min(1, (now - t0) / ms) : 1, g = E.io3(t);
      for (const k of Object.keys(val)) val[k] = from[k] + (to[k] - from[k]) * g;
      paintDrive();
      if (t < 1) draf = requestAnimationFrame(step);
    };
    draf = requestAnimationFrame(step);
    sync();
  }
  const dist = m => m >= 1000 ? [(m / 1000).toFixed(1), 'km'] : [String(Math.max(0, Math.round(m / 10) * 10)), 'm'];
  let lastT = '', lastSpd = '', paintT = 0;
  function driveFrame(dt){
    const s0 = NAV.st.odo;
    const spd = S.stopping ? 0 : val.spd + (RM ? 0 : wob(NAV.st.t));
    if (SIM){ if (!RM) NAV.step(dt, spd); } else NAV.frame(dt, spd, RM);
    const km = (NAV.st.odo - s0) / 1000;
    if (km > 0){ use.d += DEMO * km / kpp(NAV.st.cur); use.plan += DEMO * km / 4; }
    if ((paintT += dt) > .2){ paintT = 0; paintDrive(); }   /* 배터리·주행가능거리·막대는 0.2초마다 */
    const v = NAV.view(), d = dist(v.dist);
    CL3.guide(clD, { ic: v.ic, d: d[0], u: d[1], name: v.a, sig: S.stopping ? 0 : v.sig });
    const tk = v.ic + d[0] + d[1] + v.b;
    if (tk !== lastT){ lastT = tk; $('ti').innerHTML = ic(IC[v.ic] ? v.ic : 'turn', 2); $('td').textContent = d[0]; $('tu').textContent = d[1]; $('tn').textContent = v.b; }
    const rem = `${(v.remain / 1000).toFixed(1)} km`; if ($('rem').textContent !== rem) $('rem').textContent = $('rem2').textContent = rem;
    const sp = String(Math.round(NAV.st.cur)); if (sp !== lastSpd){ spdEl.textContent = sp; lastSpd = sp; }
    /* 40 km를 다 달리면 "P 캠핑장 도착"과 같은 전환 */
    if (NAV.st.arrived && EMB){ navReset(); use.d = use.plan = 0; lastT = ''; return; }   /* 끼워 넣은 화면은 처음부터 다시 달린다 */
    if (NAV.st.arrived && S.mode === 'drive' && !S.arrived){ S.arrived = true; stopDemo(); guarded(toCamp); }
  }

  /* ───────── 캠핑(22_캠핑모드와 같은 그림과 값) ─────────
     기준 시나리오(기획정리 3.4, 카피덱 3장). %는 모두 배터리 %.
     V3 16:00 도착 65% → 캠핑에 쓸 수 있는 양 65 − 25 − 10 = 30, 귀가 후 65 − 28 − 25 = 12
     V4 22:00 59%, 앞으로 46 → 59 − 46 − 25 = −12(12% 부족) / V5 22:10 앞으로 24 → 10 */
  const SC = {
    v3: { clock: 16 * 60, batt: 65, rate: null, exp: 28, ret: 12, heatShare: 62, fan: 0, heat: 0 },
    v4: { clock: 22 * 60, batt: 59, rate: 2.0, exp: 46, ret: -12, heatShare: 62, fan: 1, heat: 1 },
    v5: { clock: 22 * 60 + 10, batt: 59, rate: 1.0, exp: 24, ret: 10, heatShare: 100, fan: 0, heat: .8 }
  };
  const COPY = {
    msg: { v3: '밤 난방 보통이면 그대로 지낼 수 있어요', v4: '이대로 쓰면 12.14(월) 새벽 2시쯤부터 귀가용 배터리를 쓰게 돼요', v5: '이 상태면 밤새 켜 둬도 귀가 후 10% 남아요' },
    basis: { v3: '도착 기준 다시 계산', v4: '최근 10분 사용 기준', v5: '최근 10분 사용 기준' },
    en: { v3: '예상대로 쓸 때', v4: '지금처럼 쓸 때', v5: '지금처럼 쓸 때' },
    guide: '온풍기를 끄고 히터를 한 단계 낮추면 귀가 후 약 10% 남아요',
    notice: '온풍기 전원이 꺼지고 히터 출력이 줄어든 것을 확인했어요'
  };
  const NAME = { ok: '정상', warn: '주의', risk: '위험' };
  const stateOf = r => r < 0 ? 'risk' : r < 10 ? 'warn' : 'ok';
  const cur = { ...SC.v3, st: 'ok' };
  const clC = $('clC');
  $('icHeat').innerHTML = ic('heat'); $('icFan').innerHTML = ic('fan');

  /* 여행 에너지 막대(캠핑). 가는 길 30(실제) · 캠핑(쓴 양 + 앞으로 쓸 양) · 귀가 25 · 남는 양. 오른쪽 끝 95 = 배터리 0% */
  const BX = u => u * 360 / 95;
  const STC = { ok: '#B9A4FF', warn: '#FFBD5C', risk: '#FF6B74' };
  function drawBarC(exp, st){
    const go = 30, used = 95 - cur.batt, plan = go + 28, cEnd = used + exp, hEnd = cEnd + 25, sc = STC[st];
    const Y = 34, Hh = 18, g = 1.5;
    let s = '<defs>';
    [[0, go], [go, cEnd], [cEnd, Math.min(hEnd, 95)], [hEnd, 95]].forEach(([a, b], k) => { s += `<clipPath id="cg${k}"><rect x="${BX(a) + (k ? g : 0)}" y="${Y}" width="${Math.max(0, BX(b) - BX(a) - (k ? g : 0) - g)}" height="${Hh}" rx="5"/></clipPath>`; });
    s += `<pattern id="chat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${STC.risk}" fill-opacity=".18"/><line x1="0" y1="0" x2="0" y2="6" stroke="${STC.risk}" stroke-width="2.4"/></pattern></defs>`;
    s += `<rect x="0" y="${Y}" width="${BX(95)}" height="${Hh}" rx="5" fill="#FFFFFF" fill-opacity=".05"/>`;
    s += `<rect x="0" y="${Y + 2}" width="${BX(used)}" height="${Hh - 4}" rx="5" fill="${COL.lav}" opacity=".7" style="filter:blur(5px)"/>`;
    const r = (k, a, b, fill, o = 1) => b - a > .01 ? `<rect clip-path="url(#cg${k})" x="${BX(a)}" y="${Y}" width="${BX(b) - BX(a)}" height="${Hh}" fill="${fill}" fill-opacity="${o}"/>` : '';
    s += r(0, 0, go, COL.lav);
    s += r(1, go, used, COL.lav) + r(1, used, cEnd, FUT);
    if (st !== 'ok' && cEnd > plan + .05) s += r(1, Math.max(plan, used), cEnd, sc, .55);
    s += r(2, cEnd, Math.min(hEnd, 95), FUT);
    if (95 - hEnd > .05) s += r(3, hEnd, 95, FUT);
    if (hEnd > 95.05) s += `<rect x="${BX(95) + 2}" y="${Y}" width="${Math.max(0, BX(hEnd) - BX(95) - 2)}" height="${Hh}" rx="5" fill="url(#chat)" stroke="${STC.risk}" stroke-width="1.5"/>`;
    const lab = (u, name) => `<text x="${BX(u) + (u ? 5 : 0)}" y="16" font-size="14" fill="rgba(228,222,255,.62)">${name}</text>`;
    s += lab(0, '가는 길') + lab(go, '캠핑 2박') + lab(cEnd, '귀가');
    s += `<circle cx="${BX(used)}" cy="${Y + Hh / 2}" r="10" fill="#FFFFFF" opacity=".6" style="filter:blur(5px)"/>`;
    s += `<line x1="${BX(used)}" x2="${BX(used)}" y1="${Y - 7}" y2="${Y + Hh + 7}" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>`;
    s += `<text x="${BX(used)}" y="${Y + Hh + 30}" text-anchor="middle" font-size="15" fill="#F3F0FF">지금 <tspan font-weight="600">${Math.round(cur.batt)}%</tspan></text>`;
    if (hEnd - 95 >= .5) s += `<text x="${(BX(95) + BX(hEnd)) / 2 + 1}" y="${Y + Hh + 30}" text-anchor="middle" font-size="15" font-weight="600" fill="${STC.risk}">${Math.round(hEnd - 95)}% 부족</text>`;
    else s += `<text x="${BX(95)}" y="${Y + Hh + 30}" text-anchor="end" font-size="14" fill="rgba(228,222,255,.6)">안전 여유 10%</text>`;
    $('barC').innerHTML = s;
  }
  /* 기기 비중 막대(센서 값) */
  function drawShare(h){
    const f = 100 - h, W = 436, x1 = W * h / 100;
    let s = `<rect x="0" y="0" width="${W}" height="14" rx="5" fill="#FFFFFF" fill-opacity=".05"/>`;
    s += `<rect x="0" y="0" width="${Math.max(0, x1 - (f > .5 ? 1.5 : 0))}" height="14" rx="5" fill="#B9AEFF"/>`;
    if (f > .5) s += `<rect x="${x1 + 1.5}" y="0" width="${Math.max(0, W - x1 - 1.5)}" height="14" rx="5" fill="rgba(228,222,255,.42)"/>`;
    $('share').innerHTML = s;
    $('pHeat').textContent = Math.round(h) + '%';
    const off = f < .5;
    $('rowFan').classList.toggle('off', off);
    $('pFan').textContent = off ? '꺼짐' : Math.round(f) + '%';
  }
  const fmtClock = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  function paintClock(){ $('clk').textContent = fmtClock(Math.round(cur.clock)); }
  function paintBatt(){ $('battC').textContent = Math.round(cur.batt); $('cellC').setAttribute('width', (31 * cur.batt / 100).toFixed(1)); }
  function paintHero(){ const r = Math.round(cur.ret); $('heroN').textContent = Math.abs(r); $('heroX').hidden = r >= 0; }
  /* 클러스터 오른쪽: 도착 직후(V3)에는 캠핑에 쓸 수 있는 양, 장비를 쓰기 시작하면 시간당 % */
  let rateMode = '';
  function paintRate(animate){
    const avail = cur.rate == null, mode = avail ? 'avail' : 'rate';
    const apply = () => {
      if (mode !== rateMode){ rateMode = mode; $('rateIc').innerHTML = avail ? IC.tent : IC.bolt; $('rateU').textContent = avail ? '%' : '% / 시간'; }
      $('rate').textContent = avail ? String(Math.round(cur.batt - 35)) : cur.rate.toFixed(1);
      $('rateS').textContent = avail ? '캠핑에 쓸 수 있는 양 (예상 35%)' : cur.rate > 1.05 ? '지금 사용 (예상 1.0%)' : '지금 사용, 예상과 같아요';
    };
    if (animate && !RM && mode !== rateMode){ const b = $('rateBox'); b.classList.add('swap'); setTimeout(() => { apply(); b.classList.remove('swap'); }, 260); }
    else apply();
  }
  function paintFoot(fresh){
    const ok = cur.st === 'ok';
    $('footIc').innerHTML = ic(ok ? 'ok' : 'idea');
    $('footT').textContent = ok ? COPY.notice : COPY.guide;
    $('foot').classList.toggle('fresh', !!fresh);
  }
  let freshT = 0, rcT = 0;
  function paintStateC(animate){
    const st = cur.st, sc = S.camp;
    clC.dataset.st = st; lyC.dataset.st = st; CAMP.tone(st);
    $('pillW').innerHTML = `${ic(st, 2)}${NAME[st]}`; $('pillB').textContent = COPY.basis[sc];
    $('chipC').innerHTML = `${ic(st)}<span>${NAME[st]}</span>`;
    const swap = (el, fn) => { if (!animate || RM){ fn(); return; } el.classList.add('swap'); setTimeout(() => { fn(); el.classList.remove('swap'); }, 260); };
    swap($('hero'), paintHero);
    swap($('msg'), () => { $('msg').textContent = COPY.msg[sc]; });
    if (sc !== 'v3') swap($('foot'), () => paintFoot(st === 'ok' && animate));
    clearTimeout(freshT);
    if (st === 'ok' && animate && sc === 'v5') freshT = setTimeout(() => $('foot').classList.remove('fresh'), 8000);   /* 감지 알림 8초 */
    if (st === 'risk'){ const w = $('pillW'); w.classList.remove('pulse'); void w.offsetWidth; w.classList.add('pulse'); }
    drawBarC(cur.exp, st);
  }
  function setSceneC(key, animate = false){
    S.camp = key; Object.assign(cur, SC[key]); cur.st = stateOf(cur.ret);
    lyC.dataset.sc = key;
    CAMP.devices({ fan: cur.fan, heat: cur.heat });
    CAMP.daylight(key === 'v3' ? 1 : 0, true);   /* V3 16:00 = 해질녘, V4·V5 22시 = 밤 */
    drawShare(cur.heatShare);
    paintClock(); paintBatt(); paintRate(animate); paintStateC(animate);
    sync();
  }
  /* V3 → V4: 저녁이 되어 사용자가 차량 히터와 텐트 온풍기를 켰다(실제 행동). 22:00에 다시 계산하면 위험 */
  async function toV4(){
    if (S.mode !== 'camp' || S.camp === 'v4') return;
    S.busy = true;
    if (S.camp === 'v5'){ setSceneC('v4', true); S.busy = false; sync(); return; }
    S.camp = 'v4'; lyC.dataset.sc = 'v4'; sync();
    $('foot').classList.add('swap'); $('foot').classList.remove('fresh');
    drawShare(62); cur.fan = 1; cur.heat = 1; CAMP.devices({ fan: 1, heat: 1 });
    cur.rate = 2.0; paintRate(true);
    const b0 = cur.batt, c0 = cur.clock;
    await tween(2400, t => {
      cur.clock = c0 + (SC.v4.clock - c0) * t; cur.batt = b0 + (SC.v4.batt - b0) * t;
      cur.exp = 28 - (65 - cur.batt);   /* 예상대로라면 쓴 만큼 앞으로 쓸 양이 줄어든다 */
      const dk = Math.min(1, Math.max(0, (19 * 60 - cur.clock) / 180));   /* 16:00 해질녘 → 19:00 밤 */
      CAMP.daylight(dk * dk * (3 - 2 * dk), true);
      paintClock(); paintBatt(); drawBarC(cur.exp, cur.st);
    });
    const e0 = cur.exp;
    Object.assign(cur, SC.v4); cur.st = stateOf(cur.ret); cur.exp = e0;
    paintClock(); paintBatt(); paintRate(); paintStateC(true);
    await tween(1400, t => { cur.exp = e0 + (SC.v4.exp - e0) * t; drawBarC(cur.exp, cur.st); });
    S.busy = false; sync();
  }
  /* V4 → V5: 사용자가 텐트에서 온풍기를 끄고 차량 히터를 한 단계 낮춘다(22_캠핑모드와 같은 순서) */
  async function toV5(){
    if (S.mode !== 'camp' || S.camp === 'v5') return;
    if (S.camp === 'v3'){ await toV4(); await wait(1200); }
    S.busy = true; sync();
    CAMP.devices({ fan: 0, heat: .8 }); cur.fan = 0; cur.heat = .8;
    await tween(1100, t => drawShare(62 + 38 * t));
    /* 시간당 %는 최근 10분 평균이라 천천히 따라온다. 그동안 상태는 바꾸지 않는다 */
    await tween(2800, t => { cur.clock = SC.v4.clock + Math.floor(10 * t + 1e-6); cur.rate = 2.0 - t; paintClock(); paintRate(); });
    S.camp = 'v5'; lyC.dataset.sc = 'v5';
    Object.assign(cur, SC.v5); cur.st = stateOf(cur.ret);
    const e0 = SC.v4.exp; cur.exp = e0;
    paintClock(); paintRate(); paintStateC(true);
    await tween(1400, t => { cur.exp = e0 + (SC.v5.exp - e0) * t; drawBarC(cur.exp, cur.st); });
    S.busy = false; sync();
  }
  /* 3D 위 이름표 */
  let tagOff = null;
  const tagCar = $('tagCar'), tagTent = $('tagTent');
  function placeTag(el, p){ if (!p) return; el.style.transform = `translate(${(p[0] - el.offsetWidth / 2).toFixed(1)}px,${(p[1] - el.offsetHeight).toFixed(1)}px)`; }
  function campFrame(dt){
    CAMP.frame(dt, RM);
    placeTag(tagCar, CAMP.anchor('car')); placeTag(tagTent, CAMP.anchor('tent'));
    const off = $('rowFan').classList.contains('off');   /* 온풍기 이름표는 기기 비중 줄(센서 값)을 따른다 */
    if (off !== tagOff){ tagOff = off; tagTent.classList.toggle('off', off); $('tagTentT').textContent = off ? '온풍기 꺼짐' : '온풍기 (V2L)'; }
  }

  /* ───────── 모드 전환: 주행(D) ↔ 캠핑(P) ─────────
     들어오는 화면을 위에 두고 그 화면만 움직인다(가운데에서 어두워지지 않게).
     나가는 글자·카드 0–40% 사라짐, 들어오는 글자·카드 65–100% 나타남, 센터 3D는 0.94 → 1로 커지며 밀고 들어온다 */
  async function swapMode(to){
    const inC = to === 'camp' ? clCw : clDw, outC = to === 'camp' ? clDw : clCw;
    const inL = to === 'camp' ? lyC : lyD, outL = to === 'camp' ? lyD : lyC;
    S.rD = S.rC = true;
    inC.classList.remove('off'); inL.classList.remove('off');
    inC.style.zIndex = inL.style.zIndex = 2; outC.style.zIndex = outL.style.zIndex = 1;
    inL.classList.add('nt'); outL.classList.add('nt');
    const inT = [...inC.querySelectorAll('.a')], outT = [...outC.querySelectorAll('.a')];
    /* 이름표(.labs, .tags)는 레이어와 함께 나타난다. 들어오는 쪽에 넣으면 V3에서 숨긴 이름표가 보인다 */
    const inK = visCards(inL), outK = [...visCards(outL), ...outL.querySelectorAll('.labs, .tags')];
    const d0 = dockL, d1 = to === 'camp' ? DOCK.camp : lerp(DOCKN, DOCK.home, S.hk);
    await animate(T.mode, t => {
      const bg = E.io(t), o = iv(t, 0, .4, E.in), i = iv(t, .65, 1, E.out), g = E.io3(t);
      inC.style.opacity = bg; outC.style.opacity = 1 - bg; op(inT, i); op(outT, 1 - o);   /* 캠핑 클러스터는 배경이 투명(3D가 비친다) */
      dockTo(lerp(d0, d1, g));
      inL.style.opacity = bg; inL.style.transform = `scale(${lerp(.94, 1, g)})`;
      outL.style.transform = `scale(${lerp(1, 1.04, g)})`;
      op(outK, 1 - o);
      inK.forEach(e => { e.style.opacity = i; e.style.translate = `0 ${((1 - i) * 14).toFixed(1)}px`; });
    });
    S.mode = to;
    outC.classList.add('off'); outL.classList.add('off');
    for (const e of [inC, outC, inL, outL, ...inT, ...outT, ...inK, ...outK]){ e.style.opacity = ''; e.style.transform = ''; e.style.translate = ''; e.style.zIndex = ''; }
    inL.classList.remove('nt'); outL.classList.remove('nt');
    S.rD = to === 'drive'; S.rC = to === 'camp';
    markDock();
  }
  /* P 캠핑장 도착: 차가 서고 P단이 되면 캠핑 화면으로. 도착 배터리로 다시 계산(V3) */
  async function toCamp(){
    if (S.mode !== 'drive') return;
    S.busy = true;
    if (S.sheet) await closeSheet(true);
    cancelAnimationFrame(draf);
    S.stopping = true; sync();
    const c0 = NAV.st.cur;
    await tween(1500, t => { NAV.st.cur = c0 * (1 - t); });
    NAV.st.cur = 0; spdEl.textContent = '0'; lastSpd = '0';
    gearEl.textContent = 'P';
    clD.querySelectorAll('.gear svg').forEach(e => e.classList.remove('on'));
    await wait(450);
    setSceneC('v3');
    cur.ret = 17; paintHero();   /* 출발 전 예상에서 시작해 도착 기준 12%로 내려간다 */
    $('rcFoot').classList.remove('fresh');
    CAMP.snap();
    await swapMode('camp');
    await tween(800, t => { cur.ret = 17 - 5 * t; paintHero(); });
    cur.ret = 12; paintHero();
    $('rcFoot').classList.add('fresh');
    clearTimeout(rcT); rcT = setTimeout(() => $('rcFoot').classList.remove('fresh'), 8000);   /* 요약 알림 8초 */
    S.busy = false; sync();
  }
  /* D 주행: 처음 출발 지점부터 다시 달린다 */
  async function toDrive(){
    S.busy = true;
    if (S.sheet) await closeSheet(true);
    cancelAnimationFrame(draf);
    NAV.reset(88); val = { ...CL3.DATA.ok }; use.d = use.plan = 0; S.drive = 'v1'; S.stopping = false; S.arrived = false;
    if (S.view !== 'navi') setHome(0); lyD.classList.remove('hmv', 'nvh'); S.view = 'navi';
    gearEl.textContent = 'D'; lastT = ''; paintDrive();
    if (S.mode === 'camp') await swapMode('drive');
    S.busy = false; sync();
  }

  /* ───────── 독과 시트(Figma 탭 프로토타입 1096:574와 같은 자리) ───────── */
  const TABS = [['home', '홈'], ['navi', '내비'], ['music', '미디어'], ['phone', '전화'], ['car', '차량'], ['apps', '전체 앱']];
  const TNAME = Object.fromEntries(TABS);
  const dock = $('dock'), sheet = $('sheet'), sc = $('sheetC');
  dock.innerHTML = TABS.map(([k, l]) => `<button type="button" data-tab="${k}" aria-label="${l}">${ic(k)}</button>`).join('');
  function markDock(){
    const on = S.sheet || (S.mode === 'drive' ? S.view : 'home');
    dock.querySelectorAll('button').forEach(b => { if (b.dataset.tab === on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  /* 독 자리(Figma 1127:2431): 주행 내비 = 센터 왼쪽 끝(0), 주행 홈·캠핑 = 330. 시트는 독 왼쪽 끝에서 열린다 */
  const DOCK = { home: 330, camp: 330 };
  const DOCKN = EMB === 'center' ? 330 : 0;   /* 주행 내비일 때 독 자리. 웹쇼잉에 끼운 센터 화면은 가운데(330) */
  /* 웹쇼잉에 끼운 센터 화면은 첫 우회전 600 m 앞에서 달리기 시작한다(12-09 사용자 요청: 우회전이 더 빨리 나오게. 약 33초 → 약 17초). 23 본체는 1.2 km 그대로 */
  const START_S = EMB === 'center' ? 600 : 0;
  const navReset = () => { NAV.reset(88); if (START_S) NAV.jump(START_S); };
  let dockL = 0;
  function dockTo(x){ dockL = x; dock.style.left = x.toFixed(1) + 'px'; }
  const openR = () => ({ l: dockL, t: 28, w: 1238, h: 540 });
  const tabRect = k => ({ l: dockL + 27 + 159 * TABS.findIndex(x => x[0] === k), t: 599.5, w: 92, h: 72 });
  const mix = (a, z, g) => ({ l: lerp(a.l, z.l, g), t: lerp(a.t, z.t, g), w: lerp(a.w, z.w, g), h: lerp(a.h, z.h, g) });
  function place(r, rad){ Object.assign(sheet.style, { left: r.l + 'px', top: r.t + 'px', width: r.w + 'px', height: r.h + 'px', borderRadius: rad + 'px' }); }
  const layer = () => S.mode === 'drive' ? lyD : lyC;
  /* 지금 보이는 카드만(홈에서는 목적지 카드가 숨고, 내비에서는 홈 카드가 숨는다) */
  function visCards(ly){ return [...ly.querySelectorAll('.card')].filter(e => ly !== lyD || !e.classList.contains(S.view === 'home' ? 'nvonly' : 'hmonly')); }
  const cards = () => visCards(layer());

  /* 홈(주행 중) ↔ 내비: 지도가 왼쪽 카드로 줄고 오른쪽에 미디어·여행 에너지. 0.5초 */
  const HOME = { shift: 103, ms: RM ? 0 : 500 };
  function setHome(k){ S.hk = k; lyD.style.setProperty('--hk', k.toFixed(4)); NAV.shift(HOME.shift * k); if (S.mode === 'drive') dockTo(lerp(DOCKN, DOCK.home, k)); }
  async function setView(v){
    if (S.mode !== 'drive' || S.view === v) return;
    S.busy = true;
    const to = v === 'home' ? 1 : 0, from = 1 - to;
    if (to) lyD.classList.add('hmv'); else lyD.classList.remove('nvh');
    S.view = v; markDock();
    await animate(HOME.ms, t => setHome(lerp(from, to, E.io3(t))));
    if (to) lyD.classList.add('nvh'); else lyD.classList.remove('hmv');
    S.busy = false; sync();
  }

  const TRACKS = [['Midnight Drive', 'Driving Mix', 214, 'art_1.png'], ['Pine Road', 'Campfire Set', 187, 'art_2.png'], ['First Light', 'Morning Calm', 242, 'art_3.png']];
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const callTime = () => { const s = Math.floor((Date.now() - S.callT0) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const VEH = [['lock', '문 잠금'], ['trunk', '트렁크'], ['port', '충전구'], ['plug', 'V2L 콘센트'], ['lamp', '실내등'], ['mirror', '사이드 미러'], ['window', '창문'], ['utility', '유틸리티 모드']];
  function vehState(k){
    const camp = S.mode === 'camp', night = camp && S.camp !== 'v3';
    return {
      lock: ['잠김', false], trunk: ['닫힘', false], port: ['닫힘', false], window: ['닫힘', false],
      plug: night ? ['켜짐', true] : ['꺼짐', false], lamp: night ? ['켜짐', true] : ['꺼짐', false],
      mirror: camp ? ['접힘', false] : ['펼침', false], utility: camp ? ['켜짐', true] : ['꺼짐', false]
    }[k];
  }
  const X = `<button type="button" class="x" data-a="close" aria-label="닫기">${ic('close', 2)}</button>`;
  const SHEET = {
    music: () => `<h2 class="st">미디어</h2><img class="art" id="mArt" alt="">
      <b class="tt" id="mT"></b><span class="ts" id="mS"></span>
      <div class="prog"><i id="mP"></i></div><span class="t0" id="m0"></span><span class="t1" id="m1"></span>
      <button type="button" class="mb" data-a="prev" style="left:392px" aria-label="이전 곡">${ic('prev')}</button>
      <button type="button" class="mb pp" data-a="play" style="left:562px" id="mPP"></button>
      <button type="button" class="mb" data-a="next" style="left:732px" aria-label="다음 곡">${ic('next')}</button>
      <small class="ph mph">곡명은 자리 표시예요</small>${X}`,
    phone: () => {
      const talk = S.call === 'talk';
      return `<h2 class="st">전화</h2><div class="conn">${ic('bt')}<span>휴대폰 연결됨</span></div>
        <div class="ctile"><span class="av">${ic('user')}</span><b>엄마</b><span class="cs" id="cS">${talk ? '통화 중 ' + callTime() : '자리 표시 연락처'}</span>
        <button type="button" class="cb${talk ? ' end' : ''}" data-a="${talk ? 'hang' : 'dial'}">${ic('phone', 2)}<span>${talk ? '끊기' : '걸기'}</span></button></div>${X}`;
    },
    car: () => `<h2 class="st">차량</h2>${VEH.map(([k, n], i) => { const [t, on] = vehState(k);
      return `<div class="vt${on ? ' on' : ''}" style="left:${32 + (i % 4) * 298}px;top:${115 + Math.floor(i / 4) * 160}px">${ic(k)}<b>${n}</b><span>${t}</span></div>`; }).join('')}${X}`,
    apps: () => {
      const t = (i, k, lab, a) => a
        ? `<button type="button" class="tile" data-a="${a}" style="left:${32 + i * 198}px">${ic(k)}<b>${lab}</b></button>`
        : `<div class="tile dis" style="left:${32 + i * 198}px" aria-disabled="true">${ic(k)}<b>${lab}</b><span>시안 범위 밖</span></div>`;
      return `<h2 class="st">전체 앱</h2>${t(0, 'navi', '내비', 'tab:navi')}${t(1, 'music', '미디어', 'tab:music')}${t(2, 'phone', '전화', 'tab:phone')}${t(3, 'car', '차량', 'tab:car')}${t(4, 'batt', 'CAMPFLOW', 'tab:home')}${t(5, 'set', '설정')}${X}`;
    },
    /* 캠핑 중 내비: 집으로 가는 길(출발 전). 귀가 후 예상은 지금 캠핑 화면과 같은 값 */
    navi: () => {
      const r = Math.round(cur.ret), st = cur.st;
      return `<h2 class="st">내비</h2>
        <div class="nv"><span class="nic">${ic('home')}</span><b>집으로 가는 길</b><span class="nsub">12.14(월) 08:00 출발 예정</span>
        <dl><div><dt>집까지</dt><dd>100<small>km</small></dd></div>
        <div><dt>귀가에 필요한 배터리</dt><dd><small>약</small>25<small>%</small></dd></div>
        <div class="ret" style="--stS:${STC[st]}"><dt>귀가 후 예상 <span>${ic(st, 2)}${NAME[st]}</span></dt><dd>${Math.abs(r)}<small>%</small>${r < 0 ? '<em>부족</em>' : ''}</dd></div></dl></div>
        <small class="ph nph">길 안내는 출발할 때 시작해요</small>${X}`;
    }
  };
  function fill(k){
    sc.innerHTML = SHEET[k]();
    sheet.setAttribute('aria-label', TNAME[k]);
    if (k === 'music') updateMedia();
  }
  async function openSheet(k){
    if (S.sheet === k) return;
    if (S.sheet) return switchSheet(k);
    S.busy = true; S.sheet = k;
    fill(k); sheet.hidden = false; markDock();
    const a = tabRect(k), cs = cards(), ly = layer();
    ly.classList.add('nt');
    await animate(T.sheet, t => {
      const g = E.io3(t);
      op(cs, 1 - iv(t, 0, .4, E.in));
      place(mix(a, openR(), g), lerp(14, 36, g));
      sheet.style.opacity = iv(t, 0, .2);
      sc.style.opacity = iv(t, .65, 1, E.out);
    });
    ly.classList.remove('nt');
    S.busy = false; sync();
  }
  async function closeSheet(keepBusy){
    if (!S.sheet) return;
    S.busy = true;
    const z = tabRect(S.sheet), cs = cards(), ly = layer();
    ly.classList.add('nt');
    await animate(T.sheet, t => {
      const g = E.io3(t);
      sc.style.opacity = 1 - iv(t, 0, .35, E.in);
      place(mix(openR(), z, g), lerp(36, 14, g));
      sheet.style.opacity = 1 - iv(t, .8, 1);
      op(cs, iv(t, .6, 1, E.out));
    });
    sheet.hidden = true; sc.innerHTML = ''; op(cs, ''); ly.classList.remove('nt');
    S.sheet = null; markDock();
    if (!keepBusy){ S.busy = false; sync(); }
  }
  async function switchSheet(k){
    S.busy = true;
    await animate(T.sheet * .5, t => { sc.style.opacity = 1 - t; });
    S.sheet = k; fill(k); markDock();
    await animate(T.sheet * .5, t => { sc.style.opacity = t; });
    S.busy = false; sync();
  }
  /* 주행 중 내비 = 지도 전체, 홈 = 작은 지도 + 미디어·여행 에너지. 캠핑 중 홈 = 캠핑 화면 → 시트를 닫는다 */
  async function tab(k){
    if (S.mode === 'drive' && (k === 'home' || k === 'navi')){ if (S.sheet) await closeSheet(true); S.busy = false; await setView(k); return sync(); }
    return S.mode === 'camp' && k === 'home' ? closeSheet() : openSheet(k);
  }
  function updateMedia(){
    const [t, s, len, art] = TRACKS[S.track];
    /* 홈 미디어 카드 */
    if ($('hT').textContent !== t){ $('hT').textContent = t; $('hS').textContent = s; $('hArt').src = 'assets/' + art; }
    $('hP').style.width = (S.pos / len * 100).toFixed(2) + '%';
    $('h0').textContent = mmss(S.pos); $('h1').textContent = mmss(len);
    { const pp = $('hPP'), want = S.playing ? 'pause' : 'play';
      if (pp.dataset.ic !== want){ pp.dataset.ic = want; pp.innerHTML = ic(want, 2); pp.setAttribute('aria-label', S.playing ? '멈춤' : '재생'); } }
    if (S.sheet !== 'music' || !$('mT')) return;
    if ($('mT').textContent !== t){ $('mT').textContent = t; $('mS').textContent = s; $('mArt').src = 'assets/' + art; }
    $('mP').style.width = (S.pos / len * 100).toFixed(2) + '%';
    $('m0').textContent = mmss(S.pos); $('m1').textContent = mmss(len);
    const pp = $('mPP'), want = S.playing ? 'pause' : 'play';
    if (pp.dataset.ic !== want){ pp.dataset.ic = want; pp.innerHTML = ic(want, 2); pp.setAttribute('aria-label', S.playing ? '멈춤' : '재생'); }
  }
  setInterval(() => {
    if (S.playing && S.call !== 'talk'){
      S.pos += .25;
      if (S.pos >= TRACKS[S.track][2]){ S.track = (S.track + 1) % TRACKS.length; S.pos = 0; }
      updateMedia();
    }
    if (S.call === 'talk' && S.sheet === 'phone' && $('cS')) $('cS').textContent = '통화 중 ' + callTime();
  }, 250);
  $('hm').querySelector('[data-h="prev"]').innerHTML = ic('prev'); $('hm').querySelector('[data-h="next"]').innerHTML = ic('next');
  $('hm').addEventListener('click', e => {
    if (S.busy || S.view !== 'home') return;
    stopDemo();
    const b = e.target.closest('[data-h]');
    if (!b) return openSheet('music');
    const a = b.dataset.h;
    if (a === 'play') S.playing = !S.playing;
    else { S.track = (S.track + (a === 'next' ? 1 : TRACKS.length - 1)) % TRACKS.length; S.pos = 0; }
    updateMedia();
  });
  updateMedia();
  dock.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b || S.busy) return;
    stopDemo(); tab(b.dataset.tab);
  });
  sheet.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || S.busy) return;
    stopDemo();
    const a = b.dataset.a;
    if (a === 'close') closeSheet();
    else if (a.startsWith('tab:')) tab(a.slice(4));
    else if (a === 'play'){ S.playing = !S.playing; updateMedia(); }
    else if (a === 'prev' || a === 'next'){ S.track = (S.track + (a === 'next' ? 1 : TRACKS.length - 1)) % TRACKS.length; S.pos = 0; updateMedia(); }
    else if (a === 'dial' || a === 'hang'){ S.call = a === 'dial' ? 'talk' : 'idle'; S.callT0 = Date.now(); fill('phone'); sc.querySelector('.cb').focus(); }
  });

  /* ───────── 시연 조작(화면 밖의 실제 상황) ───────── */
  async function guarded(fn){ while (S.busy) await sleep(40); return fn(); }
  const ACT = {
    drive: () => guarded(toDrive),
    camp: () => guarded(toCamp),
    v1: () => guarded(() => driveTo('v1')),
    v2: () => guarded(() => driveTo('v2')),
    v4: () => guarded(toV4),
    v5: () => guarded(toV5)
  };
  function stopDemo(){ if (S.demo){ S.demo = 0; sync(); } }
  async function demo(){
    const tok = ++S.demo; sync();
    const alive = () => tok === S.demo;
    const step = async (fn, ms) => { if (!alive()) return false; await guarded(fn); if (!alive()) return false; await sleep(ms); return alive(); };
    if (!await step(toDrive, 5000)) return;
    if (!await step(() => driveTo('v2'), 6500)) return;
    if (!await step(toCamp, 7000)) return;
    if (!await step(toV4, 6000)) return;
    if (!await step(toV5, 4000)) return;
    S.demo = 0; sync();
  }
  function full(){
    const f = $('frame');
    if (document.fullscreenElement) document.exitFullscreen?.(); else f.requestFullscreen?.()?.catch?.(() => {});   /* 전체 화면을 막는 곳에서는 그냥 둔다 */
  }
  const ctl = $('ctl');
  ctl.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const p = b.dataset.p;
    if (p === 'demo'){ if (S.demo) stopDemo(); else demo(); return; }
    if (p === 'full'){ full(); return; }
    stopDemo(); ACT[p]?.();
  });
  const KEY = { d: 'drive', p: 'camp', 1: 'v1', 2: 'v2', 4: 'v4', 5: 'v5' };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'f'){ full(); return; }
    const p = KEY[k]; if (!p) return;
    const b = ctl.querySelector(`[data-p="${p}"]`); if (b?.disabled) return;
    stopDemo(); ACT[p]();
  });
  function sync(){
    const drive = S.mode === 'drive' && !S.stopping, camp = S.mode === 'camp';
    const set = (p, pressed, dis) => { const b = ctl.querySelector(`[data-p="${p}"]`); b.setAttribute('aria-pressed', String(pressed)); b.disabled = dis; };
    set('drive', drive, false); set('camp', camp || S.stopping, camp);
    set('v1', drive && S.drive === 'v1', !drive); set('v2', drive && S.drive === 'v2', !drive);
    set('v4', camp && S.camp === 'v4', !camp); set('v5', camp && S.camp === 'v5', !camp);
    set('demo', !!S.demo, false);
    caption();
  }
  function caption(){
    let s;
    if (S.mode === 'drive') s = S.stopping ? '<b>도착</b>캠핑장에 도착해 P단으로 세우는 중이에요.'
      : S.drive === 'v2' ? '<b>주행 주의 V2</b>고속 주행으로 예상보다 전기를 많이 쓰고 있어요.' : '<b>주행 정상 V1</b>예상대로 달리고 있어요. 12.12(토) 15:00';
    else s = { v3: '<b>캠핑 V3 다시 계산</b>16:00 캠핑장 도착. 가는 길에 더 쓴 만큼 다시 계산했어요.',
               v4: '<b>캠핑 위험 V4</b>22:00, 차량 히터와 텐트 온풍기를 함께 켰어요.',
               v5: '<b>캠핑 정상 V5</b>22:10, 사용자가 온풍기를 끄고 히터를 한 단계 낮췄어요.' }[S.camp];
    if (S.sheet) s += ` 센터에 ${TNAME[S.sheet]} 시트가 열려 있어요.`;
    else if (S.mode === 'drive' && S.view === 'home') s += ' 센터는 홈(작은 지도 + 미디어)이에요.';
    $('now').innerHTML = s;
  }

  /* ───────── 그리기 루프와 시작 ───────── */
  let readyD = false, readyC = false, last = performance.now(), paused = false;
  function loop(now){
    if (paused) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if ((readyD || SIM) && S.rD) driveFrame(dt);
    if (readyC && S.rC) campFrame(dt);
    requestAnimationFrame(loop);
  }
  /* 캠핑 3D = 와이드 전체(3000 × 700). 센터 그림(1600 × 700)의 (0, 281)부터 1.94배(Figma 1127:2846 바탕과 같은 자리) */
  const CAMPV = { w: 3000, h: 700, s: 1.94, x: 0, y: 281 };
  const dprFor = k => Math.min(1.5, Math.max(.75, k * devicePixelRatio));
  let dprT = 0, kNow = 1;
  function fit(){
    const f = $('frame'), W = f.clientWidth, H = f.clientHeight, k = Math.min(W / VIEWR.w, H / 700);
    kNow = k;
    $('disp').style.transform = `translate(${((W - VIEWR.w * k) / 2 - VIEWR.x * k).toFixed(1)}px,${((H - 700 * k) / 2).toFixed(1)}px) scale(${k})`;
    clearTimeout(dprT);
    dprT = setTimeout(() => { const d = dprFor(k); NAV.setDpr(d); CAMP.setDpr(d); }, 150);
  }
  new ResizeObserver(fit).observe($('frame'));

  /* 유리 굴절(Figma Glass: 굴절 0.8, 깊이 78, 분산 0.67). 가장자리 가까운 뒤 그림을 안쪽에서 끌어와 렌즈처럼 휘게 하고,
     빨강·파랑을 조금 다르게 휘어 무지개 테를 만든다. backdrop-filter에 SVG 필터를 쓸 수 있는 Chrome에서만 켠다 */
  const GL = { zone: 24, off: 20, disp: .67 * .2 };
  function glassFilters(){
    if (!navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
    const made = {};
    for (const el of document.querySelectorAll('.disp .glass')){
      const W = el.offsetWidth, H = el.offsetHeight, R = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, id = `lg${W}x${H}r${R}`;
      if (!made[id]){
        made[id] = 1;
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const cx = cv.getContext('2d'), im = cx.createImageData(W, H), d = im.data, hx = W / 2, hy = H / 2;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
          const px = x + .5 - hx, py = y + .5 - hy, qx = Math.abs(px) - (hx - R), qy = Math.abs(py) - (hy - R);
          const ox = Math.max(qx, 0), oy = Math.max(qy, 0), ol = Math.hypot(ox, oy);
          const e = -(ol + Math.min(Math.max(qx, qy), 0) - R);   /* 가장자리까지 거리(안쪽 +) */
          let nx = 0, ny = 0;
          if (ol > 0){ nx = ox / ol; ny = oy / ol; } else if (qx > qy) nx = 1; else ny = 1;
          nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
          const t = e < GL.zone ? Math.max(0, 1 - e / GL.zone) : 0, k = t * t;
          const i = (y * W + x) * 4;
          d[i] = 128 - nx * k * 127; d[i + 1] = 128 - ny * k * 127; d[i + 2] = 128; d[i + 3] = 255;
        }
        cx.putImageData(im, 0, 0);
        const S = GL.off * 2, M = (r, g, b) => `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`;
        svg.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
          <feImage href="${cv.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="m"/>
          <feDisplacementMap in="SourceGraphic" in2="m" scale="${S * (1 - GL.disp)}" xChannelSelector="R" yChannelSelector="G" result="dr"/>
          <feDisplacementMap in="SourceGraphic" in2="m" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="dg"/>
          <feDisplacementMap in="SourceGraphic" in2="m" scale="${S * (1 + GL.disp)}" xChannelSelector="R" yChannelSelector="G" result="db"/>
          <feColorMatrix in="dr" values="${M(1, 0, 0)}" result="r"/><feColorMatrix in="dg" values="${M(0, 1, 0)}" result="g"/><feColorMatrix in="db" values="${M(0, 0, 1)}" result="b"/>
          <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1"/>
        </filter>`);
      }
      el.style.setProperty('--lg', `url(#${id})`);
    }
    document.body.appendChild(svg);
  }

  const hash = location.hash.slice(1).split('-');
  if (hash.includes('raw') || EMB) document.documentElement.classList.add('raw');
  if (EMB) document.documentElement.classList.add('emb');
  if (EMB === 'center') document.documentElement.classList.add('embc');
  if (EMB === 'camp') document.documentElement.classList.add('embp');   /* 끼운 캠핑 화면: 배경 어둡게 하기(.dk)를 켠다 */
  navReset();
  paintDrive(); setSceneC('v3'); markDock(); dockTo(DOCKN);
  if (EMB === 'camp'){   /* 캠핑 V3에서 바로 시작 */
    S.mode = 'camp'; S.rD = false; S.rC = true;
    clDw.classList.add('off'); lyD.classList.add('off'); clCw.classList.remove('off'); lyC.classList.remove('off');
    dockTo(DOCK.camp); markDock();
  }
  fit(); sync();
  if (!SIM) glassFilters();
  if (EMB){
    /* 보일 때만 그린다. 캠핑 화면은 다시 보일 때 도착 다시 계산(17 → 12%)을 한 번 보여 준다 */
    let rolled = false;
    /* 바깥 페이지가 상태를 정한다: 클러스터 v1 정상 ↔ v2 주의(고속 주행), 캠핑 v3 정상 ↔ v4 위험(히터 + 온풍기). 마지막에 받은 상태로 따라간다 */
    const OKV = { cluster: ['v1', 'v2'], center: ['v1', 'v2'], camp: ['v3', 'v4'] }[EMB] || [];   /* MINK: center also follows the drive state (Figma: DRIVING MODE : CENTERFASCIA) */
    let want = '', chasing = false;
    async function chase(v){
      if (!OKV.includes(v)) return;
      want = v; if (chasing) return; chasing = true;
      for (let n = 0; n < 8; n++){
        const w = want, now = EMB === 'camp' ? S.camp : S.drive;
        if (w === now) break;
        await guarded(() => EMB === 'camp' ? (w === 'v4' ? toV4() : setSceneC('v3', true)) : driveTo(w));
        await sleep(60);
      }
      chasing = false;
    }
    const arrive = () => { if (rolled || S.camp !== 'v3' || S.busy) return; rolled = true; cur.ret = 17; paintHero(); wait(500).then(() => tween(800, t => { cur.ret = 17 - 5 * t; paintHero(); })).then(() => { cur.ret = 12; paintHero(); }); };
    addEventListener('message', e => {
      const c = e.data && e.data.cf;
      if (c === 'pause'){ paused = true; rolled = false; }
      else if (c === 'play'){ if (paused){ paused = false; last = performance.now(); requestAnimationFrame(loop); } if (EMB === 'camp') arrive(); }
      else if (c === 'state') chase(e.data.v);
    });
    try { parent.postMessage({ cf: 'ready', embed: EMB }, '*'); } catch (e) {}
  }
  if (!EMB || EMB === 'center') NAV.init($('glD'), { w: 1600, h: 700, horizon: 372, labels: $('labs'),
    avoid: [[0, 28, 784, 140], [0, 156, 488, 446], [0, 588, 940, 683]], dpr: dprFor(kNow) })
    .then(() => { readyD = true; })
    .catch(e => { console.error(e); $('failD').hidden = false; });
  if (!EMB || EMB === 'camp') CAMP.init($('glC'), { w: 1600, h: 700, horizon: 400, dpr: dprFor(kNow), view: CAMPV })
    .then(() => { CAMP.tone(cur.st); CAMP.devices({ fan: cur.fan, heat: cur.heat }); CAMP.snap(); readyC = true; })
    .catch(e => { console.error(e); $('failC').hidden = false; });
  requestAnimationFrame(loop);
})();
