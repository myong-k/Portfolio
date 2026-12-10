/* CAMPFLOW 센터 내비 3D (three.js r170, WebGL).
   세계와 경로는 20_센터페시아_플로우/nav_v2.js와 같다(가상 시나리오: 춘천 → 홍천 숲속 오토캠핑장 40 km).
   그림은 진짜 3D: 내 차 뒤에서 따라가는 카메라, 눈 덮인 겨울밤, 클러스터 빛줄기 색의 경로.
   쓰는 법: NAV.reset(88) → await NAV.init(canvas, {w, h, horizon, labels, avoid, dpr}) → 매 장면 NAV.frame(dt, 속도, 멈춤)
   차·나무·산 모델은 models3d.js(CF3D)에서 가져온다. 이 파일보다 먼저 불러야 한다.
   three.js는 페이지의 importmap(jsdelivr)에서 불러온다. 인터넷이 필요하다. */
const NAV = (() => {

  /* ───────── 경로와 주행(nav.js와 같음) ───────── */
  const BLK = 100, TOTAL = 40000, LC = 24;
  const MPS = 1.6 / 3.6;   /* 3D는 실제 속도의 1.6배(88 km/h → 39 m/s). 2D 지도보다 느리게 */
  const TURN_V = 25, SIG = 300;   /* TURN_V: 교차로를 도는 속도(km/h). 12-09 45 → 25 */
  /* 12-09 사용자 피드백: 회전 600 m 앞부터 거리에 맞춰 고르게 줄인다(88 → 25, 100 m마다 약 10 km/h). 막바지 100 m에 몰아서 줄이지 않는다.
     올릴 때는 초당 4.5 km/h(화면 속도 숫자 기준)로 일정하게 */
  const SLOW_D = 600, G = (88 - TURN_V) / SLOW_D, ACC = 4.5, KA = 2 * ACC / MPS;
  const LEGS = [1200, 2400, 1800, 3000];
  const TURNS = [
    { dir: 1, ic: 'turn', a: '44번 국도 홍천 방면 우회전', b: '44번 국도 우회전', road: '44번 국도' },
    { dir: -1, ic: 'turnL', a: '56번 국도 화촌 방면 좌회전', b: '56번 국도 좌회전', road: '56번 국도' },
    { dir: 1, ic: 'turn', a: '홍천로 서석 방면 우회전', b: '홍천로 우회전', road: '홍천로' },
    { dir: -1, ic: 'turnL', a: '구룡령로 내촌 방면 좌회전', b: '구룡령로 좌회전', road: '구룡령로' }
  ];
  const DEST = { dir: 0, ic: 'pin', a: '홍천 숲속 오토캠핑장 도착', b: '캠핑장 도착' };
  const START_ROAD = '춘천로';

  const corners = [];
  (() => {
    let x = 0, y = 0, d = [0, 1], s = 0, k = 0;
    for (;;){
      const len = LEGS[k % LEGS.length]; if (s + len >= TOTAL - 300) break;
      s += len; x += d[0] * len; y += d[1] * len;
      const t = TURNS[k % TURNS.length], out = t.dir > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
      corners.push({ s, x, y, din: d, dout: out, ...t, k });
      d = out; k++;
    }
  })();
  const DEST_S = TOTAL;

  function at(s){
    for (const c of corners){
      if (Math.abs(s - c.s) < LC){
        const t = (s - c.s + LC) / (2 * LC), u = 1 - t;
        const p0 = [c.x - c.din[0] * LC, c.y - c.din[1] * LC], p2 = [c.x + c.dout[0] * LC, c.y + c.dout[1] * LC];
        const x = u * u * p0[0] + 2 * u * t * c.x + t * t * p2[0], y = u * u * p0[1] + 2 * u * t * c.y + t * t * p2[1];
        const dx = u * c.din[0] + t * c.dout[0], dy = u * c.din[1] + t * c.dout[1];
        return { x, y, h: Math.atan2(dx, dy) };
      }
    }
    let c0 = { s: 0, x: 0, y: 0, dout: [0, 1] };
    for (const c of corners){ if (c.s <= s) c0 = c; else break; }
    const e = s - c0.s;
    return { x: c0.x + c0.dout[0] * e, y: c0.y + c0.dout[1] * e, h: Math.atan2(c0.dout[0], c0.dout[1]) };
  }
  /* 차가 달리는 자리: 길 가운데 선에서 오른쪽으로 한 차로(우측통행) */
  const LANE = 1.8;
  function atL(s){ const q = at(s); return { x: q.x + Math.cos(q.h) * LANE, y: q.y - Math.sin(q.h) * LANE, h: q.h }; }
  function nextGuide(s){
    for (const c of corners) if (c.s + LC > s) return c;
    return { ...DEST, s: DEST_S, k: corners.length };
  }
  function prevCorner(s){ let p = null; for (const c of corners){ if (c.s + LC <= s) p = c; else break; } return p; }

  const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  /* pad = 다음 안내 지점 앞에 덧붙인 곧은 길(m). 달리면 먼저 pad가 줄고, 다 줄면 실제 길을 간다. run = 그렇게 달린 거리, odo = 달린 거리 전체 */
  const st = { s: 0, cur: 88, camH: 0, zoom: 1, arrived: false, t: 0, pad: 0, run: 0, odo: 0, pc: null };
  function reset(cruise = 88){ st.s = 0; st.cur = cruise; st.camH = at(0).h; st.arrived = false; st.pad = st.run = st.odo = 0; st.pc = null; }
  /* 다음 안내 지점까지 남은 거리를 d(m)로 맞춘다. 지도 없는 화면(끼운 클러스터)에서만 쓴다. only = 'less'면 줄이기만 한다 */
  function far(d, only){
    const real = nextGuide(st.s).s - st.s, pad = Math.max(0, d - real);
    st.pad = only === 'less' ? Math.min(st.pad, pad) : pad;
  }
  function jump(s){ st.s = Math.min(DEST_S, Math.max(0, s)); st.camH = at(st.s).h; st.arrived = st.s >= DEST_S; }
  function profile(cruise){
    const n = nextGuide(st.s), p = prevCorner(st.s);
    /* 굽은 길에 들어서기 전에 다 줄이고(before), 빠져나온 뒤부터 올린다(after) */
    const before = n.s - LC - st.s + st.pad, after = (p ? st.s - p.s - LC : Infinity) + st.run;
    const lo = Math.min(TURN_V, cruise);
    const a = lo + G * Math.max(0, before);
    const b = Math.sqrt(lo * lo + KA * Math.max(0, after));
    return Math.min(cruise, a, b);
  }
  function step(dt, cruise){
    st.t += dt;
    if (st.arrived) return st;
    st.cur += (profile(cruise) - st.cur) * Math.min(1, dt / .5);
    let adv = st.cur * MPS * dt; st.odo += adv;
    if (st.pad > 0){ const u = Math.min(st.pad, adv); st.pad -= u; st.run += u; adv -= u; }
    st.s = Math.min(DEST_S, st.s + adv);
    { const pc = prevCorner(st.s); if (pc !== st.pc){ st.pc = pc; st.run = 0; } }
    if (st.s >= DEST_S) st.arrived = true;
    const h = at(st.s).h;
    st.camH = wrap(st.camH + wrap(h - st.camH) * Math.min(1, dt / .3));
    return st;
  }
  function view(){
    const n = nextGuide(st.s), d = Math.max(0, n.s - st.s + st.pad);
    return { gi: n.k, ic: n.ic, a: n.a, b: n.b, dist: d, sig: n.dir && d <= SIG ? n.dir : 0, remain: Math.max(0, DEST_S - st.s) };
  }

  /* ───────── 세계 ───────── */
  const rnd = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const clamp01 = v => Math.min(1, Math.max(0, v));
  /* 값 잡음: 큰 덩어리로 땅 쓰임을 나눈다(칸마다 제각각이 되지 않게) */
  const vn = (x, y, s) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = rnd(xi, yi, s), b = rnd(xi + 1, yi, s), c = rnd(xi, yi + 1, s), d = rnd(xi + 1, yi + 1, s);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };

  /* 경로 선분과 경로가 지나는 길(폭) */
  const RP = [[0, 0], ...corners.map(c => [c.x, c.y])];
  { const e = at(DEST_S); RP.push([Math.round(e.x), Math.round(e.y)]); }
  const RLEG = [];
  for (let k = 0; k < RP.length - 1; k++){
    const road = k === 0 ? START_ROAD : corners[k - 1].road;
    RLEG.push({ a: RP[k], b: RP[k + 1], w: /국도/.test(road) ? 30 : 22, wide: /국도/.test(road) });
  }
  const REDGE = new Map();
  for (const L of RLEG){
    const [ax, ay] = L.a, [bx, by] = L.b;
    if (ax === bx){ const i = ax / BLK; for (let j = Math.min(ay, by) / BLK; j < Math.max(ay, by) / BLK; j++) REDGE.set(`V${i},${j}`, L.w); }
    else { const j = ay / BLK; for (let i = Math.min(ax, bx) / BLK; i < Math.max(ax, bx) / BLK; i++) REDGE.set(`H${i},${j}`, L.w); }
  }
  const legAt = s => { let k = 0; for (const c of corners){ if (c.s <= s) k++; else break; } return RLEG[Math.min(k, RLEG.length - 1)]; };
  function distRoute(x, y){
    let m = Infinity;
    for (const L of RLEG){
      const [ax, ay] = L.a, [bx, by] = L.b;
      const cx = Math.min(Math.max(x, Math.min(ax, bx)), Math.max(ax, bx)), cy = Math.min(Math.max(y, Math.min(ay, by)), Math.max(ay, by));
      const d = Math.hypot(x - cx, y - cy); if (d < m) m = d;
    }
    return m;
  }

  /* 강: 동서로 굽이치며 흐르고, 북쪽으로 가는 경로가 다리로 건넌다 */
  const RIVERS = [0, 1, 2, 3, 4, 5].map(k => ({ y0: 760 + 3000 * k, w: 72 + 12 * (k % 2), ph: k * 1.7, name: ['소양강', '홍천강', '홍천강', '내촌천', '내촌천', '내촌천'][k] }));
  const Ry = (r, x) => r.y0 + 46 * Math.sin(x / 260 + r.ph) + 22 * Math.sin(x / 97 + r.ph * 2);
  function nearRiver(x, y){ let best = RIVERS[0], bd = Infinity; for (const r of RIVERS){ const d = Math.abs(y - Ry(r, x)) - r.w / 2; if (d < bd){ bd = d; best = r; } } return { r: best, d: bd }; }

  /* 고가 고속도로: 동서로 지나가고, 북쪽으로 가는 경로가 그 아래로 지난다 */
  const HWYS = [0, 1, 2].map(k => ({ y: 1700 + 6000 * k, name: k === 1 ? '중앙고속도로' : '서울양양고속도로' }));
  const nearHwy = y => { let m = Infinity; for (const h of HWYS) m = Math.min(m, Math.abs(y - h.y)); return m; };
  const HW_Z = 9, HW_W = 14;

  /* 시내와 마을 */
  const CITY = [{ x0: -700, x1: 3300, y0: -900, y1: 1500 }];
  corners.forEach((c, k) => { if (k % 3 === 2) CITY.push({ x0: c.x - 420, x1: c.x + 420, y0: c.y - 420, y1: c.y + 420 }); });
  const inCity = (x, y) => CITY.some(z => x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1);
  const FORCED_PARK = new Map([['1,2', '근린공원'], ['1,3', ''], ['1,4', ''], ['2,2', ''], ['2,3', ''], ['2,4', ''], ['-3,5', '강변공원'], ['-2,5', ''], ['-3,6', ''], ['-2,6', '']]);

  /* 산: 낮은 다각형 봉우리. 꼭대기는 눈(겨울) */
  function makePeak(x, y, R, h, s, name){
    const N = 9, r1 = [], r2 = [];
    for (let k = 0; k < N; k++){
      const a = (k + rnd(s, k, 1) * .5) / N * Math.PI * 2;
      const q = R * (.78 + rnd(s, k, 2) * .34), q2 = R * (.34 + rnd(s, k, 3) * .2);
      r1.push([x + Math.cos(a) * q, y + Math.sin(a) * q, 0]);
      r2.push([x + Math.cos(a) * q2, y + Math.sin(a) * q2, h * (.4 + rnd(s, k, 4) * .18)]);
    }
    const ap = [x + (rnd(s, 9, 5) - .5) * R * .16, y + (rnd(s, 9, 6) - .5) * R * .16, h];
    const faces = [];
    for (let k = 0; k < N; k++){
      const n = (k + 1) % N;
      faces.push({ p: [r1[k], r1[n], r2[n], r2[k]], snow: 0 });
      faces.push({ p: [r2[k], r2[n], ap], snow: 1 });
    }
    for (const f of faces){
      const [a, b, c] = f.p, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1;
      f.n = n.map(v => v / l);
      f.c = [0, 1, 2].map(i => f.p.reduce((s2, q) => s2 + q[i], 0) / f.p.length);
    }
    return { k: 'mtn', x, y, R, h, faces, name, ap, s };
  }
  const FORCED_P = [makePeak(-800, 2500, 420, 200, 77, '가리산'), makePeak(1500, 2600, 400, 165, 78, '')];
  const MP = 700, peakCache = new Map();
  function peaksIn(mi, mj){
    const key = mi + ',' + mj; let L = peakCache.get(key); if (L) return L;
    L = [];
    const x = (mi + .15 + rnd(mi, mj, 902) * .7) * MP, y = (mj + .15 + rnd(mi, mj, 903) * .7) * MP;
    const p = .34 + .4 * clamp01((x + y - 3000) / 9000);
    if (rnd(mi, mj, 901) < p){
      const R = 240 + rnd(mi, mj, 904) * 280, h = (.42 + rnd(mi, mj, 905) * .36) * R;
      if (!inCity(x, y) && distRoute(x, y) > R + 150 && nearRiver(x, y).d > R + 40 && nearHwy(y) > R + 60 && !FORCED_P.some(f => Math.hypot(f.x - x, f.y - y) < f.R + R))
        L.push(makePeak(x, y, R, h, mi * 7919 + mj * 104729));
    }
    peakCache.set(key, L); return L;
  }
  function peaksAround(x, y, rad){
    const out = FORCED_P.slice();
    for (let mi = Math.floor((x - rad) / MP); mi <= Math.floor((x + rad) / MP); mi++)
      for (let mj = Math.floor((y - rad) / MP); mj <= Math.floor((y + rad) / MP); mj++) out.push(...peaksIn(mi, mj));
    return out;
  }
  const inPeak = (x, y, m = .9) => peaksAround(x, y, 500).some(p => Math.hypot(p.x - x, p.y - y) < p.R * m);

  /* 칸(100 m)의 땅 쓰임 */
  const cellCache = new Map();
  function cellT(i, j){
    const key = i + ',' + j; let c = cellCache.get(key); if (c) return c;
    const cx = (i + .5) * BLK, cy = (j + .5) * BLK, rv = nearRiver(cx, cy);
    let t;
    if (rv.d < 22) t = rv.d < -18 ? 'water' : 'bank';
    else if (nearHwy(cy) < 40) t = 'hwy';
    else if (inPeak(cx, cy)) t = 'mount';
    else if (FORCED_PARK.has(key)) t = 'park';
    else if (inCity(cx, cy)) t = vn(cx / 240, cy / 240, 31) > .78 ? 'park' : 'city';
    else { const v = vn(cx / 260, cy / 260, 23), n = vn(cx / 430, cy / 430, 11); t = v > .74 ? 'village' : n < .46 ? 'field' : 'forest'; }
    c = { t, key };
    if (cellCache.size > 6000) cellCache.clear();
    cellCache.set(key, c); return c;
  }
  /* 칸 사이 길의 폭(0 = 길 없음) */
  const urb = t => t === 'city' || t === 'park', wet = t => t === 'water' || t === 'bank';
  function edgeW(dir, i, j){
    const r = REDGE.get(dir + i + ',' + j); if (r) return r;
    const a = (dir === 'V' ? cellT(i - 1, j) : cellT(i, j - 1)).t, b = cellT(i, j).t, line = dir === 'V' ? i : j;
    if (a === 'mount' || b === 'mount') return 0;
    if (wet(a) || wet(b)){
      if (dir === 'V') return inCity(i * BLK, (j + .5) * BLK) ? (line % 4 === 0 ? 24 : 0) : (line % 6 === 0 ? 14 : 0);
      return urb(a) || urb(b) ? 17 : 0;
    }
    if (urb(a) && urb(b)) return a === 'park' && b === 'park' ? 0 : line % 4 === 0 ? 24 : 17;
    if (urb(a) || urb(b)) return 17;
    if (a === 'village' || b === 'village') return line % 2 === 0 ? 11 : 0;
    return line % 5 === 0 ? 12 : 0;
  }
  const free = (x, y, m = 6) => nearRiver(x, y).d > m && nearHwy(y) > HW_W + 4 && !inPeak(x, y, .98);
  function cellFull(i, j){
    const c = cellT(i, j); if (c.pad) return c;
    const wL = edgeW('V', i, j), wR = edgeW('V', i + 1, j), wB = edgeW('H', i, j), wT = edgeW('H', i, j + 1);
    const x0 = i * BLK + wL / 2, x1 = (i + 1) * BLK - wR / 2, y0 = j * BLK + wB / 2, y1 = (j + 1) * BLK - wT / 2, W_ = x1 - x0, H_ = y1 - y0;
    c.pad = [x0, y0, x1, y1]; c.obj = []; c.label = FORCED_PARK.get(c.key) || '';
    const o = c.obj, R = k => rnd(i, j, k);
    const tree = (k, x, y, h) => { if (free(x, y)) o.push({ k, x, y, h, cx: x, cy: y }); };
    if (c.t === 'city'){
      for (let q = 0; q < 4; q++){
        if (R(q) < .18) continue;
        const qx = x0 + (q % 2) * W_ / 2, qy = y0 + Math.floor(q / 2) * H_ / 2;
        const b = { k: 'b', x0: qx + 4 + R(q + 10) * 7, y0: qy + 4 + R(q + 20) * 7, x1: qx + W_ / 2 - 4 - R(q + 30) * 7, y1: qy + H_ / 2 - 4 - R(q + 40) * 7 };
        b.h = R(q + 50) < .1 ? 22 + R(q + 60) * 6 : 5 + R(q + 60) * 12; b.cx = (b.x0 + b.x1) / 2; b.cy = (b.y0 + b.y1) / 2;
        if (b.x1 - b.x0 > 4 && b.y1 - b.y0 > 4 && free(b.cx, b.cy, 10)){ b.lit = clamp01(1 - (distRoute(b.cx, b.cy) - 14) / 70); o.push(b); }
      }
    } else if (c.t === 'park'){
      const n = 5 + Math.floor(R(80) * 5);
      for (let k = 0; k < n; k++) tree('td', x0 + 6 + R(81 + k) * (W_ - 12), y0 + 6 + R(91 + k) * (H_ - 12), 7 + R(101 + k) * 5);
      if (R(79) < .35) c.pond = [x0 + W_ * (.35 + R(78) * .3), y0 + H_ * (.35 + R(77) * .3), 10 + R(76) * 9, 7 + R(75) * 6];
      c.path = R(74) < .5;
    } else if (c.t === 'forest'){
      const n = 7 + Math.floor(R(80) * 4);
      for (let k = 0; k < n; k++) tree('tc', x0 + 5 + R(81 + k) * (W_ - 10), y0 + 5 + R(91 + k) * (H_ - 10), 9 + R(101 + k) * 6);
    } else if (c.t === 'bank'){
      for (let k = 0; k < 3; k++) tree('td', x0 + 8 + R(81 + k) * (W_ - 16), y0 + 8 + R(91 + k) * (H_ - 16), 6 + R(101 + k) * 4);
    } else if (c.t === 'field'){
      c.rows = R(70) < .5 ? 'x' : 'y';
      if (R(71) < .2 && W_ > 40 && H_ > 40){
        const n = 3 + Math.floor(R(72) * 2);
        for (let k = 0; k < n; k++){
          const g = c.rows === 'x' ? { x0: x0 + 10, x1: x1 - 10, y0: y0 + 10 + k * 13, y1: y0 + 17 + k * 13 } : { x0: x0 + 10 + k * 13, x1: x0 + 17 + k * 13, y0: y0 + 10, y1: y1 - 10 };
          g.k = 'gh'; g.h = 3.2; g.cx = (g.x0 + g.x1) / 2; g.cy = (g.y0 + g.y1) / 2;
          if (free(g.cx, g.cy, 8)) o.push(g);
        }
      } else if (R(73) < .5) tree('td', x0 + 10 + R(81) * (W_ - 20), y0 + 10 + R(91) * (H_ - 20), 7);
    } else if (c.t === 'village'){
      const n = 2 + Math.floor(R(80) * 3);
      for (let k = 0; k < n; k++){
        const hx = x0 + 6 + R(81 + k) * (W_ - 22), hy = y0 + 6 + R(91 + k) * (H_ - 24);
        const b = { k: 'h', x0: hx, y0: hy, x1: hx + 9 + R(111 + k) * 4, y1: hy + 10 + R(121 + k) * 6, h: 4 + R(131 + k) * 1.6 };
        b.cx = (b.x0 + b.x1) / 2; b.cy = (b.y0 + b.y1) / 2;
        if (free(b.cx, b.cy, 8)) o.push(b);
      }
      tree('td', x0 + 8 + R(141) * (W_ - 16), y0 + 8 + R(142) * (H_ - 16), 7);
    } else if (c.t === 'hwy'){
      if (R(80) < .5) tree('td', x0 + 10 + R(81) * (W_ - 20), y0 + 10 + R(91) * (H_ - 20), 6);
    }
    return c;
  }


  /* ═════════ 3D (three.js r170, WebGL) ═════════
     좌표: 세계 (X 동, Y 북, Z 위) → three (x = X, y = Z, z = −Y).
     카메라: 내 차 뒤 18 m, 위 4.2 m, 아래로 4도. 지평선을 화면 y = HY에 맞춘다(페이지가 정한다). */
  let T = null, R = null, scene, cam3, comp, bloomP, sky, hemi, dirL, spot, ground, carG, routeCore, routeGlow, arrowM, hwCars, lineMat, ledMat;
  let W3 = 1600, H3 = 700, HY = 400, LAY = null, AVOID = [], VOY = 0;
  const FOV = 50, BACK = 18, UP = 4.2, PITCH = 4 * Math.PI / 180;
  const plights = [], ridges = [], chunks = new Map(), PAL = {}, TG = {}, M = {};
  const W2T = (X, Y, Z = 0) => [X, Z, -Y];

  /* 빛의 색(sRGB): 클러스터 빛줄기. 주의면 앰버 */
  const TONE = {
    ok: { a: [104, 136, 255], b: [168, 124, 255], c: [236, 150, 255], core: [244, 238, 255] },
    warn: { a: [248, 110, 48], b: [248, 131, 48], c: [255, 176, 112], core: [255, 236, 215] }
  };
  let toneT = 0, toneK = 0, lastNow = 0;
  const S = {};   /* 지금 빛 색(선형, T.Color) */
  function tone(k){ toneT = k === 'warn' ? 1 : 0; }
  const srgb = (a, k = 1) => new T.Color().setRGB(a[0] / 255 * k, a[1] / 255 * k, a[2] / 255 * k, T.SRGBColorSpace);
  function toneUpdate(){
    const now = performance.now(), dt = lastNow ? Math.min(.1, (now - lastNow) / 1000) : 1; lastNow = now;
    toneK += (toneT - toneK) * Math.min(1, dt / .35); if (Math.abs(toneT - toneK) < .003) toneK = toneT;
    for (const q of ['a', 'b', 'c', 'core']){
      const o = TONE.ok[q], w = TONE.warn[q];
      S[q] = srgb(o.map((v, i) => v + (w[i] - v) * toneK));
    }
  }
  const strand = u => u < .5 ? S.a.clone().lerp(S.b, u * 2) : S.b.clone().lerp(S.c, Math.min(1, u * 2 - 1));

  /* ───── 모양 만들기 도구 ───── */
  const GB = () => ({ p: [], n: [], c: [] }), GBU = () => ({ p: [], n: [], c: [], u: [] });
  const BLU = 1.5 / 256, BLV = 1 - 1.5 / 256;   /* 무늬 그림에서 창이 없는 벽 한 점(지붕·난간용) */
  function face(g, pts, nrm, col, uv){
    const q = pts.map(p => W2T(p[0], p[1], p[2])), nn = W2T(nrm[0], nrm[1], nrm[2]);
    const tris = q.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    for (const i of tris){
      g.p.push(q[i][0], q[i][1], q[i][2]); g.n.push(nn[0], nn[1], nn[2]); g.c.push(col.r, col.g, col.b);
      if (g.u) g.u.push(uv ? uv[i][0] : BLU, uv ? uv[i][1] : BLV);
    }
  }
  function box(g, x0, y0, x1, y1, z0, z1, cs, ct){
    face(g, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], ct);
    face(g, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], cs);
    face(g, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], cs);
    face(g, [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [0, 1, 0], cs);
    face(g, [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], cs);
  }
  /* 집: 벽 + 맞배지붕(눈 덮임) */
  function house(g, o){
    const zw = .25 + o.h * .62, zr = .25 + o.h;
    box(g, o.x0, o.y0, o.x1, o.y1, .25, zw, PAL.house, PAL.house);
    const alongX = o.x1 - o.x0 >= o.y1 - o.y0, e = .5;
    if (alongX){
      const ym = (o.y0 + o.y1) / 2;
      face(g, [[o.x0 - e, o.y0 - e, zw], [o.x1 + e, o.y0 - e, zw], [o.x1 + e, ym, zr], [o.x0 - e, ym, zr]], [0, -.6, .8], PAL.roof);
      face(g, [[o.x1 + e, o.y1 + e, zw], [o.x0 - e, o.y1 + e, zw], [o.x0 - e, ym, zr], [o.x1 + e, ym, zr]], [0, .6, .8], PAL.roof);
      face(g, [[o.x0, o.y0, zw], [o.x0, o.y1, zw], [o.x0, ym, zr]], [-1, 0, 0], PAL.house);
      face(g, [[o.x1, o.y1, zw], [o.x1, o.y0, zw], [o.x1, ym, zr]], [1, 0, 0], PAL.house);
    } else {
      const xm = (o.x0 + o.x1) / 2;
      face(g, [[o.x0 - e, o.y1 + e, zw], [o.x0 - e, o.y0 - e, zw], [xm, o.y0 - e, zr], [xm, o.y1 + e, zr]], [-.6, 0, .8], PAL.roof);
      face(g, [[o.x1 + e, o.y0 - e, zw], [o.x1 + e, o.y1 + e, zw], [xm, o.y1 + e, zr], [xm, o.y0 - e, zr]], [.6, 0, .8], PAL.roof);
      face(g, [[o.x0, o.y0, zw], [o.x1, o.y0, zw], [xm, o.y0, zr]], [0, -1, 0], PAL.house);
      face(g, [[o.x1, o.y1, zw], [o.x0, o.y1, zw], [xm, o.y1, zr]], [0, 1, 0], PAL.house);
    }
  }
  const flat = (g, x0, y0, x1, y1, z, col) => face(g, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], col);
  /* 건물: 층마다 창이 난 벽(불 켜진 창은 스스로 빛난다), 1층 상가 유리, 옥상 난간과 설비. 높은 건물은 아래 단 위에 좁은 탑 */
  function building(g, sh, o){
    if (o.h < 7.4) o.h = 7.4;
    const Rb = k => rnd(Math.round(o.x0 * 7), Math.round(o.y0 * 7), 700 + k), z0 = .25, FL = 3.3, GF = 3.8, top = z0 + o.h;
    const tint = PAL.bSide.clone().multiplyScalar(1.5 + Rb(1) * .9), roof = PAL.bTop.clone().multiplyScalar(.6 + Rb(2) * .3), vOff = Math.floor(Rb(3) * 8) / 8;
    const wall = (gb, a, b, n, za, zb, u0, u1, v0, v1) => face(gb, [[a[0], a[1], za], [b[0], b[1], za], [b[0], b[1], zb], [a[0], a[1], zb]], n, tint, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    const part = (x0, y0, x1, y1, za, zb, ground, k) => {
      [[[x0, y0], [x1, y0], [0, -1, 0]], [[x1, y0], [x1, y1], [1, 0, 0]], [[x1, y1], [x0, y1], [0, 1, 0]], [[x0, y1], [x0, y0], [-1, 0, 0]]].forEach(([a, b, n], s) => {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), uo = Math.floor(Rb(10 + k * 4 + s) * 8) / 8, zs = ground ? za + GF : za;
        if (ground) wall(sh, a, b, n, za, zs, uo, uo + Math.max(1, Math.round(L / 4.5)) / 4, 0, 1);
        wall(g, a, b, n, zs, zb, uo, uo + Math.max(1, Math.round(L / 2.4)) / 8, vOff, vOff + Math.max(1, Math.round((zb - zs) / FL)) / 8);
      });
      flat(g, x0, y0, x1, y1, zb, roof);
      const t = .35, pz = zb + .6, pc = tint.clone().multiplyScalar(.8);   /* 옥상 난간 */
      box(g, x0, y0, x1, y0 + t, zb, pz, pc, pc); box(g, x0, y1 - t, x1, y1, zb, pz, pc, pc); box(g, x0, y0 + t, x0 + t, y1 - t, zb, pz, pc, pc); box(g, x1 - t, y0 + t, x1, y1 - t, zb, pz, pc, pc);
    };
    let rx0 = o.x0, ry0 = o.y0, rx1 = o.x1, ry1 = o.y1;
    if (o.h > 20 && rx1 - rx0 > 14 && ry1 - ry0 > 14){
      const pz = z0 + GF + FL * 2, ix = (rx1 - rx0) * .16, iy = (ry1 - ry0) * .16;
      part(rx0, ry0, rx1, ry1, z0, pz, true, 0);
      rx0 += ix; ry0 += iy; rx1 -= ix; ry1 -= iy; part(rx0, ry0, rx1, ry1, pz, top, false, 1);
    } else part(rx0, ry0, rx1, ry1, z0, top, true, 0);
    /* 옥상 설비: 계단실과 실외기 */
    const uc = tint.clone().multiplyScalar(.7), sw = rx1 - rx0, sd = ry1 - ry0;
    if (sw > 9 && sd > 9){
      const bx = rx0 + 1 + (sw - 5) * Rb(30), by = ry0 + 1 + (sd - 4.6) * Rb(31);
      box(g, bx, by, bx + 3, by + 2.6, top, top + 2.4, uc, uc);
      if (Rb(32) < .7){ const ax = rx0 + 1 + (sw - 3.8) * Rb(33), ay = ry0 + 1 + (sd - 3.2) * Rb(34); box(g, ax, ay, ax + 1.8, ay + 1.2, top, top + 1, uc, uc); }
    }
  }
  /* 집 창문: 긴 벽에 불 켜진 창 한두 개 */
  function houseWin(g, o){
    const alongX = o.x1 - o.x0 >= o.y1 - o.y0, z = .25 + o.h * .62 * .42, Rh = k => rnd(Math.round(o.x0 * 5), Math.round(o.y0 * 5), 800 + k);
    [0, 1].forEach(s => [.3, .7].forEach((f, k) => {
      if (Rh(s * 2 + k) > .55) return;
      if (alongX){ const x = o.x0 + (o.x1 - o.x0) * f, y = s ? o.y1 + .05 : o.y0 - .05; face(g, [[x - .6, y, z], [x + .6, y, z], [x + .6, y, z + 1], [x - .6, y, z + 1]], [0, s ? 1 : -1, 0], PAL.win); }
      else { const y = o.y0 + (o.y1 - o.y0) * f, x = s ? o.x1 + .05 : o.x0 - .05; face(g, [[x, y - .6, z], [x, y + .6, z], [x, y + .6, z + 1], [x, y - .6, z + 1]], [s ? 1 : -1, 0, 0], PAL.win); }
    }));
  }
  /* 벽 무늬(8 × 8칸 = 창 8개 × 8층)와 1층 상가 무늬(유리 4칸). emis = 불 켜진 창만 남긴 그림 */
  function facadeTex(emis){
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const x = cv.getContext('2d'); x.fillStyle = emis ? '#000' : '#e6e4f0'; x.fillRect(0, 0, 256, 256);
    for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++){
      const lit = rnd(cx, cy, 91) < .24, px = cx * 32, py = cy * 32;
      if (!emis){
        x.fillStyle = '#bdbace'; x.fillRect(px, py + 27, 32, 5);
        x.fillStyle = lit ? '#5f5b84' : '#1b1929'; x.fillRect(px + 6, py + 7, 20, 17);
        x.fillStyle = '#d8d5e6'; x.fillRect(px + 15, py + 7, 2, 17);
      } else if (lit){
        const k = .3 + rnd(cx, cy, 92) * .45;
        x.fillStyle = rnd(cx, cy, 93) < .25 ? `rgba(246,206,232,${k})` : `rgba(190,180,255,${k})`; x.fillRect(px + 6, py + 7, 20, 17);
        x.fillStyle = '#000'; x.fillRect(px + 15, py + 7, 2, 17);
      }
    }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function shopTex(emis){
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const x = cv.getContext('2d'); x.fillStyle = emis ? '#000' : '#4a4766'; x.fillRect(0, 0, 256, 64);
    for (let p = 0; p < 4; p++){
      const lit = rnd(p, 0, 95) < .7, sign = rnd(p, 1, 96) < .55, px = p * 64, k = .45 + rnd(p, 2, 97) * .4;
      if (!emis){ x.fillStyle = lit ? '#8c88b0' : '#15141f'; x.fillRect(px + 4, 17, 56, 42); x.fillStyle = '#7b78a0'; x.fillRect(px + 3, 4, 58, 9); x.fillStyle = '#4a4766'; x.fillRect(px + 31, 17, 2, 42); }
      else { if (lit){ x.fillStyle = `rgba(214,206,255,${k})`; x.fillRect(px + 4, 17, 56, 42); x.fillStyle = '#000'; x.fillRect(px + 31, 17, 2, 42); }
        if (sign){ x.fillStyle = `rgba(186,168,255,${k * .9})`; x.fillRect(px + 3, 4, 58, 9); } }
    }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function mesh(g, mat, uvS){
    if (!g.p.length) return null;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(g.p, 3));
    if (g.u && g.u.length) geo.setAttribute('uv', new T.Float32BufferAttribute(g.u, 2));
    if (uvS){ const u = new Float32Array(g.p.length / 3 * 2); for (let k = 0, q = 0; k < g.p.length; k += 3, q += 2){ u[q] = g.p[k] / uvS; u[q + 1] = g.p[k + 2] / uvS; } geo.setAttribute('uv', new T.BufferAttribute(u, 2)); }
    geo.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(g.c, 3));
    geo.computeBoundingSphere();
    return new T.Mesh(geo, mat);
  }
  /* 같은 모양 여러 개: [X, Y, Z, sx, sy, sz, 회전] */
  function inst(geo, mat, L){
    if (!L.length) return null;
    const m = new T.InstancedMesh(geo, mat, L.length), o = new T.Object3D();
    L.forEach((q, i) => { o.position.set(q[0], q[2], -q[1]); o.scale.set(q[3], q[4], q[5]); o.rotation.set(0, q[6] || 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); return m;
  }

  /* ───── 400 m 조각: 땅, 건물, 집, 비닐하우스, 나무, 연못 ───── */
  const CH = 400, MZ = .06, LODR = 640;
  /* 차선: 칸의 왼쪽 길(V)과 아래쪽 길(H). 가운데 두 줄, 차로 점선, 가장자리 실선. 시내 큰 교차로에는 횡단보도와 정지선.
     u = 길 따라(0–100 m), v = 가운데 선에서 옆으로(V는 동쪽이 +, H는 북쪽이 +) */
  function roadMarks(g, dir, i, j){
    const w = edgeW(dir, i, j); if (!w) return;
    const V = dir === 'V', line = (V ? i : j) * BLK, a0 = (V ? j : i) * BLK, n0 = V ? j : i;
    const cross = n => V ? Math.max(edgeW('H', i - 1, n), edgeW('H', i, n)) / 2 : Math.max(edgeW('V', n, j - 1), edgeW('V', n, j)) / 2;
    const cA = cross(n0), cB = cross(n0 + 1), city = w >= 17 && (V ? inCity(line, a0 + 50) : inCity(a0 + 50, line));
    const q = (u0, u1, v0, v1, col = PAL.mark) => V ? flat(g, line + v0, a0 + u0, line + v1, a0 + u1, MZ, col) : flat(g, a0 + u0, line + v0, a0 + u1, line + v1, MZ, col);
    let s0 = cA ? cA + 1 : 0, s1 = cB ? BLK - cB - 1 : BLK;
    if (city){
      const zebra = (u0, u1) => { for (let v = -w / 2 + 1.2; v < w / 2 - 1.6; v += 1.1) q(u0, u1, v, v + .55, PAL.zebra); };
      const stop = (u0, u1, right) => right > 0 ? q(u0, u1, .4, w / 2 - .6) : q(u0, u1, -(w / 2 - .6), -.4);
      if (cA >= 8.5){ zebra(cA + 1.2, cA + 4.6); stop(cA + 5.5, cA + 5.95, V ? -1 : 1); s0 = cA + 6.6; }
      if (cB >= 8.5){ zebra(BLK - cB - 4.6, BLK - cB - 1.2); stop(BLK - cB - 5.95, BLK - cB - 5.5, V ? 1 : -1); s1 = BLK - cB - 6.6; }
    }
    if (s1 - s0 < 4) return;
    const e = w / 2 - .5;
    q(s0, s1, -e - .1, -e + .1); q(s0, s1, e - .1, e + .1);
    if (w >= 17){
      q(s0, s1, -.32, -.12); q(s0, s1, .12, .32);
      for (let v = 3.6; v < w / 2 - 1.6; v += 3.6) for (let u = s0 + 1; u + 3 <= s1; u += 8){ q(u, u + 3, v - .09, v + .09); q(u, u + 3, -v - .09, -v + .09); }
    } else for (let u = s0 + 1; u + 3 <= s1; u += 8) q(u, u + 3, -.09, .09);
  }
  function buildChunk(ci, cj){
    const grp = new T.Group(), pads = GB(), boxes = GB(), water = GB(), marks = GB(), bld = GBU(), shop = GBU(), glow = GB(), lp = [], lc = [];
    const tc = [], td = [];
    for (let i = ci * 4; i < ci * 4 + 4; i++) for (let j = cj * 4; j < cj * 4 + 4; j++){
      const c = cellFull(i, j), [x0, y0, x1, y1] = c.pad, R_ = k => rnd(i, j, 300 + k);
      if (x1 - x0 > 1 && y1 - y0 > 1){
        const col = PAL[c.t] || PAL.forest;
        if (c.t === 'city'){   /* 보도(밝은 테) + 안쪽 땅 */
          const d = Math.min(3, (x1 - x0) / 4, (y1 - y0) / 4);
          flat(pads, x0, y0, x1, y0 + d, .25, PAL.walk); flat(pads, x0, y1 - d, x1, y1, .25, PAL.walk);
          flat(pads, x0, y0 + d, x0 + d, y1 - d, .25, PAL.walk); flat(pads, x1 - d, y0 + d, x1, y1 - d, .25, PAL.walk);
          flat(pads, x0 + d, y0 + d, x1 - d, y1 - d, .25, col);
        } else flat(pads, x0, y0, x1, y1, .25, col);
        /* 길가 턱: 시내는 연석, 그 밖은 눈 둔덕 */
        const cs = urb(c.t) ? PAL.curb : col.clone().multiplyScalar(.7);
        face(boxes, [[x0, y0, 0], [x1, y0, 0], [x1, y0, .25], [x0, y0, .25]], [0, -1, 0], cs);
        face(boxes, [[x1, y0, 0], [x1, y1, 0], [x1, y1, .25], [x1, y0, .25]], [1, 0, 0], cs);
        face(boxes, [[x1, y1, 0], [x0, y1, 0], [x0, y1, .25], [x1, y1, .25]], [0, 1, 0], cs);
        face(boxes, [[x0, y1, 0], [x0, y0, 0], [x0, y0, .25], [x0, y1, .25]], [-1, 0, 0], cs);
      }
      roadMarks(marks, 'V', i, j); roadMarks(marks, 'H', i, j);
      if (c.t === 'field'){
        for (let k = 1; k < 6; k++){
          if (c.rows === 'x'){ const yy = y0 + (y1 - y0) * k / 6; face(pads, [[x0 + 3, yy - .5, .27], [x1 - 3, yy - .5, .27], [x1 - 3, yy + .5, .27], [x0 + 3, yy + .5, .27]], [0, 0, 1], PAL.furrow); }
          else { const xx = x0 + (x1 - x0) * k / 6; face(pads, [[xx - .5, y0 + 3, .27], [xx + .5, y0 + 3, .27], [xx + .5, y1 - 3, .27], [xx - .5, y1 - 3, .27]], [0, 0, 1], PAL.furrow); }
        }
      }
      if (c.t === 'park' && c.path){
        let prev = null;
        for (let k = 0; k <= 8; k++){
          const u = k / 8, p = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * (.5 + .28 * Math.sin(u * Math.PI * 1.6 + i))];
          if (prev){ const dx = p[0] - prev[0], dy = p[1] - prev[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 1.2, ny = dx / l * 1.2;
            face(pads, [[prev[0] - nx, prev[1] - ny, .27], [p[0] - nx, p[1] - ny, .27], [p[0] + nx, p[1] + ny, .27], [prev[0] + nx, prev[1] + ny, .27]], [0, 0, 1], PAL.path); }
          prev = p;
        }
      }
      if (c.pond){
        const [px, py, rx, ry] = c.pond;
        for (let k = 0; k < 16; k++){
          const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2;
          face(water, [[px, py, .3], [px + Math.cos(a0) * rx, py + Math.sin(a0) * ry, .3], [px + Math.cos(a1) * rx, py + Math.sin(a1) * ry, .3]], [0, 0, 1], PAL.water);
        }
      }
      for (const o of c.obj){
        if (o.k === 'b'){
          building(bld, shop, o);
          if (o.lit > .2){
            const z = .25 + o.h + .66, k = o.lit, P4 = [[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]];
            for (let e = 0; e < 4; e++){ const a = P4[e], b = P4[(e + 1) % 4]; lp.push(...W2T(a[0], a[1], z), ...W2T(b[0], b[1], z)); lc.push(k, k, k, k, k, k); }
          }
        } else if (o.k === 'h'){ house(boxes, o); houseWin(glow, o); }
        else if (o.k === 'gh') box(boxes, o.x0, o.y0, o.x1, o.y1, .25, .25 + o.h, PAL.gh, PAL.ghTop);
        else if (o.k === 'tc'){ const h = o.h * 1.2, k = .85 + R_(o.x * 7 % 97) * .3; tc.push([o.x, o.y, .25, h * k, h, h * k, R_(o.x * 13 % 89) * 6]); }
        else if (o.k === 'td'){ const h = o.h * 1.08; td.push([o.x, o.y, .25, h, h, h, o.x]); }
      }
    }
    for (const m of [mesh(pads, M.ground, 30), mesh(boxes, M.box), mesh(water, M.water), mesh(bld, M.bld), mesh(shop, M.shop), mesh(glow, M.win)]) if (m) grp.add(m);
    if (lp.length){
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(lc, 3)); geo.computeBoundingSphere();
      grp.add(new T.LineSegments(geo, lineMat));
    }
    /* 가까운 조각은 자세한 나무와 차선, 먼 조각은 가벼운 나무 */
    const hi = [inst(TG.conHi, M.tree, tc), inst(TG.rndHi, M.tree, td), mesh(marks, M.mark)].filter(Boolean);
    const lo = [inst(TG.conLo, M.tree, tc), inst(TG.rndLo, M.tree, td)].filter(Boolean);
    for (const m of hi){ m.visible = false; grp.add(m); } for (const m of lo) grp.add(m);
    grp.userData.hi = hi; grp.userData.lo = lo;
    return grp;
  }
  function updateChunks(cx, cy, fw, budget){
    const want = [], RADC = 2300;
    for (let ci = Math.floor((cx - RADC) / CH); ci <= Math.floor((cx + RADC) / CH); ci++)
      for (let cj = Math.floor((cy - RADC) / CH); cj <= Math.floor((cy + RADC) / CH); cj++){
        const mx = ci * CH + CH / 2 - cx, my = cj * CH + CH / 2 - cy, d = Math.hypot(mx, my), dot = mx * fw[0] + my * fw[1];
        if (d < RADC && (dot > -420 || d < 760)) want.push({ k: ci + ',' + cj, ci, cj, d });
      }
    const keep = new Set(want.map(w => w.k));
    for (const [k, c] of chunks){ if (!keep.has(k) && c.on){ scene.remove(c.g); c.on = false; } }
    want.sort((a, b) => a.d - b.d);
    for (const w of want){
      let c = chunks.get(w.k);
      if (!c){ if (budget-- <= 0) continue; c = { g: buildChunk(w.ci, w.cj), on: false }; chunks.set(w.k, c); }
      if (!c.on){ scene.add(c.g); c.on = true; }
      const near = w.d < LODR;
      if (c.near !== near){ c.near = near; for (const m of c.g.userData.hi) m.visible = near; for (const m of c.g.userData.lo) m.visible = !near; }
    }
    if (chunks.size > 220){
      for (const [k, c] of chunks) if (!c.on){
        c.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); chunks.delete(k); if (chunks.size < 160) break;
      }
    }
  }

  /* ───── 한 번 만드는 것: 강, 다리, 고가 고속도로, 산, 경로 차선, 땅, 하늘, 먼 능선 ───── */
  let XMIN, XMAX, YMIN, YMAX;
  function buildStatic(){
    XMIN = Math.min(...RP.map(p => p[0])) - 3500; XMAX = Math.max(...RP.map(p => p[0])) + 3500;
    YMIN = Math.min(...RP.map(p => p[1])) - 3500; YMAX = Math.max(...RP.map(p => p[1])) + 3500;
    /* 강: 20 m 마디 띠. 400 m마다 나눠 보이는 것만 그린다 */
    for (const r of RIVERS){
      if (r.y0 < YMIN || r.y0 > YMAX) continue;
      for (let xs = Math.floor(XMIN / 400) * 400; xs < XMAX; xs += 400){
        const g = GB(), e = GB();
        for (let x = xs; x < xs + 400; x += 20){
          const ya = Ry(r, x), yb = Ry(r, x + 20), hw = r.w / 2;
          face(g, [[x, ya - hw, .32], [x + 20.2, yb - hw, .32], [x + 20.2, yb + hw, .32], [x, ya + hw, .32]], [0, 0, 1], PAL.water);
          for (const s of [-1, 1]) face(e, [[x, ya + s * hw - 1.6, .34], [x + 20.2, yb + s * hw - 1.6, .34], [x + 20.2, yb + s * hw + 1.6, .34], [x, ya + s * hw + 1.6, .34]], [0, 0, 1], PAL.shore);
        }
        scene.add(mesh(g, M.water)); scene.add(mesh(e, M.ground));
      }
      /* 다리 */
      const bg = GB();
      for (let i = Math.floor(XMIN / BLK); i <= Math.floor(XMAX / BLK); i++){
        const X = i * BLK, yc = Ry(r, X), w = edgeW('V', i, Math.floor(yc / BLK));
        if (w < 14) continue;
        const ya = yc - r.w / 2 - 12, yb = yc + r.w / 2 + 12, hw = w / 2 + 1.5;
        box(bg, X - hw, ya, X + hw, yb, .1, .42, PAL.bridge, PAL.bridgeTop);
        for (const s of [-1, 1]) box(bg, X + s * hw - .3, ya, X + s * hw + .3, yb, .42, 1.5, PAL.rail, PAL.rail);
        for (let y = ya + 14; y < yb - 6; y += 22) box(bg, X - hw + 1, y - 1, X + hw - 1, y + 1, -3, .1, PAL.bridge, PAL.bridge);
      }
      const bm = mesh(bg, M.box); if (bm) scene.add(bm);
    }
    /* 고가 고속도로: 상판, 기둥, 방음벽, 벽 위 띠 조명, 차선 */
    const pil = [], dash = [];
    for (const hw of HWYS){
      if (hw.y < YMIN || hw.y > YMAX) continue;
      for (let xs = Math.floor(XMIN / 500) * 500; xs < XMAX; xs += 500){
        const g = GB(), led = GB();
        box(g, xs, hw.y - HW_W, xs + 500.2, hw.y + HW_W, HW_Z, HW_Z + 1.5, PAL.deck, PAL.deckTop);
        for (const s of [-1, 1]){
          box(g, xs, hw.y + s * HW_W - .2, xs + 500.2, hw.y + s * HW_W + .2, HW_Z + 1.5, HW_Z + 2.6, PAL.wall, PAL.wall);
          box(led, xs, hw.y + s * HW_W - .25, xs + 500.2, hw.y + s * HW_W + .25, HW_Z + 2.6, HW_Z + 2.8, PAL.white, PAL.white);
        }
        scene.add(mesh(g, M.box)); scene.add(mesh(led, ledMat));
        for (let x = xs; x < xs + 500; x += 50) for (const s of [-1, 1]) pil.push([x + 25, hw.y + s * 7, 0, 1.7, HW_Z, 1.7]);
        for (let x = xs; x < xs + 500; x += 20) for (const ly of [-7, 0, 7]) dash.push([x, hw.y + ly, HW_Z + 1.53, 6, 1, .25]);
      }
    }
    const pm = inst(TG.box, M.pillar, pil); if (pm) scene.add(pm);
    const dm = inst(TG.flat, M.dash, dash); if (dm) scene.add(dm);
    /* 고속도로 위 차: 불빛 줄(전조등 흰색, 후미등 분홍). 매 장면 자리를 옮긴다 */
    hwCars = new T.InstancedMesh(TG.box, new T.MeshBasicMaterial({ fog: true }), 600);
    hwCars.instanceMatrix.setUsage(T.DynamicDrawUsage); hwCars.frustumCulled = false; hwCars.count = 0;
    hwCars.setColorAt(0, new T.Color()); scene.add(hwCars);
    /* 산: 능선이 뻗은 지형(높이·기울기에 따라 눈·바위·숲). 2800 m 묶음으로 나눠 보이는 것만 그린다 */
    const pb = new Map(), lin = c => [c.r, c.g, c.b];
    const addPeak = pk => {
      const key = Math.floor(pk.x / 2800) + ',' + Math.floor(pk.y / 2800); let b = pb.get(key); if (!b){ b = { p: [], c: [], i: [] }; pb.set(key, b); }
      const g = CF3D.peak({ R: pk.R, h: pk.h, seed: pk.s, ns: 36, nr: 10, rock: lin(PAL.rock), snow: lin(PAL.snow), wood: lin(PAL.wood), snowline: .36, apex: [pk.ap[0] - pk.x, -(pk.ap[1] - pk.y)] });
      const base = b.p.length / 3;
      for (let k = 0; k < g.p.length; k += 3) b.p.push(pk.x + g.p[k], g.p[k + 1], -pk.y + g.p[k + 2]);
      for (const q of g.c) b.c.push(q); for (const q of g.i) b.i.push(base + q);
    };
    for (let mi = Math.floor(XMIN / MP); mi <= Math.floor(XMAX / MP); mi++)
      for (let mj = Math.floor(YMIN / MP); mj <= Math.floor(YMAX / MP); mj++)
        for (const pk of peaksIn(mi, mj)) addPeak(pk);
    for (const pk of FORCED_P) addPeak(pk);
    for (const b of pb.values()){
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); geo.setIndex(b.i);
      geo.computeVertexNormals(); geo.computeBoundingSphere(); scene.add(new T.Mesh(geo, M.peak));
    }
    /* 바닥(길 색). 카메라를 따라간다 */
    { const tx = CF3D.noiseTex(T, { cells: 5, lo: .7, hi: 1, grain: .45, seed: 7 }); tx.repeat.set(450, 450);   /* 아스팔트 결(20 m마다 반복) */
      ground = new T.Mesh(new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: PAL.road, map: tx })); }
    scene.add(ground);
  }
  /* 하늘: 위는 검정, 지평선에 빛 띠(앞쪽이 더 밝다) */
  function makeSky(){
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color() }, hor: { value: new T.Color() }, glow: { value: new T.Color() }, fwd: { value: new T.Vector2(0, -1) } },
      vertexShader: `varying vec3 vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 glow; uniform vec2 fwd; varying vec3 vD;
        void main(){ vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(hor, top, smoothstep(0.0, 0.32, y));
          if (y < 0.0) c = hor * 0.7;
          float f = max(0.0, dot(normalize(d.xz), fwd));
          float band = exp(-abs(y) * 46.0) * (0.45 + 0.55 * f * f) + exp(-abs(y) * 10.0) * 0.22 * (0.3 + 0.7 * f);
          gl_FragColor = vec4(c + glow * band, 1.0); }`
    });
    sky = new T.Mesh(new T.SphereGeometry(5200, 48, 24), mat); sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
    /* 먼 능선 두 겹: 눈 덮인 꼭대기가 지평선 빛을 받는다 */
    for (const [rad, hmax, lay] of [[4300, 330, 0], [3500, 210, 1]]){
      const N = 220, p = [], c = [], base = lay ? PAL.ridgeN : PAL.ridgeF;
      for (let k = 0; k <= N; k++){
        const a = k / N * Math.PI * 2, h = 40 + hmax * (vn(a * 6 + lay * 17, lay * 3, 61) * .75 + vn(a * 17 + lay * 5, lay, 62) * .25);
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        p.push(x, -30, z, x, h, z);
        const tip = base.clone().lerp(PAL.snowFar, lay ? .28 : .42);
        c.push(base.r, base.g, base.b, tip.r, tip.g, tip.b);
      }
      const idx = []; for (let k = 0; k < N; k++){ const i = k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); geo.setIndex(idx);
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide, depthWrite: true }));
      m.frustumCulled = false; m.renderOrder = -1; ridges.push(m); scene.add(m);
    }
  }

  /* 내 차: 각진 대형 전기 SUV(models3d.js). 주행 중이라 후미등과 앞 조명이 켜져 있다 */
  function makeCar(env){
    const car = CF3D.car(T, { env, envI: .7, paint: 0x9896a8, tail: new T.Color(1.35, .3, 1.05), drl: new T.Color(1.4, 1.4, 1.6), matteRoof: true });
    car.M.glass.roughness = .3; car.M.glass.metalness = .7; car.M.glass.envMapIntensity = .6;   /* 뒷유리에 앞쪽 빛이 하얗게 맺히지 않게 */   /* 후미등: 번짐이 차를 덮지 않을 만큼만 */
    carG = car.group; M.tail = car.M.tail;
    /* 차 밑 빛 웅덩이 */
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    M.pool = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, blending: T.AdditiveBlending, depthWrite: false, color: new T.Color(.5, .4, 1) });
    const pool = new T.Mesh(new T.PlaneGeometry(7, 11).rotateX(-Math.PI / 2), M.pool); pool.position.y = .52;
    carG.add(pool);
    scene.add(carG);
  }

  /* 경로 띠(매 장면 다시 계산): 가운데 심 + 넓고 흐린 빛 */
  const NMAX = 460, ROUTE_L = 1700, RSTEP = 4;
  function makeRoute(){
    const core = new T.BufferGeometry(), glow = new T.BufferGeometry();
    core.setAttribute('position', new T.BufferAttribute(new Float32Array(NMAX * 2 * 3), 3).setUsage(T.DynamicDrawUsage));
    core.setAttribute('color', new T.BufferAttribute(new Float32Array(NMAX * 2 * 3), 3).setUsage(T.DynamicDrawUsage));
    glow.setAttribute('position', new T.BufferAttribute(new Float32Array(NMAX * 3 * 3), 3).setUsage(T.DynamicDrawUsage));
    glow.setAttribute('color', new T.BufferAttribute(new Float32Array(NMAX * 3 * 4), 4).setUsage(T.DynamicDrawUsage));
    const ic = [], ig = [];
    for (let i = 0; i < NMAX - 1; i++){
      const a = i * 2; ic.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      const b = i * 3; ig.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
    }
    core.setIndex(ic); glow.setIndex(ig);
    routeCore = new T.Mesh(core, new T.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    routeGlow = new T.Mesh(glow, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
    routeCore.frustumCulled = routeGlow.frustumCulled = false; routeCore.renderOrder = 3; routeGlow.renderOrder = 2;
    scene.add(routeGlow, routeCore);
    /* 회전 지점 바닥 화살표 */
    const ag = new T.BufferGeometry();
    ag.setAttribute('position', new T.BufferAttribute(new Float32Array(80 * 3 * 3), 3).setUsage(T.DynamicDrawUsage));
    arrowM = new T.Mesh(ag, new T.MeshBasicMaterial({ color: new T.Color(.92, .9, 1.02), transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }));
    arrowM.frustumCulled = false; arrowM.renderOrder = 4; scene.add(arrowM);
  }
  function updateRoute(){
    const pc = routeCore.geometry.attributes.position.array, cc = routeCore.geometry.attributes.color.array;
    const pg = routeGlow.geometry.attributes.position.array, cg = routeGlow.geometry.attributes.color.array;
    const s0 = Math.max(0, st.s - 6), s1 = Math.min(DEST_S, st.s + ROUTE_L);
    const pul = [0, 1, 2].map(k => { const u = (st.t * .2 + k / 3) % 1; return { s: st.s + 30 + u * 1200, a: Math.min(1, u * 6) * (1 - u) }; });
    let n = 0;
    for (let s = s0; s <= s1 + .01 && n < NMAX; s += RSTEP, n++){
      const q = atL(Math.min(s, DEST_S)), rx = Math.cos(q.h), ry = -Math.sin(q.h), u = clamp01((s - st.s) / ROUTE_L);
      const behind = s < st.s ? clamp01(1 - (st.s - s) / 6) : 1;
      /* 차 바로 앞은 어둡게 시작해 앞으로 갈수록 밝아진다(차 앞이 하얗게 타지 않게) */
      const near = s < st.s ? .55 : .55 + .45 * smooth((s - st.s) / 70);
      let col = strand(u).multiplyScalar((1.1 - u * .5) * behind * near);
      let boost = 0; for (const p of pul) boost += p.a * Math.exp(-Math.pow((s - p.s) / 16, 2));
      col.lerp(S.core, Math.min(1, boost) * .7).multiplyScalar(1 + boost * .45);
      const wc = .55, wg = 3.4;
      const set3 = (arr, i, X, Y, Z) => { const t = W2T(X, Y, Z); arr[i] = t[0]; arr[i + 1] = t[1]; arr[i + 2] = t[2]; };
      set3(pc, n * 6, q.x - rx * wc, q.y - ry * wc, .52); set3(pc, n * 6 + 3, q.x + rx * wc, q.y + ry * wc, .52);
      for (const k of [0, 3]){ cc[n * 6 + k] = col.r; cc[n * 6 + k + 1] = col.g; cc[n * 6 + k + 2] = col.b; }
      set3(pg, n * 9, q.x - rx * wg, q.y - ry * wg, .48); set3(pg, n * 9 + 3, q.x, q.y, .48); set3(pg, n * 9 + 6, q.x + rx * wg, q.y + ry * wg, .48);
      const gcol = strand(u).multiplyScalar(.3 * behind * near * (1 - u * .4));
      for (let k = 0; k < 3; k++){ const a = k === 1 ? .9 : 0; cg[n * 12 + k * 4] = gcol.r; cg[n * 12 + k * 4 + 1] = gcol.g; cg[n * 12 + k * 4 + 2] = gcol.b; cg[n * 12 + k * 4 + 3] = a; }
    }
    routeCore.geometry.setDrawRange(0, Math.max(0, (n - 1) * 6)); routeGlow.geometry.setDrawRange(0, Math.max(0, (n - 1) * 12));
    for (const g of [routeCore.geometry, routeGlow.geometry]){ g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; }
    /* 화살표: 다음 회전 500 m 안. 차가 회전 지점에 가까워지면 카메라 밑으로 들어오기 전에 사라진다 */
    const nx = nextGuide(st.s), ap = arrowM.geometry.attributes.position.array, dd = nx.s - st.s;
    let m = 0;
    arrowM.material.opacity = clamp01((dd - 25) / 75) * clamp01((500 - dd) / 80);
    if (nx.dir && dd < 500 && arrowM.material.opacity > 0){
      const pts = []; for (let s = nx.s - 40; s <= nx.s + 34; s += 3){ const q = atL(s); pts.push(q); }
      const tri = (a, b, c) => { for (const p of [a, b, c]){ const t = W2T(p[0], p[1], .56); ap[m++] = t[0]; ap[m++] = t[1]; ap[m++] = t[2]; } };
      for (let i = 0; i < pts.length - 1; i++){
        const a = pts[i], b = pts[i + 1], na = [Math.cos(a.h), -Math.sin(a.h)], nb = [Math.cos(b.h), -Math.sin(b.h)], w = .62;
        const A1 = [a.x - na[0] * w, a.y - na[1] * w], A2 = [a.x + na[0] * w, a.y + na[1] * w], B1 = [b.x - nb[0] * w, b.y - nb[1] * w], B2 = [b.x + nb[0] * w, b.y + nb[1] * w];
        tri(A1, B1, B2); tri(A1, B2, A2);
      }
      const e = pts[pts.length - 1], d = [Math.sin(e.h), Math.cos(e.h)], nn = [Math.cos(e.h), -Math.sin(e.h)];
      tri([e.x + d[0] * 5, e.y + d[1] * 5], [e.x + nn[0] * 2.4, e.y + nn[1] * 2.4], [e.x - nn[0] * 2.4, e.y - nn[1] * 2.4]);
    }
    arrowM.geometry.setDrawRange(0, m / 3); arrowM.geometry.attributes.position.needsUpdate = true;
  }
  function updateHwCars(cx, cy){
    const o = new T.Object3D(), head = new T.Color(2.2, 2.1, 1.9), tail = new T.Color(2.2, .5, 2.4);
    let n = 0;
    for (const hw of HWYS){
      if (Math.abs(hw.y - cy) > 2600) continue;
      for (const [ly, dir, ph] of [[-10.5, 1, 0], [-3.5, 1, 61], [3.5, -1, 23], [10.5, -1, 97]]){
        const off = ((st.t * 30 * dir + ph) % 140 + 140) % 140;
        for (let x = Math.floor((cx - 2200) / 140) * 140 + off; x < cx + 2200 && n < 600; x += 140){
          o.position.set(x - dir * 3, HW_Z + 2.1, -(hw.y + ly)); o.scale.set(6, .4, .5); o.updateMatrix();
          hwCars.setMatrixAt(n, o.matrix); hwCars.setColorAt(n, dir > 0 ? head : tail); n++;
        }
      }
    }
    hwCars.count = n; hwCars.instanceMatrix.needsUpdate = true; if (hwCars.instanceColor) hwCars.instanceColor.needsUpdate = true;
  }

  /* ───── 이름표(DOM): 목적지 캠핑장만 ───── */
  const labs = [];
  function lab(i, cls){
    if (!labs[i]){ const d = document.createElement('div'); LAY.appendChild(d); labs[i] = d; }
    labs[i].className = cls; return labs[i];
  }
  const vtmp = () => new T.Vector3();
  function scr(X, Y, Z){
    const v = vtmp().set(...W2T(X, Y, Z)).project(cam3);
    if (v.z > 1 || v.z < -1) return null;
    return [(v.x + 1) / 2 * W3, (1 - v.y) / 2 * H3];
  }
  const blocked = (x, y, w = 160, h = 40) => x < 360 || x > W3 - 40 || y < 20 || y > H3 - 20 || AVOID.some(r => x + w / 2 > r[0] && x - w / 2 < r[2] && y + h / 2 > r[1] && y - h / 2 < r[3]);
  function updateLabels(carP){
    let i = 0;
    const put = (p, text, cls, w) => {
      const d = lab(i++, cls);
      if (!p || blocked(p[0], p[1], w)) { d.style.display = 'none'; return; }
      d.style.display = ''; d.textContent = text; d.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`;
    };
    /* 길 이름은 띄우지 않는다(12-08 사용자 피드백). 다음 길은 위 안내 카드에 있다 */
    /* 강·고속도로·산·공원 이름은 띄우지 않는다(12-08 사용자 피드백). 길 이름과 목적지만 */
    { const e = RP[RP.length - 1]; put(Math.hypot(e[0] - st.x, e[1] - st.y) < 2500 ? scr(e[0], e[1], 14) : null, '홍천 숲속 오토캠핑장', 'pl dest', 200); }
  }

  /* ───── 시작 ───── */
  async function init(canvas, o = {}){
    W3 = o.w || 1600; H3 = o.h || 700; HY = o.horizon || 400; LAY = o.labels || null; AVOID = o.avoid || [];
    T = await import('./lib/three.module.min.js');
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { RoundedBoxGeometry }] = await Promise.all([
      import('./lib/EffectComposer.js'), import('./lib/RenderPass.js'),
      import('./lib/UnrealBloomPass.js'), import('./lib/OutputPass.js'),
      import('./lib/RoundedBoxGeometry.js')]);
    R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.setPixelRatio(o.dpr || 1); R.setSize(W3, H3, false);
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    scene = new T.Scene();
    toneUpdate();
    const C = h => new T.Color(h);
    Object.assign(PAL, {
      /* 밤이지만 지도가 잘 보이게: 땅·눈·건물을 밝은 라벤더 회색으로 올린다(하늘은 어두운 그대로) */
      road: C(0x1d1b36), city: C(0x3a3762), park: C(0x5a6292), forest: C(0x4a5082), field: C(0x7c79af), village: C(0x5a568b), bank: C(0x566290),
      hwy: C(0x4d4a7e), mount: C(0x4a5082), water: C(0x141a46), furrow: C(0x5e5b92), path: C(0x8a8abd), shore: C(0x6a70a2),
      bSide: C(0x3a376a), bTop: C(0x5a5592), house: C(0x55508c), roof: C(0xb4aee2), gh: C(0x9a96ce), ghTop: C(0xc4c0ec),
      bridge: C(0x45417c), bridgeTop: C(0x524e8a), rail: C(0x8f88ce), deck: C(0x3b3872), deckTop: C(0x46427c), wall: C(0x37346c), white: C(0xffffff),
      win: C(0xa9a2dc), walk: C(0x56538c), curb: C(0x7772ac), mark: C(0x716da0), zebra: C(0x4d4a7c), wood: C(0x3a4674),
      rock: C(0x47426f), snow: C(0xd8d3f4), ridgeF: C(0x2e2958), ridgeN: C(0x221e48), snowFar: C(0x9d95dc)
    });
    scene.fog = new T.Fog(0x2a2550, 320, 2600);
    { const tx = CF3D.noiseTex(T, { cells: 6, lo: .84, hi: 1, grain: .12, seed: 3 }); M.ground = new T.MeshLambertMaterial({ vertexColors: true, map: tx }); }   /* 눈밭 얼룩(30 m마다 반복) */
    M.box = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    M.bld = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: facadeTex(false), emissive: 0xffffff, emissiveMap: facadeTex(true), emissiveIntensity: .6 });
    M.shop = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: shopTex(false), emissive: 0xffffff, emissiveMap: shopTex(true), emissiveIntensity: .45 });
    M.win = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    M.water = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x7a7ed8, shininess: 90 });
    M.peak = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    M.tree = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    M.mark = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    M.pillar = new T.MeshLambertMaterial({ color: 0x37346c });
    M.dash = new T.MeshBasicMaterial({ color: 0x9a94c8 });
    lineMat = new T.LineBasicMaterial({ vertexColors: true, color: 0xffffff });
    ledMat = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
    { const tree = { green: 0x2e5262, snow: 0xe6e2fa, trunk: 0x2e2640 }, round = { green: 0x3d5f6e, snow: 0xe6e2fa, trunk: 0x2e2640 };
      TG.conHi = CF3D.conifer(T, { ...tree, tiers: 6, seg: 10, seed: 3 }); TG.conLo = CF3D.conifer(T, { ...tree, tiers: 3, seg: 6, seed: 3, under: false });
      TG.rndHi = CF3D.broadleaf(T, { ...round, seed: 5 }); TG.rndLo = CF3D.broadleaf(T, { ...round, seed: 5, low: true }); }
    TG.box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0);
    TG.flat = new T.BoxGeometry(1, .02, 1);
    /* 빛: 하늘빛(보라) + 앞쪽 지평선에서 오는 역광 + 차 전조등 + 경로를 따라 놓인 보라 불빛 */
    hemi = new T.HemisphereLight(0x8478ff, 0x1a1630, 1.6); scene.add(hemi);
    dirL = new T.DirectionalLight(0xc8b8ff, 2.0); scene.add(dirL, dirL.target);
    spot = new T.SpotLight(0xd8d0ff, 70, 70, .34, .8, 1.6);   /* 전조등: 회전할 때 옆 땅·벽을 하얗게 쓸지 않게 약하고 좁게 */ scene.add(spot, spot.target);
    for (let k = 0; k < 3; k++){ const p = new T.PointLight(0xa07cff, 300, 110, 1.8); plights.push(p); scene.add(p); }
    cam3 = new T.PerspectiveCamera(FOV, W3 / H3, 2, 9000);
    { const f = (H3 / 2) / Math.tan(FOV / 2 * Math.PI / 180), yh0 = H3 / 2 - f * Math.tan(PITCH); VOY = -(HY - yh0); cam3.setViewOffset(W3, H3, 0, VOY, W3, H3); }
    /* 차에 비칠 주변: 어두운 하늘 + 지평선의 옅은 빛 띠(실내 조명 환경은 지붕이 하얗게 타서 쓰지 않는다) */
    const envS = new T.Scene();
    envS.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(.012,.01,.03), vec3(.02,.016,.05), smoothstep(-.2, .6, y)); c += vec3(.55,.5,.85) * exp(-abs(y - .02) * 22.0); gl_FragColor = vec4(c, 1.0); }' })));
    const pm = new T.PMREMGenerator(R), env = pm.fromScene(envS, .02).texture;
    makeSky(); buildStatic(); makeCar(env); makeRoute();
    const rt = new T.WebGLRenderTarget(W3, H3, { type: T.HalfFloatType, samples: 4 });
    comp = new EffectComposer(R, rt); comp.setPixelRatio(o.dpr || 1); comp.setSize(W3, H3);
    comp.addPass(new RenderPass(scene, cam3));
    bloomP = new UnrealBloomPass(new T.Vector2(W3, H3), .6, .5, .85); comp.addPass(bloomP);
    comp.addPass(new OutputPass());
    const p0 = at(st.s); updateChunks(p0.x, p0.y, [Math.sin(st.camH), Math.cos(st.camH)], 999);
    return true;
  }
  function setDpr(d){ if (!R) return; R.setPixelRatio(d); R.setSize(W3, H3, false); comp.setPixelRatio(d); comp.setSize(W3, H3); }
  /* 화면을 옆으로 민다(px). 홈 화면에서 지도를 왼쪽 카드에 넣을 때 내 차가 카드 가운데 오게 */
  function shift(px){ if (cam3) cam3.setViewOffset(W3, H3, px, VOY, W3, H3); }

  /* ───── 한 장면 ───── */
  function frame(dt, cruise, paused){
    if (!R) return;
    if (!paused) step(dt, cruise);
    toneUpdate();
    { const c = at(st.s); st.x = c.x; st.y = c.y; }
    const q = atL(st.s);
    const fw = [Math.sin(st.camH), Math.cos(st.camH)];
    /* 차와 카메라 */
    carG.position.set(q.x, 0, -q.y); carG.rotation.y = -q.h;
    const cp = [q.x - fw[0] * BACK, q.y - fw[1] * BACK];
    cam3.position.set(cp[0], UP, -cp[1]);
    cam3.lookAt(cp[0] + fw[0] * 100, UP - 100 * Math.tan(PITCH), -(cp[1] + fw[1] * 100));
    /* 빛 */
    dirL.position.set(q.x + fw[0] * 400, 260, -(q.y + fw[1] * 400)); dirL.target.position.set(q.x, 0, -q.y);
    dirL.color.copy(S.b).lerp(new T.Color(1, 1, 1), .45);
    hemi.color.copy(S.b).multiplyScalar(.9);
    spot.position.set(q.x + Math.sin(q.h) * 2.2, 1.0, -(q.y + Math.cos(q.h) * 2.2)); spot.target.position.set(q.x + Math.sin(q.h) * 40, 0, -(q.y + Math.cos(q.h) * 40));
    [90, 210, 380].forEach((d, k) => { const p = at(Math.min(DEST_S, st.s + d)); plights[k].position.set(p.x, 7, -p.y); plights[k].color.copy(S.b); });
    lineMat.color.copy(S.c).multiplyScalar(1.7); ledMat.color.copy(S.a).multiplyScalar(1.8);
    M.pool.color.copy(S.b).multiplyScalar(.1);
    sky.position.copy(cam3.position);
    sky.material.uniforms.top.value.setRGB(.002, .002, .006);
    sky.material.uniforms.hor.value.copy(S.b).multiplyScalar(.12);
    sky.material.uniforms.glow.value.copy(S.b).multiplyScalar(.95);
    sky.material.uniforms.fwd.value.set(fw[0], -fw[1]);
    scene.fog.color.copy(new T.Color(0x2a2550)).lerp(S.b, .08);
    for (const r of ridges) r.position.set(cam3.position.x, 0, cam3.position.z);
    ground.position.set(Math.round(q.x / 100) * 100, 0, -Math.round(q.y / 100) * 100);
    updateChunks(q.x, q.y, fw, 2);
    updateRoute(); updateHwCars(q.x, q.y);
    comp.render();
    if (LAY){
      const cp2 = scr(q.x, q.y, 0);
      updateLabels(cp2);
    }
  }

  return { st, corners, TOTAL: DEST_S, MPS, at, reset, jump, far, step, view, tone, init, frame, setDpr, shift, W: 1600, H: 700 };
})();
