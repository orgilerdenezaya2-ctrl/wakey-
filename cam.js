/* Wakey camera challenges: photo hunt (COCO-SSD), squats + poses (MediaPipe Pose), QR/barcode sequence */
'use strict';
(function () {
  const abs = p => new URL(p, location.href).href;
  const loadScript1 = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const CDN = { 'vendor/tf/tf.min.js': 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js', 'vendor/tf/coco-ssd.min.js': 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js', 'vendor/tf/jsQR.js': 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js' };
  const loadScript = rel => loadScript1(abs(rel)).catch(() => loadScript1(CDN[rel]));
  /* Never wait forever: reject if a promise takes longer than ms. */
  const TO = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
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
      // GPU is much faster (less lag). If it fails or hangs for 8 s, use CPU.
      try { POSE = await TO(v.PoseLandmarker.createFromOptions(fs, opt('GPU')), 8000); } catch (e) { POSE = await v.PoseLandmarker.createFromOptions(fs, opt('CPU')); }
      poseMode = 'VIDEO'; return POSE;
    })().catch(e => { poseP = null; throw e; });
  }
  /* Body tracking ~11 times a second (not every frame) so the screen and the video stay smooth. */
  let poseLast = 0;
  const poseSlot = () => { const n = performance.now(); if (n - poseLast < (document.querySelector('.recdot') ? 110 : 85)) return false; poseLast = n; return true; };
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
  async function openCam(box, facing, withAudio) {
    const mode = window.Wakey.S().settings.camMode;
    if (mode === 'photo' || LIVE_OK === false || !navigator.mediaDevices?.getUserMedia) return null;
    // The camera can still be busy for a moment after the previous challenge (or the video recorder) let go of it,
    // so try a few times before giving up. Only "permission denied" / "no camera" turn live mode off.
    for (let attempt = 0; attempt < 5; attempt++) {
      try { return await openCam1(box, facing, withAudio); }
      catch (e) {
        const name = e && e.name;
        if (name === 'NotAllowedError' || name === 'NotFoundError' || name === 'SecurityError') { if (mode === 'auto') LIVE_OK = false; return null; }
        await new Promise(r => setTimeout(r, 700 + attempt * 300));
      }
    }
    return null;
  }
  async function openCam1(box, facing, withAudio) {
    try {
      const vc = { facingMode: facing, width: { ideal: facing === 'user' ? 640 : 1280 }, height: { ideal: facing === 'user' ? 480 : 720 } };
      // Sound for the wake-up video: raw mic (no echo cancelling) so the alarm song is heard too.
      const AUD = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      const gum = withAudio ? navigator.mediaDevices.getUserMedia({ video: vc, audio: AUD }).catch(() => navigator.mediaDevices.getUserMedia({ video: vc, audio: false })) : navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: facing === 'user' ? 640 : 1280 }, height: { ideal: facing === 'user' ? 480 : 720 } }, audio: false });
      let stream;
      try { stream = await TO(gum, 12000); } catch (e) { gum.then(st => st.getTracks().forEach(t => t.stop()), () => { }); throw e; }
      const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
      box.prepend(v); try { await TO(v.play(), 6000); } catch (e) { stream.getTracks().forEach(t => t.stop()); v.remove(); throw e; } LIVE_OK = true;
      if (facing === 'user') box.classList.add('mirror');
      return { v, stream, stop: () => stream.getTracks().forEach(t => t.stop()) };
    } catch (e) {
      throw e;
    }
  }
  /* Film the camera stream (wake-up video). Chunks go straight to the app every second, so long videos
     never sit in memory. cam.stop() ends the video first, then the camera. */
  function recordCam(cam, rec) {
    if (!rec) return;
    if (!cam || !cam.stream) return rec.fail && rec.fail('the live camera did not start');
    if (!window.MediaRecorder) return rec.fail && rec.fail('this phone cannot record video here');
    const type = (cam.stream.getAudioTracks().length ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/webm;codecs=vp8,opus'] : []).concat(['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']).find(t => MediaRecorder.isTypeSupported(t)) || '';
    let mr; try { mr = new MediaRecorder(cam.stream, type ? { mimeType: type, videoBitsPerSecond: 1200000, audioBitsPerSecond: 96000 } : {}); } catch (e) { try { mr = new MediaRecorder(cam.stream); } catch (e2) { return rec.fail && rec.fail('recorder error: ' + e2.message); } }
    let chain = Promise.resolve(), t0 = Date.now(), ok = false;
    try { ok = rec.begin(mr.mimeType || type || 'video/webm') !== false; } catch (e) { return rec.fail && rec.fail('app error: ' + e.message); }
    if (!ok) return rec.fail && rec.fail('the app could not start saving');
    let bytes = 0;
    const dot = document.createElement('div'); dot.className = 'recdot'; dot.textContent = 'REC'; (cam.v.parentNode || document.body).appendChild(dot);
    mr.ondataavailable = e => {
      if (!e.data || !e.data.size) return;
      const blob = e.data; bytes += blob.size;
      chain = chain.then(() => new Promise(res => { const fr = new FileReader(); fr.onload = () => { try { { const u = String(fr.result), i = u.indexOf('base64,'); rec.chunk(i < 0 ? '' : u.slice(i + 7)); }; } catch (er) { } res(); }; fr.onerror = res; fr.readAsDataURL(blob); }));
    };
    mr.onerror = e => { rec.fail && rec.fail('recorder error: ' + ((e.error && e.error.message) || 'unknown')); };
    mr.onstop = () => { dot.remove(); chain = chain.then(() => { try { if (!bytes) rec.fail && rec.fail('no video data came from the camera'); rec.end(Date.now() - t0); } catch (er) { rec.fail && rec.fail('app error: ' + er.message); } }); };
    mr.start(2000);
    const timer = setTimeout(() => { if (mr.state !== 'inactive') mr.stop(); }, rec.maxMs);
    const stopCam = cam.stop;
    cam.stop = () => { clearTimeout(timer); if (mr.state !== 'inactive') mr.stop(); setTimeout(stopCam, 200); };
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
  const vis = (L, ids, th = .5) => ids.every(i => (L[i].visibility ?? 1) > th);
  function geo(L) {
    const ms = { x: (L[11].x + L[12].x) / 2, y: (L[11].y + L[12].y) / 2 }, mh = { x: (L[23].x + L[24].x) / 2, y: (L[23].y + L[24].y) / 2 };
    return { sw: dist(L[11], L[12]), torso: dist(ms, mh), ms, mh, knee: (ang(L[23], L[25], L[27]) + ang(L[24], L[26], L[28])) / 2 };
  }
  /* Upper-body poses: only face, shoulders and arms must be visible. Quiet, no bending, fine sitting on the bed. */
  const U = [0, 11, 12, 15, 16], UE = [0, 11, 12, 13, 14, 15, 16];
  const sy = L => (L[11].y + L[12].y) / 2;
  /* sitting/standing up: head clearly above the shoulders and shoulders level (lying on the bed fails this) */
  const upright = L => { const sw = dist(L[11], L[12]) || .01; return L[0].y < sy(L) - sw * .3 && Math.abs(L[11].y - L[12].y) < Math.abs(L[11].x - L[12].x) * .7; };
  const POSES = [
    { id: 'armsup', name: 'Arms up', tip: 'Both hands up above your head', need: U, ok: (L, g) => L[15].y < L[0].y && L[16].y < L[0].y, fig: 'M50 30L30 6M50 30L70 6BODY' },
    { id: 'tpose', name: 'T-pose', tip: 'Arms straight out to the sides', need: U, ok: (L, g) => Math.abs(L[15].y - sy(L)) < g.sw * .7 && Math.abs(L[16].y - sy(L)) < g.sw * .7 && Math.abs(L[15].x - L[16].x) > g.sw * 2, fig: 'M50 30H12M50 30H88BODY' },
    { id: 'head', name: 'Hands on head', tip: 'Put both hands on top of your head', need: U, ok: (L, g) => [15, 16].every(i => L[i].y < sy(L) && Math.abs(L[i].x - L[0].x) < g.sw * 1.4), fig: 'M50 30L34 22L44 10M50 30L66 22L56 10BODY' },
    { id: 'rocket', name: 'One arm up', tip: 'One hand high up, the other one down', need: U, ok: (L, g) => (L[15].y < L[0].y) !== (L[16].y < L[0].y) && Math.max(L[15].y, L[16].y) > sy(L), fig: 'M50 30L64 4M50 30L40 58BODY' },
    { id: 'cross', name: 'Cross your arms', tip: 'Make a big X with your arms in front of your chest', need: U, ok: (L, g) => Math.sign(L[15].x - L[16].x) !== Math.sign(L[11].x - L[12].x) && L[15].y > sy(L) - g.sw * .3 && L[16].y > sy(L) - g.sw * .3, fig: 'M50 30L68 52M50 30L32 52M38 40L64 54M62 40L36 54BODY' },
    { id: 'shoulders', name: 'Touch your shoulders', tip: 'Left hand on left shoulder, right hand on right shoulder', need: U, ok: (L, g) => dist(L[15], L[11]) < g.sw * .75 && dist(L[16], L[12]) < g.sw * .75, fig: 'M50 30L36 46L38 30M50 30L64 46L62 30BODY' },
    { id: 'muscle', name: 'Strong arms', tip: 'Elbows out at shoulder height, fists up (like a bodybuilder)', need: UE, ok: (L, g) => Math.abs(L[13].x - L[14].x) > g.sw * 1.6 && L[15].y < L[13].y - g.sw * .45 && L[16].y < L[14].y - g.sw * .45 && L[13].y < sy(L) + g.sw * .8 && L[14].y < sy(L) + g.sw * .8, fig: 'M50 30H26L24 12M50 30H74L76 12BODY' },
    { id: 'cheeks', name: 'Hands on cheeks', tip: 'Put both hands on your cheeks', need: U, ok: (L, g) => dist(L[15], L[0]) < g.sw * 1.1 && dist(L[16], L[0]) < g.sw * 1.1, fig: 'M50 30L38 40L42 20M50 30L62 40L58 20BODY' },
  ].map(p => ({ ...p, fig: p.fig.replace('BODY', 'M50 30v34M50 64l-12 30M50 64l12 30') }));
  /* Full-body poses (optional in Settings): need hips and legs in view */
  const POSES_FULL = [
    { id: 'toe', name: 'Toe touch', tip: 'Bend down, hands lower than your hips', need: [11, 12, 15, 16, 23, 24], ok: (L, g) => L[15].y > g.mh.y + g.torso * .25 && L[16].y > g.mh.y + g.torso * .25, fig: 'M30 60L40 88M30 60L46 90M30 60L70 50M70 50l-10 44M70 50l8 44', head: [26, 64] },
    { id: 'star', name: 'Star pose', tip: 'Arms up and out, feet wide (no jumping!)', need: [11, 12, 15, 16, 27, 28], ok: (L, g) => L[15].y < sy(L) - g.sw * .4 && L[16].y < sy(L) - g.sw * .4 && Math.abs(L[15].x - L[16].x) > g.sw * 1.8 && Math.abs(L[27].x - L[28].x) > g.sw * 1.1, fig: 'M50 30L24 8M50 30L76 8M50 30v34M50 64L26 94M50 64l24 30' },
    { id: 'squathold', name: 'Squat hold', tip: 'Sit down low and stay there', need: [23, 24, 25, 26, 27, 28], ok: (L, g) => g.knee < 130, fig: 'M50 34L72 40M50 34L74 46M50 34L44 60M44 60L66 66L60 94M44 60L60 70L56 94', head: [50, 20] },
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
    ui.msg('The live camera did not start. Tap "Try live camera again", or take a photo.');
    ui.foot.innerHTML = `<button class="btn ac wide" id="snap" style="min-height:58px">${label}</button>` + (window.Wakey.S().settings.camMode !== 'photo' ? `<button class="btn wide" id="relive" style="min-height:52px">Try live camera again</button>` : '');
    const rl = ui.foot.querySelector('#relive'); if (rl) rl.onclick = () => { LIVE_OK = null; if (window.Wakey.S().session && window.Wakey.renderSession) window.Wakey.renderSession(); };
    ui.foot.querySelector('#snap').onclick = async () => {
      const img = await takePhoto(facing); if (!img) return;
      ui.box.querySelectorAll('img').forEach(x => x.remove()); img.style.objectFit = 'contain'; ui.box.prepend(img); ui.msg('Checking…');
      try { await onImage(img); } catch (e) { ui.msg('Could not check this photo. Try again.'); }
    };
  }

  /* ---------- photo hunt ---------- */
  function mountPhoto(host, step, api) {
    const objs = api.objects.length ? api.objects : [['bottle', 'Water bottle'], ['cup', 'Cup or mug'], ['book', 'Book']];
    step.targets ||= []; step.swaps ??= 5;
    const newTarget = () => { const cur = step.targets[step.done]; const pool = objs.filter(o => o[0] !== cur && !step.targets.includes(o[0])); step.targets[step.done] = (pool.length ? pool : objs)[Math.floor(Math.random() * (pool.length || objs.length))][0]; };
    if (!step.targets[step.done]) newTarget();
    const label = k => (objs.find(o => o[0] === k) || [k, k])[1];
    const ui = shell(host, '');
    let alive = true, cam = null, hits = 0, raf = 0, busy = false, last = 0, model = null; const zc = document.createElement('canvas');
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
          const r = await model.detect(img, 10, .2); const t = step.targets[step.done];
          if (r.some(x => x.class === t && x.score > .3)) { ui.msg(''); found(); } else ui.msg(`I can't see a ${label(t).toLowerCase()}. I see: ${r.map(x => x.class).join(', ') || 'nothing'}. Try again.`);
        });
        ui.foot.insertAdjacentHTML('beforeend', swapBtn()); bindSwap(); return;
      }
      ui.foot.innerHTML = swapBtn(); bindSwap(); ui.msg('Looking…');
      const loop = async () => {
        if (!alive) return; raf = requestAnimationFrame(loop);
        if (busy || performance.now() - last < 350 || !cam.v.videoWidth) return; busy = true; last = performance.now();
        try {
          const t = step.targets[step.done], vw = cam.v.videoWidth, vh = cam.v.videoHeight;
          let r = await model.detect(cam.v, 10, .2);
          if (!r.some(x => x.class === t && x.score > .3)) {
            /* zoom: look again at the middle of the picture, so small things like scissors look bigger */
            const cw = vw * .55, ch = vh * .55, ox = (vw - cw) / 2, oy = (vh - ch) / 2;
            zc.width = cw; zc.height = ch; zc.getContext('2d').drawImage(cam.v, ox, oy, cw, ch, 0, 0, cw, ch);
            const r2 = (await model.detect(zc, 10, .2)).map(x => ({ ...x, bbox: [x.bbox[0] + ox, x.bbox[1] + oy, x.bbox[2], x.bbox[3]] }));
            r = r.concat(r2);
          }
          const cv = ui.cv; cv.width = cam.v.videoWidth; cv.height = cam.v.videoHeight; const c = cv.getContext('2d'); c.lineWidth = 4; c.font = '600 18px sans-serif';
          for (const x of r) { const [bx, by, bw, bh] = x.bbox; const hit = x.class === t; c.strokeStyle = hit ? acCol() : 'rgba(255,255,255,.5)'; c.strokeRect(bx, by, bw, bh); c.fillStyle = c.strokeStyle; c.fillText(hit ? label(t) : x.class, bx + 6, by + 20); }
          const best = Math.max(0, ...r.filter(x => x.class === t).map(x => x.score));
          if (best > .5) found();
          else if (best > .25) { hits++; ui.msg('Almost… hold still'); if (hits >= 2) found(); }
          else { hits = 0; const seen = [...new Set(r.filter(x => x.score > .35).map(x => x.class))]; ui.msg(seen.length ? `I see: ${seen.join(', ')}. Get closer to the ${label(t).toLowerCase()}.` : `Fill the picture with the ${label(t).toLowerCase()}. Good light helps.`); }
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
      try { await TO(getPose(), 25000); } catch (e) { ui.msg('Could not load the body tracker. Check your internet. (In the Claude preview link this needs the GitHub version.)'); api.fallback && setTimeout(api.fallback, 2500); return; }
      if (!alive) return;
      cam = await openCam(ui.box, 'user', !!(api.record && api.record.sound));
      if (!alive) { cam && cam.stop(); return; }
      recordCam(cam, api.record);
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
        if (!cam.v.videoWidth || !poseSlot()) return;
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
    const allowed = (api.settings.poseSet === 'all' ? POSES.concat(POSES_FULL) : POSES).map(p => p.id);
    if (!step.seq || step.seq.length < step.total || step.seq.some(id => !allowed.includes(id))) { step.seq = []; let prev = ''; for (let i = 0; i < step.total; i++) { const all = api.settings.poseSet === 'all' ? POSES.concat(POSES_FULL) : POSES; const pool = all.filter(p => p.id !== prev); const p = pool[Math.floor(Math.random() * pool.length)]; step.seq.push(p.id); prev = p.id; } window.Wakey.save(); }
    const holdMs = api.settings.holdSec * 1000;
    const ui = shell(host, '');
    let alive = true, cam = null, raf = 0, held = 0, lastOk = 0, lastT = 0;
    const cur = () => POSES.concat(POSES_FULL).find(p => p.id === step.seq[step.done]) || POSES[0];
    const showT = () => { const p = cur(); ui.target.innerHTML = `<div style="display:flex;align-items:center;gap:10px;justify-content:center">${figSVG(p).replace('class="posefig"', 'class="posefig" style="width:76px;height:76px;margin:0"')}<div style="text-align:left">${escT(p.name)}<small class="mut">${escT(p.tip)}</small></div></div>`; };
    const ring = f => { let r = ui.box.querySelector('.holdring'); if (!r) { r = document.createElement('div'); r.className = 'holdring'; ui.box.appendChild(r); } r.innerHTML = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="rgba(0,0,0,.5)" stroke="rgba(255,255,255,.25)" stroke-width="4"/><circle cx="20" cy="20" r="16" fill="none" stroke="${acCol()}" stroke-width="4" stroke-dasharray="${f * 100.5} 200" transform="rotate(-90 20 20)" stroke-linecap="round"/></svg>`; };
    const done = () => { api.sound.ding(); api.bump('poses'); held = 0; api.progress(1); if (alive && step.done < step.total) showT(); };
    showT();
    (async () => {
      ui.msg('Loading body tracker…');
      try { await TO(getPose(), 25000); } catch (e) { ui.msg('Could not load the body tracker. Check your internet. (In the Claude preview link this needs the GitHub version.)'); api.fallback && setTimeout(api.fallback, 2500); return; }
      if (!alive) return;
      cam = await openCam(ui.box, 'user', !!(api.record && api.record.sound));
      if (!alive) { cam && cam.stop(); return; }
      recordCam(cam, api.record);
      if (!cam) {
        photoFallback(ui, 'user', async img => {
          const r = await poseOn(img, true), L = r.landmarks && r.landmarks[0], p = cur();
          if (!L || !vis(L, p.need, .3)) return ui.msg('I need to see your face, shoulders and hands. Try again.');
          if (!upright(L)) return ui.msg('Sit up straight! Lying down does not count.');
          if (p.ok(L, geo(L))) { ui.msg('Perfect pose!'); done(); } else ui.msg('Not quite. Look at the picture and try again.');
        }, 'Take photo of the pose');
        return;
      }
      ring(0);
      const loop = async () => {
        if (!alive) return; raf = requestAnimationFrame(loop);
        if (!cam.v.videoWidth || !poseSlot()) return;
        let r; try { r = await poseOn(cam.v, false); } catch (e) { return; }
        const L = r.landmarks && r.landmarks[0], p = cur(), now = performance.now(), dt = lastT ? now - lastT : 0; lastT = now;
        drawPose(ui.cv, L, cam.v.videoWidth, cam.v.videoHeight, acCol());
        if (!L || !vis(L, p.need, .3)) { ui.msg(POSES_FULL.includes(p) ? 'Step back so I can see your whole body' : 'Show your face, shoulders and both hands'); if (now - lastOk > 1200) held = Math.max(0, held - dt * .5); ring(held / holdMs); return; }
        if (!upright(L)) { ui.msg('Sit up straight! Lying down does not count.'); held = Math.max(0, held - dt); ring(held / holdMs); return; }
        if (p.ok(L, geo(L))) { lastOk = now; held += Math.min(dt, 250); ui.msg(`Hold it… ${Math.max(0, Math.ceil((holdMs - held) / 1000))}`); }
        else if (now - lastOk > 1000) { held = Math.max(0, held - dt * .5); ui.msg(p.tip); } else { held += Math.min(dt, 250); }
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
      try { dec = await TO(getDecoder(), 15000); } catch (e) { ui.msg('Could not load the code scanner.'); api.fallback && setTimeout(api.fallback, 2500); return; }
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
      let dec; try { dec = await TO(getDecoder(), 15000); } catch (e) { ui.msg('Could not load the code scanner.'); api.fallback && setTimeout(api.fallback, 2500); return; }
      cam = await openCam(ui.box, 'environment');
      if (!alive) { cam && cam.stop(); return; }
      if (!cam) { photoFallback(ui, 'environment', async img => { const v = await dec(img); v ? got(v) : ui.msg('No code found. Get closer and try again.'); }, 'Take photo of the code'); return; }
      ui.msg('Point at the code');
      const loop = async () => { if (!alive) return; raf = requestAnimationFrame(loop); if (busy || !cam.v.videoWidth) return; busy = true; try { got(await dec(cam.v)); } catch (e) { } busy = false; };
      loop();
    })();
  };
  /* Settings > "Test video": film 5 s with the front camera and save it, showing any error. */
  CamUI.testVideo = async (host, rec, onDone) => {
    const ui = shell(host, '<b>Test video</b><small class="mut">Recording 5 seconds…</small>');
    LIVE_OK = null;
    let cam = null; try { cam = await openCam(ui.box, 'user', !!rec.sound); } catch (e) { }
    if (!cam) { rec.fail('the live camera did not start (check camera permission)'); onDone(); return; }
    ui.msg('');
    rec.maxMs = 5000; const end = rec.end; rec.end = ms => { end(ms); cam.stop(); setTimeout(onDone, 400); };
    recordCam(cam, rec);
  };
  CamUI.POSES = POSES;
  CamUI._test = async img => { const r = await poseOn(img, true), L = r.landmarks && r.landmarks[0]; if (!L) return 'no person'; const g = geo(L); return 'upright:' + upright(L) + ' ' + POSES.concat(POSES_FULL).map(p => `${p.id}:${vis(L, p.need, .3) ? (p.ok(L, g) ? 'YES' : 'no') : 'hidden'}`).join(' '); };
  window.CamUI = CamUI;
})();
