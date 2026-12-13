/* Wakey camera challenges: photo hunt (COCO-SSD), squats + poses (MediaPipe Pose), QR/barcode sequence */
'use strict';
(function () {
  const abs = p => new URL(p, location.href).href;
  const loadScript1 = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const CDN = { 'vendor/tf/tf.min.js': 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js', 'vendor/tf/coco-ssd.min.js': 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js', 'vendor/tf/jsQR.js': 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js' };
  const loadScript = rel => loadScript1(abs(rel)).catch(() => loadScript1(CDN[rel]));
  const h = (s) => { const d = document.createElement('div'); d.innerHTML = s.trim(); return d.firstChild; };
  const escT = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- model loaders ---------- */
  let cocoP = null, poseP = null, POSE = null, poseMode = 'VIDEO', lastTs = 0;
  function getCoco() {
    return cocoP ||= (async () => {
      if (!window.tf) await loadScript('vendor/tf/tf.min.js');
      if (!window.cocoSsd) await loadScript('vendor/tf/coco-ssd.min.js');
      return cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl: abs('models/coco/model.json') });
    })().catch(e => { cocoP = null; throw e; });
  }
  function getPose() {
    return poseP ||= (async () => {
      const v = await import(abs('vendor/mediapipe/vision_bundle.mjs'));
      const fs = await v.FilesetResolver.forVisionTasks(abs('vendor/mediapipe/wasm'));
      const opt = d => ({ baseOptions: { modelAssetPath: abs('models/pose_landmarker_lite.task'), delegate: d }, runningMode: 'VIDEO', numPoses: 1 });
      try { POSE = await v.PoseLandmarker.createFromOptions(fs, opt('GPU')); } catch (e) { POSE = await v.PoseLandmarker.createFromOptions(fs, opt('CPU')); }
      poseMode = 'VIDEO'; return POSE;
    })().catch(e => { poseP = null; throw e; });
  }
  async function poseOn(src, isImage) {
    const p = await getPose(), want = isImage ? 'IMAGE' : 'VIDEO';
    if (poseMode !== want) { await p.setOptions({ runningMode: want }); poseMode = want; }
    if (isImage) return p.detect(src);
    let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
    return p.detectForVideo(src, ts);
  }
  let bd = null;
  async function getDecoder() {
    if ('BarcodeDetector' in window) {
      try { const f = await BarcodeDetector.getSupportedFormats(); if (f.length) { bd ||= new BarcodeDetector({ formats: f }); return async src => { const r = await bd.detect(src); return r[0] ? r[0].rawValue : null; }; } } catch (e) { }
    }
    if (!window.jsQR) await loadScript('vendor/tf/jsQR.js');
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    return async src => {
      const w = src.videoWidth || src.naturalWidth, hh = src.videoHeight || src.naturalHeight; if (!w) return null;
      const k = Math.min(1, 800 / Math.max(w, hh)); cv.width = w * k; cv.height = hh * k; cx.drawImage(src, 0, 0, cv.width, cv.height);
      const d = cx.getImageData(0, 0, cv.width, cv.height), r = jsQR(d.data, d.width, d.height); return r ? r.data : null;
    };
  }

  /* ---------- camera ---------- */
  const CamUI = { picking: false };
  let LIVE_OK = null;
  async function openCam(box, facing) {
    const mode = window.Wakey.S().settings.camMode;
    if (mode === 'photo' || LIVE_OK === false || !navigator.mediaDevices?.getUserMedia) return null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
      box.prepend(v); await v.play(); LIVE_OK = true;
      if (facing === 'user') box.classList.add('mirror');
      return { v, stop: () => stream.getTracks().forEach(t => t.stop()) };
    } catch (e) {
      if (mode === 'auto') LIVE_OK = false;
      return null;
    }
  }
  function takePhoto(facing) {
    return new Promise(res => {
      const inp = document.getElementById('photoIn'); inp.value = ''; inp.setAttribute('capture', facing === 'user' ? 'user' : 'environment');
      CamUI.picking = true;
      const done = () => { setTimeout(() => { CamUI.picking = false; }, 1500); };
      inp.onchange = () => { done(); const f = inp.files[0]; if (!f) return res(null); const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = URL.createObjectURL(f); };
      window.addEventListener('focus', function once() { window.removeEventListener('focus', once); setTimeout(() => { if (!inp.files.length) { done(); res(null); } }, 1200); });
      inp.click();
    });
  }

  /* ---------- poses ---------- */
  const P = { nose: 0, ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ang = (a, b, c) => { const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]; const d = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) + 1e-6); return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI; };
  const vis = (L, ids) => ids.every(i => (L[i].visibility ?? 1) > .5);
  function geo(L) {
    const ms = { x: (L[11].x + L[12].x) / 2, y: (L[11].y + L[12].y) / 2 }, mh = { x: (L[23].x + L[24].x) / 2, y: (L[23].y + L[24].y) / 2 };
    return { sw: dist(L[11], L[12]), torso: dist(ms, mh), ms, mh, knee: (ang(L[23], L[25], L[27]) + ang(L[24], L[26], L[28])) / 2 };
  }
  const POSES = [
    { id: 'armsup', name: 'Arms up', tip: 'Both hands high above your head', need: [0, 11, 12, 15, 16], ok: (L, g) => L[15].y < L[0].y && L[16].y < L[0].y, fig: 'M50 30L30 6M50 30L70 6M50 30v34M50 64l-12 30M50 64l12 30' },
    { id: 'tpose', name: 'T-pose', tip: 'Arms straight out to the sides', need: [11, 12, 15, 16], ok: (L, g) => Math.abs(L[15].y - L[11].y) < g.torso * .25 && Math.abs(L[16].y - L[12].y) < g.torso * .25 && Math.abs(L[15].x - L[16].x) > g.sw * 2.4, fig: 'M50 30H12M50 30H88M50 30v34M50 64l-12 30M50 64l12 30' },
    { id: 'toe', name: 'Toe touch', tip: 'Bend down, hands below your knees', need: [15, 16, 25, 26], ok: L => L[15].y > L[25].y && L[16].y > L[26].y, fig: 'M30 60L40 88M30 60L46 90M30 60L70 50M70 50l-10 44M70 50l8 44', head: [26, 64] },
    { id: 'star', name: 'Star pose', tip: 'Jumping-jack shape: arms up and out, feet wide (no jumping!)', need: [11, 12, 15, 16, 27, 28], ok: (L, g) => L[15].y < L[11].y && L[16].y < L[12].y && Math.abs(L[15].x - L[16].x) > g.sw * 2 && Math.abs(L[27].x - L[28].x) > g.sw * 1.3, fig: 'M50 30L24 8M50 30L76 8M50 30v34M50 64L26 94M50 64l24 30' },
    { id: 'head', name: 'Hands on head', tip: 'Put both hands on top of your head', need: [0, 11, 12, 15, 16], ok: (L, g) => [15, 16].every(i => L[i].y < (L[11].y + L[12].y) / 2 && Math.abs(L[i].x - L[0].x) < g.sw * 1.1 && L[i].y > L[0].y - g.torso * .8), fig: 'M50 30L34 22L44 10M50 30L66 22L56 10M50 30v34M50 64l-12 30M50 64l12 30' },
    { id: 'hips', name: 'Hands on hips', tip: 'Hands on your hips, elbows out', need: [11, 12, 13, 14, 15, 16, 23, 24], ok: (L, g) => [[15, 23], [16, 24]].every(([w, hp]) => dist(L[w], L[hp]) < g.torso * .45) && Math.abs(L[13].x - L[14].x) > g.sw * 1.3, fig: 'M50 30L30 46L42 62M50 30L70 46L58 62M50 30v34M50 64l-12 30M50 64l12 30' },
    { id: 'squathold', name: 'Squat hold', tip: 'Sit down low and stay there', need: [23, 24, 25, 26, 27, 28], ok: (L, g) => g.knee < 125, fig: 'M50 34L72 40M50 34L74 46M50 34L44 60M44 60L66 66L60 94M44 60L60 70L56 94', head: [50, 20] },
    { id: 'rocket', name: 'One arm up', tip: 'One hand high up, the other hand down', need: [0, 11, 12, 15, 16], ok: (L, g) => (L[15].y < L[0].y) !== (L[16].y < L[0].y) && Math.max(L[15].y, L[16].y) > (L[11].y + L[12].y) / 2, fig: 'M50 30L64 4M50 30L40 58M50 30v34M50 64l-12 30M50 64l12 30' },
  ];
  const figSVG = p => `<svg class="posefig" viewBox="0 0 100 100"><circle cx="${p.head ? p.head[0] : 50}" cy="${p.head ? p.head[1] : 18}" r="9" fill="currentColor"/><path d="${p.fig}" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  function drawPose(cv, L, w, hgt, col) {
    cv.width = w; cv.height = hgt; const c = cv.getContext('2d'); c.clearRect(0, 0, w, hgt);
    if (!L) return; c.strokeStyle = col; c.lineWidth = Math.max(4, w / 90); c.lineCap = 'round';
    for (const [a, b] of BONES) { c.beginPath(); c.moveTo(L[a].x * w, L[a].y * hgt); c.lineTo(L[b].x * w, L[b].y * hgt); c.stroke(); }
    c.fillStyle = '#fff'; for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { c.beginPath(); c.arc(L[i].x * w, L[i].y * hgt, w / 70, 0, 7); c.fill(); }
  }
  const acCol = () => getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() || '#d4a849';

  /* ---------- generic camera step shell ---------- */
  function shell(host, top) {
    host.innerHTML = `<div class="target" id="ctarget">${top}</div><div class="cam" id="cbox"><canvas id="cover"></canvas><div class="msg" id="cmsg">Starting camera…</div></div><div id="cfoot" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"></div>`;
    return { box: host.querySelector('#cbox'), cv: host.querySelector('#cover'), msg: t => { const m = host.querySelector('#cmsg'); if (m) { m.textContent = t; m.style.display = t ? '' : 'none'; } }, foot: host.querySelector('#cfoot'), target: host.querySelector('#ctarget') };
  }
  function photoFallback(ui, facing, onImage, label = 'Take photo') {
    ui.msg('Live camera is not available here. Take a photo instead.');
    ui.foot.innerHTML = `<button class="btn ac wide" id="snap" style="min-height:58px">${label}</button>`;
    ui.foot.querySelector('#snap').onclick = async () => {
      const img = await takePhoto(facing); if (!img) return;
      ui.box.querySelectorAll('img').forEach(x => x.remove()); img.style.objectFit = 'contain'; ui.box.prepend(img); ui.msg('Checking…');
      try { await onImage(img); } catch (e) { ui.msg('Could not check this photo. Try again.'); }
    };
  }

  /* ---------- photo hunt ---------- */
  function mountPhoto(host, step, api) {
    const objs = api.objects.length ? api.objects : [['bottle', 'Water bottle'], ['cup', 'Cup or mug'], ['book', 'Book']];
    step.targets ||= []; step.swaps ??= 3;
    const newTarget = () => { const cur = step.targets[step.done]; const pool = objs.filter(o => o[0] !== cur && !step.targets.includes(o[0])); step.targets[step.done] = (pool.length ? pool : objs)[Math.floor(Math.random() * (pool.length || objs.length))][0]; };
    if (!step.targets[step.done]) newTarget();
    const label = k => (objs.find(o => o[0] === k) || [k, k])[1];
    const ui = shell(host, '');
    let alive = true, cam = null, hits = 0, raf = 0, busy = false, last = 0, model = null;
    const showTarget = () => { ui.target.innerHTML = `Find: ${escT(label(step.targets[step.done]))}<small class="mut">Point the back camera at it</small>`; };
    const swapBtn = () => step.swaps > 0 ? `<button class="btn ghost sm" id="swap">Swap object (${step.swaps} left)</button>` : '';
    const found = () => {
      api.sound.ding(); api.bump('photos');
      api.toast(`Found: ${label(step.targets[step.done])}!`); hits = 0; api.progress(1);
      if (alive && step.done < step.total) { newTarget(); window.Wakey.save(); showTarget(); }
    };
    const bindSwap = () => { const b = ui.foot.querySelector('#swap'); if (b) b.onclick = () => { step.swaps--; newTarget(); window.Wakey.save(); showTarget(); b.outerHTML = swapBtn(); bindSwap(); }; };
    showTarget();
    (async () => {
      ui.msg('Loading object finder… (first time can take a minute)');
      try { model = await getCoco(); } catch (e) { ui.msg('Could not load the object finder. Check your internet. (In the Claude preview link this needs the GitHub version.)'); api.fallback && setTimeout(api.fallback, 2500); return; }
      if (!alive) return;
      cam = await openCam(ui.box, 'environment');
      if (!alive) { cam && cam.stop(); return; }
      if (!cam) {
        photoFallback(ui, 'environment', async img => {
          const r = await model.detect(img, 10, .35); const t = step.targets[step.done];
          if (r.some(x => x.class === t && x.score > .45)) { ui.msg(''); found(); } else ui.msg(`I can't see a ${label(t).toLowerCase()}. I see: ${r.map(x => x.class).join(', ') || 'nothing'}. Try again.`);
        });
        ui.foot.insertAdjacentHTML('beforeend', swapBtn()); bindSwap(); return;
      }
      ui.foot.innerHTML = swapBtn(); bindSwap(); ui.msg('Looking…');
      const loop = async () => {
        if (!alive) return; raf = requestAnimationFrame(loop);
        if (busy || performance.now() - last < 350 || !cam.v.videoWidth) return; busy = true; last = performance.now();
        try {
          const r = await model.detect(cam.v, 8, .35), t = step.targets[step.done];
          const cv = ui.cv; cv.width = cam.v.videoWidth; cv.height = cam.v.videoHeight; const c = cv.getContext('2d'); c.lineWidth = 4; c.font = '600 18px sans-serif';
          for (const x of r) { const [bx, by, bw, bh] = x.bbox; const hit = x.class === t; c.strokeStyle = hit ? acCol() : 'rgba(255,255,255,.5)'; c.strokeRect(bx, by, bw, bh); c.fillStyle = c.strokeStyle; c.fillText(hit ? label(t) : x.class, bx + 6, by + 20); }
          if (r.some(x => x.class === t && x.score > .5)) { hits++; ui.msg('Got it… hold still'); if (hits >= 2) found(); } else { hits = 0; ui.msg(r.length ? `I see: ${[...new Set(r.map(x => x.class))].join(', ')}` : 'Looking…'); }
        } catch (e) { }
        busy = false;
      };
      loop();
    })();
    return () => { alive = false; cancelAnimationFrame(raf); cam && cam.stop(); };
  }

  /* ---------- squats ---------- */
  function mountSquats(host, step, api) {
    const depth = { easy: 125, normal: 105, deep: 90 }[api.settings.squatDepth] || 105;
    const ui = shell(host, `<div class="count" id="sq">${step.done}</div><small class="mut">squats · prop your phone up, step back so I see your whole body</small>`);
    let alive = true, cam = null, raf = 0, state = 'up', hist = [];
    const count = () => { api.sound.ding(); api.bump('squats'); api.progress(1); const el = host.querySelector('#sq'); if (el) el.textContent = step.done; };
    (async () => {
      ui.msg('Loading body tracker…');
      try { await getPose(); } catch (e) { ui.msg('Could not load the body tracker. Check your internet. (In the Claude preview link this needs the GitHub version.)'); api.fallback && setTimeout(api.fallback, 2500); return; }
      if (!alive) return;
      cam = await openCam(ui.box, 'user');
      if (!alive) { cam && cam.stop(); return; }
      if (!cam) {
        let want = 'down';
        const lab = () => want === 'down' ? 'Photo of you squatting low' : 'Photo of you standing up';
        photoFallback(ui, 'user', async img => {
          const r = await poseOn(img, true), L = r.landmarks && r.landmarks[0];
          if (!L || !vis(L, [23, 24, 25, 26, 27, 28])) return ui.msg('I need to see your whole body. Try again.');
          const g = geo(L);
          if (want === 'down' && g.knee < depth + 10) { want = 'up'; ui.msg('Good squat! Now stand up.'); }
          else if (want === 'up' && g.knee > 150) { want = 'down'; ui.msg('Counted!'); count(); }
          else ui.msg(want === 'down' ? 'Go lower!' : 'Stand up straight!');
          ui.foot.querySelector('#snap').textContent = lab();
        }, lab());
        return;
      }
      ui.msg('Squat down low, then stand up');
      const loop = async () => {
        if (!alive) return; raf = requestAnimationFrame(loop);
        if (!cam.v.videoWidth) return;
        let r; try { r = await poseOn(cam.v, false); } catch (e) { return; }
        const L = r.landmarks && r.landmarks[0];
        drawPose(ui.cv, L, cam.v.videoWidth, cam.v.videoHeight, acCol());
        if (!L || !vis(L, [23, 24, 25, 26, 27, 28])) { ui.msg('Step back: show your hips, knees and feet'); return; }
        hist.push(geo(L).knee); if (hist.length > 4) hist.shift(); const k = hist.reduce((a, b) => a + b) / hist.length;
        if (state === 'up' && k < depth) { state = 'down'; ui.msg('Down! Now stand up'); api.sound.ding(); }
        else if (state === 'down' && k > 155) { state = 'up'; ui.msg('Nice!'); count(); }
        else if (state === 'up') ui.msg(k < depth + 25 ? 'Lower…' : 'Squat down');
      };
      loop();
    })();
    return () => { alive = false; cancelAnimationFrame(raf); cam && cam.stop(); };
  }

  /* ---------- poses ---------- */
  function mountPoses(host, step, api) {
    if (!step.seq || step.seq.length < step.total) { step.seq = []; let prev = ''; for (let i = 0; i < step.total; i++) { const pool = POSES.filter(p => p.id !== prev); const p = pool[Math.floor(Math.random() * pool.length)]; step.seq.push(p.id); prev = p.id; } window.Wakey.save(); }
    const holdMs = api.settings.holdSec * 1000;
    const ui = shell(host, '');
    let alive = true, cam = null, raf = 0, held = 0, lastOk = 0, lastT = 0;
    const cur = () => POSES.find(p => p.id === step.seq[step.done]) || POSES[0];
    const showT = () => { const p = cur(); ui.target.innerHTML = `<div style="display:flex;align-items:center;gap:10px;justify-content:center">${figSVG(p).replace('class="posefig"', 'class="posefig" style="width:76px;height:76px;margin:0"')}<div style="text-align:left">${escT(p.name)}<small class="mut">${escT(p.tip)}</small></div></div>`; };
    const ring = f => { let r = ui.box.querySelector('.holdring'); if (!r) { r = document.createElement('div'); r.className = 'holdring'; ui.box.appendChild(r); } r.innerHTML = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="rgba(0,0,0,.5)" stroke="rgba(255,255,255,.25)" stroke-width="4"/><circle cx="20" cy="20" r="16" fill="none" stroke="${acCol()}" stroke-width="4" stroke-dasharray="${f * 100.5} 200" transform="rotate(-90 20 20)" stroke-linecap="round"/></svg>`; };
    const done = () => { api.sound.ding(); api.bump('poses'); held = 0; api.progress(1); if (alive && step.done < step.total) showT(); };
    showT();
    (async () => {
      ui.msg('Loading body tracker…');
      try { await getPose(); } catch (e) { ui.msg('Could not load the body tracker. Check your internet. (In the Claude preview link this needs the GitHub version.)'); api.fallback && setTimeout(api.fallback, 2500); return; }
      if (!alive) return;
      cam = await openCam(ui.box, 'user');
      if (!alive) { cam && cam.stop(); return; }
      if (!cam) {
        photoFallback(ui, 'user', async img => {
          const r = await poseOn(img, true), L = r.landmarks && r.landmarks[0], p = cur();
          if (!L || !vis(L, p.need)) return ui.msg('I need to see your whole body. Try again.');
          if (p.ok(L, geo(L))) { ui.msg('Perfect pose!'); done(); } else ui.msg('Not quite. Look at the picture and try again.');
        }, 'Take photo of the pose');
        return;
      }
      ring(0);
      const loop = async () => {
        if (!alive) return; raf = requestAnimationFrame(loop);
        if (!cam.v.videoWidth) return;
        let r; try { r = await poseOn(cam.v, false); } catch (e) { return; }
        const L = r.landmarks && r.landmarks[0], p = cur(), now = performance.now(), dt = lastT ? now - lastT : 0; lastT = now;
        drawPose(ui.cv, L, cam.v.videoWidth, cam.v.videoHeight, acCol());
        if (!L || !vis(L, p.need)) { ui.msg('Step back so I can see you'); held = Math.max(0, held - dt * 2); ring(held / holdMs); return; }
        if (p.ok(L, geo(L))) { lastOk = now; held += dt; ui.msg(`Hold it… ${Math.max(0, Math.ceil((holdMs - held) / 1000))}`); }
        else if (now - lastOk > 350) { held = Math.max(0, held - dt * 2); ui.msg(p.tip); }
        ring(Math.min(1, held / holdMs));
        if (held >= holdMs) done();
      };
      loop();
    })();
    return () => { alive = false; cancelAnimationFrame(raf); cam && cam.stop(); };
  }

  /* ---------- QR sequence ---------- */
  function mountQR(host, step, api) {
    const codes = step.codes.map(id => api.qr.find(q => q.id === id)).filter(Boolean);
    const ui = shell(host, '');
    let alive = true, cam = null, raf = 0, busy = false, last = 0, dec = null, wrongAt = 0;
    const cur = () => codes[step.done];
    const showT = () => { const c = cur(); if (c) ui.target.innerHTML = `Scan ${step.done + 1} of ${codes.length}: ${escT(c.name)}<small class="mut">Go find it and scan its code</small>`; };
    const check = v => {
      if (!v || !cur()) return false;
      if (v === cur().value) { api.sound.ding(); api.bump('scans'); api.toast(`${cur().name} scanned!`); api.progress(1); if (alive) showT(); return true; }
      if (performance.now() - wrongAt > 2000) { wrongAt = performance.now(); const o = codes.find(c => c.value === v); ui.msg(o ? `That is ${o.name}. Find ${cur().name}!` : 'Wrong code. Find ' + cur().name); api.sound.buzz(); }
      return false;
    };
    showT();
    (async () => {
      try { dec = await getDecoder(); } catch (e) { ui.msg('Could not load the code scanner.'); api.fallback && setTimeout(api.fallback, 2500); return; }
      cam = await openCam(ui.box, 'environment');
      if (!alive) { cam && cam.stop(); return; }
      if (!cam) { photoFallback(ui, 'environment', async img => { const v = await dec(img); if (!v) ui.msg('No code found. Get closer and try again.'); else if (check(v)) ui.msg(''); }, 'Take photo of the code'); return; }
      ui.msg('Point at the code');
      const loop = async () => {
        if (!alive) return; raf = requestAnimationFrame(loop);
        if (busy || performance.now() - last < 250 || !cam.v.videoWidth) return; busy = true; last = performance.now();
        try { check(await dec(cam.v)); } catch (e) { }
        busy = false;
      };
      loop();
    })();
    return () => { alive = false; cancelAnimationFrame(raf); cam && cam.stop(); };
  }

  CamUI.mount = (host, step, api) => {
    const f = { photo: mountPhoto, squats: mountSquats, poses: mountPoses, qr: mountQR }[step.type];
    return f ? f(host, step, api) : () => { };
  };

  /* register a new code (Settings) */
  CamUI.scanNew = cb => {
    const el = document.createElement('div'); el.className = 'ov dark'; el.style.zIndex = 60; el.style.setProperty('--cbg', 'var(--b1)');
    el.innerHTML = `<div class="head"><b style="font-size:20px">Scan a product code</b><button class="btn sm ghost" id="qcancel">Cancel</button></div><div id="qhost" style="flex:1;display:flex;flex-direction:column"></div>`;
    document.body.appendChild(el);
    const ui = shell(el.querySelector('#qhost'), '<small class="mut">QR code or barcode on your shampoo, book, box…</small>');
    let alive = true, cam = null, raf = 0, busy = false;
    const close = () => { alive = false; cancelAnimationFrame(raf); cam && cam.stop(); el.remove(); };
    el.querySelector('#qcancel').onclick = close;
    const got = v => { if (!v || !alive) return; close(); cb(v); };
    (async () => {
      let dec; try { dec = await getDecoder(); } catch (e) { ui.msg('Could not load the code scanner.'); api.fallback && setTimeout(api.fallback, 2500); return; }
      cam = await openCam(ui.box, 'environment');
      if (!alive) { cam && cam.stop(); return; }
      if (!cam) { photoFallback(ui, 'environment', async img => { const v = await dec(img); v ? got(v) : ui.msg('No code found. Get closer and try again.'); }, 'Take photo of the code'); return; }
      ui.msg('Point at the code');
      const loop = async () => { if (!alive) return; raf = requestAnimationFrame(loop); if (busy || !cam.v.videoWidth) return; busy = true; try { got(await dec(cam.v)); } catch (e) { } busy = false; };
      loop();
    })();
  };
  CamUI.POSES = POSES;
  window.CamUI = CamUI;
})();
