/* CAMPFLOW 3D 모델 (three.js r170). 주행(nav3d.js)과 캠핑(camp3d.js)이 같은 모델을 쓴다.
   CF3D.car(T, o)        내 차: 각진 대형 전기 SUV. 옆모습을 따라 단면을 이어 만든 곡면 차체(바퀴 자리 파임, 위로 갈수록 좁아지는 유리 칸),
                         검은 유리(앞·옆·뒤·지붕), 바퀴 둘레 검은 테, 타이어와 휠, 앞 점 조명과 가로 띠, 뒤 세로 등과 가로 띠. 로고 없음.
                         앞 = −z, 길이 5.0 m, 폭 2.0 m. → { group, M: { paint, glass, trim, tail, drl }, port }
   CF3D.conifer(T, o)    눈 얹힌 침엽수 한 그루(높이 1, 밑동 y = 0). 층마다 들쭉날쭉한 가지 끝, 위는 눈, 아래는 그늘
   CF3D.broadleaf(T, o)  눈 얹힌 둥근 나무 한 그루(높이 1)
   CF3D.peak(o)          산 하나: 능선이 뻗은 높이 지형 + 높이·기울기에 따른 눈·바위·숲 색. → { p, c, i } (x, 높이, z)
   CF3D.noiseTex(T, o)   이어 붙는 잡음 무늬(아스팔트, 눈밭)
   화면은 이 모델을 보여 주기만 한다. 조작 요소는 없다. */
