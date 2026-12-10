/* CAMPFLOW 캠핑 장면 3D (three.js r170, WebGL).
   21_와이드_3D/nav3d.js와 같은 겨울밤 세계에서, 도착한 캠핑장 한 곳을 그린다.
   정차한 내 차 + 차 옆 텐트 + 둘을 잇는 V2L 선. 텐트 안 온풍기가 켜져 있으면 텐트가 따뜻하게 빛나고 선을 따라 빛이 흐른다.
   화면은 장비를 켜고 끄지 않는다. 실제 장비 상태(devices)를 받아서 그릴 뿐이다.
   쓰는 법: await CAMP.init(canvas, {w, h, horizon, dpr}) → 매 장면 CAMP.frame(dt, paused)
            CAMP.tone('ok' | 'warn' | 'risk') · CAMP.devices({ fan: 0–1, heat: 0–1 }) · CAMP.anchor('car' | 'tent') → [x, y]
            CAMP.daylight(0–1, 바로?) = 하루 중 때. 0 = 밤(기본), 1 = 해질녘(23_전체_프로토타입의 V3 16:00 도착)
   차·나무·산 모델은 21_와이드_3D/models3d.js(CF3D)에서 가져온다. 이 파일보다 먼저 불러야 한다.
   three.js는 페이지의 importmap(jsdelivr)에서 불러온다. 인터넷이 필요하다. */
