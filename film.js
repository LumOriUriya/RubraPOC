// RUBRA scroll film: one fruit, the burst, the bottle.
// A pinned stage: a frame canvas for the two clips (k1: g1 → g2, k2: g2 → g3) and, at each hold, a layer with the 4K still,
// a giant outline word and the subject cut-out on top of it, so the word sits BEHIND the fruit. The word fills with ruby as the hold settles.
// Timeline: hold1, k1, hold2, k2, hold3. One rAF loop; the canvas redraws only when its frame changes.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film"), stage = document.getElementById("stage"), cam = document.getElementById("cam");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const layers = [...root.querySelectorAll(".layer")], texts = [...root.querySelectorAll(".stxt")];
  const words = layers.map((l) => l.querySelector(".word"));
  const countN = document.getElementById("countN");
  const N = F.frames, rtl = I.rtl;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  // frames live in sprite atlases: 8 frames per webp (4 x 2), 16 requests per clip (GitHub Pages 503s on bursts of tiny files).
  // Atlases are fetched as blobs and decoded off the main thread (createImageBitmap) only within ±2 atlases of the playhead.
  const PER = 8, COLS = 4, NA = Math.ceil(N / PER), FW = { d: 1920, m: 608 }, FH = 1080, CUT = true;
  // decode ahead: phones keep the whole clip decoded (small atlases); desktop +-4 atlases (a 7680x2160 bitmap is 66 MB)
  const WIN = () => (kind === "m" ? NA : 4);
  const blobs = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const bmps = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const pad = (n, w = 3) => String(n).padStart(w, "0");
  const url = (k, c, a) => `film/${k}/${c}_a${pad(a, 2)}.webp`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const BG = "#0A0607";

  // ---------- loading: the stills and k1 first (with the 0-100 loader), then k2 ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, gen = 0, k1Done = 0, p2kind = "";
  async function fetchAtlas(k, c, a) {
    for (let t = 0; t < 4; t++) {
      try { const r = await fetch(url(k, c, a), { cache: "force-cache" }); if (r.ok) return await r.blob(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 600 * (t + 1))); // a transient CDN error gets retried
    }
    return null;
  }
  function pump() {
    const g = gen;
    while (active < 3 && queue.length) {
      const q = queue.shift();
      if (blobs[q.k][q.c][q.a]) continue;
      active++;
      fetchAtlas(q.k, q.c, q.a).then((bl) => {
        active--; if (g !== gen && q.k !== kind) return;
        if (bl) blobs[q.k][q.c][q.a] = bl;
        if (q.c === "k1" && q.k === kind) { k1Done++; progress(); }
        want(); pump();
      });
    }
  }
  function progress() {
    const p = Math.min(100, Math.round((k1Done / NA) * 100));
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) { p2kind = kind; loader.classList.add("done"); phase2(); preloadLoops(); }
  }
  function phase1() {
    gen++; queue = []; k1Done = 0;
    loadStills();
    for (let a = 0; a < NA; a++) { if (blobs[kind].k1[a]) k1Done++; else queue.push({ k: kind, c: "k1", a }); }
    progress(); pump();
  }
  function phase2() {
    for (let a = 0; a < NA; a++) if (!blobs[kind].k2[a]) queue.push({ k: kind, c: "k2", a });
    pump();
  }
  let head = { c: "k1", f: 1 };
  function want() {
    const keep = new Set(), ac = (head.f - 1) / PER | 0;
    for (let a = ac - WIN(); a <= ac + WIN(); a++) if (a >= 0 && a < NA) keep.add(head.c + a);
    if (head.c === "k1" && ac >= NA - 3) keep.add("k2" + 0); // hold 2 sits between k1's end and k2's start
    if (head.c === "k2" && ac <= 2) keep.add("k1" + (NA - 1));
    for (const c of ["k1", "k2"]) for (let a = 0; a < NA; a++) {
      const B = bmps[kind][c];
      if (keep.has(c + a)) {
        if (!B[a] && blobs[kind][c][a]) {
          B[a] = "busy"; const k = kind;
          createImageBitmap(blobs[k][c][a]).then((bm) => { if (bmps[k][c][a] === "busy") { bmps[k][c][a] = bm; lastKey = ""; } else bm.close(); }, () => (bmps[k][c][a] = null));
        }
      } else if (B[a]) { if (B[a] !== "busy") B[a].close(); B[a] = null; }
    }
  }

  // ---------- the 4K stills and cut-outs (g1's still is in the HTML for LCP; the rest are set here and decoded ahead) ----------
  const set = (im, n, cut) => {
    const b = `img/g${n}${cut ? "-cut" : ""}`;
    im.srcset = kind === "m" ? `${b}-m720.webp 720w, ${b}-m1215.webp 1215w` : `${b}-1920.webp 1920w, ${b}-3840.webp 3840w`;
    im.src = kind === "m" ? `${b}-m1215.webp` : `${b}-1920.webp`;
  };
  function loadStills() {
    layers.forEach((l, i) => {
      const n = i + 1, st = l.querySelector(".still img"), cut = l.querySelector(".cut img");
      if (i > 0) set(st, n, false);
      set(cut, n, true);
      l.dataset.ready = "0";
      // decode() rejects when the srcset candidate changes mid-decode (placeBox sets sizes): then wait for load and decode again
      const dec = (im, n = 3) => (im.decode ? im.decode() : Promise.resolve()).catch(() => n > 0 ? new Promise((r) => (im.complete ? r() : im.addEventListener("load", r, { once: true }))).then(() => dec(im, n - 1)) : null);
      Promise.all([st, cut].map((im) => dec(im))).then(() => (l.dataset.ready = "1"));
    });
    placeBox();
  }

  // ---------- living hold loops (2026-12-19): the scene never freezes at a hold ----------
  // film/loop/v<k>-<d|m>.mp4 = the picture on top, its subject matte below (stacked alpha). The picture is drawn on a canvas
  // under the giant word, the matted subject (WebGL) on a canvas above it: the word stays BEHIND the moving subject.
  // The loop's first frame is the frame the scrub arrives on, so the still -> video crossfade shows no jump.
  // The 4K still and cut-out stay underneath as poster/fallback (no WebGL, video error, reduced motion).
  const VS = "attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.25);gl_Position=vec4(p,0.,1.);}";
  const FS = "precision mediump float;uniform sampler2D t;varying vec2 uv;void main(){vec3 c=texture2D(t,uv).rgb;float a=texture2D(t,uv+vec2(0.,.5)).r;gl_FragColor=vec4(c*a,a);}";
  function glInit(cnv) {
    const gl = cnv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return null;
    const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    gl.clearColor(0, 0, 0, 0);
    return gl;
  }
  const loops = layers.map((l, i) => {
    const b = document.createElement("canvas"), c = document.createElement("canvas");
    b.className = "lv lvb"; c.className = "lv lvc";
    l.querySelector(".still").after(b); if (CUT) l.querySelector(".cut").after(c);
    return { k: i + 1, l, b, c, bx: b.getContext("2d", { alpha: false }), gl: CUT ? undefined : null, v: null, src: "", t: -1, frames: 0 };
  });
  function loopSrc(o) {
    // hold 1 (the hero) plays the whole film as one continuous video: the fruit → the burst → juice into the bottle, looping back
    const src = o.k === 1 ? `film/loop/hero-${kind}.mp4?v=1` : `film/loop/v${o.k}-${kind}.mp4?v=r5`;
    if (o.src === src) return;
    if (!o.v) {
      const v = (o.v = document.createElement("video"));
      v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
      v.addEventListener("error", () => (o.bad = true));
      if (o.k === 1) { v.dataset.hero = "1"; (window.HERO_VIDEOS = window.HERO_VIDEOS || []).push(v); }
    }
    o.src = src; o.v.src = src; o.t = -1; o.l.classList.remove("live"); o.v.load();
  }
  function paint(o) {
    const v = o.v, w = v.videoWidth, h = CUT ? v.videoHeight / 2 : v.videoHeight;
    if (!w) return;
    if (o.b.width !== w || o.b.height !== h) { o.b.width = o.c.width = w; o.b.height = o.c.height = h; }
    o.bx.drawImage(v, 0, 0, w, h, 0, 0, w, h);
    if (o.gl === undefined) o.gl = glInit(o.c);
    if (o.gl) {
      const gl = o.gl; gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (CUT) return;
    o.frames++;
    if (!o.l.classList.contains("live")) o.l.classList.add("live");
  }
  let playing = 0;
  function tickLoops(on) {
    loops.forEach((o) => {
      if (o.k === on) {
        clearTimeout(o.off);
        loopSrc(o);
        if (o.bad) return;
        if (playing !== on) { playing = on; try { o.v.currentTime = 0; } catch (e) {} o.t = -1; }
        if (o.v.paused && o.v.readyState >= 2) o.v.play().catch(() => {});
        if (o.v.readyState >= 2 && o.v.currentTime !== o.t) { o.t = o.v.currentTime; paint(o); }
      } else {
        if (o.v && !o.v.paused) o.v.pause();
        // off: drop the live canvases once the layer has faded, so the next entry starts from the still again
        if (o.l.classList.contains("live") && !o.off) o.off = setTimeout(() => { o.off = 0; if (playing !== o.k) o.l.classList.remove("live"); }, 500);
      }
    });
    if (!on) playing = 0;
  }
  // every loop loads once the first clip is in (they are small)
  function preloadLoops() { loops.forEach((o) => loopSrc(o)); }

  // ---------- the picture box: 16:9 cover (desktop) or 9:16 cover (phone); layers and frames share it ----------
  let vw = 0, vh = 0, dpr = 1, box = { x: 0, y: 0, w: 1, h: 1 }, lastKey = "";
  function placeBox() {
    if (kind === "m") {
      // phone: the picture is always the full width (never cropped at the sides: the burst is wide); the frames' own black
      // padding fills above and below, and a short phone simply shows less of that black
      const w = vw, h = w * 16 / 9;
      box = { x: 0, y: h < vh ? (vh - h) * 0.3 : (vh - h) / 2, w, h };
    } else {
      const w = Math.max(vw, vh * 16 / 9), h = w * 9 / 16;
      box = { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
    }
    layers.forEach((l, i) => {
      Object.assign(l.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
      l.querySelectorAll("img").forEach((im) => (im.sizes = Math.round(box.w) + "px"));
      l.querySelectorAll("source").forEach((s) => (s.sizes = Math.round(box.w) + "px"));
      // the word sits at the subject's centre
      const k = i + 1, s = F.subj[k], w = words[i];
      const [cx, cy] = kind === "m" ? F.mword[k] : [(s[0] + s[2]) / 2, k === 3 ? 0.44 : (s[1] + s[3]) / 2];
      w.style.left = cx * 100 + "%"; w.style.top = cy * 100 + "%";
    });
    fitCam(); sizeWords();
  }
  // phone: each word spans 88% of the picture box, high behind the subject.
  // desktop: each word spans 88% of the STAGE on screen (the camera's zoom is divided out), centred behind the subject but kept
  // inside 6%-94% of the stage, so at least half of each letterform shows on both sides of the fruit.
  function sizeWords() {
    words.forEach((w, i) => {
      w.style.fontSize = "100px";
      const r = w.scrollWidth / 100;
      if (kind === "m") { w.style.fontSize = ((box.w * 0.88) / Math.max(1, r)).toFixed(1) + "px"; return; }
      const k = i + 1, [z, tx] = cams[k], s = F.subj[k], W = vw * 0.88;
      const subjX = vw / 2 + (box.x + ((s[0] + s[2]) / 2) * box.w - vw / 2) * z + tx;   // subject centre on screen
      const X = clamp(subjX, W / 2 + vw * 0.06, vw - W / 2 - vw * 0.06 + 1e-6) || vw / 2;
      const u = (X - tx - vw / 2) / z + vw / 2 - box.x;                                  // the same point inside the layer
      w.style.fontSize = (W / z / Math.max(1, r)).toFixed(1) + "px";
      w.style.left = u.toFixed(1) + "px";
    });
  }
  // desktop camera per hold: the largest zoom (≤ 1) that fits the subject between the headline column and the chapter dots,
  // centred in that free space; mirrored in RTL (the image itself never mirrors). Phones keep the baked framing.
  let cams = { 1: [1, 0], 2: [1, 0], 3: [1, 0] }, textW = 0;
  function fitCam() {
    const side = Math.max(vw <= 760 ? 20 : 24, (vw - 1360) / 2);
    textW = Math.min(vw * 0.3, 520);
    document.documentElement.style.setProperty("--textW", textW + "px");
    if (kind === "m") { cams = { 1: [1, 0], 2: [1, 0], 3: [1, 0] }; return; }
    const x0 = side + textW + vw * 0.03, x1 = vw - Math.max(64, side * 0.6);
    [1, 2, 3].forEach((k) => {
      const s = F.subj[k], sw = (s[2] - s[0]) * box.w, sh = (s[3] - s[1]) * box.h;
      const z = Math.min(1, (x1 - x0) / sw, (vh - 168) / sh); // the top clears the header and the soft edge
      const c = (s[0] + s[2]) / 2, X = (x0 + x1) / 2, Xd = rtl ? vw - X : X;
      const tx = Xd - (vw / 2 + (box.x + c * box.w - vw / 2) * z);
      cams[k] = [z, tx];
    });
  }
  function size() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, kind === "m" ? 3 : 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    lastKey = ""; placeBox(); layout();
  }
  const ready = (c, a) => { const b = bmps[kind][c][a]; return b && b !== "busy"; };
  function nearest(c, f) {
    for (let d = 0; d < N; d++) { if (f - d >= 1 && ready(c, (f - d - 1) / PER | 0)) return f - d; if (f + d <= N && ready(c, (f + d - 1) / PER | 0)) return f + d; }
    return 0;
  }
  let drawn = "";
  function draw(c, f) {
    if (head.c !== c || ((head.f - 1) / PER | 0) !== ((f - 1) / PER | 0)) { head = { c, f }; want(); } else head.f = f;
    const ff = nearest(c, f); if (!ff) return;
    const key = kind + c + ff + "_" + vw + "x" + vh;
    if (key === lastKey) return;
    lastKey = key; drawn = c + ":" + ff;
    const im = bmps[kind][c][(ff - 1) / PER | 0], j = (ff - 1) % PER, fw = FW[kind];
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(im, (j % COLS) * fw, (j / COLS | 0) * FH, fw, FH, box.x * dpr, box.y * dpr, box.w * dpr, box.h * dpr);
  }

  // ---------- timeline ----------
  let segs = [], total = 1, top0 = 0;
  const holdIdx = {};
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    const H = F.hold[kind] * vh / 100, CL = Math.max(20 * vh / 100, (total - 3 * H) / 2);
    segs = [{ t: "hold", k: 1, len: H }, { t: "clip", c: "k1", len: CL }, { t: "hold", k: 2, len: H }, { t: "clip", c: "k2", len: CL }, { t: "hold", k: 3, len: H }];
    let s = 0; segs.forEach((g, i) => { g.s = s; s += g.len; if (g.t === "hold") holdIdx[g.k] = i; });
    segs[4].len = Math.max(H, total - segs[4].s);
  }
  function locate(y) {
    const t = clamp(y, 0, total);
    for (let i = 0; i < segs.length; i++) { const g = segs[i]; if (t < g.s + g.len || i === segs.length - 1) return { i, p: clamp((t - g.s) / g.len) }; }
  }

  // ---------- chapter dots (a real sequence: they jump to each hold) ----------
  const dotsOl = root.querySelector(".dots ol");
  dotsOl.innerHTML = [1, 2, 3].map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.t("stageN", { n: k, t: I.t("s" + k) }).replace(/"/g, "&quot;")}"></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const g = segs[holdIdx[+b.dataset.k]];
    window.scrollTo({ top: top0 + g.s + Math.min(g.len, vh * 0.5) * 0.7, behavior: html.dataset.motion === "off" ? "auto" : "smooth" });
  });

  // ---------- render one scroll position ----------
  let shown = "";
  function render(pos) {
    const g = segs[pos.i], p = pos.p;
    let on = 0, c = "k1", f = 1;
    if (g.t === "hold") { on = g.k; c = g.k === 3 ? "k2" : "k1"; f = g.k === 1 ? 1 : N; }
    else { c = g.c; f = 1 + Math.round(ss(p) * (N - 1)); }
    const key = String(on);
    if (key !== shown) {
      shown = key;
      layers.forEach((l, i) => l.classList.toggle("on", i + 1 === on));
      texts.forEach((t, i) => t.classList.toggle("on", i + 1 === on));
      stage.classList.toggle("moving", !on);
      stage.dataset.hold = on;
    }
    draw(c, f);
    tickLoops(on);
    // the word fills with ruby, bottom to top, over the first 55% of its hold
    if (on) words[on - 1].style.setProperty("--f", ss(p / 0.55).toFixed(3));

    // camera
    let z, tx;
    if (g.t === "hold") [z, tx] = cams[g.k];
    else { const a = cams[g.c === "k1" ? 1 : 2], b = cams[g.c === "k1" ? 2 : 3], e = ss(p); z = lerp(a[0], b[0], e); tx = lerp(a[1], b[1], e); }
    cam.style.transform = `translate3d(${tx.toFixed(1)}px,0,0) scale(${z.toFixed(4)})`;

    // counter and active dot: the hold you are in, or the nearer one in a transition
    let act = on || (g.c === "k1" ? (p < 0.5 ? 1 : 2) : (p < 0.5 ? 2 : 3));
    countN.textContent = pad(act, 2);
    dotBtns.forEach((b, i) => (i + 1 === act ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }

  let sy = -1, running = false, lastT = 0;
  function frame() {
    if (!running) return;
    const target = window.scrollY - top0;
    if (sy < 0 || Math.abs(target - sy) > vh * 1.5) sy = target; // a jump (dot, anchor, End key) lands at once
    // time-based glide: the playhead eases toward the scroll target at the same speed at any frame rate,
    // so a wheel notch becomes a short glide through the frames, never a jump
    const now = performance.now(), dt = Math.min(64, now - (lastT || now)); lastT = now;
    sy += (target - sy) * (1 - Math.exp(-dt / 120));
    if (Math.abs(target - sy) < 0.5) sy = target;
    render(locate(sy));
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; requestAnimationFrame(frame); }
  function stop() { running = false; lastT = 0; loops.forEach((o) => o.v && o.v.pause()); playing = 0; }
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  let started = false;
  function init() {
    if (html.dataset.motion === "off") return;
    size();
    // frames load after window.load, so the poster (LCP) goes first
    if (!started) { started = true; if (document.readyState === "complete") phase1(); else window.addEventListener("load", phase1, { once: true }); }
    else phase1();
    render(locate(window.scrollY - top0));
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (html.dataset.motion === "off") return;
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; lastKey = ""; phase1(); }
      size(); shown = ""; render(locate(window.scrollY - top0));
    }, 120);
  });
  window.addEventListener("load", () => { if (html.dataset.motion !== "off") layout(); });
  if (document.fonts) document.fonts.ready.then(() => { if (html.dataset.motion !== "off") { fitCam(); sizeWords(); } });
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") stop(); else { init(); start(); } });
  // test hook (read-only): where each hold sits, what is drawn, whether a layer has decoded, the subject rectangle on screen
  window.RUBRA_FILM = {
    segs: () => segs.map((g) => ({ t: g.t, k: g.k, c: g.c, s: g.s + top0, len: g.len })),
    drawn: () => drawn,
    layerReady: (k) => layers[k - 1].dataset.ready === "1",
    loops: () => loops.map((o) => ({ k: o.k, src: o.src, live: o.l.classList.contains("live"), t: o.v ? +o.v.currentTime.toFixed(2) : -1, paused: o.v ? o.v.paused : true, frames: o.frames, gl: !!o.gl })),
    atlases: () => [blobs[kind].k1.filter(Boolean).length, blobs[kind].k2.filter(Boolean).length],
    subject: (k) => { const s = F.subj[k], [z, tx] = kind === "m" ? [1, 0] : cams[k], X = (f) => vw / 2 + (box.x + f * box.w - vw / 2) * z + tx, Y = (f) => vh / 2 + (box.y + f * box.h - vh / 2) * z; return { x0: X(s[0]), x1: X(s[2]), y0: Y(s[1]), y1: Y(s[3]) }; },
  };
  init();
})();
