// RUBRA page behaviour: wording, header, motion switch, the range, cleanse plans, the subscription builder and its form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const txt = (o) => { const r = I.pick(o); return r.l === I.lang ? esc(r.v) : `<span lang="${r.l}" dir="ltr">${esc(r.v)}</span>`; };
  const name = (p) => I.pick(p.name).v;
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");

  // ---------- header: transparent over the film, solid black after it; phone menu ----------
  const hdr = $("hdr"), film = $("film"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? window.scrollY > 40 : film.getBoundingClientRect().bottom <= 72); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); hdr.classList.toggle("menu-open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- data ----------
  const money = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const fmt = (n) => money.format(n);
  const DB = window.DB, H = { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema };
  const get = (path) => fetch(`${DB.url}/rest/v1/${path}`, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let products = window.PRODUCTS.slice();
  const qty = {};               // the week's bottles, by slug
  const bySlug = (s) => products.find((p) => p.slug === s);

  // ---------- the range: one large typographic card per bottle, in its juice colour ----------
  function renderRange() {
    const ok = products.filter((p) => p.available !== false).sort((a, b) => a.sort - b.sort);
    $("bottles").innerHTML = ok.map((p, i) => `<li class="bottle${p.image ? " has-img" : ""}${i === 0 ? " first" : ""}" style="--c:${esc(p.colour || "#3B0D16")};--ink:${esc(p.ink || "#F4ECE6")}">
      ${p.image ? `<img class="b-img" src="${esc(p.image)}" ${p.image.includes("g3-1920") ? 'srcset="img/g3-1920.webp 1920w, img/g3-3840.webp 3840w" sizes="(max-width: 900px) 100vw, 66vw"' : ""} alt="${esc(t("pomAlt"))}" width="3840" height="2160" loading="lazy" decoding="async" />` : ""}
      <div class="b-body">
        <h3 class="b-name">${txt(p.name)}</h3>
        <p class="b-notes">${txt(p.notes)}</p>
        <div class="b-foot">
          <p class="b-meta"><bdi>${esc(t("vol", { n: p.volume || 330 }))}</bdi><span class="b-price"><bdi>${esc(fmt(p.price))}</bdi></span></p>
          <button class="b-add" type="button" data-add="${esc(p.slug)}">${esc(t("addOne"))}<span class="sr-only">: ${esc(name(p))}</span></button>
        </div>
        <p class="b-added" role="status" data-added="${esc(p.slug)}"></p>
      </div>
    </li>`).join("");
  }
  $("bottles").addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]"); if (!b) return;
    const s = b.dataset.add; qty[s] = Math.min(12, (qty[s] || 0) + 1);
    renderSteppers(); update();
    const st = document.querySelector(`[data-added="${CSS.escape(s)}"]`); if (st) st.textContent = t("added", { n: qty[s] });
  });

  // ---------- cleanse plans + the day's timeline (08:00 → 20:00) ----------
  function renderCleanse() {
    $("plans").innerHTML = window.PLANS.map((pl) => `<li class="plan">
      <h3>${esc(t(pl.id === "day1" ? "planDay1" : "planDay3"))}</h3>
      <p class="plan-meta"><span>${esc(t("planBottles", { n: pl.bottles }))}</span><bdi class="plan-price">${esc(fmt(pl.price))}</bdi></p>
      <button class="btn btn-line" type="button" data-plan="${pl.id}">${esc(t("planPick"))}<span class="sr-only">: ${esc(t(pl.id === "day1" ? "planDay1" : "planDay3"))}</span></button>
    </li>`).join("");
    $("timeline").innerHTML = window.DAY.map((d, i) => {
      const p = bySlug(d.slug) || window.PRODUCTS.find((x) => x.slug === d.slug);
      return `<li style="--c:${esc(p.colour)}"><span class="tl-n" aria-hidden="true">${i + 1}</span><bdi class="tl-time" dir="ltr">${d.time}</bdi><span class="tl-name">${txt(p.name)}</span></li>`;
    }).join("");
  }
  $("plans").addEventListener("click", (e) => {
    const b = e.target.closest("[data-plan]"); if (!b) return;
    $("fPlan").value = b.dataset.plan; update();
    $("order").scrollIntoView({ behavior: html.dataset.motion === "off" ? "auto" : "smooth", block: "start" });
    $("fPlan").focus({ preventScroll: true });
  });

  // ---------- subscription builder: steppers, plan, delivery day, live total ----------
  function renderSteppers() {
    const ok = products.filter((p) => p.available !== false).sort((a, b) => a.sort - b.sort);
    $("steppers").innerHTML = ok.map((p) => {
      const n = qty[p.slug] || 0, nm = name(p);
      return `<li class="step" style="--c:${esc(p.colour)}">
        <span class="sw" aria-hidden="true"></span>
        <span class="st-name" id="sn-${esc(p.slug)}">${txt(p.name)}</span>
        <bdi class="st-price">${esc(fmt(p.price))}</bdi>
        <span class="st-ctl">
          <button type="button" class="st-b" data-d="-1" data-s="${esc(p.slug)}" aria-label="${esc(t("fewer", { name: nm }))}"${n ? "" : " disabled"}>−</button>
          <output class="st-q" aria-label="${esc(t("qtyOf", { name: nm }))}" aria-live="polite">${n}</output>
          <button type="button" class="st-b" data-d="1" data-s="${esc(p.slug)}" aria-label="${esc(t("more", { name: nm }))}"${n >= 12 ? " disabled" : ""}>+</button>
        </span>
      </li>`;
    }).join("");
  }
  $("steppers").addEventListener("click", (e) => {
    const b = e.target.closest(".st-b"); if (!b || b.disabled) return;
    const s = b.dataset.s, d = +b.dataset.d;
    qty[s] = Math.max(0, Math.min(12, (qty[s] || 0) + d));
    renderSteppers(); update();
    // keep focus on the same control after the re-render (or its partner if it became disabled)
    let nb = document.querySelector(`.st-b[data-s="${CSS.escape(s)}"][data-d="${d}"]`);
    if (nb && nb.disabled) nb = document.querySelector(`.st-b[data-s="${CSS.escape(s)}"][data-d="${-d}"]`);
    if (nb) nb.focus();
  });
  $("fPlan").innerHTML = `<option value="">${esc(t("planNone"))}</option>` + window.PLANS.map((pl) => `<option value="${pl.id}">${esc(t(pl.id === "day1" ? "planDay1" : "planDay3"))} (${esc(t("planBottles", { n: pl.bottles }))}, ${esc(fmt(pl.price))})</option>`).join("");
  $("fPlan").onchange = update;
  $("dayOpts").innerHTML = [["sun", "dSun"], ["tue", "dTue"], ["thu", "dThu"]].map(([v, k], i) =>
    `<label class="day-opt"><input type="radio" name="day" value="${v}"${i === 0 ? " checked" : ""} /><span>${esc(t(k))}</span></label>`).join("");
  $("fArea").innerHTML = `<option value="">${esc(t("areaPick"))}</option>` + [1, 2, 3, 4, 5].map((n) => `<option value="area${n}">${esc(t("area" + n))}</option>`).join("");

  // the arithmetic, in one place (the database trigger recomputes the same thing from its own prices)
  function totals() {
    let bottles = 0, weekly = 0;
    for (const [s, n] of Object.entries(qty)) { const p = bySlug(s); if (p && n > 0) { bottles += n; weekly += n * Number(p.price); } }
    const plan = window.PLANS.find((pl) => pl.id === $("fPlan").value) || null;
    return { bottles, weekly, plan, first: weekly + (plan ? plan.price : 0) };
  }
  function update() {
    const T = totals();
    $("totalV").textContent = fmt(T.first);
    $("totalSub").textContent = !T.bottles && !T.plan ? t("totalNone") : T.bottles ? t("totalSub", { sum: fmt(T.weekly), n: T.bottles }) : t("totalPlanOnly");
    if (T.bottles || T.plan) $("eItems").textContent = "";
  }
  window.RUBRA_TOTALS = totals; // read-only test hook

  renderRange(); renderCleanse(); renderSteppers(); update();
  get("products?select=*&available=eq.true&order=sort").then((rows) => {
    if (Array.isArray(rows) && rows.length) { products = rows; renderRange(); renderCleanse(); renderSteppers(); update(); }
  });

  // ---------- motion off: each chapter shows its still with the giant word (filled, static) and the cut-out on top ----------
  function sizeSeqWords() {
    if (html.dataset.motion !== "off") return;
    document.querySelectorAll(".film .word").forEach((w) => {
      const fig = w.parentElement, share = 0.88;
      w.style.fontSize = "100px";
      w.style.fontSize = ((fig.clientWidth * share) / Math.max(1, w.scrollWidth / 100)).toFixed(1) + "px";
    });
  }
  sizeSeqWords();
  window.addEventListener("resize", sizeSeqWords);
  document.addEventListener("motionchange", sizeSeqWords);
  if (document.fonts) document.fonts.ready.then(sizeSeqWords);

  // ---------- chapter dots: shown while the film is on screen; each jumps to its chapter; the one in view is current ----------
  const dots = $("dots"), holds = [...film.querySelectorAll(".hold")];
  dots.querySelector("ol").innerHTML = holds.map((h) => { const k = h.dataset.k; return `<li><button type="button" data-k="${k}" aria-label="${esc(t("stageN", { n: k, t: t("s" + k) }))}"></button></li>`; }).join("");
  const dotBtns = [...dots.querySelectorAll("button")];
  dots.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $("ch" + b.dataset.k).scrollIntoView({ behavior: html.dataset.motion === "off" ? "auto" : "smooth", block: "start" });
  });
  new IntersectionObserver((es) => es.forEach((e) => dots.classList.toggle("on", e.isIntersecting)), { rootMargin: "-45% 0px -45% 0px" }).observe(film);
  const dotIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    dotBtns.forEach((b) => (b.dataset.k === e.target.dataset.k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }), { rootMargin: "-40% 0px -40% 0px" });
  holds.forEach((h) => dotIO.observe(h));

  // ---------- order form → rubra.orders (anon insert only) ----------
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { if (input) input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const T = totals(), nameV = $("fName").value.trim(), email = $("fEmail").value.trim();
    const ok = [
      fieldErr(null, "eItems", T.bottles || T.plan ? "" : t("fNeedItems")),
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fArea"), "eArea", $("fArea").value ? "" : t("fNeedArea")),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { (form.querySelector('[aria-invalid="true"]') || $("steppers").querySelector(".st-b:not([disabled])")).focus(); return; }
    const items = Object.fromEntries(Object.entries(qty).filter(([, n]) => n > 0));
    const btn = $("fSend");
    btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/orders`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: nameV, email, area: $("fArea").value, day: form.day.value, items, plan: T.plan ? T.plan.id : null, bottles: T.bottles, total: T.first, consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); for (const k in qty) delete qty[k]; renderSteppers(); update();
      st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