const CAMP = (() => {
  let T, R, scene, cam, comp, sky, W3 = 1600, H3 = 700, HY = 400, OW = 1600, OH = 700;
  let hemi, moonL, tentL, cabinL, snowPts, snowV, starMat, moonS, moonHalo, carG, tentG, cable, flow = [], glowPool;
  const M = {}, ANC = {}, BASE = {};
  const FOV = 40, CAM = [-0.9, 2.0, 11.8];

  /* 빛의 색(sRGB): 클러스터 빛줄기. 주의 = 앰버, 위험 = 빨강 */
  const TONE = {
    ok:   { a: [104, 136, 255], b: [168, 124, 255], c: [236, 150, 255] },
    warn: { a: [255, 120, 40],  b: [248, 131, 48],  c: [255, 190, 130] },
    risk: { a: [255, 60, 74],   b: [255, 82, 96],   c: [255, 140, 148] }
  };
  const cur = { a: [...TONE.ok.a], b: [...TONE.ok.b], c: [...TONE.ok.c] };
  let tgt = TONE.ok;
  /* 장비: 지금 값(cur)이 받은 값(tgt)을 천천히 따라간다. 전원이 꺼지면 빛이 1초쯤에 걸쳐 사그라든다 */
  const dev = { fan: 1, heat: 1 }, devT = { fan: 1, heat: 1 };
  const WARM = [255, 190, 128];
  /* 해질녘: 지는 해 빛(앞쪽 산 너머), 위 하늘의 짙은 남색, 지평선 안개. 상태 빛 색과 섞어 CAMPFLOW 색을 남긴다 */
  const SUN = [255, 140, 92], DUSK_TOP = [34, 40, 108], DUSK_HOR = [196, 106, 116], HAZE = [120, 86, 136], DUSK_SKY = [214, 184, 230];
  let day = 0, dayT = 0;
  let time = 0;

  const rnd = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = t => t * t * (3 - 2 * t);
  /* 둘레를 n칸으로 나눈 부드러운 잡음(능선용) */
  const ring = (a, n, s) => { const u = (a / (Math.PI * 2)) * n, i = Math.floor(u), f = sm(u - i); return rnd(((i % n) + n) % n, 0, s) * (1 - f) + rnd((((i + 1) % n) + n) % n, 0, s) * f; };
  const srgb = (a, k = 1) => new T.Color().setRGB(a[0] / 255 * k, a[1] / 255 * k, a[2] / 255 * k, T.SRGBColorSpace);

  function tone(k){ tgt = TONE[k] || TONE.ok; }
  function devices(d){ if (d.fan != null) devT.fan = d.fan; if (d.heat != null) devT.heat = d.heat; }
  /* 기다리지 않고 바로 맞춘다(첫 장면, 캡처) */
  function snap(){ for (const q of ['a', 'b', 'c']) cur[q] = [...tgt[q]]; dev.fan = devT.fan; dev.heat = devT.heat; day = dayT; }
  /* 0 = 밤, 1 = 해질녘. now = true면 기다리지 않고 바로(시계와 함께 움직일 때) */
  function daylight(k, now){ dayT = Math.min(1, Math.max(0, k)); if (now) day = dayT; }

  /* ───── 하늘: 위는 검정, 지평선에 빛 띠(앞쪽이 더 밝다) ───── */
  function makeSky(){
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color() }, hor: { value: new T.Color() }, glow: { value: new T.Color() }, fwd: { value: new T.Vector2(0, -1) }, wide: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 glow; uniform vec2 fwd; uniform float wide; varying vec3 vD;
        void main(){ vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(hor, top, smoothstep(0.0, 0.3, y));
          if (y < 0.0) c = hor * 0.55;
          float f = max(0.0, dot(normalize(d.xz), fwd));
          float band = exp(-abs(y) * 40.0) * (0.4 + 0.6 * f * f) + exp(-abs(y) * 9.0) * 0.2 * (0.3 + 0.7 * f) + exp(-max(y, 0.0) * 5.0) * 0.55 * (0.35 + 0.65 * f) * wide;
          gl_FragColor = vec4(c + glow * band, 1.0); }`
    });
    sky = new T.Mesh(new T.SphereGeometry(5200, 48, 24), mat); sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);

    /* 먼 능선 두 겹: 눈 덮인 꼭대기가 지평선 빛을 받는다 */
    for (const [rad, hmax, lay] of [[4300, 360, 0], [3300, 230, 1]]){
      const N = 240, p = [], c = [], base = new T.Color(lay ? 0x100e26 : 0x1a1638), tip = base.clone().lerp(new T.Color(0x7c74c4), lay ? .3 : .45);
      for (let k = 0; k <= N; k++){
        const a = k / N * Math.PI * 2, h = 30 + hmax * (ring(a, 9, 11 + lay) * .7 + ring(a, 31, 21 + lay) * .3);
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        p.push(x, -30, z, x, h, z);
        c.push(base.r, base.g, base.b, tip.r, tip.g, tip.b);
      }
      const idx = []; for (let k = 0; k < N; k++){ const i = k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(idx);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }));
      m.renderOrder = -1; m.frustumCulled = false; scene.add(m);
    }

    /* 별: 위쪽 하늘에만. 크기는 화면 픽셀 기준 */
    const sp = [], sc = [];
    for (let k = 0; k < 900; k++){
      const az = rnd(k, 1, 3) * Math.PI * 2, el = (.07 + Math.pow(rnd(k, 2, 3), .8) * .9) * Math.PI / 2, r = 4600;
      sp.push(Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r);
      const b = .25 + Math.pow(rnd(k, 3, 3), 3) * .9; sc.push(b, b, b * 1.08);
    }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
    starMat = new T.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false });
    const stars = new T.Points(sg, starMat); stars.renderOrder = -1; stars.frustumCulled = false; scene.add(stars);
  }

  /* 둥근 빛 텍스처(달, 웅덩이, 빛 알갱이) */
  function dot(inner = 0){
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, inner, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(cv);
  }
  function moonTex(){
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const x = cv.getContext('2d');
    const g = x.createRadialGradient(108, 104, 10, 128, 128, 120);
    g.addColorStop(0, '#FBF9FF'); g.addColorStop(.85, '#DCD6F2'); g.addColorStop(1, '#BDB4E0');
    x.fillStyle = g; x.beginPath(); x.arc(128, 128, 118, 0, Math.PI * 2); x.fill();
    x.globalAlpha = .12; x.fillStyle = '#6C62A0';
    for (const [cx, cy, r] of [[92, 150, 26], [160, 92, 18], [150, 170, 14], [108, 96, 10], [176, 140, 9]]){ x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  /* 화면 좌표(1600×700 기준)를 하늘 방향으로 바꾼다 */
  function skyAt(px, py, dist){
    const v = new T.Vector3(px / W3 * 2 - 1, -(py / H3 * 2 - 1), .5).unproject(cam).sub(cam.position).normalize();
    return cam.position.clone().addScaledVector(v, dist);
  }

  /* ───── 땅과 산, 숲 ───── */
  /* 땅 높이: 캠핑장 둘레는 평평하고, 멀리 갈수록 조금 일렁인다(60 m 경계에서 끊기지 않게) */
  const groundY = (x, z) => { const d = Math.hypot(x, z), n = ring(Math.atan2(z, x), 23, 5) * .6 + rnd(Math.round(x / 20), Math.round(z / 20), 7) * .4; return d < 60 ? 0 : Math.min(1, (d - 60) / 400) * (n * 22 - .2); };
  function makeWorld(){
    /* 눈 덮인 땅 */
    const G = new T.PlaneGeometry(3200, 3200, 160, 160).rotateX(-Math.PI / 2);
    const pos = G.attributes.position, cc = [];
    const snowA = new T.Color(0x625e9c), snowB = new T.Color(0x45417a);
    for (let i = 0; i < pos.count; i++){
      const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z);
      pos.setY(i, groundY(x, z));
      const c = snowA.clone().lerp(snowB, rnd(Math.round(x / 6), Math.round(z / 6), 9) * .5 + Math.min(1, d / 900) * .5);
      cc.push(c.r, c.g, c.b);
    }
    G.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); G.computeVertexNormals();
    const snowTx = CF3D.noiseTex(T, { cells: 6, lo: .8, hi: 1, grain: .1, seed: 5 }); snowTx.repeat.set(230, 230);   /* 눈밭 얼룩(14 m마다 반복) */
    const gm = new T.Mesh(G, new T.MeshLambertMaterial({ vertexColors: true, map: snowTx })); gm.receiveShadow = true; scene.add(gm);

    /* 큰 산 몇 개: 앞쪽 멀리. 능선이 뻗고, 높은 곳과 완만한 곳에 눈이 쌓인다 */
    { const P = [], C = [], I = [], lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
      for (const [ang, d, R, h] of [[-.55, 1500, 520, 430], [-.18, 1900, 680, 560], [.2, 1650, 560, 470], [.55, 1400, 480, 380], [-.9, 1300, 420, 300], [.9, 1250, 400, 280]]){
        const x = Math.sin(ang) * d, z = -Math.cos(ang) * d;
        const g = CF3D.peak({ R: R * 1.12, h, seed: Math.round(d), ns: 72, nr: 20, rock: lin(0x24203f), snow: lin(0xb9b3e4), wood: lin(0x14152c), snowline: .33 });
        const base = P.length / 3;
        for (let k = 0; k < g.p.length; k += 3) P.push(x + g.p[k], g.p[k + 1] - 10, z + g.p[k + 2]);
        for (const q of g.c) C.push(q); for (const q of g.i) I.push(base + q);
      }
      const pg = new T.BufferGeometry();
      pg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); pg.setAttribute('color', new T.Float32BufferAttribute(C, 3)); pg.setIndex(I); pg.computeVertexNormals();
      const pm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      /* 먼 산이 안개에 다 묻히지 않게 안개를 절반만 먹인다(눈과 바위가 보이도록) */
      pm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', '#ifdef USE_FOG\n vFogDepth = - mvPosition.z * 0.5;\n#endif'); };
      scene.add(new T.Mesh(pg, pm)); }

    /* 침엽수: 층마다 가지 끝이 들쭉날쭉하고 위에 눈이 얹힌 나무 세 가지. 캠핑장 빈터와 카메라 앞은 비운다 */
    /* 가까운 나무(카메라에서 80 m 안)는 자세하게, 먼 나무는 가볍게. 각각 두 가지 모양 */
    const trees = [[], [], [], []];
    for (let k = 0; k < 520; k++){
      const ang = (rnd(k, 5, 1) - .5) * Math.PI * 1.5, d = 18 + Math.pow(rnd(k, 6, 1), 1.4) * 260;
      const x = Math.sin(ang) * d + (rnd(k, 7, 1) - .5) * 8, z = -Math.cos(ang) * d + 4;
      if (z > -14 && Math.abs(x) < 26) continue;          /* 캠핑장 빈터 */
      if (z > 6) continue;                                 /* 카메라 뒤 */
      trees[(Math.hypot(x - CAM[0], z - CAM[2]) < 80 ? 0 : 2) + k % 2].push([x, z, .8 + rnd(k, 8, 1) * .9]);
    }
    const tm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    trees.forEach((L, v) => {
      if (!L.length) return;
      const near = v < 2, geo = CF3D.conifer(T, { tiers: near ? 11 + v : 7, seg: near ? 18 : 10, seed: 11 + v * 7, green: 0x1d3c48, snow: 0xd6d2f2, trunk: 0x1a1428 });
      const m = new T.InstancedMesh(geo, tm, L.length), o = new T.Object3D();
      L.forEach(([x, z, s], i) => { const H = 6 * s, k = .88 + rnd(i, v, 4) * .3; o.position.set(x, groundY(x, z) - .25, z); o.scale.set(H * k, H, H * k); o.rotation.y = rnd(i, 4, 2 + v) * 6; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.castShadow = near; m.receiveShadow = true; scene.add(m);
    });
  }

  /* ───── 내 차: 각진 대형 전기 SUV(주행 화면과 같은 모델, models3d.js). 로고 없음.
     정차 중이라 바깥 불은 아주 약하게, 후미등은 꺼짐(빨간 띠가 경고처럼 보이지 않게). 실내는 히터가 켜진 만큼 따뜻하게 ───── */
  function makeCar(env){
    const car = CF3D.car(T, { env, envI: .85, paint: 0xa8a6b6, shadow: true });
    carG = car.group; M.glass = car.M.glass; M.glass.emissive = srgb(WARM); M.glass.emissiveIntensity = 0;
    /* 차 안 히터 빛 */
    cabinL = new T.PointLight(srgb(WARM), 6, 7, 1.6); cabinL.position.set(0, 1.2, .3); carG.add(cabinL);
    /* 텐트 쪽 옆구리 뒤의 V2L 단자 위치 */
    ANC.port = car.port;
    ANC.car = new T.Object3D(); ANC.car.position.set(0, 2.25, .2); carG.add(ANC.car);
    /* 앞이 오른쪽 앞(보는 사람 쪽)을 향하고, 뒤가 텐트 쪽 */
    carG.position.set(-0.3, 0, -2.6); carG.rotation.y = -2.45;
    scene.add(carG);
  }

  /* ───── 텐트(A자형): 천이 살짝 처지고, 앞뒤로 당김줄이 있다. 온풍기 빛이 문으로 새어 나온다 ───── */
  function makeTent(){
    tentG = new T.Group();
    const w = 2.5, d = 2.7, h = 1.75;
    const P = [], I = [], NU = 10, NV = 6;
    for (const sx of [-1, 1]){
      const base = P.length / 3;
      for (let a = 0; a <= NU; a++) for (let b = 0; b <= NV; b++){
        const u = a / NU, v = b / NV, sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * v), ry = h - .07 * Math.sin(Math.PI * u);
        P.push(sx * (w / 2) * (1 - v) - sx * sag * .05, ry * v - sag * .035, -d / 2 + u * d);
      }
      for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++){ const q = base + a * (NV + 1) + b; I.push(q, q + 1, q + NV + 2, q, q + NV + 2, q + NV + 1); }
    }
    for (const z of [-d / 2, d / 2]){ const base = P.length / 3; P.push(-w / 2, 0, z, w / 2, 0, z, 0, h, z); I.push(base, base + 1, base + 2); }
    const shell = new T.BufferGeometry();
    shell.setAttribute('position', new T.Float32BufferAttribute(P, 3)); shell.setIndex(I); shell.computeVertexNormals();
    M.tent = new T.MeshStandardMaterial({ color: 0x4a4070, roughness: .95, side: T.DoubleSide, emissive: srgb([255, 170, 96]), emissiveIntensity: .3 });
    const sm_ = new T.Mesh(shell, M.tent); sm_.castShadow = true; tentG.add(sm_);
    /* 당김줄과 말뚝 */
    { const L = [], peg = [];
      for (const s of [-1, 1]){ L.push(0, h, s * d / 2, 0, 0, s * (d / 2 + 1.25)); peg.push([0, s * (d / 2 + 1.25)]);
        for (const sx of [-1, 1]){ L.push(sx * w / 2, .02, s * d / 2, sx * (w / 2 + .3), 0, s * (d / 2 + .25)); peg.push([sx * (w / 2 + .3), s * (d / 2 + .25)]); } }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(L, 3));
      tentG.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x8f89c0, transparent: true, opacity: .55 })));
      const pm = new T.MeshStandardMaterial({ color: 0x6e6a88, metalness: .6, roughness: .5 });
      for (const [x, z] of peg){ const q = new T.Mesh(new T.CylinderGeometry(.012, .012, .16, 5), pm); q.position.set(x, .06, z); tentG.add(q); } }
    /* 앞문: 안에서 새어 나오는 빛 */
    const door = new T.BufferGeometry();
    door.setAttribute('position', new T.Float32BufferAttribute([-.55, .02, d / 2 + .01, 0, 1.15, d / 2 + .01, .55, .02, d / 2 + .01], 3));
    door.setIndex([0, 2, 1]); door.computeVertexNormals();
    M.door = new T.MeshBasicMaterial({ color: srgb(WARM, 1.05), side: T.DoubleSide, transparent: true });
    tentG.add(new T.Mesh(door, M.door));
    /* 땅에 번지는 빛 */
    glowPool = new T.Mesh(new T.PlaneGeometry(7.5, 7.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, color: srgb(WARM, .55) }));
    glowPool.position.set(0, .03, .9); tentG.add(glowPool);
    tentL = new T.PointLight(srgb(WARM), 22, 13, 1.7); tentL.position.set(0, .8, .2); tentG.add(tentL);
    ANC.tentIn = new T.Object3D(); ANC.tentIn.position.set(.35, .03, d / 2 + .05); tentG.add(ANC.tentIn);
    ANC.tent = new T.Object3D(); ANC.tent.position.set(0, h + .55, 0); tentG.add(ANC.tent);
    tentG.position.set(-4.6, 0, -4.8); tentG.rotation.y = 1.0;
    scene.add(tentG);
  }

  /* ───── V2L 선: 차 단자 → 땅 → 텐트 문. 온풍기가 켜져 있으면 빛 알갱이가 텐트 쪽으로 흐른다 ───── */
  function makeCable(){
    scene.updateMatrixWorld(true);
    const a = ANC.port.getWorldPosition(new T.Vector3()), b = ANC.tentIn.getWorldPosition(new T.Vector3());
    const out = new T.Vector3(1, 0, 0).transformDirection(ANC.port.matrixWorld);   /* 충전구에서 바깥으로 나와 늘어져 땅에 닿는다 */
    const pts = [a, a.clone().addScaledVector(out, .12).setY(a.y - .03), a.clone().addScaledVector(out, .27).setY(a.y - .34), a.clone().addScaledVector(out, .42).setY(.07), a.clone().addScaledVector(out, .8).setY(.04),
      new T.Vector3((a.x + b.x) / 2 - .1, .04, (a.z + b.z) / 2 + .8), new T.Vector3(b.x + .2, .04, b.z + .5), b];
    cable = new T.CatmullRomCurve3(pts);
    scene.add(new T.Mesh(new T.TubeGeometry(cable, 80, .028, 6), new T.MeshStandardMaterial({ color: 0x14121f, roughness: .6, metalness: .2 })));
    M.flow = new T.SpriteMaterial({ map: dot(8), color: srgb(WARM, 1.5), transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    for (let k = 0; k < 5; k++){ const s = new T.Sprite(M.flow); s.scale.set(.22, .22, 1); flow.push(s); scene.add(s); }
  }

  /* ───── 눈 내림 ───── */
  function makeSnow(){
    const N = 1400, p = new Float32Array(N * 3); snowV = new Float32Array(N);
    for (let i = 0; i < N; i++){ p[i * 3] = (rnd(i, 1, 9) - .5) * 60; p[i * 3 + 1] = rnd(i, 2, 9) * 18; p[i * 3 + 2] = -rnd(i, 3, 9) * 46 + 10; snowV[i] = .45 + rnd(i, 4, 9) * .6; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage));
    snowPts = new T.Points(g, new T.PointsMaterial({ size: .06, color: 0xeceaff, transparent: true, opacity: .8, depthWrite: false, map: dot(20), alphaTest: .02 }));
    snowPts.frustumCulled = false; scene.add(snowPts);
  }

  /* ───── 시작 ───── */
  async function init(canvas, o = {}){
    W3 = o.w || 1600; H3 = o.h || 700; HY = o.horizon || 400;
    /* o.view = { w, h, s, x, y }: 기본 화면(W3×H3)의 (x, y)부터 s배로 키워 w×h 캔버스 전체에 그린다(23 와이드 캠핑) */
    const V = o.view; OW = V ? V.w : W3; OH = V ? V.h : H3;
    T = await import('./lib/three.module.min.js');
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { RoundedBoxGeometry }] = await Promise.all([
      import('./lib/EffectComposer.js'), import('./lib/RenderPass.js'),
      import('./lib/UnrealBloomPass.js'), import('./lib/OutputPass.js'),
      import('./lib/RoundedBoxGeometry.js')]);
    R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.setPixelRatio(o.dpr || 1); R.setSize(OW, OH, false);
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    scene = new T.Scene();
    scene.fog = new T.Fog(0x16132f, 70, 2100);

    /* 카메라: 캠핑장에 서 있는 눈높이. 지평선이 화면 y = HY에 오도록 화면을 아래로 민다 */
    cam = new T.PerspectiveCamera(FOV, W3 / H3, .3, 9000);
    cam.position.set(...CAM); cam.lookAt(CAM[0] + 1.6, CAM[1], CAM[2] - 100);
    { const f = (H3 / 2) / Math.tan(FOV / 2 * Math.PI / 180); BASE.f = f; cam.setViewOffset(W3, H3, 0, -(HY - H3 / 2), W3, H3); }
    BASE.q = cam.quaternion.clone();

    hemi = new T.HemisphereLight(0x8478ff, 0x0a0818, 1.0); scene.add(hemi);
    moonL = new T.DirectionalLight(0xc4c8ff, .75); moonL.position.set(60, 90, -40); scene.add(moonL);
    /* 달빛 그림자: 캠핑장 둘레 70 m만. 장면이 멈춰 있으므로 한 번만 굽는다 */
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048); moonL.shadow.bias = -.0005; moonL.shadow.normalBias = .05;
    { const c = moonL.shadow.camera; c.left = -36; c.right = 36; c.top = 36; c.bottom = -36; c.near = 20; c.far = 280; }
    moonL.target.position.set(-2, 0, -8); scene.add(moonL.target);

    const envS = new T.Scene();
    envS.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(.012,.01,.03), vec3(.02,.016,.05), smoothstep(-.2, .6, y)); c += vec3(.55,.5,.85) * exp(-abs(y - .02) * 22.0); gl_FragColor = vec4(c, 1.0); }' })));
    const env = new T.PMREMGenerator(R).fromScene(envS, .02).texture;

    makeSky(); makeWorld(); makeCar(env); makeTent(); makeCable(); makeSnow();

    /* 달: 화면 오른쪽 위(카드 왼쪽). 둘레 빛은 상태 색 */
    moonS = new T.Sprite(new T.SpriteMaterial({ map: moonTex(), fog: false, depthWrite: false, transparent: true }));
    moonS.position.copy(skyAt(948, 118, 4000)); moonS.scale.set(150, 150, 1); moonS.renderOrder = 0; scene.add(moonS);
    moonHalo = new T.Sprite(new T.SpriteMaterial({ map: dot(), fog: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .3 }));
    moonHalo.position.copy(moonS.position); moonHalo.scale.set(980, 980, 1); scene.add(moonHalo);

    if (V) cam.setViewOffset(W3 * V.s, H3 * V.s, V.x * V.s, (V.y - (HY - H3 / 2)) * V.s, OW, OH);
    const rt = new T.WebGLRenderTarget(OW, OH, { type: T.HalfFloatType, samples: 4 });
    comp = new EffectComposer(R, rt); comp.setPixelRatio(o.dpr || 1); comp.setSize(OW, OH);
    comp.addPass(new RenderPass(scene, cam));
    comp.addPass(new UnrealBloomPass(new T.Vector2(OW, OH), .75, .6, .8));
    comp.addPass(new OutputPass());
    R.shadowMap.needsUpdate = true;
    return true;
  }
  function setDpr(d){ if (!R) return; R.setPixelRatio(d); R.setSize(OW, OH, false); comp.setPixelRatio(d); comp.setSize(OW, OH); }

  /* ───── 한 장면 ───── */
  function frame(dt, paused){
    if (!R) return;
    if (!paused) time += dt;
    const kT = Math.min(1, dt / .35), kD = Math.min(1, dt / .45);
    for (const q of ['a', 'b', 'c']) for (let i = 0; i < 3; i++) cur[q][i] += (tgt[q][i] - cur[q][i]) * kT;
    dev.fan += (devT.fan - dev.fan) * kD; dev.heat += (devT.heat - dev.heat) * kD;
    day += (dayT - day) * Math.min(1, dt / .6);
    const B = srgb(cur.b), d = day;
    const Bd = B.clone().lerp(srgb(SUN), .88 * d);   /* 해질녘에는 상태 빛이 노을과 섞인다(밤이면 B 그대로) */

    /* 카메라가 아주 천천히 숨 쉬듯 흔들린다 */
    const sway = paused ? 0 : Math.sin(time * .16) * .012;
    cam.quaternion.copy(BASE.q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), sway));

    sky.position.copy(cam.position);
    sky.material.uniforms.top.value.setRGB(.002, .002, .006).lerp(srgb(DUSK_TOP), d);
    sky.material.uniforms.hor.value.copy(B).multiplyScalar(.07).lerp(srgb(DUSK_HOR, .8), d);
    sky.material.uniforms.glow.value.copy(Bd).multiplyScalar(.95 + .55 * d);
    sky.material.uniforms.wide.value = d;   /* 해질녘 = 지평선 위로 넓게 번지는 노을 */
    const fw = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    sky.material.uniforms.fwd.value.set(fw.x, fw.z).normalize();
    scene.fog.color.copy(new T.Color(0x16132f)).lerp(B, .08).lerp(srgb(HAZE), .75 * d);
    hemi.color.copy(B).multiplyScalar(.85).lerp(srgb(DUSK_SKY), .55 * d);
    hemi.intensity = 1 + .9 * d;
    moonL.color.set(0xc4c8ff).lerp(srgb(SUN), d); moonL.intensity = .75 + .85 * d;   /* 밤 = 달빛, 해질녘 = 낮게 지는 해 */
    moonHalo.material.color.copy(B);
    moonHalo.material.opacity = .3 * (1 - .7 * d);
    moonS.material.opacity = 1 - .6 * d;   /* 해질녘에는 막 떠오른 흐린 달 */
    starMat.opacity = (.85 + Math.sin(time * 1.3) * .08) * (1 - .92 * d);
    R.toneMappingExposure = 1.05 + .2 * d;

    /* 장비 상태 → 빛 */
    const fan = dev.fan, heat = dev.heat;
    M.tent.emissiveIntensity = .02 + fan * .3;
    M.door.opacity = .04 + fan * .8;
    glowPool.material.opacity = fan;
    tentL.intensity = fan * 22 * (1 + Math.sin(time * 7) * .03);
    M.glass.emissiveIntensity = heat * .012;
    cabinL.intensity = heat * 6;
    flow.forEach((s, k) => {
      const u = (time * .32 + k / flow.length) % 1;
      s.position.copy(cable.getPointAt(u)); s.position.y += .04;
      s.material.opacity = fan;
      s.visible = fan > .02;
    });

    /* 눈 */
    if (!paused){
      const p = snowPts.geometry.attributes.position.array;
      for (let i = 0; i < snowV.length; i++){
        p[i * 3 + 1] -= snowV[i] * dt; p[i * 3] += Math.sin(time * .7 + i) * .12 * dt;
        if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 18;
      }
      snowPts.geometry.attributes.position.needsUpdate = true;
    }
    comp.render();
  }

  /* 3D 점을 캔버스 좌표(OW×OH)로 */
  function anchor(name){
    if (!cam || !ANC[name]) return null;
    const v = ANC[name].getWorldPosition(new T.Vector3()).project(cam);
    return [(v.x + 1) / 2 * OW, (1 - v.y) / 2 * OH];
  }

  return { init, frame, tone, devices, daylight, snap, anchor, setDpr };
})();