const CF3D = (() => {
  const rnd = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cl = t => Math.min(1, Math.max(0, t)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = cl(t); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;
  /* 둘레를 n칸으로 나눈 부드러운 잡음 */
  const ringN = (a, n, s) => { const u = ((a / TAU) % 1 + 1) % 1 * n, i = Math.floor(u), f = ss(u - i); return lerp(rnd(i % n, 0, s), rnd((i + 1) % n, 0, s), f); };
  const geo = (T, P, C, I, U) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    if (C) g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    if (U) g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    if (I) g.setIndex(I);
    g.computeVertexNormals(); return g;
  };

  /* ═════════ 내 차 ═════════ */
  const CAR = { L: 2.5, W: 1.0, RA: .53, WY: .43, WZ: [-1.62, 1.64] };
  const pl = (pts, z) => { for (let i = 0; i < pts.length - 1; i++) if (z <= pts[i + 1][0]) return lerp(pts[i][1], pts[i + 1][1], cl((z - pts[i][0]) / (pts[i + 1][0] - pts[i][0]))); return pts[pts.length - 1][1]; };
  /* 옆모습: 윗선(보닛 → 앞유리 → 지붕 → 뒷유리), 어깨선, 밑선(바퀴 자리는 둥글게 파인다) */
  const TOP = [[-2.5, .98], [-2.44, 1.05], [-1.42, 1.13], [-.74, 1.70], [0, 1.735], [2.12, 1.70], [2.2, 1.68], [2.45, 1.10], [2.5, 1.02]];
  const BELT = [[-2.5, .96], [-1.42, 1.04], [2.2, 1.09], [2.5, 1.0]];
  const carBot = z => {
    let y = z < -2.15 ? lerp(.3, .42, cl((-2.15 - z) / .35)) : z > 2.17 ? lerp(.3, .44, cl((z - 2.17) / .33)) : .3;
    for (const zc of CAR.WZ){ const d = Math.abs(z - zc); if (d <= CAR.RA + 1e-6) y = Math.max(y, CAR.WY + Math.sqrt(Math.max(0, CAR.RA * CAR.RA - d * d))); }
    return y;
  };
  /* 위에서 본 반폭: 앞뒤 모서리가 둥글다 */
  const carHW = z => z < -2.05 ? CAR.W - .2 * Math.pow((-2.05 - z) / .45, 2.2) : z > 2.1 ? CAR.W - .13 * Math.pow((z - 2.1) / .4, 2.2) : CAR.W;
  const sideX = (w, y) => w - .03 * Math.pow(cl(Math.abs(y - .74) / .5), 2);
  /* 단면(오른쪽 반): 밑 가운데 → 옆 → 어깨 → 유리 칸 → 지붕 가운데. 점 13개 */
  function carSec(z){
    const w = carHW(z), yb = carBot(z), ye = pl(BELT, z), yt = pl(TOP, z), gh = Math.max(0, yt - ye), H = ye - yb;
    const wr = w - .06 - .15 * cl(gh / .55), yu = Math.max(ye + gh * .55, yt - .06);
    const a = [w - .05, ye], b = [wr, yu];
    return [
      [0, yb], [w - .16, yb], [w - .05, yb + Math.min(.03, H * .1)],
      [sideX(w, yb + H * .18), yb + H * .18], [sideX(w, yb + H * .5), yb + H * .5], [sideX(w, yb + H * .82), yb + H * .82],
      [w - .012, ye - Math.min(.025, H * .1)], a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b,
      [wr - .06, yt - Math.min(.012, gh * .2)], [wr * .5, yt + .012], [0, yt + .02]
    ];
  }
  function carStations(){
    const zs = new Set();
    for (let z = -CAR.L; z <= CAR.L + 1e-6; z += .05) zs.add(+z.toFixed(4));
    for (const zc of CAR.WZ){
      for (let a = 0; a <= 28; a++) zs.add(+(zc - CAR.RA * Math.cos(a / 28 * Math.PI)).toFixed(4));
      zs.add(+(zc - CAR.RA - .004).toFixed(4)); zs.add(+(zc + CAR.RA + .004).toFixed(4));
    }
    for (const p of TOP) zs.add(p[0]);
    return [...zs].sort((a, b) => a - b);
  }
  function carBody(T){
    const Z = carStations(), NP = 13, RN = NP * 2 - 2, P = [], C = [], I = [];
    Z.forEach(z => {
      const s = carSec(z), yb = s[0][1];
      const ring = [...s, ...s.slice(1, NP - 1).reverse().map(([x, y]) => [-x, y])];
      ring.forEach(([x, y], j) => {
        P.push(x, y, z);
        const k = j < NP ? j : RN - j;                                /* 밑면과 바퀴 자리 안쪽은 어둡게, 아랫단은 살짝 그늘 */
        const v = k <= 2 ? .04 : .72 + .28 * ss((y - yb) / .3);
        C.push(v, v, v);
      });
    });
    for (let k = 0; k < Z.length - 1; k++) for (let j = 0; j < RN; j++){
      const a = k * RN + j, b = k * RN + (j + 1) % RN, c = (k + 1) * RN + (j + 1) % RN, d = (k + 1) * RN + j;
      I.push(a, b, c, a, c, d);
    }
    /* 앞뒤 면(평평한 판) */
    for (const [k, front] of [[0, true], [Z.length - 1, false]]){
      const s = carSec(Z[k]), ring = [...s, ...s.slice(1, NP - 1).reverse().map(([x, y]) => [-x, y])], base = P.length / 3;
      const yc = (s[0][1] + s[NP - 1][1]) / 2;
      P.push(0, yc, Z[k]); C.push(1, 1, 1);
      ring.forEach(([x, y]) => { P.push(x, y, Z[k]); const v = y < s[0][1] + .05 ? .3 : 1; C.push(v, v, v); });
      for (let j = 0; j < RN; j++){ const p = base + 1 + j, q = base + 1 + (j + 1) % RN; front ? I.push(base, q, p) : I.push(base, p, q); }
    }
    return geo(T, P, C, I);
  }
  /* 차체 곡면 위에 얹는 판: fn(z) → 오른쪽 가장자리 점들([x, y] 여러 개). mirror면 왼쪽에도 */
  function carStrip(T, z0, z1, dz, fn, out = .005){
    const P = [], I = [], n = Math.max(1, Math.round((z1 - z0) / dz));
    let cols = 0;
    for (let k = 0; k <= n; k++){ const z = lerp(z0, z1, k / n), row = fn(z); cols = row.length; for (const [x, y, oz = 0] of row) P.push(x, y, z + oz); }
    for (let k = 0; k < n; k++) for (let j = 0; j < cols - 1; j++){ const a = k * cols + j, b = a + 1, c = a + cols + 1, d = a + cols; I.push(a, b, c, a, c, d); }
    return geo(T, P, null, I);
  }
  function wheel(T, M){
    const g = new T.Group();
    const tp = [[.3, -.145], [.375, -.15], [.415, -.132], [.43, -.085], [.43, .085], [.415, .132], [.375, .15], [.3, .145]].map(([r, y]) => new T.Vector2(r, y));
    g.add(new T.Mesh(new T.LatheGeometry(tp, 44), M.tire));
    const rp = [[.3, .145], [.305, .12], [.285, .11], [.27, .02], [.1, .02]].map(([r, y]) => new T.Vector2(r, y));
    g.add(new T.Mesh(new T.LatheGeometry(rp, 44), M.rimDark));                                  /* 휠 안쪽(어두운 통) */
    const ring = new T.Mesh(new T.TorusGeometry(.292, .016, 8, 44).rotateX(Math.PI / 2), M.rim); ring.position.y = .128; g.add(ring);
    const hub = new T.Mesh(new T.CylinderGeometry(.06, .075, .05, 20), M.rim); hub.position.y = .11; g.add(hub);
    for (let k = 0; k < 5; k++) for (const off of [-.11, .11]){                                    /* 두 줄 살 다섯 쌍 */
      const sp = new T.Mesh(new T.BoxGeometry(.034, .022, .25), M.rim), a = k / 5 * TAU;
      sp.position.set(Math.sin(a + off * .6) * .17, .112, Math.cos(a + off * .6) * .17); sp.rotation.y = a + off; g.add(sp);
    }
    return g;
  }
  function car(T, o = {}){
    const G = new T.Group(), M = {}, env = o.env || null, eI = o.envI ?? .8;
    M.paint = new T.MeshPhysicalMaterial({ color: o.paint ?? 0xa3a1b2, metalness: .62, roughness: .4, clearcoat: 1, clearcoatRoughness: .14, envMap: env, envMapIntensity: eI, vertexColors: true });
    M.paint2 = M.paint.clone(); M.paint2.vertexColors = false;
    M.glass = new T.MeshStandardMaterial({ color: 0x06060d, metalness: .92, roughness: .07, envMap: env, envMapIntensity: 1, side: T.DoubleSide });
    M.trim = new T.MeshStandardMaterial({ color: 0x0d0c15, metalness: .2, roughness: .72, side: T.DoubleSide });
    M.roof = o.matteRoof ? new T.MeshStandardMaterial({ color: 0x0a0911, metalness: .25, roughness: .7, side: T.DoubleSide }) : M.glass;   /* 위에서 내려다보는 주행 화면은 지붕이 번쩍이지 않게 */
    M.tire = new T.MeshStandardMaterial({ color: 0x0a0a10, metalness: 0, roughness: .92, side: T.DoubleSide });
    M.rim = new T.MeshStandardMaterial({ color: 0x8e8c9e, metalness: .9, roughness: .3, envMap: env, envMapIntensity: .7 });
    M.rimDark = new T.MeshBasicMaterial({ color: 0x08080d, side: T.DoubleSide });   /* 휠 안쪽은 늘 어둡다(차 안 불빛이 비쳐 보이지 않게) */
    M.tail = new T.MeshBasicMaterial({ color: o.tail || new T.Color(.1, .03, .08) });
    M.drl = new T.MeshBasicMaterial({ color: o.drl || new T.Color(.62, .62, .74) });
    M.plate = new T.MeshStandardMaterial({ color: 0x77758c, metalness: .1, roughness: .6 });
    const add = (g, m, x = 0, y = 0, z = 0) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); G.add(q); return q; };
    const both = (g, m) => { G.add(new T.Mesh(g, m)); const q = new T.Mesh(g, m); q.scale.x = -1; G.add(q); };

    add(carBody(T), M.paint);
    /* 유리: 옆(뒤 기둥 앞까지), 앞유리, 뒷유리, 지붕 */
    both(carStrip(T, -1.36, 1.7, .06, z => { const s = carSec(z), a = s[7], b = s[9]; return [.1, .93].map(t => [lerp(a[0], b[0], t) + .006, lerp(a[1], b[1], t) + .002]); }), M.glass);
    const top = (z0, z1, inset, mat = M.glass) => add(carStrip(T, z0, z1, .05, z => {
      const s = carSec(z), e = s[10][0] - inset;
      const y = x => { const ax = Math.abs(x); return (ax > s[11][0] ? lerp(s[11][1], s[10][1], (ax - s[11][0]) / (s[10][0] - s[11][0])) : lerp(s[12][1], s[11][1], ax / s[11][0])) + .007; };
      return [-e, -s[11][0], 0, s[11][0], e].map(x => [x, y(x)]);
    }), mat);
    top(-1.37, -.8, .07); top(2.215, 2.43, .1);
    o.matteRoof ? top(-.72, 2.19, .04, M.roof) : top(-.55, 1.78, .16, M.roof);
    /* 문 틈(가는 어두운 선) */
    for (const z of [-1.05, -.12, .98]) both(carStrip(T, z - .006, z + .006, .012, zz => { const s = carSec(zz); return [3, 4, 5, 6].map(i => [s[i][0] + .003, s[i][1]]); }), M.trim);
    /* 바퀴 둘레 검은 테 + 바퀴 자리 안쪽 */
    for (const zc of CAR.WZ){
      const P = [], I = [], N = 30, row = (z, y, r) => {
        const dz = z - zc, dy = Math.max(0, y - CAR.WY), l = Math.hypot(dz, dy) || 1, k = r / l;
        const zz = y > CAR.WY ? zc + dz * k : zc + Math.sign(dz) * r, yy = y > CAR.WY ? CAR.WY + dy * k : y, w = carHW(zz);
        return [zz, yy, w];
      };
      const pts = [[zc - CAR.RA, .3]]; for (let a = 0; a <= N; a++) pts.push([zc - CAR.RA * Math.cos(a / N * Math.PI), CAR.WY + CAR.RA * Math.sin(a / N * Math.PI)]); pts.push([zc + CAR.RA, .3]);
      pts.forEach(([z, y]) => {
        const o1 = row(z, y, CAR.RA + .075), o0 = row(z, y, CAR.RA - .012);
        P.push(sideX(o1[2], o1[1]) + .004, o1[1], o1[0], sideX(o0[2], o0[1]) + .016, o0[1], o0[0], o0[2] - .12, o0[1], o0[0], .55, o0[1], o0[0]);
      });
      for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < 3; j++){ const a = k * 4 + j, b = a + 1, c = a + 5, d = a + 4; I.push(a, b, c, a, c, d); }
      both(geo(T, P, null, I), M.trim);
    }
    /* 아랫단 검은 띠, 앞뒤 아래 범퍼 */
    for (const sx of [-1, 1]) add(new T.BoxGeometry(.05, .15, 2.1), M.trim, sx * .99, .375, .01);
    add(new T.BoxGeometry(1.44, .2, .02), M.trim, 0, .56, -2.5);
    add(new T.BoxGeometry(1.5, .17, .02), M.trim, 0, .55, 2.5);
    /* 사이드미러, 루프 레일 */
    for (const sx of [-1, 1]){
      add(new T.BoxGeometry(.12, .03, .05), M.trim, sx * 1.02, 1.1, -1.2);
      add(new T.BoxGeometry(.2, .12, .09), M.paint2, sx * 1.11, 1.14, -1.2);
      add(new T.BoxGeometry(.035, .03, 2.2), M.trim, sx * .74, 1.742, .6);
    }
    /* 바퀴 */
    for (const zc of CAR.WZ) for (const sx of [-1, 1]){ const w = wheel(T, M); w.rotation.z = -sx * Math.PI / 2; w.position.set(sx * .835, CAR.WY, zc); G.add(w); }
    /* 앞: 양쪽 세로 점 조명(검은 틀) + 가로 빛 띠 */
    add(new T.BoxGeometry(1.4, .02, .012), M.drl, 0, .905, -2.506);
    for (const sx of [-1, 1]){
      add(new T.BoxGeometry(.2, .34, .01), M.glass, sx * .64, .76, -2.503);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) add(new T.BoxGeometry(.034, .034, .012), M.drl, sx * (.61 + c * .065), .65 + r * .066, -2.509);
    }
    /* 뒤: 가로 띠 + 양쪽 세로 등, 번호판 자리 */
    add(new T.BoxGeometry(1.5, .032, .02), M.tail, 0, .955, 2.507);
    for (const sx of [-1, 1]) add(new T.BoxGeometry(.045, .4, .02), M.tail, sx * .79, .78, 2.506);
    add(new T.BoxGeometry(.5, .11, .008), M.plate, 0, .74, 2.506);
    /* 충전구(뒤 오른쪽 옆구리) */
    const port = new T.Object3D(); port.position.set(.985, .82, 2.3); G.add(port);
    add(new T.BoxGeometry(.012, .1, .1), M.trim, .972, .82, 2.3);
    if (o.shadow) G.traverse(q => { if (q.isMesh){ q.castShadow = true; q.receiveShadow = true; } });
    return { group: G, M, port };
  }

  /* ═════════ 나무 ═════════ */
  const C3 = (T, h) => new T.Color(h);
  function conifer(T, o = {}){
    const n = o.tiers || 7, seg = o.seg || 12, s = o.seed || 1, under = o.under !== false, sk = o.snowK ?? 1;
    const cg = C3(T, o.green ?? 0x1d3c48), cs = C3(T, o.snow ?? 0xd6d2f2), ct = C3(T, o.trunk ?? 0x1a1428);
    const P = [], C = [], I = [];
    const v = (x, y, z, c, k = 1) => { P.push(x, y, z); C.push(c.r * k, c.g * k, c.b * k); return P.length / 3 - 1; };
    const quads = (r0, r1) => { for (let j = 0; j < seg; j++){ const a = r0 + j, b = r0 + (j + 1) % seg, c = r1 + (j + 1) % seg, d = r1 + j; I.push(a, b, c, a, c, d); } };
    /* 줄기 */
    { const a = P.length / 3; for (let j = 0; j < seg; j++){ const t = j / seg * TAU; v(Math.cos(t) * .028, 0, Math.sin(t) * .028, ct); }
      const b = P.length / 3; for (let j = 0; j < seg; j++){ const t = j / seg * TAU; v(Math.cos(t) * .016, .34, Math.sin(t) * .016, ct); } quads(a, b); }
    let top = 0;
    for (let i = 0; i < n; i++){
      const u = n > 1 ? i / (n - 1) : 0;
      const r = (.04 + .23 * Math.pow(1 - u, 1.15)) * (.9 + rnd(s, i, 1) * .2), y0 = .15 + .74 * Math.pow(u, .92), h = .075 + r * .95, rot = rnd(s, i, 2) * TAU;
      const g = cg.clone().multiplyScalar(.85 + rnd(s, i, 3) * .3), sn = cs.clone().multiplyScalar(1.12);
      const tp = rnd(s, i, 11) * TAU, tk = r * .1, tilt = t => Math.sin(t + tp) * tk;   /* 층이 살짝 기운다 */
      const rA = P.length / 3; for (let j = 0; j < seg; j++){ const t = rot + j / seg * TAU; v(Math.cos(t) * r * .1, y0 + h, Math.sin(t) * r * .1, g.clone().lerp(sn, sk * .95)); }
      const rM = P.length / 3; for (let j = 0; j < seg; j++){ const t = rot + (j + .5) / seg * TAU, q = r * (.52 + rnd(s, i * 31 + j, 4) * .16); v(Math.cos(t) * q, y0 + h * (.4 + rnd(s, i * 31 + j, 5) * .1) + tilt(t) * .5, Math.sin(t) * q, g.clone().lerp(sn, sk * (.55 + rnd(s, i * 31 + j, 6) * .45))); }
      const rR = P.length / 3; for (let j = 0; j < seg; j++){ const t = rot + j / seg * TAU, q = r * (j % 2 ? .66 + rnd(s, i * 31 + j, 10) * .14 : 1) * (.8 + rnd(s, i * 31 + j, 7) * .36); v(Math.cos(t) * q, y0 - .012 - rnd(s, i * 31 + j, 8) * .035 * (j % 2 ? .3 : 1) + tilt(t), Math.sin(t) * q, g, .6 + rnd(s, i * 31 + j, 9) * .35); }
      quads(rA, rM); quads(rM, rR);
      if (under){ const rU = P.length / 3; for (let j = 0; j < seg; j++){ const t = rot + j / seg * TAU; v(Math.cos(t) * r * .22, y0 + h * .3, Math.sin(t) * r * .22, g, .32); } quads(rR, rU); }
      top = Math.max(top, y0 + h);
      if (i === n - 1){ const tip = v(0, y0 + h + r * .35, 0, cs.clone().lerp(g, 1 - sk)); for (let j = 0; j < seg; j++) I.push(rA + j, rA + (j + 1) % seg, tip); top = y0 + h + r * .35; }
    }
    for (let k = 1; k < P.length; k += 3) P[k] /= top;
    return geo(T, P, C, I);
  }
  function broadleaf(T, o = {}){
    const s = o.seed || 1, lo = !!o.low, cg = C3(T, o.green ?? 0x33586a), cs = C3(T, o.snow ?? 0xd6d2f2), ct = C3(T, o.trunk ?? 0x1a1428), sk = o.snowK ?? 1;
    const P = [], C = [], I = [];
    const tk = new T.CylinderGeometry(.022, .04, .5, 6).translate(0, .25, 0), tp = tk.attributes.position, ti = tk.index.array;
    for (let k = 0; k < tp.count; k++){ P.push(tp.getX(k), tp.getY(k), tp.getZ(k)); C.push(ct.r, ct.g, ct.b); }
    for (const q of ti) I.push(q);
    const blobs = lo ? [[0, .66, 0, .33]] : [[0, .7, 0, .28], [.17, .58, .05, .22], [-.14, .6, .12, .21], [-.04, .56, -.17, .2], [.06, .82, -.03, .17]];
    blobs.forEach(([bx, by, bz, br], bi) => {
      const sp = new T.SphereGeometry(1, lo ? 6 : 8, lo ? 4 : 6), sq = sp.attributes.position, base = P.length / 3;
      for (let k = 0; k < sq.count; k++){
        const x = sq.getX(k), y = sq.getY(k), z = sq.getZ(k), a = Math.atan2(z, x);
        const d = br * (.86 + ringN(a + y * 2, 5, s * 7 + bi) * .28);
        P.push(bx + x * d, by + y * d * .86, bz + z * d);
        const c = cg.clone().multiplyScalar(.55 + .5 * cl(y * .5 + .5)).lerp(cs, sk * ss((y - .1 - ringN(a, 6, s + bi * 3) * .5) / .5) * .92);
        C.push(c.r, c.g, c.b);
      }
      for (const q of sp.index.array) I.push(base + q);
    });
    let top = 0; for (let k = 1; k < P.length; k += 3) top = Math.max(top, P[k]);
    for (let k = 1; k < P.length; k += 3) P[k] /= top;
    return geo(T, P, C, I);
  }

  /* ═════════ 산 ═════════
     o: R(밑 반지름), h(높이), seed, ns(둘레 칸), nr(안팎 칸), rock·snow·wood([r, g, b] 선형), snowline(0–1), apex([dx, dz]) */
  function peak(o){
    const R = o.R, h = o.h, s = o.seed | 0, ns = o.ns || 32, nr = o.nr || 10, sl0 = o.snowline ?? .4;
    const K = 4 + Math.floor(rnd(s, 1, 1) * 3), spur = [];
    for (let k = 0; k < K; k++) spur.push({ a: (k + rnd(s, k, 2) * .7) / K * TAU, w: .34 + rnd(s, k, 3) * .3, g: .55 + rnd(s, k, 4) * .45 });
    const ridge = a => { let m = 0; for (const sp of spur){ const d = Math.abs(((a - sp.a) % TAU + TAU + Math.PI) % TAU - Math.PI); m = Math.max(m, sp.g * Math.max(0, 1 - d / sp.w)); } return m; };
    const ap = o.apex || [(rnd(s, 9, 5) - .5) * R * .16, (rnd(s, 9, 6) - .5) * R * .16];
    const foot = a => R * (.8 + .16 * ringN(a, 5, s + 11) + .16 * ridge(a));
    const hgt = (a, t) => {
      if (t >= 1) return 0;
      const rg = ridge(a), base = Math.pow(1 - t, 1.9) * .6 + (1 - t) * .4, m = Math.sin(Math.PI * Math.min(1, t * 1.12));
      const sub = 1 - Math.abs(2 * ringN(a + t * .5, 13, s + 71) - 1), sub2 = 1 - Math.abs(2 * ringN(a - t * .8, 29, s + 73) - 1);   /* 잔 능선과 골 */
      const fine = (sub - .5) * .2 + (sub2 - .5) * .09 + (ringN(a * 3 + t * 5, 23, s + 31) - .5) * .05;
      return h * Math.max(0, base * (1 + (rg - .42) * 1.05 * m) + fine * 1.35 * m * (1 - t * .6));
    };
    const P = [], C = [], I = [];
    const col = (a, t, y) => {
      const f = foot(a), dy = (hgt(a, Math.max(0, t - .03)) - hgt(a, Math.min(1, t + .03))) / (.06 * f), steep = cl((dy - 1.5) / .9);
      const hf = y / h, n = ringN(a * 2 + t * 3, 17, s + 51), sl = sl0 + (ringN(a, 9, s + 21) - .5) * .24;
      const sn = ss((hf - sl) / .08) * (1 - steep * .7), wd = ss((.34 - hf) / .22) * (.4 + n * .6) * (o.wood ? 1 : 0);
      const out = [0, 0, 0];
      for (let q = 0; q < 3; q++){
        let c = o.rock[q] * (.7 + n * .5);
        c = lerp(c, o.snow[q], .06 + .1 * n);
        if (o.wood) c = lerp(c, o.wood[q], wd);
        out[q] = lerp(c, o.snow[q] * (.9 + n * .1), sn);
      }
      return out;
    };
    P.push(ap[0], h, ap[1]); C.push(...col(0, 0, h));
    for (let i = 1; i <= nr + 1; i++){
      const t = i > nr ? 1 : Math.pow(i / nr, .85);
      for (let j = 0; j < ns; j++){
        const a = j / ns * TAU, f = foot(a) * (i > nr ? 1.04 : t), y = i > nr ? -6 : hgt(a, t);
        P.push(ap[0] * (1 - t) + Math.cos(a) * f, y, ap[1] * (1 - t) + Math.sin(a) * f);
        C.push(...col(a, Math.min(t, .97), Math.max(0, y)));
      }
    }
    for (let j = 0; j < ns; j++) I.push(0, 1 + (j + 1) % ns, 1 + j);
    for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++){
      const a = 1 + i * ns + j, b = 1 + i * ns + (j + 1) % ns, c = 1 + (i + 1) * ns + (j + 1) % ns, d = 1 + (i + 1) * ns + j;
      I.push(a, b, c, a, c, d);
    }
    return { p: P, c: C, i: I };
  }

  /* ═════════ 이어 붙는 잡음 무늬 ═════════ o: size, cells(큰 얼룩 칸 수), lo·hi(밝기 0–1), grain(알갱이 세기), seed */
  function noiseTex(T, o = {}){
    const N = o.size || 256, P0 = o.cells || 8, lo = o.lo ?? .8, hi = o.hi ?? 1, gr = o.grain ?? .3, s = o.seed || 1;
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const x = cv.getContext('2d'), im = x.createImageData(N, N);
    const vnp = (u, v, P, sd) => { const i = Math.floor(u), j = Math.floor(v), fu = ss(u - i), fv = ss(v - j), w = k => ((k % P) + P) % P;
      const a = rnd(w(i), w(j), sd), b = rnd(w(i + 1), w(j), sd), c = rnd(w(i), w(j + 1), sd), d = rnd(w(i + 1), w(j + 1), sd);
      return lerp(lerp(a, b, fu), lerp(c, d, fu), fv); };
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++){
      const u = px / N, v = py / N;
      let n = vnp(u * P0, v * P0, P0, s) * .5 + vnp(u * P0 * 3, v * P0 * 3, P0 * 3, s + 1) * .3 + vnp(u * P0 * 9, v * P0 * 9, P0 * 9, s + 2) * .2;
      n = n * (1 - gr) + rnd(px, py, s + 3) * gr;
      const q = Math.round(255 * lerp(lo, hi, n)), k = (py * N + px) * 4;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = q; im.data[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  return { car, conifer, broadleaf, peak, noiseTex, CAR };
})();
