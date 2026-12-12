/* =====================================================================
   MOKSH STUDIO · storefront v3
   Layout, motion, cart, checkout (Razorpay + COD) and page controllers.
   Static site, no server needed. Content lives in data/settings.json and
   data/catalog.json, which the studio team edits in the admin panel (admin/).
   ===================================================================== */
(async () => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------------- Data: started in <head>, fetched here if that didn't run ---------------- */
  const loadData = () => Promise.all(["data/settings.json", "data/catalog.json"].map(u =>
    fetch(u, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); })));
  let C, ALL, CATS;
  try {
    let data;
    try { data = await (window.MOKSH_DATA || loadData()); } catch { data = await loadData(); }
    C = data[0]; ALL = Array.isArray(data[1].products) ? data[1].products : []; CATS = Array.isArray(data[1].categories) ? data[1].categories : [];
  } catch (err) {
    console.error("Moksh Studio: couldn't load the site content.", err);
    const h = document.documentElement; h.classList.remove("is-pre", "is-tx"); h.classList.add("no-motion");
    (document.querySelector("main") || document.body).innerHTML = `<div class="wrap empty-page"><span class="eyebrow">Connection problem</span><h1>We couldn't load the studio</h1><p class="muted">Please check your connection and refresh the page.</p><a class="btn" href="${esc(location.href)}">Refresh</a></div>`;
    return;
  }
  const P = ALL.filter(p => p.status !== "hidden");
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");
  const byId = id => ALL.find(p => p.id === id);
  const liveById = id => P.find(p => p.id === id);
  // Answers may hold links written as [text](page.html#part) or [text](https://…)
  const rich = s => esc(s).replace(/\[([^\]]+)\]\(((?:https?:\/\/|[\w-]+\.html)[^\s)]*)\)/g, (m, t, h) => `<a class="link" href="${h}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`);
  const priceHTML = p => p.price ? `${inr(p.price)}${p.mrp ? ` <s>${inr(p.mrp)}</s> <em>${Math.round((1 - p.price / p.mrp) * 100)}% off</em>` : ""}` : `<span class="por">Price on request</span>`;
  const catName = id => (CATS.find(c => c.id === id) || {}).name || "";
  const wa = text => `https://wa.me/${C.brand.whatsapp}?text=${encodeURIComponent(text)}`;
  const enquiry = p => `Hi Moksh Studio! I'm interested in the ${p.name}. Could you share the price and timeline?${p.ig ? " " + p.ig : ""}`;
  const IG = `https://www.instagram.com/${C.brand.instagram}/`;
  const root = document.documentElement, body = document.body, page = body.dataset.page;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const WORD = esc(C.brand.wordmark || "mōkṣh");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const pad2 = n => String(n).padStart(2, "0");
  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  const ss = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
  const ssSet = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* storage blocked */ } };
  const roll = t => `<span class="roll"><span data-t="${esc(t)}">${esc(t)}</span></span>`;

  /* ---------------- Photos, with line art until a photo exists ---------------- */
  const ART = {
    blouse: '<path d="M70 60 Q100 110 130 60"/><path d="M70 60 L45 74 L26 122 L52 132 L64 100"/><path d="M130 60 L155 74 L174 122 L148 132 L136 100"/><path d="M64 100 L60 176 Q100 190 140 176 L136 100"/><path d="M82 92 Q100 120 118 92" opacity=".5"/><path d="M64 164 Q100 178 136 164" stroke-dasharray="2 5" opacity=".6"/>',
    gown: '<path d="M84 40 Q100 62 116 40"/><path d="M84 40 L80 70 Q78 92 86 104 L50 220 Q100 236 150 220 L114 104 Q122 92 120 70 L116 40"/><path d="M86 104 Q100 110 114 104"/><path d="M68 170 Q100 180 132 170" opacity=".45"/><path d="M58 200 Q100 212 142 200" opacity=".35"/>',
    lehenga: '<path d="M78 34 Q100 52 122 34 L126 70 Q100 78 74 70 Z"/><path d="M76 92 L46 222 Q100 238 154 222 L124 92 Z"/><path d="M76 92 Q100 98 124 92"/><path d="M52 200 Q100 214 148 200" stroke-dasharray="3 4"/><path d="M90 96 L74 226 M110 96 L126 226 M100 98 L100 230" opacity=".35"/>',
    corset: '<path d="M64 60 Q82 48 100 64 Q118 48 136 60 L132 110 Q128 140 138 186 Q100 198 62 186 Q72 140 68 110 Z"/><path d="M84 66 L82 188 M100 64 L100 192 M116 66 L118 188" opacity=".5"/><path d="M70 120 Q100 128 130 120" opacity=".4"/>',
  };
  const tone = p => /^#[0-9a-f]{6}$/i.test(p.tone || "") ? p.tone : "#ece3d3";
  const isDark = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; };
  const shots = p => Math.max(1, p.images?.length || p.photos || 1);
  const imgSrc = (p, i) => p.images?.[i] || `images/products/${p.id}-${i + 1}.jpg`;
  function media(p, { i = 0, hover = false, eager = false } = {}) {
    return `<div class="media${isDark(tone(p)) ? " dark" : ""}" style="--tone:${tone(p)}">
      <svg class="art" viewBox="0 0 200 260" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ART[p.cat] || ART.blouse}</g></svg>
      <img src="${esc(imgSrc(p, i))}" alt="${esc(p.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="this.remove()">
      ${hover && shots(p) > 1 ? `<img class="alt" src="${esc(imgSrc(p, i + 1))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ""}
    </div>`;
  }

  /* ---------------- Icons ---------------- */
  const sv = (d, w = 1.5) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    bag: sv('<path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
    close: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
    ig: sv('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>'),
    wa: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>',
    pin: sv('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    check: sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2),
    arrow: sv('<path d="M4 12h16M14 6l6 6-6 6"/>'),
    scissors: sv('<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.6 20 17M8.2 16.4 20 7"/>', 1.3),
    tape: sv('<circle cx="10" cy="11" r="7"/><circle cx="10" cy="11" r="2"/><path d="M10 18h11v-3M14 18v-2M18 18v-2"/>', 1.3),
    layers: sv('<path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4M3 16l9 4 9-4"/>', 1.3),
    truck: sv('<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>', 1.3),
  };

  /* ---------------- Layout: header, menu, bag, footer ---------------- */
  let lenis = null, menuOpen = false, cartOpen = false, preActive = false;
  const lock = on => { root.classList.toggle("lock", on); if (lenis) on ? lenis.stop() : lenis.start(); };

  function layout() {
    const mainEl = $("main"); if (mainEl && !mainEl.id) mainEl.id = "main"; mainEl?.setAttribute("tabindex", "-1");
    const ann = String(C.announcement || "").split("·").map(s => s.trim()).filter(Boolean);
    const annSet = Array(3).fill(ann).flat().map(t => `<span>${esc(t)}</span>`).join("");
    const here = location.pathname.split("/").pop() + location.search;
    const nav = [["shop.html", "Shop"], ...CATS.slice(0, 2).map(c => [`shop.html?cat=${encodeURIComponent(c.id)}`, c.short || c.name]), ["custom.html", "Bespoke"]];
    const menuLinks = [["shop.html", "Shop all"], ...CATS.map(c => [`shop.html?cat=${encodeURIComponent(c.id)}`, c.name]), ["custom.html", "Bespoke orders"], ["index.html#visit", "Visit the studio"]];
    const hi = "Hi Moksh Studio!";
    body.insertAdjacentHTML("afterbegin", `
      <a class="skip" href="#${mainEl ? mainEl.id : "main"}">Skip to content</a>
      <div class="prog" id="prog" aria-hidden="true"></div>
      <header class="hdr" id="hdr">
        ${C.demoMode ? '<div class="demo-bar">Preview build · sample products &amp; prices</div>' : ""}
        ${ann.length ? `<div class="ann"><p class="sr">${esc(C.announcement)}</p><div class="ann-track" aria-hidden="true">${annSet}${annSet}</div></div>` : ""}
        <div class="hdr-bar"><div class="wrap hdr-in">
          <div class="hdr-l">
            <button class="menu-btn" id="openMenu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><i></i><i></i></button>
            <nav class="hdr-nav" aria-label="Primary">${nav.map(([h, t]) => `<a href="${esc(h)}"${h === here ? ' class="on" aria-current="page"' : ""}>${esc(t)}</a>`).join("")}</nav>
          </div>
          <a href="index.html" class="logo" aria-label="${esc(C.brand.name)} home"><span class="logo-word">${WORD}</span><span class="logo-sub">Studio · Bengaluru</span></a>
          <div class="hdr-act">
            <a href="index.html#visit" class="hdr-visit">Visit the studio</a>
            <a href="${IG}" target="_blank" rel="noopener" class="icon-btn hide-m" aria-label="Instagram">${I.ig}</a>
            <button class="icon-btn" id="openCart" type="button" aria-label="Open bag">${I.bag}<span class="cart-count" id="cartCount">0</span></button>
          </div>
        </div></div>
      </header>
      <div class="menu" id="menu" data-lenis-prevent role="dialog" aria-modal="true" aria-label="Menu">
        <div class="menu-top"><span class="logo-word">${WORD}</span><button class="icon-btn" type="button" data-close aria-label="Close menu">${I.close}</button></div>
        <nav class="menu-links">${menuLinks.map(([h, t], i) => `<a href="${h}" style="--i:${i}"><span>${esc(t)}</span></a>`).join("")}</nav>
        <div class="menu-foot"><a href="${wa(hi)}" target="_blank" rel="noopener">${I.wa} WhatsApp ${esc(C.brand.phoneDisplay)}</a><a href="${IG}" target="_blank" rel="noopener">${I.ig} @${esc(C.brand.instagram)}</a>${C.store.address ? `<span>${I.pin} ${esc(C.store.address)}</span>` : ""}</div>
      </div>
      <div class="scrim" id="scrim"></div>
      <aside class="drawer" id="cartDrawer" data-lenis-prevent aria-label="Shopping bag">
        <div class="drawer-head"><h3>Your bag</h3><button class="icon-btn" type="button" data-close aria-label="Close bag">${I.close}</button></div>
        <div class="ship-meter" id="shipMeter"></div>
        <div class="cart-lines" id="cartLines"></div>
        <div class="cart-foot" id="cartFoot"></div>
      </aside>
      <div class="toast" id="toast" role="status" aria-live="polite"></div>`);

    const mk = Object.entries(C.marketplaces || {}).filter(([, v]) => /^https:\/\//.test(v || ""));
    const cr = C.credit && C.credit.text ? (C.credit.url ? `<a class="credit" href="${esc(C.credit.url)}" target="_blank" rel="noopener">${esc(C.credit.text)}</a>` : `<span class="credit">${esc(C.credit.text)}</span>`) : "";
    body.insertAdjacentHTML("beforeend", `
      <footer class="ftr night">
        <div class="wrap">
          <div class="ftr-cta">
            <h2 data-split>Your ideas,<br><em>our craftsmanship.</em></h2>
            <div class="hero-cta"><a class="btn gold" href="custom.html" data-magnetic>${roll("Start a custom order")}</a><a class="btn ghost-l" href="${wa(hi + " I'd like to know more.")}" target="_blank" rel="noopener">${I.wa}${roll("WhatsApp us")}</a></div>
          </div>
          <div class="ftr-cols">
            <div class="ftr-brand"><span class="logo-word">${WORD}</span>
              <p>A studio of customisation orders on Commercial Street, Bengaluru. Blouses, sarees, lehengas and gowns, made to your measurements and shipped across India.</p>
              <div class="ftr-social"><a href="${IG}" target="_blank" rel="noopener" aria-label="Instagram">${I.ig}</a><a href="${wa(hi)}" target="_blank" rel="noopener" aria-label="WhatsApp">${I.wa}</a></div>
            </div>
            <div><h4>Shop</h4>${CATS.map(c => `<a href="shop.html?cat=${encodeURIComponent(c.id)}">${esc(c.name)}</a>`).join("")}<a href="custom.html">Bespoke orders</a></div>
            <div><h4>Help</h4><a href="policies.html#shipping">Shipping</a><a href="policies.html#returns">Returns &amp; exchanges</a><a href="policies.html#refunds">Cancellations &amp; refunds</a><a href="custom.html#measure">Measurements</a><a href="index.html#faq">FAQ</a></div>
            <div><h4>Studio</h4><a href="index.html#visit">Visit / location</a><a href="tel:+${esc(C.brand.whatsapp)}">${esc(C.brand.phoneDisplay)}</a>${C.brand.email ? `<a href="mailto:${esc(C.brand.email)}">${esc(C.brand.email)}</a>` : ""}<a href="${IG}" target="_blank" rel="noopener">Instagram</a><a href="policies.html#contact">Contact us</a></div>
          </div>
          ${mk.length ? `<div class="ftr-mkts"><span>Also shop us on</span>${mk.map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener">${k[0].toUpperCase() + k.slice(1)}</a>`).join("")}</div>` : ""}
        </div>
        <div class="ftr-word" aria-hidden="true">${WORD}</div>
        <div class="wrap ftr-bottom">
          <p>© ${new Date().getFullYear()} ${esc(C.brand.name)} · <a href="policies.html#terms">Terms</a> · <a href="policies.html#privacy">Privacy</a></p>
          ${cr}
        </div>
      </footer>
      <a class="wa-fab" href="${wa(hi + " I have a question.")}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${I.wa}</a>
      <div class="curtain" id="curtain" aria-hidden="true"><span class="logo-word">${WORD}</span></div>
      ${FINE && !RM ? '<div class="cur" id="cur" aria-hidden="true"><span></span></div>' : ""}
      <div class="grain" aria-hidden="true"></div>`);

    $("#openMenu").onclick = openMenu;
    $("#openCart").onclick = openCart;
    $("#scrim").onclick = closeAll;
    $$("[data-close]").forEach(b => (b.onclick = closeAll));
    addEventListener("keydown", e => e.key === "Escape" && closeAll());
    Cart.openDrawer = openCart;
    Cart.closeDrawer = closeAll;
    const ftr = $(".ftr");
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => body.classList.toggle("fab-off", e.isIntersecting), { rootMargin: "0px 0px -120px 0px" }).observe(ftr);
  }
  function openMenu() { closeAll(); menuOpen = true; $("#menu").classList.add("open"); $("#openMenu").setAttribute("aria-expanded", "true"); lock(true); setTimeout(() => $("#menu [data-close]").focus(), 350); }
  function openCart() { closeAll(); cartOpen = true; $("#cartDrawer").classList.add("open"); $("#scrim").classList.add("on"); lock(true); setTimeout(() => $("#cartDrawer [data-close]").focus(), 350); }
  function closeAll() {
    if (!menuOpen && !cartOpen) return;
    const back = menuOpen ? $("#openMenu") : $("#openCart");
    $("#menu").classList.remove("open"); $("#cartDrawer").classList.remove("open"); $("#scrim").classList.remove("on");
    $("#openMenu").setAttribute("aria-expanded", "false");
    menuOpen = cartOpen = false; lock(false);
    back?.focus({ preventScroll: true });
  }

  function toast(msg) {
    const t = $("#toast"); t.innerHTML = msg; t.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2800);
  }

  /* ---------------- Page transitions, preloader, anchors ---------------- */
  const normPath = p => p.replace(/index\.html$/, "");
  function go(href) {
    if (RM) { location.href = href; return; }
    ssSet("moksh_tx", "1"); root.classList.add("leaving");
    setTimeout(() => { location.href = href; }, 650);
  }
  function smoothTo(target, center = false) {
    const el = typeof target === "number" ? null : target;
    if (lenis) return lenis.scrollTo(el || target, { offset: el ? (center ? -(innerHeight - el.offsetHeight) / 2 : -(parseFloat(getComputedStyle(root).scrollPaddingTop) || 0)) : 0, duration: 1.4 });
    if (el) el.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: center ? "center" : "start" });
    else scrollTo({ top: target, behavior: RM ? "auto" : "smooth" });
  }
  function links() {
    document.addEventListener("click", e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest("a[href]");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
      if (normPath(url.pathname) === normPath(location.pathname) && url.search === location.search) {
        const el = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (!el) return;
        e.preventDefault(); closeAll(); smoothTo(el); history.replaceState(null, "", url.hash);
        return;
      }
      e.preventDefault(); go(url.href);
    });
    addEventListener("pageshow", e => { if (e.persisted) { root.classList.remove("leaving"); ssSet("moksh_tx", null); } });
  }
  const loaded = () => root.classList.add("loaded");
  function entrance() {
    const tx = ss("moksh_tx"); ssSet("moksh_tx", null);
    if (root.classList.contains("is-pre") && !RM) return preloader();
    root.classList.remove("is-pre");
    const cur = $("#curtain");
    if (tx && !RM) {
      cur.classList.add("arrive"); root.classList.remove("is-tx");
      requestAnimationFrame(() => requestAnimationFrame(() => {
        cur.classList.add("go"); setTimeout(loaded, 250);
        setTimeout(() => cur.classList.remove("arrive", "go"), 1000);
      }));
    } else { root.classList.remove("is-tx"); requestAnimationFrame(loaded); }
  }
  function preloader() {
    ssSet("moksh_seen", "1"); preActive = true;
    body.insertAdjacentHTML("beforeend", `<div class="pre" id="pre" aria-hidden="true"><div class="pre-word">${[...WORD].map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</div><div class="pre-meta">Bespoke studio · Bengaluru</div><div class="pre-line"><i></i></div></div>`);
    root.classList.remove("is-pre", "is-tx"); lock(true);
    const pre = $("#pre"), t0 = performance.now(); let fin = false;
    const finish = () => {
      if (fin) return; fin = true;
      setTimeout(() => {
        pre.classList.add("done"); preActive = false; lock(false);
        setTimeout(loaded, 250); setTimeout(() => pre.remove(), 1300);
      }, Math.max(0, 1800 - (performance.now() - t0)));
    };
    document.readyState === "complete" ? finish() : addEventListener("load", finish, { once: true });
    setTimeout(finish, 3000);
  }

  /* ---------------- Cart ---------------- */
  const Cart = {
    key: "moksh_cart_v1",
    items: (() => { try { return JSON.parse(localStorage.getItem("moksh_cart_v1") || "[]"); } catch { return []; } })().filter(i => liveById(i.id)?.price),
    save() { try { localStorage.setItem(this.key, JSON.stringify(this.items)); } catch { /* storage blocked */ } this.render(); },
    unit(i) { const p = byId(i.id); return p.price + (i.custom && !p.madeToOrder ? C.shipping.customFitFee : 0); },
    add(id, size, custom, qty = 1) {
      const key = `${id}|${size}|${custom ? 1 : 0}`;
      const ex = this.items.find(i => i.key === key);
      ex ? (ex.qty += qty) : this.items.push({ key, id, size, custom, qty });
      this.save();
    },
    setQty(key, q) { const i = this.items.find(x => x.key === key); if (!i) return; i.qty = Math.max(0, q); this.items = this.items.filter(x => x.qty > 0); this.save(); },
    clear() { this.items = []; this.save(); },
    count() { return this.items.reduce((a, i) => a + i.qty, 0); },
    subtotal() { return this.items.reduce((a, i) => a + this.unit(i) * i.qty, 0); },
    hasCustom() { return this.items.some(i => i.custom || byId(i.id).madeToOrder); },
    shipping(sub = this.subtotal()) { return sub === 0 || sub >= C.shipping.freeAbove ? 0 : C.shipping.flatFee; },
    codEligible() {
      const cod = C.payments.cod, total = this.subtotal() + this.shipping();
      if (!cod.enabled) return { ok: false, why: "Cash on Delivery is not available right now." };
      if (total > cod.maxOrderValue) return { ok: false, why: `COD is available on orders up to ${inr(cod.maxOrderValue)}.` };
      if (!cod.allowForCustomFit && this.hasCustom()) return { ok: false, why: "Made-to-measure pieces need online payment, as they are stitched just for you." };
      return { ok: true };
    },
    render() {
      const n = this.count(), cc = $("#cartCount");
      if (cc) {
        if (this._n !== undefined && n > this._n) { cc.classList.remove("bump"); void cc.offsetWidth; cc.classList.add("bump"); }
        cc.textContent = n; cc.classList.toggle("show", n > 0); this._n = n;
      }
      const lines = $("#cartLines"); if (!lines) return;
      const sub = this.subtotal(), left = C.shipping.freeAbove - sub;
      const rzp = !!C.payments.razorpayKeyId, cod = C.payments.cod.enabled;
      $("#shipMeter").innerHTML = n ? `<p>${left > 0 ? `You're <b>${inr(left)}</b> away from free shipping` : "You've unlocked <b>free shipping</b>"}</p><div class="bar"><i style="width:${Math.min(100, (sub / C.shipping.freeAbove) * 100)}%"></i></div>` : "";
      lines.innerHTML = n ? this.items.map(i => { const p = byId(i.id); return `
        <div class="line">
          <a href="product.html?id=${encodeURIComponent(p.id)}" class="line-media">${media(p)}</a>
          <div class="line-info">
            <a href="product.html?id=${encodeURIComponent(p.id)}" class="line-name">${esc(p.name)}</a>
            <span class="line-meta">${i.custom ? "Made to measure" : "Size " + esc(i.size)}</span>
            <div class="qty"><button type="button" data-q="${esc(i.key)}" data-d="-1" aria-label="Decrease">−</button><span>${i.qty}</span><button type="button" data-q="${esc(i.key)}" data-d="1" aria-label="Increase">+</button></div>
          </div>
          <div class="line-right"><span>${inr(this.unit(i) * i.qty)}</span><button type="button" class="link" data-rm="${esc(i.key)}">Remove</button></div>
        </div>`; }).join("") : `<div class="empty"><p>Your bag is empty.</p><a href="shop.html" class="btn">${roll("Explore the collection")}</a></div>`;
      $("#cartFoot").innerHTML = n ? `
        <div class="row"><span>Subtotal</span><b>${inr(sub)}</b></div>
        <p class="muted sm">Shipping &amp; COD charges calculated at checkout.</p>
        <a href="checkout.html" class="btn block">${roll("Checkout")}</a>
        <p class="pay-note">${rzp ? `Pay securely with UPI, cards or netbanking${cod ? ", or choose Cash on Delivery" : ""}.` : cod ? "Pay with Cash on Delivery, or order on WhatsApp." : "We'll confirm your order on WhatsApp."}</p>` : "";
      $$("[data-q]", lines).forEach(b => (b.onclick = () => { const i = this.items.find(x => x.key === b.dataset.q); this.setQty(i.key, i.qty + +b.dataset.d); }));
      $$("[data-rm]", lines).forEach(b => (b.onclick = () => this.setQty(b.dataset.rm, 0)));
      document.dispatchEvent(new Event("cart:change"));
    },
  };

  /* ---------------- Product card ---------------- */
  function card(p, d = 0) {
    const url = `product.html?id=${encodeURIComponent(p.id)}`;
    return `<article class="card rv" style="--d:${d}">
      <div class="card-top">
        <a href="${url}" class="card-media" data-cursor="View">${media(p, { hover: true })}${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ""}</a>
        ${p.price ? `<a class="quick" href="${url}">Choose size</a>` : `<a class="quick" href="${wa(enquiry(p))}" target="_blank" rel="noopener">${I.wa} Enquire</a>`}
      </div>
      <div class="card-body">
        <div class="card-meta"><span class="card-cat">${esc(catName(p.cat))}</span><span class="price">${priceHTML(p)}</span></div>
        <a href="${url}" class="card-name">${esc(p.name)}</a>
      </div>
    </article>`;
  }

  /* ---------------- Reveals: word-split headings, fade-ups, image wipes ---------------- */
  function split(el) {
    let n = 0;
    const walk = node => [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (!t.trim()) { frag.append(" "); return; }
          const w = document.createElement("span"), wi = document.createElement("span");
          w.className = "w"; wi.className = "wi"; wi.style.setProperty("--wi", n++); wi.textContent = t;
          w.append(wi); frag.append(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== "BR") walk(ch);
    });
    walk(el);
  }
  const io = "IntersectionObserver" in window && !RM ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;
  function observe(scope = document) {
    $$("[data-split]:not([data-ready])", scope).forEach(el => { el.dataset.ready = ""; if (!RM) split(el); });
    $$(".rv:not(.in), [data-split]:not(.in), .reveal-img:not(.in)", scope).forEach(el => (io ? io.observe(el) : el.classList.add("in")));
  }

  /* ---------------- Motion engine: one rAF loop for every scroll effect ---------------- */
  const scenes = [], measures = [];
  let vh = innerHeight, vw = root.clientWidth, mx = -999, my = -999, dirty = true;
  const measureAll = () => { vh = innerHeight; vw = root.clientWidth; measures.forEach(f => f()); dirty = true; };
  function startMotion() {
    if (window.Lenis && FINE && !RM) {
      try { lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true }); if (preActive || menuOpen || cartOpen) lenis.stop(); } catch { lenis = null; }
    }
    if (FINE) addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; }, { passive: true });
    addEventListener("resize", debounce(measureAll, 120));
    addEventListener("load", measureAll);
    document.fonts?.ready.then(measureAll);
    if ("ResizeObserver" in window) new ResizeObserver(debounce(measureAll, 120)).observe(body);
    measureAll();
    let lastY = scrollY, lastT = performance.now();
    const loop = t => {
      lenis?.raf(t);
      const y = scrollY, dy = y - lastY, dt = Math.min(50, Math.max(0, t - lastT)), changed = dirty || dy !== 0;
      for (const s of scenes) s(y, dy, dt, changed);
      lastY = y; lastT = t; dirty = false;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  function headerScene() {
    const hdr = $("#hdr"), prog = $("#prog"), darkTop = body.hasAttribute("data-dark-top");
    let maxY = 1, darkEnd = 0, hidden = false;
    measures.push(() => { maxY = Math.max(1, root.scrollHeight - vh); const s = darkTop && $("main > section"); darkEnd = s ? s.offsetHeight - hdr.offsetHeight * 0.75 : 0; });
    scenes.push((y, dy, dt, ch) => {
      if (!ch) return;
      prog.style.transform = `scaleX(${clamp(y / maxY).toFixed(4)})`;
      const over = y < darkEnd;
      hdr.classList.toggle("over", over);
      hdr.classList.toggle("solid", !over && y > 8);
      if (menuOpen || cartOpen) return;
      if (!hidden && y > 360 && dy > 2) { hidden = true; hdr.classList.add("hide"); body.classList.add("hdr-hidden"); }
      else if (hidden && (dy < -2 || y < 160)) { hidden = false; hdr.classList.remove("hide"); body.classList.remove("hdr-hidden"); }
    });
  }
  function parallax() {
    if (RM) return;
    const items = $$(".par").map(el => ({ el, img: $("img", el), c: 0, h: 0 })).filter(o => o.img);
    if (!items.length) return;
    measures.push(() => items.forEach(o => { const r = o.el.getBoundingClientRect(); o.c = r.top + scrollY + r.height / 2; o.h = r.height; }));
    scenes.push((y, dy, dt, ch) => {
      if (!ch) return;
      const mid = y + vh / 2;
      items.forEach(o => { const d = o.c - mid; if (Math.abs(d) > vh + o.h) return; o.img.style.transform = `translate3d(0,${clamp(d * -0.08, -o.h * 0.09, o.h * 0.09).toFixed(1)}px,0)`; });
    });
  }
  function magnetic(scope = document) {
    if (!FINE || RM) return;
    $$("[data-magnetic]:not([data-mag])", scope).forEach(el => {
      el.dataset.mag = "";
      el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1)}px)`; });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }
  function cursor() {
    const cur = $("#cur"); if (!cur) return;
    const lab = $("span", cur); let cx = 0, cy = 0, on = false;
    document.addEventListener("pointerover", e => {
      const t = e.target.closest("[data-cursor]");
      if (t) { if (!on) { cx = mx; cy = my; } lab.textContent = t.dataset.cursor; cur.classList.add("on"); on = true; }
      else if (on) { cur.classList.remove("on"); on = false; }
    });
    document.addEventListener("pointerleave", () => { cur.classList.remove("on"); on = false; });
    scenes.push(() => { cx += (mx - cx) * 0.2; cy += (my - cy) * 0.2; cur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`; });
  }

  /* ================= PAGES ================= */
  const pages = {};

  /* ---------- Home ---------- */
  pages.home = () => {
    // Hero: three tilted, endlessly scrolling columns of real pieces
    const cols = [[0, 4, 6, 1], [3, 2, 5, 4], [5, 1, 3, 6]];
    $("#heroCols").innerHTML = P.length ? cols.map(c => `<div class="hero-col"><div class="hero-col-track">${[...c, ...c].map(i => `<figure><img src="${esc(imgSrc(P[i % P.length], 0))}" alt="" decoding="async" onerror="this.remove()"></figure>`).join("")}</div></div>`).join("") : "";
    const hero = $(".hero"), heroIn = $(".hero-in");
    if (!RM) {
      scenes.push((y, dy, dt, ch) => { if (!ch || y > vh * 1.3) return; heroIn.style.transform = `translate3d(0,${(y * 0.28).toFixed(1)}px,0)`; heroIn.style.opacity = clamp(1 - y / (vh * 0.8)).toFixed(3); });
      if (FINE) hero.addEventListener("pointermove", e => { hero.style.setProperty("--mx", ((e.clientX / vw - 0.5) * 2).toFixed(3)); hero.style.setProperty("--my", ((e.clientY / vh - 0.5) * 2).toFixed(3)); });
    }

    // Marquee band that speeds up and flips with scroll velocity
    const band = $("#band");
    if (band && !RM) {
      const track = $(".bm-track", band); let x = 0, w = 0, dir = -1;
      measures.push(() => { w = $(".bm-set", track).offsetWidth; });
      scenes.push((y, dy, dt) => {
        if (!w) return;
        const v = lenis ? lenis.velocity : dy;
        if (v > 0.5) dir = -1; else if (v < -0.5) dir = 1;
        x += dir * (40 + Math.min(Math.abs(v), 50) * 16) * dt / 1000;
        if (x <= -w) x += w; else if (x > 0) x -= w;
        track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      });
    }

    // Made at Moksh: one piece from each category, in the order the team sets in the admin
    const look = [];
    CATS.forEach(c => { const p = P.find(x => x.cat === c.id); if (p) look.push(p); });
    P.forEach(p => { if (look.length < 3 && !look.includes(p)) look.push(p); });
    if (look.length) $("#lookGrid").innerHTML = look.slice(0, 3).map(p => `<a class="look-item" href="product.html?id=${encodeURIComponent(p.id)}" data-cursor="View">
        <div class="look-media reveal-img"><img src="${esc(imgSrc(p, 0))}" alt="${esc(p.name)}" loading="lazy" decoding="async"></div>
        <div class="look-cap"><span class="card-cat">${esc(catName(p.cat))}</span><h3>${esc(p.name)}</h3><span class="look-more">View the piece ${I.arrow}</span></div>
      </a>`).join("");
    else $("#look").hidden = true;

    // Collections: typographic list with an image that follows the cursor
    const count = id => P.filter(p => p.cat === id).length;
    const rows = [...CATS.map(c => ({ href: `shop.html?cat=${encodeURIComponent(c.id)}`, name: c.name, meta: c.blurb, count: `${count(c.id)} piece${count(c.id) === 1 ? "" : "s"}`, img: c.image || `images/categories/${c.id}.jpg` })),
      { href: "custom.html", name: "Bespoke", meta: "Your design, made from any reference photo", count: "Made for you", img: "images/poster-custom.jpg" }];
    const rn = ["i.", "ii.", "iii.", "iv.", "v.", "vi.", "vii."];
    const list = $("#catList");
    list.innerHTML = rows.map((r, i) => `<li class="rv" style="--d:${i}"><a class="cat-row" href="${r.href}" data-i="${i}">
      <span class="cr-idx">${rn[i] || ""}</span><span class="cr-name">${esc(r.name)}</span><span class="cr-meta">${esc(r.meta)}</span><span class="cr-count">${esc(r.count)}</span><span class="cr-arrow">${I.arrow}</span><span class="cr-thumb"><img src="${esc(r.img)}" alt="" loading="lazy"></span></a></li>`).join("");
    if (FINE && !RM) {
      body.insertAdjacentHTML("beforeend", `<div class="cat-float" id="catFloat" aria-hidden="true">${rows.map((r, i) => `<img src="${esc(r.img)}" alt="" data-i="${i}">`).join("")}</div>`);
      const fl = $("#catFloat"), imgs = $$("img", fl); let fx = 0, fy = 0, fw = 0, fh = 0, act = false;
      measures.push(() => { fw = fl.offsetWidth; fh = fl.offsetHeight; });
      list.addEventListener("pointerover", e => {
        const r = e.target.closest(".cat-row"); if (!r) return;
        imgs.forEach(im => im.classList.toggle("on", im.dataset.i === r.dataset.i));
        if (!act) { fx = mx; fy = my; } act = true; fl.classList.add("on");
      });
      list.addEventListener("pointerleave", () => { act = false; fl.classList.remove("on"); });
      scenes.push(() => {
        if (!act) return;
        const nx = fx + (mx - fx) * 0.14, ny = fy + (my - fy) * 0.14, rot = clamp((nx - fx) * 0.6, -12, 12);
        fx = nx; fy = ny;
        fl.style.transform = `translate3d(${(fx - fw / 2).toFixed(1)}px,${(fy - fh / 2).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg)`;
      });
    }

    // The collection: pinned horizontal scroll on desktop, swipe on touch
    const hs = $("#collection"), track = $("#hsTrack");
    const feat = [...P.filter(p => p.tag === "Bestseller"), ...P.filter(p => p.tag !== "Bestseller")];
    track.insertAdjacentHTML("beforeend", feat.map((p, i) => `<a class="hs-card" href="product.html?id=${encodeURIComponent(p.id)}" data-cursor="View">
        <div class="hs-media">${media(p)}</div>
        <div class="hs-cap"><div class="card-meta"><span class="card-cat">${pad2(i + 1)} · ${esc(catName(p.cat))}</span><span class="price">${priceHTML(p)}</span></div><h3>${esc(p.name)}</h3></div>
      </a>`).join("") + `<div class="hs-end"><a href="shop.html">View all<br><em>pieces</em></a></div>`);
    const total = feat.length, cnt = $("#hsCount"), bar = $("#hsBar");
    let on = false, top = 0, travel = 0, lastIdx = -1;
    measures.push(() => {
      const want = !RM && vw > 900;
      if (want !== on) { on = want; hs.classList.toggle("hs-on", on); if (!on) { hs.style.height = ""; track.style.transform = ""; } }
      if (!on) return;
      const last = track.lastElementChild;
      travel = Math.max(0, last.offsetLeft + last.offsetWidth - vw);
      hs.style.height = `${Math.round(travel + vh)}px`;
      top = hs.getBoundingClientRect().top + scrollY;
    });
    scenes.push((y, dy, dt, ch) => {
      if (!on || !ch) return;
      const p = travel ? clamp((y - top) / travel) : 0;
      track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px,0,0)`;
      bar.style.transform = `scaleX(${p.toFixed(4)})`;
      const idx = Math.min(total, Math.floor(p * total) + 1);
      if (idx !== lastIdx) { cnt.innerHTML = `<b>${pad2(idx)}</b> / ${pad2(total)}`; lastIdx = idx; }
    });

    $("#bookFit").href = wa("Hi Moksh Studio! I'd like to book a fitting at the studio.");

    // Promise strip
    $("#promise").innerHTML = [
      [I.scissors, "Custom design", "Blouses, sarees, lehengas, gowns & more"],
      [I.tape, "Personalised fit", "Cut to your measurements"],
      [I.layers, "Fabric selection", "Fabrics, colours & finishes to choose from"],
      [I.truck, "Pan-India shipping", C.shipping.freeAbove ? `Free above ${inr(C.shipping.freeAbove)}` : "Shipped across India"],
    ].map(([ic, b, t]) => `<div class="pr">${ic}<div><b>${b}</b><span>${t}</span></div></div>`).join("");

    // Instagram marquee (posts are { url, image }; plain links are the older format)
    const posts = (C.instagramPosts || []).map((x, i) => typeof x === "string" ? { url: x, image: `images/instagram/${i + 1}.jpg` } : x).filter(x => x && x.image);
    const tile = (x, i, dup) => `<a href="${esc(x.url || IG)}" target="_blank" rel="noopener" class="ig-tile" data-cursor="Open"${dup ? ' aria-hidden="true" tabindex="-1"' : ""}><img src="${esc(x.image)}" alt="${dup ? "" : `Instagram post ${i + 1} from ${esc(C.brand.name)}`}" loading="lazy" decoding="async"><span>${I.ig}</span></a>`;
    $("#igRow").innerHTML = posts.map((x, i) => tile(x, i)).join("") + posts.map((x, i) => tile(x, i, true)).join("");
    if (!posts.length) $("#instagram").hidden = true;
    const h = $("#igHandle"); h.href = IG; h.textContent = "@" + C.brand.instagram;

    // FAQ, edited in the admin panel (the questions in index.html are the fallback)
    if (Array.isArray(C.faq)) {
      const faq = C.faq.filter(f => f && f.q && f.a);
      if (faq.length) $("#faqList").innerHTML = faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${rich(f.a)}</p></details>`).join("");
      else $("#faq").hidden = true;
    }
    $("#faqWa").href = wa("Hi Moksh Studio! I have a question.");

    // Visit the studio
    const s = C.store, q = s.mapQuery || s.address || "";
    $("#visitRows").innerHTML = `
      <div class="v-row"><dt>Studio</dt><dd>${esc(s.address || s.area)}</dd></div>
      ${s.hours ? `<div class="v-row"><dt>Hours</dt><dd>${esc(s.hours)}</dd></div>` : ""}
      <div class="v-row"><dt>Call</dt><dd><a href="tel:+${esc(C.brand.whatsapp)}">${esc(C.brand.phoneDisplay)}</a></dd></div>
      <div class="v-row"><dt>WhatsApp</dt><dd><a href="${wa("Hi Moksh Studio! I'd like to visit the studio.")}" target="_blank" rel="noopener">Message the studio</a></dd></div>
      <div class="v-row"><dt>Instagram</dt><dd><a href="${IG}" target="_blank" rel="noopener">@${esc(C.brand.instagram)}</a></dd></div>`;
    $("#visitCta").innerHTML = `<a class="btn gold" data-magnetic href="${wa("Hi Moksh Studio! I'd like to book a fitting / measurement at the studio.")}" target="_blank" rel="noopener">${roll("Book a fitting")}</a>${q ? `<a class="btn ghost-l" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}" target="_blank" rel="noopener">${roll("Get directions")}</a>` : ""}`;
    $("#visitMap").innerHTML = q
      ? `<iframe title="${esc(C.brand.name)} on Google Maps" src="https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe><div class="map-tag"><b>${esc(C.brand.name)}</b>${esc(s.address || s.area)}</div>`
      : `<div class="map-ph"><div>${I.pin}<h3>Bengaluru</h3><p>Message us on WhatsApp for the studio location.</p></div></div>`;

    const mk = Object.entries(C.marketplaces || {}).filter(([, v]) => /^https:\/\//.test(v || ""));
    if (mk.length) { $("#mkts").hidden = false; $("#mktLinks").innerHTML = mk.map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener">${k[0].toUpperCase() + k.slice(1)}</a>`).join(""); }
  };

  /* ---------- Shop ---------- */
  pages.shop = () => {
    const want = new URLSearchParams(location.search).get("cat");
    let cat = CATS.some(c => c.id === want) ? want : "all", sort = "featured";
    const tabs = $("#filterTabs"), grid = $("#shopGrid"), sel = $("#sortSel");
    const n = id => (id === "all" ? P.length : P.filter(p => p.cat === id).length);
    tabs.innerHTML = [["all", "All"], ...CATS.map(c => [c.id, c.short || c.name])].map(([id, t]) => `<button class="tab" type="button" data-cat="${id}">${esc(t)}<sup>${n(id)}</sup></button>`).join("");
    if (!P.some(p => p.price)) $$('option[value="low"], option[value="high"]', sel).forEach(o => o.remove());
    const italLast = s => { const m = esc(s).match(/^(.*?)(\S+)$/); return m ? `${m[1]}<em>${m[2]}</em>` : esc(s); };
    function draw(first) {
      let list = cat === "all" ? [...P] : P.filter(p => p.cat === cat);
      if (sort === "low") list.sort((a, b) => (a.price || Infinity) - (b.price || Infinity));
      if (sort === "high") list.sort((a, b) => (b.price || 0) - (a.price || 0));
      if (sort === "new") list.sort((a, b) => (b.tag === "New") - (a.tag === "New"));
      const c = CATS.find(x => x.id === cat), path = cat === "all" ? "shop.html" : `shop.html?cat=${cat}`;
      $("#shopTitle").innerHTML = `${c ? italLast(c.name) : "Shop <em>all</em>"}<sup>${pad2(list.length)}</sup>`;
      $("#shopBlurb").textContent = c ? `${c.blurb}. Every piece can be made to your measurements.` : "Every piece is cut, stitched and finished in our Bengaluru studio, and can be made to your measurements.";
      $("#shopCount").textContent = `${list.length} piece${list.length === 1 ? "" : "s"}`;
      $$(".tab", tabs).forEach(b => { const on = b.dataset.cat === cat; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      $$(".hdr-nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === path));
      grid.innerHTML = list.map((p, i) => card(p, i % 3)).join("") || `<p class="muted">No pieces here yet.</p>`;
      observe(grid);
      document.title = `${c ? c.name : "Shop"} | ${C.brand.name}`;
      if (!first) measureAll();
    }
    tabs.onclick = e => { const b = e.target.closest(".tab"); if (!b || b.dataset.cat === cat) return; cat = b.dataset.cat; history.replaceState(null, "", cat === "all" ? "shop.html" : `shop.html?cat=${cat}`); draw(); };
    sel.onchange = e => { sort = e.target.value; draw(); };
    draw(true);
  };

  /* ---------- Product ---------- */
  pages.product = () => {
    const q = new URLSearchParams(location.search), qid = q.get("id");
    // ?preview=1 (from the admin panel) also opens a hidden listing
    const p = q.has("preview") ? byId(qid) : liveById(qid);
    const root_ = $("#pdp");
    if (!p) { root_.innerHTML = `<div class="wrap empty-page"><span class="eyebrow">Not found</span><h1>We couldn't find that piece</h1><p class="muted">It may have moved. Have a look at the full collection.</p><a class="btn" href="shop.html">${roll("Back to the collection")}</a></div>`; return; }
    document.title = `${p.name} | ${C.brand.name}`;
    const shipTxt = p.madeToOrder || !p.price ? C.shipping.customDispatch : C.shipping.readyDispatch;
    const nShots = shots(p);
    root_.innerHTML = `
      ${p.status === "hidden" ? `<div class="wrap"><p class="preview-note">Preview of a hidden listing. It isn't shown in the shop until it's set to Live in the admin panel.</p></div>` : ""}
      <div class="wrap crumbs"><a href="index.html">Home</a> / <a href="shop.html?cat=${encodeURIComponent(p.cat)}">${esc(catName(p.cat))}</a> / <span>${esc(p.name)}</span></div>
      <div class="wrap pdp">
        <div class="gal rv">
          <div class="gal-main" id="galMain">${media(p, { eager: true })}</div>
          <div class="gal-thumbs" id="galThumbs">${nShots > 1 ? Array.from({ length: nShots }, (_, i) => `<button type="button" class="thumb ${i ? "" : "on"}" data-i="${i}" aria-label="Photo ${i + 1}">${media(p, { i })}</button>`).join("") : ""}</div>
        </div>
        <div class="buy rv" style="--d:1">
          <span class="eyebrow">${esc(p.tag || catName(p.cat))}</span>
          <h1>${esc(p.name)}</h1>
          <div class="price lg">${priceHTML(p)}</div>
          <p class="muted sm">${p.price ? "Inclusive of all taxes" : "Made to your size and colour. Message us for the price and timeline."}</p>
          <p class="desc">${esc(p.desc)}</p>

          ${!p.price ? `<div class="enq" id="mainCta">
            <a class="btn wa block" href="${wa(enquiry(p))}" target="_blank" rel="noopener">${I.wa}${roll("Enquire on WhatsApp")}</a>
            <a class="btn ghost block" href="custom.html">${roll("Customise this design")}</a>
            ${/^https:\/\//.test(p.ig || "") ? `<a class="wa-link ink" href="${esc(p.ig)}" target="_blank" rel="noopener">${I.ig} See it on Instagram</a>` : ""}
          </div>` : p.madeToOrder ? `<div class="mto-note">This piece is made to order. Add it to your bag and we'll WhatsApp you to take measurements for each outfit.</div>` : `
          <div class="opt">
            <div class="opt-head"><span>Size</span><a href="custom.html#measure">Size guide</a></div>
            <div class="sizes" id="sizes">${(p.sizes || []).map(s => `<button type="button" class="size" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
          </div>
          ${p.customFit ? `<label class="mtm"><input type="checkbox" id="mtm"><span><b>Made to measure</b> +${inr(C.shipping.customFitFee)}<br><small>Stitched to your measurements. We'll collect them on WhatsApp after you order.</small></span></label>` : ""}`}

          ${p.price ? `<div class="buy-row" id="mainCta">
            <div class="qty big"><button type="button" id="qMinus" aria-label="Decrease">−</button><span id="qVal">1</span><button type="button" id="qPlus" aria-label="Increase">+</button></div>
            <button type="button" class="btn" id="addBag">${roll("Add to bag")}</button>
          </div>
          <button type="button" class="btn ghost block" id="buyNow">${roll("Buy it now")}</button>
          <a class="wa-link" href="${wa(`Hi Moksh Studio! I'm interested in "${p.name}" (${inr(p.price)}). ${location.href}`)}" target="_blank" rel="noopener">${I.wa} Ask about this piece on WhatsApp</a>` : ""}

          <ul class="perks">
            <li>${I.check} ${esc(shipTxt)}</li>
            <li>${I.check} ${p.price && C.payments.cod.enabled ? "Cash on Delivery on ready sizes" : "Made to measure in our Commercial Street studio"}</li>
            <li>${I.check} ${C.shipping.freeAbove ? `Free shipping above ${inr(C.shipping.freeAbove)}` : "Free shipping across India"}</li>
          </ul>

          <div class="acc">
            ${(p.details || []).length ? `<details open><summary>Details</summary><ul>${p.details.map(d => `<li>${esc(d)}</li>`).join("")}</ul></details>` : ""}
            <details><summary>Fabric &amp; care</summary><p>${p.fabric ? esc(p.fabric) + ". " : ""}Dry clean only. Store folded in a muslin cloth, away from direct sunlight.</p></details>
            <details><summary>Shipping &amp; returns</summary><p>${esc(C.shipping.readyDispatch)} for ready sizes. ${esc(C.shipping.customDispatch)} for made-to-measure. Ready-size pieces can be exchanged within 7 days of delivery, unworn and with tags. Made-to-measure pieces are not returnable. <a class="link" href="policies.html#returns">Full policy</a></p></details>
          </div>
        </div>
      </div>
      <section class="wrap related">
        <div class="sec-top"><h2 class="h-l" data-split>You may <em>also like</em></h2><a class="link-u" href="shop.html">View all ${I.arrow}</a></div>
        <div class="pgrid four" id="related"></div>
      </section>`;

    let size = p.madeToOrder ? "Made to measure" : null, qty = 1;
    const mtm = $("#mtm");
    $$(".size").forEach(b => (b.onclick = () => { $$(".size").forEach(x => x.classList.remove("on")); b.classList.add("on"); size = b.dataset.s; if (mtm) mtm.checked = false; $("#sizes").classList.remove("err"); }));
    if (mtm) mtm.onchange = () => { if (mtm.checked) { $$(".size").forEach(x => x.classList.remove("on")); size = null; $("#sizes").classList.remove("err"); } };
    const add = () => {
      const custom = p.madeToOrder || (mtm && mtm.checked);
      if (!custom && !size) { $("#sizes").classList.add("err"); toast("Please choose a size"); return false; }
      Cart.add(p.id, custom ? "Made to measure" : size, !!custom, qty);
      return true;
    };
    if (p.price) {
      $("#qMinus").onclick = () => { qty = Math.max(1, qty - 1); $("#qVal").textContent = qty; };
      $("#qPlus").onclick = () => { qty = Math.min(10, qty + 1); $("#qVal").textContent = qty; };
      $("#addBag").onclick = () => { if (add()) Cart.openDrawer(); };
      $("#buyNow").onclick = () => { if (add()) go("checkout.html"); };
    }

    // Gallery: hover zoom that follows the cursor, thumbnails when there are more photos
    const gm = $("#galMain");
    if (FINE) {
      gm.addEventListener("pointerenter", () => gm.classList.add("zoom"));
      gm.addEventListener("pointerleave", () => gm.classList.remove("zoom"));
      gm.addEventListener("pointermove", e => { const r = gm.getBoundingClientRect(), img = $("img:not(.alt)", gm); if (img) img.style.transformOrigin = `${((e.clientX - r.left) / r.width * 100).toFixed(1)}% ${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`; });
    }
    $$(".thumb").forEach(t => (t.onclick = () => { $$(".thumb").forEach(x => x.classList.remove("on")); t.classList.add("on"); gm.innerHTML = media(p, { i: +t.dataset.i, eager: true }); }));

    // Mobile: sticky buy bar while the main button is off screen
    body.insertAdjacentHTML("beforeend", `<div class="pdp-bar" id="pdpBar"><span>${esc(p.name)}</span>${p.price ? `<button type="button" class="btn gold" id="barAdd">Add to bag</button>` : `<a class="btn wa" href="${wa(enquiry(p))}" target="_blank" rel="noopener">${I.wa} Enquire</a>`}</div>`);
    const bar = $("#pdpBar"), cta = $("#mainCta");
    if (cta && "IntersectionObserver" in window) new IntersectionObserver(([e]) => bar.classList.toggle("show", !e.isIntersecting)).observe(cta);
    const barAdd = $("#barAdd");
    if (barAdd) barAdd.onclick = () => { if (add()) Cart.openDrawer(); else smoothTo($("#sizes"), true); };

    const rel = [...P.filter(x => x.cat === p.cat && x.id !== p.id), ...P.filter(x => x.cat !== p.cat)].slice(0, 4);
    $("#related").innerHTML = rel.map((x, i) => card(x, i)).join("");
  };

  /* ---------- Custom order builder ---------- */
  pages.custom = () => {
    const form = $("#builder"), BLOUSEY = ["Saree Blouse", "Bridal Blouse", "Corset / Bodice", "Blouse + Lehenga Set", "Mother-Daughter Set"];
    const notes = $("#bNotes"), budget = $("#bBudget"), out = $("#bBudgetOut");
    const fmtB = () => inr(budget.value) + (budget.value === budget.max ? "+" : "");
    function choices() {
      const d = {};
      $$(".chips", form).forEach(g => { if (g.closest(".is-hidden")) return; const a = $$(".chip.on", g).map(c => c.textContent.trim()); if (a.length) d[g.dataset.label] = a.join(", "); });
      return d;
    }
    function brief() {
      const d = choices();
      return ["Hi Moksh Studio! I'd like a custom piece made:", "", ...Object.entries(d).map(([k, v]) => `• ${k}: ${v}`), `• Budget: ${fmtB()}`, $("#bDate").value ? `• Needed by: ${$("#bDate").value}` : "", notes.value.trim() ? `• Notes: ${notes.value.trim()}` : "", "", "I'll share reference photos here."].filter(l => l !== "").join("\n").replace(":\n•", ":\n\n•");
    }
    function sync() {
      const g = $('[data-label="Piece"] .chip.on').textContent.trim();
      $$(".blousey", form).forEach(f => f.classList.toggle("is-hidden", !BLOUSEY.includes(g)));
      $$(".gowny", form).forEach(f => f.classList.toggle("is-hidden", !/Gown/.test(g)));
      out.textContent = fmtB();
      const d = choices();
      $("#sumTitle").textContent = g;
      $("#sumList").innerHTML = Object.entries(d).filter(([k]) => k !== "Piece").map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("") + `<dt>Budget</dt><dd>${fmtB()}</dd>` + ($("#bDate").value ? `<dt>Needed by</dt><dd>${esc($("#bDate").value)}</dd>` : "");
      $("#sendBrief").href = wa(brief());
    }
    form.addEventListener("click", e => {
      const c = e.target.closest(".chip"); if (!c) return;
      const g = c.parentElement;
      if (g.classList.contains("multi")) { c.classList.toggle("on"); if (!$(".chip.on", g)) c.classList.add("on"); }
      else { $$(".chip", g).forEach(x => x.classList.remove("on")); c.classList.add("on"); }
      sync();
    });
    [budget, notes, $("#bDate")].forEach(el => el.addEventListener("input", sync));
    $("#copyBrief").onclick = async () => { try { await navigator.clipboard.writeText(brief()); toast("Brief copied. Paste it into an Instagram DM."); } catch { toast("Couldn't copy. Please use WhatsApp."); } };
    $("#igDm").href = `https://ig.me/m/${C.brand.instagram}`;
    const pre = new URLSearchParams(location.search).get("piece");
    if (pre) { const c = $$('[data-label="Piece"] .chip').find(x => x.textContent.trim() === pre); if (c) c.click(); }
    sync();
  };

  /* ---------- Checkout ---------- */
  pages.checkout = () => {
    const form = $("#coForm"), sum = $("#coSummary"), rzpReady = !!C.payments.razorpayKeyId;
    if (!Cart.count()) { $("#coWrap").innerHTML = `<div class="empty-page"><span class="eyebrow">Checkout</span><h1>Your bag is empty</h1><p class="muted">Add a piece or two, then come back here to check out.</p><a href="shop.html" class="btn">${roll("Explore the collection")}</a></div>`; return; }

    let saved = {}; try { saved = JSON.parse(localStorage.getItem("moksh_customer") || "{}"); } catch { /* ignore */ }
    Object.entries(saved).forEach(([k, v]) => { const el = form.elements[k]; if (el) el.value = v; });

    function method() { return (form.elements.pay && form.elements.pay.value) || ""; }
    function totals() {
      const sub = Cart.subtotal(), ship = Cart.shipping(sub), cod = method() === "cod" ? C.payments.cod.fee : 0;
      return { sub, ship, cod, total: sub + ship + cod };
    }
    function drawPay() {
      const cod = Cart.codEligible();
      $("#payOpts").innerHTML = `
        <label class="pay-opt ${rzpReady ? "" : "disabled"}">
          <input type="radio" name="pay" value="online" ${rzpReady ? "checked" : "disabled"}>
          <div><b>Pay online</b><span>UPI · Cards · Netbanking · Wallets</span>${rzpReady ? "" : "<em>Coming soon</em>"}</div>
          <span class="secure">Secured by Razorpay</span>
        </label>
        <label class="pay-opt ${cod.ok ? "" : "disabled"}">
          <input type="radio" name="pay" value="cod" ${cod.ok ? (rzpReady ? "" : "checked") : "disabled"}>
          <div><b>Cash on Delivery</b><span>${cod.ok ? (C.payments.cod.fee ? `${inr(C.payments.cod.fee)} COD charge · Pay when it arrives` : "Pay when it arrives") : esc(cod.why)}</span></div>
        </label>
        ${!rzpReady && !cod.ok ? `<p class="pay-warn">Online payment isn't live yet. Please <a href="${wa("Hi! I'd like to place an order: " + Cart.items.map(i => byId(i.id).name + " (" + i.size + ") x" + i.qty).join(", "))}" target="_blank" rel="noopener">order on WhatsApp</a> and we'll send you a UPI payment link.</p>` : ""}`;
      $$("input[name=pay]", form).forEach(r => (r.onchange = drawSummary));
    }
    function drawSummary() {
      const t = totals();
      sum.innerHTML = `
        <h3>Order summary</h3>
        <div class="sum-lines">${Cart.items.map(i => { const p = byId(i.id); return `
          <div class="sum-line"><div class="sum-media">${media(p)}<b>${i.qty}</b></div><div><span>${esc(p.name)}</span><small>${i.custom ? "Made to measure" : "Size " + esc(i.size)}</small></div><span>${inr(Cart.unit(i) * i.qty)}</span></div>`; }).join("")}</div>
        <div class="row"><span>Subtotal</span><span>${inr(t.sub)}</span></div>
        <div class="row"><span>Shipping</span><span>${t.ship ? inr(t.ship) : "Free"}</span></div>
        ${t.cod ? `<div class="row"><span>COD charge</span><span>${inr(t.cod)}</span></div>` : ""}
        <div class="row total"><span>Total</span><span>${inr(t.total)}</span></div>
        ${Cart.hasCustom() ? `<p class="note">Your bag has made-to-measure pieces. After you order, we'll WhatsApp you to take measurements. ${esc(C.shipping.customDispatch)}.</p>` : ""}`;
      $("#placeBtn").textContent = method() === "cod" ? `Place COD order · ${inr(t.total)}` : `Pay ${inr(t.total)}`;
      $("#placeBtn").disabled = !method();
    }
    drawPay(); drawSummary();
    document.addEventListener("cart:change", () => { if (!Cart.count()) return location.reload(); drawPay(); drawSummary(); });

    form.elements.pincode.addEventListener("input", e => (e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6)));

    form.onsubmit = async e => {
      e.preventDefault();
      let ok = true;
      const ph = form.elements.phone, digits = ph.value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
      ph.setCustomValidity(/^[6-9]\d{9}$/.test(digits) ? "" : "Enter a valid 10-digit mobile number");
      $$("[required]", form).forEach(el => { const v = el.checkValidity(); el.closest(".f")?.classList.toggle("err", !v); if (!v) ok = false; });
      if (!ok) { toast("Please fill in the highlighted fields"); const bad = $(".f.err", form); if (bad) smoothTo(bad, true); return; }
      const f = Object.fromEntries(new FormData(form)); f.phone = "+91 " + digits;
      try { localStorage.setItem("moksh_customer", JSON.stringify({ name: f.name, phone: f.phone, email: f.email, address1: f.address1, address2: f.address2, city: f.city, state: f.state, pincode: f.pincode })); } catch { /* ignore */ }
      const t = totals(), d = new Date();
      const order = {
        id: `${C.orders.prefix}-${d.toISOString().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        date: d.toISOString(),
        items: Cart.items.map(i => ({ id: i.id, name: byId(i.id).name, size: i.size, custom: i.custom, qty: i.qty, price: Cart.unit(i) })),
        ...t, payment: f.pay === "cod" ? "COD" : "Online",
        status: f.pay === "cod" ? "COD - awaiting WhatsApp confirmation" : "Payment pending",
        customer: { name: f.name, phone: f.phone, email: f.email, address: [f.address1, f.address2, f.city, f.state, f.pincode].filter(Boolean).join(", ") },
        notes: f.notes || "",
      };
      const btn = $("#placeBtn"); btn.disabled = true; btn.textContent = "Processing…";
      if (order.payment === "Online") {
        try {
          const r = await payRazorpay(order);
          order.paymentId = r.razorpay_payment_id; order.status = "Paid";
        } catch (err) {
          btn.disabled = false; drawSummary();
          toast(err && err.description ? esc(err.description) : "Payment was not completed. You can try again or choose COD.");
          return;
        }
      }
      try { const orders = JSON.parse(localStorage.getItem("moksh_orders") || "[]"); orders.push(order); localStorage.setItem("moksh_orders", JSON.stringify(orders)); } catch { /* ignore */ }
      if (C.orders.webhookUrl) fetch(C.orders.webhookUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(order) }).catch(() => {});
      Cart.clear();
      confirmation(order);
    };

    function confirmation(o) {
      const msg = [
        `New order ${o.id}`, "",
        ...o.items.map(i => `• ${i.name} (${i.custom ? "Made to measure" : "Size " + i.size}) × ${i.qty} = ${inr(i.price * i.qty)}`), "",
        `Subtotal: ${inr(o.sub)}`, `Shipping: ${o.ship ? inr(o.ship) : "Free"}`, o.cod ? `COD charge: ${inr(o.cod)}` : "", `Total: ${inr(o.total)}`,
        `Payment: ${o.payment === "COD" ? "Cash on Delivery" : "Paid online (" + o.paymentId + ")"}`, "",
        `Name: ${o.customer.name}`, `Phone: ${o.customer.phone}`, `Address: ${o.customer.address}`, o.notes ? `Notes: ${o.notes}` : "",
      ].filter(l => l !== "").join("\n").replace(/\n(?=Subtotal|Name)/g, "\n\n");
      const cod = o.payment === "COD";
      $("#coWrap").innerHTML = `
        <div class="confirm">
          <div class="tick">${I.check}</div>
          <span class="eyebrow">Order ${esc(o.id)}</span>
          <h1>${cod ? "One last step" : "Thank you, " + esc(o.customer.name.split(" ")[0]) + "!"}</h1>
          <p class="lead">${cod
            ? "Send your order to us on WhatsApp to confirm it. We confirm COD orders personally before we dispatch."
            : `Your payment of <b>${inr(o.total)}</b> was successful. Send us your order on WhatsApp so we can get started${o.items.some(i => i.custom) ? " and take your measurements" : ""}.`}</p>
          <a class="btn wa" href="${wa(msg)}" target="_blank" rel="noopener">${I.wa} ${cod ? "Confirm order on WhatsApp" : "Send order details on WhatsApp"}</a>
          <div class="confirm-box">
            ${o.items.map(i => `<div class="row"><span>${esc(i.name)} · ${i.custom ? "Made to measure" : esc(i.size)} × ${i.qty}</span><span>${inr(i.price * i.qty)}</span></div>`).join("")}
            <div class="row total"><span>Total ${cod ? "(pay on delivery)" : "(paid)"}</span><span>${inr(o.total)}</span></div>
            <p class="muted sm">Delivering to ${esc(o.customer.address)}</p>
          </div>
          <a href="shop.html" class="link">Continue shopping →</a>
        </div>`;
      smoothTo(0);
    }
  };

  function payRazorpay(order) {
    return new Promise((resolve, reject) => {
      const open = () => {
        const rzp = new window.Razorpay({
          key: C.payments.razorpayKeyId,
          amount: Math.round(order.total * 100), currency: "INR",
          name: C.brand.name, description: `Order ${order.id}`,
          prefill: { name: order.customer.name, email: order.customer.email, contact: order.customer.phone },
          notes: { order_ref: order.id, address: order.customer.address.slice(0, 250) },
          theme: { color: "#5b1a2b" },
          handler: resolve,
          modal: { ondismiss: () => reject({ description: "Payment cancelled." }) },
        });
        rzp.on("payment.failed", r => reject(r.error));
        rzp.open();
      };
      if (window.Razorpay) return open();
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = open;
      s.onerror = () => reject({ description: "Couldn't load the payment window. Check your connection." });
      document.head.appendChild(s);
    });
  }

  /* ---------------- Boot ---------------- */
  // Amounts written into page copy (policies) follow the settings
  const amounts = { freeAbove: C.shipping.freeAbove, flatFee: C.shipping.flatFee, customFitFee: C.shipping.customFitFee, codFee: C.payments.cod.fee, codMax: C.payments.cod.maxOrderValue };
  $$("[data-cfg]").forEach(el => { const v = amounts[el.dataset.cfg]; if (typeof v === "number") el.textContent = inr(v); });
  layout();
  Cart.render();
  entrance();
  pages[page]?.();
  observe();
  headerScene();
  parallax();
  magnetic();
  cursor();
  links();
  startMotion();
  window.MOKSH = { Cart, toast, go };
})();
