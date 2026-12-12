/* Moksh Studio · Studio admin
   Edits the shop's data/settings.json and data/catalog.json and its photos. The team signs in
   with a GitHub access key; every change is published as one commit to the website's repository,
   and GitHub Pages puts it live about a minute later. No server, no database. */
(() => {
  "use strict";

  // The admin never runs inside someone else's page
  if (window.top !== window.self) { document.body.textContent = "Open the studio admin in its own tab."; return; }

  /* ================= Helpers ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const json = o => JSON.stringify(o, null, 2) + "\n";
  const inr = n => "₹" + Number(n || 0).toLocaleString("en-IN");
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const stamp = () => Date.now().toString(36);
  const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const slugify = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  const num = v => { const s = String(v ?? "").replace(/[,\s₹]/g, ""); return s === "" ? null : /^\d+$/.test(s) ? Number(s) : NaN; };
  const getAt = (o, path) => path.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
  const setAt = (o, path, v) => { const ks = path.split("."); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null || typeof a[k] !== "object") a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };
  const ago = iso => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (!isFinite(s)) return "";
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };
  class Cancel extends Error {}
  class HttpError extends Error { constructor(status, body, msg) { super(msg || (body && body.message) || `HTTP ${status}`); this.status = status; this.body = body || {}; } }

  /* ================= Settings ================= */
  const BRANCH = "main";
  const FALLBACK_REPO = "unmadesolutions-cell/moksh-studio";
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const apiParam = new URLSearchParams(location.search).get("api");
  // While testing on this computer, a local stand-in for the GitHub API can be used (?api=/path)
  const API = LOCAL && apiParam && /^\/[\w-]+$/.test(apiParam) ? apiParam : "https://api.github.com";
  const SITE = new URL("../", location.href).href;
  const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
  const TAGS = ["New", "Bestseller", "Bridal", "Party", "Festive", "Limited"];
  const K = { key: "moksh_admin_key", name: "moksh_admin_name", repo: "moksh_admin_repo", view: "moksh_admin_view" };
  const WORD = "ṃōkṣḥ";

  function guessRepo() {
    const host = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
    const first = location.pathname.split("/").filter(Boolean)[0];
    return host && first && first !== "admin" ? `${host[1]}/${first}` : FALLBACK_REPO;
  }
  const keyStore = {
    get() { try { return sessionStorage.getItem(K.key) || localStorage.getItem(K.key) || ""; } catch { return ""; } },
    set(v, keep) { try { (keep ? localStorage : sessionStorage).setItem(K.key, v); (keep ? sessionStorage : localStorage).removeItem(K.key); } catch { /* storage blocked */ } },
    clear() { try { sessionStorage.removeItem(K.key); localStorage.removeItem(K.key); } catch { /* storage blocked */ } },
  };
  const pref = {
    get(k) { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage blocked */ } },
  };

  /* ================= Icons ================= */
  const ic = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.4" fill="currentColor" stroke="none"/>`;
  const I = {
    listings: ic('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    categories: ic('<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>'),
    website: ic('<path d="M3 10.5 12 4l9 6.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>'),
    activity: ic('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    edit: ic('<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>'),
    eye: ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: ic('<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.6 8.5 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
    copy: ic('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    trash: ic('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    more: ic(dot(5, 12) + dot(12, 12) + dot(19, 12)),
    grip: ic(dot(9, 6) + dot(15, 6) + dot(9, 12) + dot(15, 12) + dot(9, 18) + dot(15, 18)),
    up: ic('<path d="m6 15 6-6 6 6"/>'),
    down: ic('<path d="m6 9 6 6 6-6"/>'),
    left: ic('<path d="m15 6-6 6 6 6"/>'),
    grid: ic('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    rows: ic('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.6"/>'),
    image: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
    upload: ic('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>'),
    external: ic('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>'),
    back: ic('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
    check: ic('<path d="m5 12 5 5 9-10"/>', ' stroke-width="2.4"'),
    x: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    alert: ic('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>'),
    info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    out: ic('<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>'),
    undo: ic('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
    arrange: ic('<path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3"/>'),
    chev: ic('<path d="m6 9 6 6 6-6"/>'),
    code: ic('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>'),
    key: ic('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>'),
  };

  /* ================= GitHub ================= */
  const gh = {
    key: "", repo: "",
    async call(method, path, body, accept) {
      let res;
      try {
        res = await fetch(API + path, {
          method, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
          headers: { Authorization: `Bearer ${this.key}`, Accept: accept || "application/vnd.github+json", ...(body ? { "Content-Type": "application/json" } : {}) },
          body: body ? JSON.stringify(body) : undefined,
        });
      } catch { throw new HttpError(0, {}, "Couldn't reach GitHub. Check the internet connection and try again."); }
      if (!res.ok) { let b = {}; try { b = await res.json(); } catch { /* not JSON */ } throw new HttpError(res.status, b); }
      return res;
    },
    async get(path) { return (await this.call("GET", path)).json(); },
    async post(path, body) { return (await this.call("POST", path, body)).json(); },
    async patch(path, body) { return (await this.call("PATCH", path, body)).json(); },
    raw(path) { return this.call("GET", path, null, "application/vnd.github.raw+json"); },
    r(p = "") { return `/repos/${this.repo}${p}`; },
  };
  const filePath = p => p.split("/").map(encodeURIComponent).join("/");

  function explain(e) {
    if (e instanceof Cancel) return "";
    if (!(e instanceof HttpError)) return (e && e.message) || "Something went wrong.";
    const m = String((e.body && e.body.message) || "");
    if (e.status === 0) return e.message;
    if (e.status === 401) return "Your access key wasn't accepted. It may have expired or been deleted. Sign out and sign in with a new key.";
    if (e.status === 403 && /rate limit/i.test(m)) return "GitHub is limiting requests for a moment. Wait a minute and try again.";
    if (e.status === 403) return "This access key can't make changes to the website. Create one with Contents set to Read and write for this repository.";
    if (e.status === 404) return "The website's repository or files couldn't be found with this access key.";
    if (e.status === 409 || e.status === 422) return "Someone else published at the same moment. Please try again.";
    if (e.status >= 500) return "GitHub is having trouble right now. Try again in a minute.";
    return m || `GitHub returned an error (${e.status}).`;
  }

  /* ================= State & publishing ================= */
  const S = {
    user: null, who: "",
    head: "",                     // the commit the data below came from
    settings: null, catalog: null,
    remote: { settings: "", catalog: "" },  // exact text in the repository at `head`
    lastPublish: 0,
    dirty: null,                  // set by a view: () => true while it has unpublished edits
    imgCache: new Map(),          // photo path -> blob URL, for photos not deployed yet
  };
  const byId = id => S.catalog.products.find(p => p.id === id);
  const catName = id => (S.catalog.categories.find(c => c.id === id) || {}).name || "No category";
  const priceText = p => p.price ? inr(p.price) : "Price on request";
  const trailer = () => (S.who ? `Edited by ${S.who} in Moksh admin` : "Edited in Moksh admin");
  // Commits carry the account's private GitHub address, never its real email: the repository is public
  async function author() {
    if (!S.user || !S.user.login) S.user = await gh.get("/user");
    const u = S.user, name = String(S.who || u.name || u.login).replace(/[<>\r\n]/g, "").trim();
    return { name: name || u.login, email: `${u.id ? u.id + "+" : ""}${u.login}@users.noreply.github.com` };
  }
  const isAdminCommit = msg => /\bin Moksh admin\s*$/m.test(msg || "");

  async function headSha() { return (await gh.get(gh.r(`/git/ref/heads/${BRANCH}`))).object.sha; }
  async function readAt(sha) {
    const [st, ct] = await Promise.all(["data/settings.json", "data/catalog.json"].map(p => gh.raw(gh.r(`/contents/${p}?ref=${sha}`)).then(r => r.text())));
    let settings, catalog;
    try { settings = JSON.parse(st); catalog = JSON.parse(ct); }
    catch { throw new Error("The website's data files couldn't be read. Ask your web team to check data/settings.json and data/catalog.json."); }
    if (!catalog || typeof catalog !== "object") catalog = {};
    if (!Array.isArray(catalog.categories)) catalog.categories = [];
    if (!Array.isArray(catalog.products)) catalog.products = [];
    return { settings: settings || {}, catalog, text: { settings: st, catalog: ct } };
  }
  async function loadAll() {
    const head = await headSha();
    const d = await readAt(head);
    Object.assign(S, { head, settings: d.settings, catalog: d.catalog, remote: d.text });
  }

  // Publish one change as one commit. `op(draft, moved)` edits `draft` ({ settings, catalog }, a copy
  // of the latest published data) and may return { blobs: [{ path, sha }], remove: [path] }.
  // If someone else published in the meantime, `op` runs again on their newer data, so neither
  // change is lost; `moved` tells it that happened.
  async function publish(message, op) {
    status("busy", "Publishing…");
    try {
      for (let attempt = 1; ; attempt++) {
        let head = await headSha();
        if (head !== S.head && Date.now() - S.lastPublish < 15000) { await sleep(1500); head = await headSha(); }
        const moved = head !== S.head;
        const fresh = moved ? await readAt(head) : { settings: clone(S.settings), catalog: clone(S.catalog), text: S.remote };
        const draft = { settings: fresh.settings, catalog: fresh.catalog };
        const res = (await op(draft, moved)) || {};
        const st = json(draft.settings), ct = json(draft.catalog);
        const tree = [];
        if (st !== fresh.text.settings) tree.push({ path: "data/settings.json", mode: "100644", type: "blob", content: st });
        if (ct !== fresh.text.catalog) tree.push({ path: "data/catalog.json", mode: "100644", type: "blob", content: ct });
        for (const b of res.blobs || []) tree.push({ path: b.path, mode: "100644", type: "blob", sha: b.sha });
        const base = await gh.get(gh.r(`/git/commits/${head}`));
        const gone = res.remove && res.remove.length ? await removable(res.remove, draft, head, base.tree.sha) : [];
        for (const p of gone) tree.push({ path: p, mode: "100644", type: "blob", sha: null });
        if (!tree.length) { Object.assign(S, { head, settings: draft.settings, catalog: draft.catalog, remote: fresh.text }); status("idle"); return { changed: false }; }
        const t = await gh.post(gh.r("/git/trees"), { base_tree: base.tree.sha, tree });
        const c = await gh.post(gh.r("/git/commits"), { message: `${message}\n\n${trailer()}`, tree: t.sha, parents: [head], author: await author() });
        try { await gh.patch(gh.r(`/git/refs/heads/${BRANCH}`), { sha: c.sha, force: false }); }
        catch (e) { if ((e.status === 422 || e.status === 409) && attempt < 4) { await sleep(600 * attempt); continue; } throw e; }
        Object.assign(S, { head: c.sha, settings: draft.settings, catalog: draft.catalog, remote: { settings: st, catalog: ct }, lastPublish: Date.now() });
        watchDeploy(c.sha);
        return { changed: true, sha: c.sha };
      }
    } catch (e) {
      status(e instanceof Cancel ? "idle" : "fail", "Not published");
      throw e;
    }
  }

  // A photo is deleted from the repository only when nothing on the website still uses it
  async function removable(paths, draft, head, treeSha) {
    const used = new Set();
    draft.catalog.products.forEach(p => (p.images || []).forEach(i => used.add(i)));
    draft.catalog.categories.forEach(c => c.image && used.add(c.image));
    (draft.settings.instagramPosts || []).forEach(x => x && x.image && used.add(x.image));
    let cand = [...new Set(paths)].filter(p => p && !used.has(p) && /^images\/(products|categories|instagram)\/[^/]+$/.test(p));
    if (!cand.length) return [];
    const tree = await gh.get(gh.r(`/git/trees/${treeSha}?recursive=1`));
    const files = (tree.tree || []).filter(x => x.type === "blob").map(x => x.path);
    const have = new Set(files);
    cand = cand.filter(p => have.has(p));
    if (!cand.length) return [];
    // Pages and scripts can point at a photo directly (custom.html does); those photos stay
    const code = files.filter(p => /^[^/]+\.html$/.test(p) || (/^assets\/.+\.(js|css)$/.test(p) && !p.startsWith("assets/vendor/")));
    const texts = await Promise.all(code.map(p => gh.raw(gh.r(`/contents/${filePath(p)}?ref=${head}`)).then(r => r.text()).catch(() => null)));
    if (texts.includes(null)) return [];
    const all = texts.join("\n");
    return cand.filter(p => !all.includes(p));
  }

  async function uploadBlob(blob) {
    const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = () => rej(new Error("Couldn't read the photo.")); fr.readAsDataURL(blob); });
    return (await gh.post(gh.r("/git/blobs"), { content: b64, encoding: "base64" })).sha;
  }

  let deployTimer = 0;
  function watchDeploy(sha) {
    clearTimeout(deployTimer);
    status("busy", "Going live…");
    const started = Date.now();
    const done = (kind, text, ms) => { status(kind, text); deployTimer = setTimeout(() => status("idle"), ms); };
    const tick = async () => {
      let b = null;
      try { b = await gh.get(gh.r("/pages/builds/latest")); } catch { return done("live", "Live in about a minute", 60000); }
      if (b && b.commit === sha && b.status === "built") return done("live", "Live on the website", 15000);
      if (b && b.commit === sha && b.status === "errored") { status("fail", "Website update failed"); toast("GitHub couldn't build the website. Ask your web team to check the Pages build.", "err"); return; }
      if (Date.now() - started > 180000) return done("live", "Should be live now", 30000);
      deployTimer = setTimeout(tick, 5000);
    };
    deployTimer = setTimeout(tick, 4000);
  }

  /* ================= Photos ================= */
  // Photos already on the website load from it; ones published in the last minute aren't
  // deployed yet, so those are fetched through the GitHub API instead.
  const imgURL = path => S.imgCache.get(path) || SITE + path.split("/").map(encodeURIComponent).join("/");
  const imgTag = (path, alt = "") => `<img src="${esc(imgURL(path))}" data-path="${esc(path)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  document.addEventListener("error", async e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.path || img.dataset.fb || !gh.key) return;
    img.dataset.fb = "1";
    const path = img.dataset.path;
    try {
      let url = S.imgCache.get(path);
      if (!url) { const r = await gh.raw(gh.r(`/contents/${filePath(path)}?ref=${S.head}`)); url = URL.createObjectURL(await r.blob()); S.imgCache.set(path, url); }
      img.src = url;
    } catch { img.replaceWith(Object.assign(document.createElement("span"), { className: "noimg", innerHTML: `${I.image}Photo missing` })); }
  }, true);

  async function processImage(file, max = 1600) {
    let src;
    try { src = await createImageBitmap(file); }
    catch {
      src = await new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("decode")); im.src = u; });
    }
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
    if (!w0 || !h0) throw new Error("decode");
    const k = Math.min(1, max / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d");
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h);
    cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
    cx.drawImage(src, 0, 0, w, h);
    if (src.close) src.close();
    const blob = await new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.85));
    return { blob, url: URL.createObjectURL(blob), tone: toneOf(cv) };
  }
  // The average colour of a photo: the shop shows it while the photo loads
  function toneOf(src) {
    try {
      const c = document.createElement("canvas"); c.width = 12; c.height = 16;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(src, 0, 0, 12, 16);
      const d = x.getImageData(0, 0, 12, 16).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4;
      return "#" + [r, g, b].map(v => Math.round(v / n).toString(16).padStart(2, "0")).join("");
    } catch { return ""; }
  }
  const isImageFile = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i.test(f.name);

  /* ================= UI pieces ================= */
  function status(kind, text = "") {
    const el = $("#status"); if (!el) return;
    if (kind === "idle") clearTimeout(deployTimer);
    el.className = `status ${kind}`;
    el.innerHTML = `<span class="dot"></span>${esc(kind === "idle" ? "All changes published" : text)}`;
  }
  function toast(msg, kind = "ok", ms = 4200) {
    const box = $("#toasts"); if (!box || !msg) return;
    // The same message again replaces the old one, and only the latest three stay on screen
    $$(".toast", box).forEach(x => { if (x.dataset.msg === msg) x.remove(); });
    const shown = $$(".toast:not(.out)", box);
    shown.slice(0, Math.max(0, shown.length - 2)).forEach(x => x.remove());
    const t = document.createElement("div");
    t.dataset.msg = msg;
    t.className = `toast ${kind}`;
    t.innerHTML = `${kind === "err" ? I.alert : kind === "info" ? I.info : I.check}<div>${esc(msg)}</div>`;
    box.append(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 320); }, kind === "err" ? Math.max(ms, 8000) : ms);
  }
  function ask({ title, body = "", ok = "OK", cancel = "Cancel", danger = false }) {
    return new Promise(resolve => {
      const d = document.createElement("dialog");
      d.className = "dlg";
      d.innerHTML = `<form novalidate><h2>${esc(title)}</h2>${body ? `<p class="d-body">${esc(body)}</p>` : ""}
        <div class="d-acts">${cancel ? `<button type="button" class="btn ghost" data-v="no">${esc(cancel)}</button>` : ""}<button type="submit" class="btn${danger ? " danger" : ""}">${esc(ok)}</button></div></form>`;
      let val = false;
      d.querySelector("form").addEventListener("submit", e => { e.preventDefault(); val = true; d.close(); });
      d.addEventListener("click", e => { if (e.target.closest("[data-v=no]")) d.close(); });
      d.addEventListener("close", () => { d.remove(); resolve(val); });
      document.body.append(d);
      d.showModal();
      // For anything destructive, Enter shouldn't confirm by accident
      ($(danger && cancel ? "[data-v=no]" : "button[type=submit]", d)).focus();
    });
  }
  // Enter in a one-line field shouldn't publish the whole form
  const noEnterSubmit = form => form.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches("input:not([type=checkbox]):not([type=file]):not([type=search])") && !e.target.dataset.enter) e.preventDefault();
  });
  let popEl = null;
  function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
  function popover(anchor, items) {
    const host = anchor.parentElement;
    if (popEl && popEl.parentElement === host) { closePop(); return; }
    closePop();
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const p = document.createElement("div");
    p.className = "pop"; p.setAttribute("role", "menu");
    p.innerHTML = items.map((it, i) => it === "-" ? "<hr>" : it.head ? `<div class="who">${it.head}</div>`
      : it.href ? `<a role="menuitem" href="${esc(it.href)}" target="_blank" rel="noopener">${it.icon || ""}${esc(it.label)}</a>`
      : `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? "danger" : ""}">${it.icon || ""}${esc(it.label)}</button>`).join("");
    host.append(p);
    popEl = p;
    const r = p.getBoundingClientRect();
    if (r.bottom > innerHeight - 8 && r.height < anchor.getBoundingClientRect().top) { p.style.top = "auto"; p.style.bottom = "calc(100% + 6px)"; }
    p.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; e.stopPropagation(); closePop(); items[+b.dataset.i].act(); });
    const f = $("button, a", p); if (f) f.focus();
  }
  document.addEventListener("click", e => { if (popEl && !popEl.contains(e.target) && !e.target.closest("[data-pop]")) closePop(); });
  addEventListener("keydown", e => { if (e.key === "Escape") closePop(); });

  // Drag to reorder: works with a mouse, a finger or a pen. Items move as you drag;
  // onDone gets the new order of their data-key values.
  function sortable(box, sel, onDone) {
    box.addEventListener("pointerdown", e => {
      const h = e.target.closest("[data-drag]");
      if (!h || !box.contains(h) || e.button > 0) return;
      const item = h.closest(sel); if (!item) return;
      e.preventDefault();
      try { h.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
      const before = $$(sel, box).map(x => x.dataset.key);
      item.classList.add("dragging");
      const move = ev => {
        let best = null, bd = Infinity;
        for (const x of $$(sel, box)) {
          if (x === item) continue;
          const r = x.getBoundingClientRect();
          const d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2));
          if (d < bd) { bd = d; best = x; }
        }
        if (!best) return;
        const r = best.getBoundingClientRect();
        const rowLike = r.width > r.height * 1.4;
        const after = rowLike ? ev.clientY > r.top + r.height / 2 : (ev.clientY > r.bottom ? true : ev.clientY < r.top ? false : ev.clientX > r.left + r.width / 2);
        const inside = rowLike ? ev.clientY > r.top - 4 && ev.clientY < r.bottom + 4 : ev.clientX > r.left - 4 && ev.clientX < r.right + 4 && ev.clientY > r.top - 4 && ev.clientY < r.bottom + 4;
        if (!inside) return;
        if (after) { if (best.nextElementSibling !== item) best.after(item); }
        else if (best.previousElementSibling !== item) best.before(item);
      };
      const end = () => {
        h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", end); h.removeEventListener("pointercancel", end);
        item.classList.remove("dragging");
        const after = $$(sel, box).map(x => x.dataset.key);
        if (!same(before, after)) onDone(after);
      };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end);
    });
  }

  let working = false;
  async function run(fn) {
    if (working) { toast("Still publishing the last change…", "info"); return; }
    working = true;
    try { return await fn(); }
    catch (e) {
      if (!(e instanceof Cancel)) {
        console.error(e);
        toast(explain(e), "err");
        if (e.status === 401) setTimeout(signOut, 2500);
      }
    } finally { working = false; }
  }
  function setBusy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${esc(label || "Publishing…")}`; }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
  }
  function showErrors(scope, errs, attr = "data-err") {
    $$(`[${attr}]`, scope).forEach(el => { const m = errs[el.getAttribute(attr)]; el.hidden = !m; el.textContent = m || ""; });
    $$("[aria-invalid]", scope).forEach(el => el.removeAttribute("aria-invalid"));
    let first = null;
    Object.keys(errs).forEach(k => {
      const msg = $(`[${attr}="${CSS.escape(k)}"]`, scope);
      const field = msg && msg.closest(".field, .panel, .item");
      const input = field && $("input:not([type=checkbox]):not([type=file]), select, textarea", field);
      if (input) input.setAttribute("aria-invalid", "true");
      if (!first && (input || msg)) first = input || msg;
    });
    if (first) { first.scrollIntoView({ block: "center", behavior: "smooth" }); if (first.focus) first.focus({ preventScroll: true }); }
    return !first;
  }
  const thumbBox = (path, cls = "thumb", alt = "") => `<span class="${cls}">${path ? imgTag(path, alt) : `<span class="noimg">${I.image}No photo</span>`}</span>`;

  /* ================= Sign in ================= */
  function vSignIn(err = "") {
    document.body.classList.remove("editing");
    const repo = pref.get(K.repo) || guessRepo();
    $("#app").innerHTML = `
      <div class="signin">
        <div class="signin-art" aria-hidden="true"><div class="tiles" id="tiles"></div><span class="word">${WORD}</span>
          <p class="quote">Every piece in the shop,<br>managed <em>in one place.</em></p></div>
        <div class="signin-main"><div class="signin-card">
          <span class="word">${WORD}</span>
          <h1>Studio admin</h1>
          <p>Add and edit listings, categories and the website's details. Changes go live about a minute after you publish.</p>
          <form class="signin-form" id="signin" novalidate autocomplete="off">
            ${err ? `<p class="signin-err" role="alert">${esc(err)}</p>` : ""}
            <div class="field"><label for="s-key">Access key</label>
              <div class="pw"><input class="input" id="s-key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="github_pat_…" required>
              <button class="icon-btn" type="button" id="s-show" aria-label="Show the key" aria-pressed="false">${I.eye}</button></div></div>
            <div class="field"><label for="s-name">Your name <span class="opt">(shown in Activity)</span></label>
              <input class="input" id="s-name" maxlength="40" autocomplete="name" value="${esc(pref.get(K.name))}" placeholder="e.g. Priya"></div>
            <label class="check"><input type="checkbox" id="s-keep"><span class="box">${I.check}</span><span><b>Keep me signed in on this device</b><small>Only on your own phone or computer. Otherwise you're signed out when you close the browser.</small></span></label>
            <button class="btn block" type="submit" id="s-go">Sign in</button>
          </form>
          <details class="help"><summary>How do I get an access key? ${I.chev}</summary>
            <ol>
              <li>Ask whoever looks after the website for one. Keys are made on the <b>GitHub account that owns the website</b>, one for each person, so anyone's access can be removed on its own.</li>
              <li>To make one, sign in to that account and open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Settings → Developer settings → Fine-grained tokens → Generate new token</a>.</li>
              <li>Name it after the person, such as <b>Moksh admin: Priya</b>, and pick an expiry date. Under <b>Repository access</b>, choose <b>Only select repositories</b> and select <b>${esc(repo.split("/")[1] || repo)}</b>.</li>
              <li>Under <b>Permissions</b>, set <b>Contents</b> to <b>Read and write</b>. Optionally set <b>Pages</b> to <b>Read-only</b> so the admin can tell you when changes are live.</li>
              <li>Generate it and hand it to that person privately. It works like a password, so never post it in a group chat. To remove someone's access, delete their key on the same page.</li>
            </ol>
            <div class="adv field"><label for="s-repo">Website repository</label><input class="input" id="s-repo" value="${esc(repo)}" spellcheck="false" autocapitalize="off"><p class="hint">Only change this if your web team asks you to.</p></div>
          </details>
        </div></div>
      </div>`;
    fetch(SITE + "data/catalog.json", { cache: "no-cache" }).then(r => r.json()).then(c => {
      const imgs = (c.products || []).map(p => (p.images || [])[0]).filter(Boolean).slice(0, 9);
      const box = $("#tiles"); if (box) box.innerHTML = imgs.map(p => `<span><img src="${esc(SITE + p)}" alt=""></span>`).join("");
    }).catch(() => {});
    const key = $("#s-key");
    $("#s-show").onclick = e => { const b = e.currentTarget, on = key.type === "password"; key.type = on ? "text" : "password"; b.setAttribute("aria-pressed", on); b.innerHTML = on ? I.eyeOff : I.eye; b.setAttribute("aria-label", on ? "Hide the key" : "Show the key"); };
    $("#signin").addEventListener("submit", async e => {
      e.preventDefault();
      const k = key.value.trim().replace(/^Bearer\s+/i, ""), name = $("#s-name").value.trim().replace(/[\r\n]+/g, " ").slice(0, 40);
      const repo2 = $("#s-repo").value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/+$/, "");
      const errBox = () => { let b = $(".signin-err"); if (!b) { b = document.createElement("p"); b.className = "signin-err"; b.setAttribute("role", "alert"); $("#signin").prepend(b); } return b; };
      if (!k) { errBox().textContent = "Paste your access key."; key.focus(); return; }
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo2)) { errBox().textContent = "The website repository should look like owner/name."; $(".help").open = true; return; }
      const btn = $("#s-go"); setBusy(btn, true, "Signing in…");
      gh.key = k; gh.repo = repo2;
      try {
        const [user, info] = await Promise.all([gh.get("/user").catch(err => { if (err.status === 401) throw err; return null; }), gh.get(gh.r())]);
        if (info && info.permissions && info.permissions.push === false) throw new Error("Your GitHub account can see the website but can't change it. Ask the owner to give you write access.");
        await loadAll();
        keyStore.set(k, $("#s-keep").checked);
        pref.set(K.name, name); pref.set(K.repo, repo2 === guessRepo() ? "" : repo2);
        S.user = user; S.who = name || (user && (user.name || user.login)) || "";
        await start();
      } catch (err) {
        gh.key = "";
        setBusy(btn, false);
        errBox().textContent = err.status === 401 ? "That access key wasn't accepted. Check you copied all of it, or create a new one."
          : err.status === 404 ? `This key can't see the website's repository (${repo2}). The key has to be made on the GitHub account that owns it, with that repository selected under Repository access.`
          : explain(err);
      }
    });
    key.focus();
  }
  function signOut() {
    keyStore.clear(); gh.key = ""; S.dirty = null; S.head = "";
    S.imgCache.forEach(u => URL.revokeObjectURL(u)); S.imgCache.clear();
    history.replaceState(null, "", location.pathname + location.search);
    vSignIn();
  }

  /* ================= Shell & routing ================= */
  const NAV = [["listings", "Listings", I.listings], ["categories", "Categories", I.categories], ["website", "Website", I.website], ["activity", "Activity", I.activity]];
  function shell() {
    const u = S.user || {}, nm = S.who || u.name || u.login || "Studio";
    const av = u.avatar_url && /^https:\/\/avatars\.githubusercontent\.com\//.test(u.avatar_url) ? `<img src="${esc(u.avatar_url)}" alt="">` : esc(nm.charAt(0).toUpperCase());
    $("#app").innerHTML = `
      <div class="shell">
        <aside class="side">
          <a class="side-brand" href="#/listings"><span class="word">${WORD}</span><span class="sub">Studio admin</span></a>
          <nav class="side-nav" aria-label="Sections">${NAV.map(([k, t, i]) => `<a href="#/${k}" data-nav="${k}">${i}${t}</a>`).join("")}</nav>
          <div class="side-foot">
            <a class="s-link" href="${esc(SITE)}" target="_blank" rel="noopener">${I.external}View the website</a>
            <button class="s-link" type="button" data-act="signout">${I.out}Sign out</button>
            <div class="side-me"><span class="av">${av}</span><div style="min-width:0"><b>${esc(nm)}</b><span>${esc(u.login ? "@" + u.login : gh.repo)}</span></div></div>
          </div>
        </aside>
        <div class="main">
          <header class="top">
            <a class="m-word" href="#/listings">${WORD}</a><span class="m-sub">Admin</span>
            <span class="grow"></span>
            <span class="status idle" id="status" role="status" aria-live="polite"><span class="dot"></span>All changes published</span>
            <div class="me-menu"><button class="me-btn" type="button" data-act="me" data-pop aria-label="Account" aria-haspopup="menu">${av}</button></div>
          </header>
          <main class="view" id="view" tabindex="-1"></main>
        </div>
        <nav class="tabbar" aria-label="Sections">${NAV.map(([k, t, i]) => `<a href="#/${k}" data-nav="${k}">${i}<span>${t}</span></a>`).join("")}</nav>
      </div>`;
    $(".shell").addEventListener("click", e => {
      const b = e.target.closest("[data-act=signout], [data-act=me]"); if (!b) return;
      if (b.dataset.act === "signout") return confirmSignOut();
      popover(b, [{ head: `<b>${esc(nm)}</b><span>${esc(u.login ? "@" + u.login : gh.repo)}</span>` }, { label: "View the website", icon: I.external, href: SITE }, { label: "Sign out", icon: I.out, act: confirmSignOut }]);
    });
  }
  async function confirmSignOut() {
    if (working) { toast("Still publishing your change. Sign out once it's done.", "info"); return; }
    if (S.dirty && S.dirty() && !(await ask({ title: "Sign out?", body: "You have changes that aren't published yet. They'll be lost.", ok: "Sign out", danger: true }))) return;
    signOut();
  }

  const views = { listings: vListings, listing: vEditor, categories: vCategories, website: vWebsite, activity: vActivity };
  let current = "";
  async function route() {
    const m = location.hash.match(/^#\/([a-z]+)(?:\/(.*))?$/);
    const name = m && views[m[1]] ? m[1] : "listings";
    const arg = m && m[2] ? decodeURIComponent(m[2]) : "";
    // Leaving mid-publish would show a page without the change and swallow its result: wait for it
    if (working && location.hash !== current) { history.replaceState(null, "", current || "#/listings"); toast("Still publishing your change. One moment…", "info"); return; }
    if (S.dirty && S.dirty() && location.hash !== current) {
      const go = await ask({ title: "Leave without publishing?", body: "Your changes on this page aren't published yet.", ok: "Discard changes", cancel: "Keep editing", danger: true });
      if (!go) { history.replaceState(null, "", current || "#/listings"); return; }
    }
    S.dirty = null; current = location.hash || "#/listings";
    closePop();
    document.body.classList.toggle("editing", name === "listing");
    $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === (name === "listing" ? "listings" : name)));
    const view = $("#view");
    view.onclick = view.oninput = view.onchange = null;
    view.innerHTML = `<div class="loading"><span class="spin"></span>Loading…</div>`;
    try { await views[name](view, arg); }
    catch (e) { console.error(e); view.innerHTML = `<div class="fail-box"><b>${esc(explain(e))}</b><button class="btn ghost sm" type="button" id="retry">Try again</button></div>`; $("#retry").onclick = route; }
    scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }
  addEventListener("hashchange", route);
  addEventListener("beforeunload", e => { if (working || (S.dirty && S.dirty())) { e.preventDefault(); e.returnValue = ""; } });

  // Coming back to the tab: pick up changes someone else published
  let lastCheck = Date.now();
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || !gh.key || !S.head || working || Date.now() - lastCheck < 30000) return;
    lastCheck = Date.now();
    try {
      const h = await headSha();
      if (h !== S.head && !(S.dirty && S.dirty())) { await loadAll(); route(); toast("Updated with the latest published changes.", "info"); }
    } catch { /* offline: try next time */ }
  });

  /* ================= Listings ================= */
  const LS = { q: "", cat: "all", st: "all", mode: pref.get(K.view) || "grid" };
  async function vListings(view, _arg, arrange = false) {
    const mine = current;
    const filtered = () => {
      const q = LS.q.trim().toLowerCase();
      return S.catalog.products.filter(p => (LS.cat === "all" || p.cat === LS.cat)
        && (LS.st === "all" || (LS.st === "hidden" ? p.status === "hidden" : p.status !== "hidden"))
        && (!q || [p.name, p.id, p.tag, p.desc, catName(p.cat)].join(" ").toLowerCase().includes(q)));
    };
    const results = () => {
      const all = S.catalog.products, list = filtered();
      return `${all.length ? `<p class="count">${list.length === all.length ? `${all.length} listing${all.length === 1 ? "" : "s"}, in the order the shop shows them` : `Showing ${list.length} of ${all.length}`}</p>` : ""}
        <div id="lbox">${!all.length ? `<div class="empty">${I.listings}<h2>No listings yet</h2><p>Add your first piece with photos, a price and sizes.</p><a class="btn" href="#/listing/new">${I.plus}New listing</a></div>`
          : !list.length ? `<div class="empty">${I.search}<h2>Nothing matches</h2><p>Try another search or filter.</p></div>`
          : LS.mode === "list" ? `<div class="llist">${list.map(rowHTML).join("")}</div>` : `<div class="lgrid">${list.map(cardHTML).join("")}</div>`}</div>`;
    };
    const drawResults = () => { const r = $("#results"); if (r) r.innerHTML = results(); };
    const draw = () => {
      if (current !== mine) return;  // the person has moved on to another page
      const all = S.catalog.products, cats = S.catalog.categories;
      const live = all.filter(p => p.status !== "hidden").length;
      view.innerHTML = `
        <div class="v-head"><div><h1>Listings</h1><p>${live} live · ${all.length - live} hidden</p></div>
          <div class="acts">${all.length > 1 ? `<button class="btn ghost" type="button" data-act="arrange">${I.arrange}Arrange</button>` : ""}<a class="btn" href="#/listing/new">${I.plus}New listing</a></div></div>
        ${arrange ? arrangeHTML(all) : `
        <div class="toolbar">
          <label class="search"><span class="sr">Search listings</span>${I.search}<input class="input" id="q" type="search" placeholder="Search by name, label or category" value="${esc(LS.q)}" autocomplete="off"></label>
          <div class="filters">
            <select class="select" id="fcat" aria-label="Category"><option value="all">All categories</option>${cats.map(c => `<option value="${esc(c.id)}" ${LS.cat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
            <select class="select" id="fst" aria-label="Status"><option value="all">Live &amp; hidden</option><option value="live" ${LS.st === "live" ? "selected" : ""}>Live</option><option value="hidden" ${LS.st === "hidden" ? "selected" : ""}>Hidden</option></select>
          </div>
          <div class="viewsw"><button class="icon-btn" type="button" data-mode="grid" aria-pressed="${LS.mode === "grid"}" aria-label="Show as grid">${I.grid}</button><button class="icon-btn" type="button" data-mode="list" aria-pressed="${LS.mode === "list"}" aria-label="Show as list">${I.rows}</button></div>
        </div>
        <div id="results">${results()}</div>`}`;
      if (arrange) {
        sortable($("#alist"), ".lrow", () => { $(".arrange-bar p").textContent = "New order not saved yet."; });
      } else {
        $("#q").oninput = e => { LS.q = e.target.value; drawResults(); };
        $("#fcat").onchange = e => { LS.cat = e.target.value; drawResults(); };
        $("#fst").onchange = e => { LS.st = e.target.value; drawResults(); };
      }
    };
    const editHref = id => `#/listing/${encodeURIComponent(id)}`;
    const cardHTML = p => `<article class="lcard${p.status === "hidden" ? " is-hidden" : ""}" data-id="${esc(p.id)}">
        <a class="thumb" href="${editHref(p.id)}" aria-label="Edit ${esc(p.name)}">${(p.images || [])[0] ? imgTag(p.images[0]) : `<span class="noimg">${I.image}No photo</span>`}${p.status === "hidden" ? '<span class="pill hidden">Hidden</span>' : ""}</a>
        <div class="more"><button class="icon-btn" type="button" data-act="more" data-pop aria-label="Actions for ${esc(p.name)}" aria-haspopup="menu">${I.more}</button></div>
        <div class="lcard-body"><a class="lcard-name" href="${editHref(p.id)}">${esc(p.name)}</a>
          <div class="lcard-meta"><span>${esc(catName(p.cat))}</span><span class="price">${esc(priceText(p))}</span></div>
          ${p.tag ? `<div><span class="pill tag">${esc(p.tag)}</span></div>` : ""}</div>
      </article>`;
    const rowHTML = p => `<div class="lrow" data-id="${esc(p.id)}">
        <a class="thumb" href="${editHref(p.id)}" aria-label="Edit ${esc(p.name)}">${(p.images || [])[0] ? imgTag(p.images[0]) : `<span class="noimg">${I.image}</span>`}</a>
        <div class="lr-main"><a class="lr-name" href="${editHref(p.id)}">${esc(p.name)}</a>
          <div class="lr-sub"><span class="pill ${p.status === "hidden" ? "hidden" : "live"}">${p.status === "hidden" ? "Hidden" : "Live"}</span>${p.tag ? `<span class="pill tag">${esc(p.tag)}</span>` : ""}</div></div>
        <span class="lr-cat">${esc(catName(p.cat))}</span><span class="lr-price">${esc(priceText(p))}</span>
        <div class="lr-acts"><button class="icon-btn sm" type="button" data-act="toggle" aria-label="${p.status === "hidden" ? "Show" : "Hide"} ${esc(p.name)}" title="${p.status === "hidden" ? "Show in the shop" : "Hide from the shop"}">${p.status === "hidden" ? I.eyeOff : I.eye}</button><button class="icon-btn sm" type="button" data-act="more" data-pop aria-label="Actions for ${esc(p.name)}" aria-haspopup="menu">${I.more}</button></div>
      </div>`;
    const arrangeHTML = all => `
      <div class="arrange-bar"><p>Drag the handles, or use the arrows. The shop shows listings in this order.</p><div style="display:flex;gap:8px"><button class="btn ghost sm" type="button" data-act="acancel">Cancel</button><button class="btn gold sm" type="button" data-act="asave">Save order</button></div></div>
      <div class="llist" id="alist">${all.map(p => `<div class="lrow" data-key="${esc(p.id)}">
        <button class="icon-btn handle" type="button" data-drag aria-label="Drag ${esc(p.name)}">${I.grip}</button>
        <div class="lr-main"><span class="lr-name">${esc(p.name)}</span><div class="lr-sub"><span>${esc(catName(p.cat))}</span>${p.status === "hidden" ? '<span class="pill hidden">Hidden</span>' : ""}</div></div>
        <div class="lr-acts"><button class="icon-btn sm" type="button" data-act="aup" aria-label="Move ${esc(p.name)} up">${I.up}</button><button class="icon-btn sm" type="button" data-act="adown" aria-label="Move ${esc(p.name)} down">${I.down}</button></div>
      </div>`).join("")}</div>`;

    view.onclick = async e => {
      const b = e.target.closest("[data-act], [data-mode]"); if (!b) return;
      if (b.dataset.mode) { LS.mode = b.dataset.mode; pref.set(K.view, LS.mode); $$("[data-mode]", view).forEach(x => x.setAttribute("aria-pressed", x === b)); return drawResults(); }
      const id = (b.closest("[data-id]") || {}).dataset?.id;
      const p = id && byId(id);
      switch (b.dataset.act) {
        case "more": if (p) popover(b, [
          { label: "Edit", icon: I.edit, act: () => (location.hash = editHref(p.id)) },
          { label: p.status === "hidden" ? "Show in the shop" : "Hide from the shop", icon: p.status === "hidden" ? I.eye : I.eyeOff, act: () => setLive(p.id, p.status === "hidden", draw) },
          { label: "Duplicate", icon: I.copy, act: () => (location.hash = `#/listing/copy/${encodeURIComponent(p.id)}`) },
          { label: "Preview on the website", icon: I.external, href: `${SITE}product.html?id=${encodeURIComponent(p.id)}&preview=1` },
          "-",
          { label: "Delete", icon: I.trash, danger: true, act: () => deleteListing(p.id, draw) },
        ]); break;
        case "toggle": if (p) setLive(p.id, p.status === "hidden", draw); break;
        case "arrange": arrange = true; draw(); break;
        case "acancel": arrange = false; draw(); break;
        case "aup": case "adown": {
          const row = b.closest(".lrow"), sib = b.dataset.act === "aup" ? row.previousElementSibling : row.nextElementSibling;
          if (sib) { b.dataset.act === "aup" ? sib.before(row) : sib.after(row); $(".arrange-bar p").textContent = "New order not saved yet."; $(`[data-act=${b.dataset.act}]`, row).focus(); }
          break;
        }
        case "asave": {
          const order = $$("#alist .lrow").map(r => r.dataset.key);
          if (same(order, S.catalog.products.map(x => x.id))) { arrange = false; return draw(); }
          await run(async () => {
            setBusy(b, true);
            try {
              await publish("Reorder listings", d => {
                const pos = new Map(order.map((x, i) => [x, i]));
                d.catalog.products.sort((a, c) => (pos.has(a.id) ? pos.get(a.id) : -1) - (pos.has(c.id) ? pos.get(c.id) : -1));
              });
              toast("New order published.");
              arrange = false;
            } finally { setBusy(b, false); }
          });
          draw();
          break;
        }
      }
    };
    S.dirty = () => arrange && !same($$("#alist .lrow").map(r => r.dataset.key), S.catalog.products.map(x => x.id));
    draw();
  }

  async function setLive(id, live, after) {
    const p = byId(id); if (!p) return;
    if (live && !(p.images || []).length) { toast("Add a photo before showing this listing.", "err"); location.hash = `#/listing/${encodeURIComponent(id)}`; return; }
    await run(async () => {
      await publish(`${live ? "Show" : "Hide"} listing: ${p.name}`, d => {
        const x = d.catalog.products.find(q => q.id === id);
        if (!x) throw new Error("This listing was deleted by someone else.");
        x.status = live ? "live" : "hidden";
      });
      toast(live ? `"${p.name}" is live in the shop.` : `"${p.name}" is hidden from the shop.`);
    });
    if (after) after();
  }
  async function deleteListing(id, after) {
    const p = byId(id); if (!p) return;
    const ok = await ask({ title: `Delete "${p.name}"?`, body: "It will be removed from the shop, along with its photos unless something else uses them. You can undo this from Activity straight after.", ok: "Delete listing", danger: true });
    if (!ok) return false;
    let done = false;
    await run(async () => {
      await publish(`Delete listing: ${p.name}`, d => {
        const i = d.catalog.products.findIndex(q => q.id === id);
        if (i < 0) return {};
        const [gone] = d.catalog.products.splice(i, 1);
        return { remove: gone.images || [] };
      });
      toast(`Deleted "${p.name}".`);
      done = true;
    });
    if (after) after();
    return done;
  }

  /* ================= Listing editor ================= */
  async function vEditor(view, arg) {
    const mine = current;
    const copyOf = arg.startsWith("copy/") ? byId(arg.slice(5)) : null;
    const isNew = arg === "new" || !!copyOf;
    const orig = isNew ? null : byId(arg);
    if (!isNew && !orig) { view.innerHTML = `<a class="back" href="#/listings">${I.back}All listings</a><div class="empty">${I.search}<h2>Listing not found</h2><p>It may have been deleted.</p></div>`; return; }
    const cats = S.catalog.categories;
    const fee = (S.settings.shipping || {}).customFitFee || 0;
    const base = orig ? clone(orig) : copyOf ? { ...clone(copyOf), id: "", name: `${copyOf.name} (copy)`, status: "hidden" }
      : { id: "", status: "live", name: "", cat: (cats[0] || {}).id || "", tag: "", price: null, mrp: null, desc: "", details: [], fabric: "", sizes: [...SIZES], customFit: true, madeToOrder: false, images: [], tone: "", ig: "" };
    let status = base.status === "hidden" ? "hidden" : "live";
    let pm = base.price ? "fixed" : "request";
    let idTouched = !isNew;
    let n = 0;
    const photos = (base.images || []).map(path => ({ k: `e${n++}`, path, url: imgURL(path), existing: true }));
    const extraSizes = (base.sizes || []).filter(s => !SIZES.includes(s));
    const tags = [...new Set([...TAGS, ...S.catalog.products.map(p => p.tag).filter(Boolean)])];
    const preview = orig ? `${SITE}product.html?id=${encodeURIComponent(orig.id)}&preview=1` : "";

    view.innerHTML = `
      <a class="back" href="#/listings">${I.back}All listings</a>
      <div class="v-head"><div><h1>${isNew ? "New listing" : esc(orig.name)}</h1><p>${isNew ? (copyOf ? `A copy of "${esc(copyOf.name)}". Change what you need, then publish.` : "Add a piece to the shop.") : "Changes go live about a minute after you publish."}</p></div>
        ${preview ? `<div class="acts"><a class="btn ghost sm" href="${esc(preview)}" target="_blank" rel="noopener">${I.external}Preview</a></div>` : ""}</div>
      <form class="ed" id="ed" novalidate autocomplete="off">
        <div class="ed-main">
          <section class="panel"><h2>Photos</h2>
            <p class="hint">The first photo is the main one and the second shows when shoppers hover. Drag the handle to reorder. Portrait photos look best; large photos are resized for you.</p>
            <div class="photos" id="photos"></div><p class="err-msg" data-err="photos" hidden></p></section>
          <section class="panel"><h2>Details</h2>
            <div class="field"><label for="f-name">Name</label><input class="input" id="f-name" maxlength="120" value="${esc(base.name)}" placeholder="e.g. Ivory Ruffle Drape Lehenga"><p class="err-msg" data-err="name" hidden></p></div>
            <div class="field"><label for="f-desc">Description <span class="opt">(shown under the price)</span></label><textarea class="textarea" id="f-desc" rows="4" maxlength="1200" placeholder="What makes this piece special: the cut, the work, the occasion.">${esc(base.desc)}</textarea></div>
            <div class="field"><label for="f-details">Highlights <span class="opt">(one per line)</span></label><textarea class="textarea" id="f-details" rows="4" maxlength="1200" placeholder="Hand-embroidered sequin bodice&#10;Fully lined, with a concealed zip">${esc((base.details || []).join("\n"))}</textarea></div>
            <div class="row2">
              <div class="field"><label for="f-fabric">Fabric <span class="opt">(optional)</span></label><input class="input" id="f-fabric" maxlength="120" value="${esc(base.fabric)}" placeholder="e.g. Tulle with lace appliqué"></div>
              <div class="field"><label for="f-ig">Instagram post <span class="opt">(optional)</span></label><input class="input" id="f-ig" type="url" inputmode="url" maxlength="300" value="${esc(base.ig)}" placeholder="https://www.instagram.com/p/…"><p class="err-msg" data-err="ig" hidden></p></div>
            </div>
          </section>
          <section class="panel"><h2>Sizes &amp; fit</h2>
            <label class="check"><input type="checkbox" id="f-mto" ${base.madeToOrder ? "checked" : ""}><span class="box">${I.check}</span><span><b>Made to order only</b><small>No ready sizes. Every order is stitched to the shopper's measurements.</small></span></label>
            <div id="ready-fit">
              <div class="field"><span class="label">Ready sizes</span>
                <div class="chips" id="sizes">${SIZES.map(s => `<button type="button" class="chip" data-s="${s}" aria-pressed="${(base.sizes || []).includes(s)}">${s}</button>`).join("")}${extraSizes.map(s => extraChip(s)).join("")}</div>
                <div class="addsize"><input class="input" id="f-size" maxlength="20" placeholder="Another size, e.g. Free size"><button class="btn ghost sm" type="button" data-act="addsize">Add</button></div>
                <p class="err-msg" data-err="sizes" hidden></p></div>
              <label class="check"><input type="checkbox" id="f-custom" ${base.customFit ? "checked" : ""}><span class="box">${I.check}</span><span><b>Offer made to measure</b><small>Shoppers can choose made to measure for ${esc(inr(fee))} extra (set in Website → Shipping).</small></span></label>
            </div>
          </section>
        </div>
        <div class="ed-side">
          <section class="panel"><h2>Visibility</h2>
            <div class="seg status" role="group" aria-label="Visibility"><button type="button" data-v="live" aria-pressed="${status === "live"}">Live</button><button type="button" data-v="hidden" aria-pressed="${status === "hidden"}">Hidden</button></div>
            <p class="hint" id="st-hint"></p></section>
          <section class="panel"><h2>Price</h2>
            <div class="seg" role="group" aria-label="Pricing"><button type="button" data-pm="request" aria-pressed="${pm === "request"}">On request</button><button type="button" data-pm="fixed" aria-pressed="${pm === "fixed"}">Fixed price</button></div>
            <p class="hint" id="pm-hint"></p>
            <div class="row2" id="price-fields">
              <div class="field"><label for="f-price">Price</label><div class="affix"><span>₹</span><input class="input" id="f-price" inputmode="numeric" maxlength="9" value="${base.price || ""}"></div><p class="err-msg" data-err="price" hidden></p></div>
              <div class="field"><label for="f-mrp">Original price <span class="opt">(optional)</span></label><div class="affix"><span>₹</span><input class="input" id="f-mrp" inputmode="numeric" maxlength="9" value="${base.mrp || ""}"></div><p class="err-msg" data-err="mrp" hidden></p></div>
            </div>
            <p class="hint" id="mrp-hint">Fill in the original price only for a sale. It's shown crossed out, with the discount.</p>
          </section>
          <section class="panel"><h2>Organise</h2>
            <div class="field"><label for="f-cat">Category</label><select class="select" id="f-cat">${cats.length ? "" : '<option value="">Add a category first</option>'}${cats.map(c => `<option value="${esc(c.id)}" ${base.cat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select><p class="err-msg" data-err="cat" hidden></p></div>
            <div class="field"><label for="f-tag">Label <span class="opt">(optional)</span></label><input class="input" id="f-tag" list="tag-list" maxlength="24" value="${esc(base.tag)}" placeholder="e.g. New or Bestseller"><datalist id="tag-list">${tags.map(t => `<option value="${esc(t)}">`).join("")}</datalist><p class="hint">Shown on the photo in the shop. Bestseller pieces come first on the home page.</p></div>
            <div class="field"><label for="f-id">Web address</label><div class="slug"><span class="pre">product.html?id=</span><input class="input" id="f-id" maxlength="80" value="${esc(base.id)}" ${isNew ? "" : "readonly"} spellcheck="false" autocapitalize="off"></div>
              <p class="hint">${isNew ? "Made from the name. It can't be changed after publishing." : "Fixed once published, so shared links keep working."}</p><p class="err-msg" data-err="id" hidden></p></div>
          </section>
          ${orig ? `<section class="panel"><div class="danger-zone"><p class="hint">Remove this listing from the shop.</p><button class="btn danger-ghost sm" type="button" data-act="delete">${I.trash}Delete listing</button></div></section>` : ""}
        </div>
      </form>
      <div class="actbar"><span class="note" id="note"></span><a class="btn ghost" href="#/listings">Cancel</a><button class="btn" type="submit" form="ed" id="pub">Publish</button></div>`;

    const form = $("#ed"), box = $("#photos");
    function extraChip(s) { return `<span class="chip" data-s="${esc(s)}" aria-pressed="true">${esc(s)}<button type="button" class="x" data-act="rmsize" aria-label="Remove size ${esc(s)}">${I.x}</button></span>`; }
    const renderPhotos = () => {
      box.innerHTML = photos.map((ph, i) => `<div class="photo" data-key="${ph.k}">
          <img src="${esc(ph.url)}" ${ph.existing ? `data-path="${esc(ph.path)}"` : ""} alt="Photo ${i + 1}">
          <button class="icon-btn handle" type="button" data-drag aria-label="Drag photo ${i + 1}" title="Drag to reorder">${I.grip}</button>
          ${i < 2 ? `<span class="badge">${i ? "Hover photo" : "Main photo"}</span>` : ""}
          <span class="p-acts">${i ? `<button type="button" class="icon-btn" data-act="pfirst" data-k="${ph.k}" aria-label="Make photo ${i + 1} the main photo" title="Make main photo">${I.up}</button>` : ""}<button type="button" class="icon-btn" data-act="prm" data-k="${ph.k}" aria-label="Remove photo ${i + 1}" title="Remove">${I.x}</button></span>
        </div>`).join("") + (photos.length < 12 ? `<label class="drop" id="drop">${I.upload}<span>${photos.length ? "Add more" : "Add photos"}</span><input type="file" id="f-files" accept="image/*" multiple></label>` : "");
      const input = $("#f-files", box);
      if (input) input.onchange = () => { addFiles([...input.files]); input.value = ""; };
    };
    const addFiles = async files => {
      const imgs = files.filter(isImageFile);
      if (!imgs.length) { toast("Choose photo files, such as JPG or PNG.", "err"); return; }
      const drop = $("#drop"); if (drop) drop.classList.add("busy");
      for (const file of imgs) {
        if (photos.length >= 12) { toast("A listing can have up to 12 photos.", "err"); break; }
        try { const r = await processImage(file); photos.push({ k: `n${n++}`, key: stamp() + n, url: r.url, blob: r.blob, tone: r.tone, existing: false }); }
        catch { toast(`Couldn't open ${file.name}. Try a JPG or PNG photo.`, "err"); }
      }
      renderPhotos(); refresh();
    };
    sortable(box, ".photo", keys => { photos.sort((a, b) => keys.indexOf(a.k) - keys.indexOf(b.k)); renderPhotos(); refresh(); });
    box.addEventListener("dragover", e => { if ([...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); const d = $("#drop"); if (d) d.classList.add("over"); } });
    box.addEventListener("dragleave", e => { if (!box.contains(e.relatedTarget)) { const d = $("#drop"); if (d) d.classList.remove("over"); } });
    box.addEventListener("drop", e => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); const d = $("#drop"); if (d) d.classList.remove("over"); addFiles([...e.dataTransfer.files]); });
    box.addEventListener("load", e => { // note each photo's colour once it shows
      const img = e.target; if (!(img instanceof HTMLImageElement)) return;
      const ph = photos.find(x => x.k === img.closest(".photo")?.dataset.key);
      if (ph && !ph.tone) ph.tone = toneOf(img);
    }, true);

    const collect = () => {
      const sizes = $$("#sizes .chip").filter(c => c.getAttribute("aria-pressed") === "true").map(c => c.dataset.s);
      const name = $("#f-name").value.trim().replace(/\s+/g, " ");
      const p = {
        id: $("#f-id").value.trim(), status, name, cat: $("#f-cat").value, tag: $("#f-tag").value.trim(),
        price: pm === "fixed" ? num($("#f-price").value) : null, mrp: pm === "fixed" ? num($("#f-mrp").value) : null,
        desc: $("#f-desc").value.trim(),
        details: $("#f-details").value.split("\n").map(s => s.trim().replace(/^[-•*·]\s*/, "")).filter(Boolean),
        fabric: $("#f-fabric").value.trim().replace(/\.+$/, ""),
        sizes, customFit: $("#f-custom").checked, madeToOrder: $("#f-mto").checked,
        images: photos.map(ph => ph.path || ph.url), tone: base.tone || "", ig: $("#f-ig").value.trim(),
      };
      return orig ? { ...orig, ...p } : p;
    };
    const validate = p => {
      const e = {};
      if (!p.name) e.name = "Give the listing a name.";
      if (!cats.some(c => c.id === p.cat)) e.cat = cats.length ? "Choose a category." : "Add a category first, in Categories.";
      if (isNew) {
        if (!p.id) e.id = "Add a web address.";
        else if (!SLUG.test(p.id)) e.id = "Use lowercase letters, numbers and single hyphens only.";
        else if (byId(p.id)) e.id = "Another listing already uses this address. Change it a little.";
      }
      if (pm === "fixed") {
        if (!(p.price >= 1)) e.price = "Enter the price in rupees.";
        if (p.mrp !== null && !(p.mrp > p.price)) e.mrp = "Should be higher than the price, or empty.";
      }
      if (p.ig && !/^https:\/\/(www\.)?instagram\.com\/\S+$/.test(p.ig)) e.ig = "Paste a link starting with https://www.instagram.com/";
      if (p.status === "live" && !photos.length) e.photos = "Add at least one photo, or set the listing to Hidden.";
      if (pm === "fixed" && !p.madeToOrder && !p.sizes.length && !p.customFit) e.sizes = "Choose at least one size, or offer made to measure.";
      return e;
    };
    const snap = () => JSON.stringify(collect());
    const refresh = () => {
      $("#st-hint").textContent = status === "live" ? "Shown in the shop once published." : "Not shown in the shop. You can still preview it.";
      $("#pm-hint").textContent = pm === "fixed" ? "Shoppers can add it to their bag and check out." : "Shoppers see \"Price on request\" and enquire on WhatsApp.";
      $("#price-fields").hidden = $("#mrp-hint").hidden = pm !== "fixed";
      $("#ready-fit").hidden = $("#f-mto").checked;
      const dirty = S.dirty && S.dirty();
      const note = $("#note");
      note.textContent = dirty ? "Unpublished changes" : isNew ? "Not published yet" : "Published";
      note.classList.toggle("dirty", !!dirty);
    };
    renderPhotos();
    if (isNew && !base.id && base.name) $("#f-id").value = uniqueId(slugify(base.name));
    const initial = snap();
    S.dirty = () => snap() !== initial;
    refresh();

    form.addEventListener("input", e => {
      if (e.target.id === "f-name" && isNew && !idTouched) $("#f-id").value = uniqueId(slugify(e.target.value));
      if (e.target.id === "f-id") { idTouched = true; const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-"); if (v !== e.target.value) e.target.value = v; }
      if (e.target.matches("[aria-invalid]")) e.target.removeAttribute("aria-invalid");
      refresh();
    });
    form.addEventListener("change", refresh);
    noEnterSubmit(form);
    form.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "f-size") { e.preventDefault(); addSize(); } });
    const addSize = () => {
      const inp = $("#f-size"), s = inp.value.trim().replace(/\s+/g, " ");
      if (!s) return;
      const have = $$("#sizes .chip").find(c => c.dataset.s.toLowerCase() === s.toLowerCase());
      if (have) have.setAttribute("aria-pressed", "true");
      else $("#sizes").insertAdjacentHTML("beforeend", extraChip(s));
      inp.value = ""; refresh();
    };
    form.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b || !form.contains(b)) return;
      if (b.dataset.v) { status = b.dataset.v; $$(".seg.status button", form).forEach(x => x.setAttribute("aria-pressed", x === b)); return refresh(); }
      if (b.dataset.pm) { pm = b.dataset.pm; $$("[data-pm]", form).forEach(x => x.setAttribute("aria-pressed", x === b)); refresh(); if (pm === "fixed") $("#f-price").focus(); return; }
      if (b.classList.contains("chip") && b.dataset.s) { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); return refresh(); }
      switch (b.dataset.act) {
        case "rmsize": b.closest(".chip").remove(); return refresh();
        case "addsize": return addSize();
        case "prm": { const i = photos.findIndex(x => x.k === b.dataset.k); if (i >= 0) photos.splice(i, 1); renderPhotos(); return refresh(); }
        case "pfirst": { const i = photos.findIndex(x => x.k === b.dataset.k); if (i > 0) photos.unshift(...photos.splice(i, 1)); renderPhotos(); return refresh(); }
        case "delete": { S.dirty = null; const gone = await deleteListing(orig.id); if (gone) location.hash = "#/listings"; else S.dirty = () => snap() !== initial; return; }
      }
    });

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const p = collect();
      const errs = validate(p);
      if (!showErrors(form, errs)) { toast("Check the highlighted fields.", "err"); return; }
      const btn = $("#pub");
      await run(async () => {
        setBusy(btn, true, "Publishing…");
        try {
          // New photos: name them after the listing, then upload each once (retries reuse the upload)
          const fresh = photos.filter(ph => !ph.existing);
          for (const [i, ph] of fresh.entries()) {
            ph.path = `images/products/${p.id}-${ph.key}.jpg`;
            if (!ph.sha) { $("#note").textContent = `Uploading photo ${i + 1} of ${fresh.length}…`; ph.sha = await uploadBlob(ph.blob); }
          }
          $("#note").textContent = "Publishing…";
          p.images = photos.map(ph => ph.path);
          const first = photos[0];
          p.tone = !first ? "" : !first.existing ? first.tone || "" : orig && first.path === (orig.images || [])[0] && orig.tone ? orig.tone : first.tone || base.tone || "";
          if (!p.tone) delete p.tone;
          const blobs = fresh.map(ph => ({ path: ph.path, sha: ph.sha }));
          const removed = orig ? (orig.images || []).filter(x => !p.images.includes(x)) : [];
          const res = await publish(`${isNew ? "Add" : "Update"} listing: ${p.name}`, async (d, moved) => {
            const list = d.catalog.products, i = list.findIndex(x => x.id === p.id);
            if (isNew) {
              if (i >= 0) throw new Error("Another listing with this web address was just published. Change the web address and try again.");
              list.unshift(clone(p));
            } else if (i < 0) {
              if (!(await ask({ title: "This listing was deleted", body: "Someone deleted it while you were editing. Publish your version to bring it back?", ok: "Bring it back" }))) throw new Cancel();
              list.unshift(clone(p));
            } else {
              if (moved && !same(list[i], orig) && !same(list[i], p)
                && !(await ask({ title: "Someone else changed this listing", body: "Another person published changes to this listing while you were editing. Publish yours and replace theirs, or keep theirs and drop yours?", ok: "Publish mine", cancel: "Keep theirs" }))) throw new Cancel("theirs");
              list[i] = clone(p);
            }
            return { blobs, remove: removed };
          });
          fresh.forEach(ph => { ph.existing = true; S.imgCache.set(ph.path, ph.url); });
          toast(!res.changed ? "Nothing to publish: no changes." : isNew ? `"${p.name}" is published.` : `Saved "${p.name}".`);
          if (current !== mine) return;  // they moved on while it published
          S.dirty = null;
          if (isNew) location.hash = `#/listing/${encodeURIComponent(p.id)}`; else route();
        } catch (e) {
          if (e instanceof Cancel && e.message === "theirs" && current === mine) {
            await loadAll().catch(() => {});
            S.dirty = null; route();
            toast("Kept their version. Nothing was published.", "info");
          }
          throw e;
        } finally { if (form.isConnected) { setBusy(btn, false); refresh(); } }
      });
    });
  }
  function uniqueId(base) {
    let id = base || "piece", k = 2;
    while (byId(id)) id = `${base || "piece"}-${k++}`;
    return id;
  }

  /* ================= Categories ================= */
  async function vCategories(view) {
    const mine = current;
    const count = id => S.catalog.products.filter(p => p.cat === id).length;
    const order = () => $$("#clist .crow").map(r => r.dataset.key);
    const draw = () => {
      if (current !== mine) return;
      const cats = S.catalog.categories;
      view.innerHTML = `
        <div class="v-head"><div><h1>Categories</h1><p>The shop's sections. The first two also appear in the website's main menu.</p></div>
          <div class="acts"><button class="btn" type="button" data-act="cadd">${I.plus}New category</button></div></div>
        <div class="arrange-bar" id="cbar" hidden><p>New order not saved yet.</p><div style="display:flex;gap:8px"><button class="btn ghost sm" type="button" data-act="creset">Cancel</button><button class="btn gold sm" type="button" data-act="csave">Save order</button></div></div>
        ${cats.length ? `<div class="clist" id="clist">${cats.map(c => `<div class="crow" data-key="${esc(c.id)}">
          <button class="icon-btn handle" type="button" data-drag aria-label="Drag ${esc(c.name)}">${I.grip}</button>
          ${thumbBox(c.image, "thumb", c.name)}
          <div class="c-main"><div class="c-name">${esc(c.name)}</div><div class="c-sub">${count(c.id)} listing${count(c.id) === 1 ? "" : "s"} · "${esc(c.short || c.name)}" in the menu</div></div>
          <div class="c-acts"><button class="icon-btn sm" type="button" data-act="cup" aria-label="Move ${esc(c.name)} up">${I.up}</button><button class="icon-btn sm" type="button" data-act="cdown" aria-label="Move ${esc(c.name)} down">${I.down}</button><button class="icon-btn sm" type="button" data-act="cedit" aria-label="Edit ${esc(c.name)}" title="Edit">${I.edit}</button><button class="icon-btn sm" type="button" data-act="cdel" aria-label="Delete ${esc(c.name)}" title="${count(c.id) ? "Move or delete its listings first" : "Delete"}">${I.trash}</button></div>
        </div>`).join("")}</div>` : `<div class="empty">${I.categories}<h2>No categories yet</h2><p>Categories group your listings in the shop, such as Gowns or Lehengas.</p></div>`}`;
      const list = $("#clist");
      if (list) sortable(list, ".crow", () => { $("#cbar").hidden = false; });
    };
    view.onclick = async e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const id = (b.closest(".crow") || {}).dataset?.key, c = id && S.catalog.categories.find(x => x.id === id);
      switch (b.dataset.act) {
        case "cadd": return editCategory(null, draw);
        case "cedit": return c && editCategory(c, draw);
        case "cup": case "cdown": {
          const row = b.closest(".crow"), sib = b.dataset.act === "cup" ? row.previousElementSibling : row.nextElementSibling;
          if (sib) { b.dataset.act === "cup" ? sib.before(row) : sib.after(row); $("#cbar").hidden = same(order(), S.catalog.categories.map(x => x.id)); $(`[data-act=${b.dataset.act}]`, row).focus(); }
          return;
        }
        case "creset": return draw();
        case "csave": {
          const o = order();
          await run(async () => {
            setBusy(b, true);
            try {
              await publish("Reorder categories", d => {
                const pos = new Map(o.map((x, i) => [x, i]));
                d.catalog.categories.sort((a, z) => (pos.has(a.id) ? pos.get(a.id) : 999) - (pos.has(z.id) ? pos.get(z.id) : 999));
              });
              toast("New order published.");
            } finally { setBusy(b, false); }
          });
          return draw();
        }
        case "cdel": {
          if (!c) return;
          if (count(c.id)) { toast(`"${c.name}" still has ${count(c.id)} listing${count(c.id) === 1 ? "" : "s"}. Move them to another category or delete them first.`, "err"); return; }
          if (!(await ask({ title: `Delete "${c.name}"?`, body: "The category is removed from the shop and its menu.", ok: "Delete category", danger: true }))) return;
          await run(async () => {
            await publish(`Delete category: ${c.name}`, d => {
              if (d.catalog.products.some(p => p.cat === c.id)) throw new Error("Someone just added a listing to this category, so it can't be deleted.");
              const i = d.catalog.categories.findIndex(x => x.id === c.id);
              if (i < 0) return {};
              const [gone] = d.catalog.categories.splice(i, 1);
              return { remove: gone.image ? [gone.image] : [] };
            });
            toast(`Deleted "${c.name}".`);
          });
          return draw();
        }
      }
    };
    S.dirty = () => { const bar = $("#cbar"); return !!bar && !bar.hidden; };
    draw();
  }

  function editCategory(c, after) {
    const isNew = !c;
    let photo = null;
    const d = document.createElement("dialog");
    d.className = "dlg wide";
    d.innerHTML = `<form novalidate autocomplete="off">
        <h2>${isNew ? "New category" : `Edit ${esc(c.name)}`}</h2>
        <div class="cat-img">${thumbBox(c && c.image, "thumb")}
          <div class="field"><span class="label">Photo</span><div><label class="btn ghost sm">${I.upload}Choose photo<input type="file" accept="image/*" hidden id="c-file"></label></div><p class="hint">Shown beside the category on the home page.</p></div></div>
        <div class="field"><label for="c-name">Name</label><input class="input" id="c-name" maxlength="40" value="${esc(c ? c.name : "")}" placeholder="e.g. Kurta Sets"><p class="err-msg" data-cerr="name" hidden></p></div>
        <div class="row2">
          <div class="field"><label for="c-short">Name in the menu</label><input class="input" id="c-short" maxlength="18" value="${esc(c ? c.short || "" : "")}" placeholder="e.g. Kurtas"></div>
          <div class="field"><label for="c-id">Web address</label><input class="input" id="c-id" maxlength="40" value="${esc(c ? c.id : "")}" ${isNew ? "" : "readonly"} spellcheck="false" autocapitalize="off"><p class="err-msg" data-cerr="id" hidden></p></div>
        </div>
        <div class="field"><label for="c-blurb">Short description</label><input class="input" id="c-blurb" maxlength="90" value="${esc(c ? c.blurb || "" : "")}" placeholder="e.g. Pre-draped sarees and designer blouses"></div>
        <div class="d-acts"><button type="button" class="btn ghost" data-v="no">Cancel</button><button type="submit" class="btn" id="c-go">Publish</button></div>
      </form>`;
    document.body.append(d);
    const f = $("form", d);
    noEnterSubmit(f);
    let idTouched = !isNew;
    f.addEventListener("input", e => {
      if (e.target.id === "c-name" && isNew && !idTouched) $("#c-id", d).value = slugify(e.target.value).slice(0, 40);
      if (e.target.id === "c-id") idTouched = true;
    });
    $("#c-file", d).onchange = async e => {
      const file = e.target.files[0]; e.target.value = "";
      if (!file) return;
      try { photo = await processImage(file, 1200); $(".thumb", d).innerHTML = `<img src="${esc(photo.url)}" alt="">`; }
      catch { toast("Couldn't open that photo. Try a JPG or PNG.", "err"); }
    };
    d.addEventListener("click", e => { if (e.target.closest("[data-v=no]")) d.close(); });
    d.addEventListener("close", () => d.remove());
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const name = $("#c-name", d).value.trim().replace(/\s+/g, " ");
      const id = $("#c-id", d).value.trim();
      const errs = {};
      if (!name) errs.name = "Give the category a name.";
      if (isNew) {
        if (!SLUG.test(id)) errs.id = "Lowercase letters, numbers and hyphens only.";
        else if (S.catalog.categories.some(x => x.id === id)) errs.id = "Another category already uses this address.";
      }
      if (!showErrors(d, errs, "data-cerr")) return;
      const next = { ...(c || {}), id: isNew ? id : c.id, name, short: $("#c-short", d).value.trim() || name, blurb: $("#c-blurb", d).value.trim(), image: c && c.image ? c.image : "" };
      const btn = $("#c-go", d);
      await run(async () => {
        setBusy(btn, true);
        try {
          let blobs = [], remove = [];
          if (photo) {
            if (!photo.sha) photo.sha = await uploadBlob(photo.blob);
            photo.path = `images/categories/${next.id}-${stamp()}.jpg`;
            if (next.image) remove = [next.image];
            next.image = photo.path;
            blobs = [{ path: photo.path, sha: photo.sha }];
          }
          await publish(`${isNew ? "Add" : "Update"} category: ${name}`, dd => {
            const list = dd.catalog.categories, i = list.findIndex(x => x.id === next.id);
            if (isNew && i >= 0) throw new Error("A category with this web address was just added by someone else.");
            if (i < 0) list.push(clone(next)); else list[i] = { ...list[i], ...clone(next) };
            return { blobs, remove };
          });
          if (photo) S.imgCache.set(photo.path, photo.url);
          toast(isNew ? `Added "${name}".` : `Saved "${name}".`);
          d.close();
          after();
        } finally { setBusy(btn, false); }
      });
    });
    d.showModal();
    $("#c-name", d).focus();
  }

  /* ================= Website ================= */
  const need = v => (String(v ?? "").trim() ? "" : "This can't be empty.");
  const CHECK = {
    req: need,
    phone: v => (/^\d{10,15}$/.test(v) ? "" : "Digits only, starting with the country code, e.g. 919035027177."),
    email: v => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "That email address doesn't look right."),
    insta: v => (/^[A-Za-z0-9._]{1,30}$/.test(v) ? "" : "Just the username: letters, numbers, dots and underscores."),
    rzp: v => (!v ? "" : /^rzp_(live|test)_[A-Za-z0-9]{8,}$/.test(v) ? "" : /^[A-Za-z0-9]{16,}$/.test(v) ? "This looks like the Key Secret. Never paste the secret here; paste the Key ID, which starts with rzp_live_ or rzp_test_." : "The Key ID starts with rzp_live_ or rzp_test_."),
    money: v => (Number.isInteger(v) && v >= 0 && v <= 10000000 ? "" : "Enter a whole amount in rupees (0 if none)."),
    https: v => (!v || /^https:\/\/\S+$/.test(v) ? "" : "Paste the full link, starting with https://"),
    prefix: v => (/^[A-Z0-9]{1,6}$/.test(v) ? "" : "1 to 6 capital letters or numbers, e.g. MS."),
  };
  const MKT = { amazon: "Amazon", flipkart: "Flipkart", myntra: "Myntra", meesho: "Meesho", ajio: "AJIO", nykaa: "Nykaa Fashion" };
  function websiteSections(st) {
    const mk = Object.keys(st.marketplaces || {}).length ? Object.keys(st.marketplaces) : ["amazon", "flipkart", "myntra", "meesho", "ajio"];
    return [
      { id: "announcement", title: "Announcement bar", hint: "Short messages that scroll along the top of every page.", list: "ann" },
      { id: "studio", title: "Studio & contact", fields: [
        ["brand.name", "Studio name", { v: "req", max: 60 }],
        ["brand.whatsapp", "WhatsApp number", { v: "phone", num: true, hint: "Orders and enquiries arrive here. Country code then number, digits only (91 for India)." }],
        ["brand.phoneDisplay", "Phone number as shown", { v: "req", ph: "+91 90350 27177" }],
        ["brand.email", "Email", { v: "email", opt: true, type: "email" }],
        ["brand.instagram", "Instagram username", { v: "insta", pre: "@" }],
        ["store.address", "Studio address", { v: "req" }],
        ["store.area", "City and state", { v: "req" }],
        ["store.hours", "Opening hours", { opt: true, ph: "e.g. Mon to Sat, 11am to 8pm" }],
        ["store.mapQuery", "Map search", { v: "req", hint: "What Google Maps searches for to show the studio on the map." }],
      ] },
      { id: "payments", title: "Payments", warn: "Only ever paste the Razorpay Key ID here. The Key Secret must never go on the website: anyone can read what's saved here.", fields: [
        ["payments.razorpayKeyId", "Razorpay Key ID", { v: "rzp", opt: true, ph: "rzp_live_…", hint: "From Razorpay Dashboard → Account & Settings → API Keys. Leave empty to take orders on WhatsApp and Cash on Delivery only." }],
        ["payments.cod.enabled", "Cash on Delivery", { sw: true, hint: "Offer COD on ready-size pieces." }],
        ["payments.cod.fee", "COD charge", { money: true }],
        ["payments.cod.maxOrderValue", "COD limit", { money: true, hint: "COD is offered on orders up to this amount." }],
        ["payments.cod.allowForCustomFit", "COD on made-to-measure orders", { sw: true, hint: "Off means made-to-measure orders are paid online." }],
      ] },
      { id: "shipping", title: "Shipping", fields: [
        ["shipping.flatFee", "Shipping charge", { money: true }],
        ["shipping.freeAbove", "Free shipping above", { money: true, hint: "Orders of this amount or more ship free. 0 makes shipping free on every order." }],
        ["shipping.customFitFee", "Made-to-measure charge", { money: true, hint: "Added when a shopper chooses made to measure on a ready-size piece." }],
        ["shipping.readyDispatch", "Dispatch time, ready sizes", { v: "req", max: 80 }],
        ["shipping.customDispatch", "Dispatch time, made to order", { v: "req", max: 80 }],
      ] },
      { id: "instagram", title: "Instagram photos", hint: "The strip of posts near the bottom of the home page. Each photo links to its post.", list: "ig" },
      { id: "faq", title: "Questions & answers", hint: "Shown on the home page. To add a link in an answer, write [link text](https://…) or [Returns policy](policies.html#returns).", list: "faq" },
      { id: "marketplaces", title: "Marketplaces", hint: "Links to your stores on other sites. Leave empty to hide.", fields: mk.map(k => [`marketplaces.${k}`, MKT[k] || k.charAt(0).toUpperCase() + k.slice(1), { v: "https", opt: true, ph: "https://…" }]) },
      { id: "orders", title: "Orders", fields: [
        ["orders.prefix", "Order number prefix", { v: "prefix", max: 6, hint: "Order numbers look like MS-251212-K4TQ." }],
        ["orders.webhookUrl", "Order copy link (advanced)", { v: "https", opt: true, hint: "If your web team set one up, a copy of each order is also sent here, for example to a Google Sheet." }],
      ] },
    ];
  }

  async function vWebsite(view) {
    const mine = current;
    const st = clone(S.settings);
    const secs = websiteSections(st);
    let ann = String(st.announcement || "").split("·").map(s => s.trim()).filter(Boolean);
    let ig = (st.instagramPosts || []).map((x, i) => (typeof x === "string" ? { url: x, image: `images/instagram/${i + 1}.jpg` } : { url: x.url || "", image: x.image || "" }));
    let faq = (st.faq || []).map(x => ({ q: x.q || "", a: x.a || "" }));
    let uid = 0;
    ig.forEach(x => (x.k = `g${uid++}`)); faq.forEach(x => (x.k = `f${uid++}`));
    const annObjs = () => ann.map((t, i) => ({ t, k: `a${i}` }));

    const fieldHTML = ([path, label, o]) => {
      const id = "w-" + path.replace(/\./g, "-"), v = getAt(st, path);
      if (o.sw) return `<label class="switch"><span><b>${esc(label)}</b>${o.hint ? `<small>${esc(o.hint)}</small>` : ""}</span><input type="checkbox" id="${id}" data-field="${path}" data-t="bool" ${v ? "checked" : ""}><span class="track"></span></label>`;
      const input = `<input class="input" id="${id}" data-field="${path}" data-t="${o.money ? "money" : "text"}" value="${esc(v ?? "")}"${o.money || o.num ? ' inputmode="numeric"' : ""}${o.type ? ` type="${o.type}"` : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""} maxlength="${o.money ? 9 : o.max || 300}" spellcheck="false" autocomplete="off">`;
      const wrapped = o.money ? `<div class="affix"><span>₹</span>${input}</div>` : o.pre ? `<div class="affix at"><span>${esc(o.pre)}</span>${input}</div>` : input;
      return `<div class="field"><label for="${id}">${esc(label)}${o.opt ? ' <span class="opt">(optional)</span>' : ""}</label>${wrapped}${o.hint ? `<p class="hint">${esc(o.hint)}</p>` : ""}<p class="err-msg" data-err="${path}" hidden></p></div>`;
    };
    const annHTML = () => `<div class="items" id="l-ann">${annObjs().map(x => `<div class="item" data-key="${x.k}">
        <button class="icon-btn handle sm" type="button" data-drag aria-label="Drag message">${I.grip}</button>
        <div class="i-body"><input class="input" data-ann="${x.k.slice(1)}" maxlength="70" value="${esc(x.t)}" aria-label="Message"></div>
        <button class="icon-btn sm" type="button" data-act="ann-rm" data-i="${x.k.slice(1)}" aria-label="Remove message">${I.x}</button></div>`).join("")}</div>
      ${ann.length < 6 ? `<button class="btn ghost sm add-row" type="button" data-act="ann-add">${I.plus}Add a message</button>` : ""}
      <p class="hint">Preview</p><div class="preview-ann" id="ann-prev">${esc(ann.filter(Boolean).join("  ✦  ")) || "No messages: the bar is hidden."}</div><p class="err-msg" data-err="announcement" hidden></p>`;
    const igHTML = () => `<div class="items" id="l-ig">${ig.map((x, i) => `<div class="item ig" data-key="${x.k}">
        <button class="icon-btn handle sm" type="button" data-drag aria-label="Drag post ${i + 1}">${I.grip}</button>
        ${x.blob ? `<span class="thumb"><img src="${esc(x.url_)}" alt=""></span>` : thumbBox(x.image)}
        <div class="i-body"><input class="input" data-ig="${x.k}" type="url" inputmode="url" maxlength="300" value="${esc(x.url)}" placeholder="https://www.instagram.com/p/…" aria-label="Post link"><p class="err-msg" data-err="ig-${x.k}" hidden></p></div>
        <button class="icon-btn sm" type="button" data-act="ig-rm" data-item="${x.k}" aria-label="Remove post ${i + 1}">${I.x}</button></div>`).join("")}</div>
      ${ig.length < 24 ? `<label class="btn ghost sm add-row">${I.upload}Add a post photo<input type="file" accept="image/*" hidden id="ig-file" multiple></label>` : ""}
      <p class="hint">Save the post's photo from Instagram, add it here, then paste the post's link.</p>`;
    const faqHTML = () => `<div class="items" id="l-faq">${faq.map((x, i) => `<div class="item" data-key="${x.k}">
        <button class="icon-btn handle sm" type="button" data-drag aria-label="Drag question ${i + 1}">${I.grip}</button>
        <div class="i-body"><input class="input" data-fq="${x.k}" maxlength="140" value="${esc(x.q)}" placeholder="Question" aria-label="Question ${i + 1}"><textarea class="textarea" data-fa="${x.k}" rows="3" maxlength="800" placeholder="Answer" aria-label="Answer ${i + 1}">${esc(x.a)}</textarea><p class="err-msg" data-err="faq-${x.k}" hidden></p></div>
        <button class="icon-btn sm" type="button" data-act="faq-rm" data-item="${x.k}" aria-label="Remove question ${i + 1}">${I.x}</button></div>`).join("")}</div>
      ${faq.length < 20 ? `<button class="btn ghost sm add-row" type="button" data-act="faq-add">${I.plus}Add a question</button>` : ""}`;
    const listHTML = kind => kind === "ann" ? annHTML() : kind === "ig" ? igHTML() : faqHTML();
    const drawList = kind => { const box = $(`#sec-${kind}`); box.innerHTML = listHTML(kind); bindList(kind); refresh(); };
    const bindList = kind => {
      const box = $(`#l-${kind}`); if (!box) return;
      sortable(box, ".item", keys => {
        collect();  // keep what was typed before the move
        if (kind === "ann") { const objs = annObjs(); ann = keys.map(k => objs.find(o => o.k === k).t); }
        if (kind === "ig") ig = keys.map(k => ig.find(o => o.k === k));
        if (kind === "faq") faq = keys.map(k => faq.find(o => o.k === k));
        drawList(kind);
      });
      if (kind === "ig") { const inp = $("#ig-file"); if (inp) inp.onchange = async () => { const files = [...inp.files].filter(isImageFile); inp.value = ""; for (const file of files) { try { const r = await processImage(file, 1080); ig.push({ k: `g${uid++}`, url: "", image: "", blob: r.blob, url_: r.url }); } catch { toast(`Couldn't open ${file.name}.`, "err"); } } drawList("ig"); const last = $$("#l-ig [data-ig]").pop(); if (last) last.focus(); }; }
    };

    view.innerHTML = `
      <div class="v-head"><div><h1>Website</h1><p>Contact details, payments, shipping and the home page extras.</p></div></div>
      <div class="ws">
        <nav class="ws-nav" aria-label="Website sections">${secs.map(s => `<a href="#/website" data-jump="${s.id}">${esc(s.title)}</a>`).join("")}</nav>
        <form class="ws-body" id="wform" novalidate autocomplete="off">
          ${secs.map(s => `<section class="panel" id="ws-${s.id}"><h2>${esc(s.title)}</h2>${s.hint ? `<p class="hint">${esc(s.hint)}</p>` : ""}
            ${s.warn ? `<div class="callout warn">${I.alert}<span>${esc(s.warn)}</span></div>` : ""}
            ${s.list ? `<div class="list-sec" id="sec-${s.list}">${listHTML(s.list)}</div>` : s.fields.map(fieldHTML).join("")}</section>`).join("")}
        </form>
      </div>
      <div class="actbar" id="wbar" hidden><span class="note dirty">Unpublished changes</span><button class="btn ghost" type="button" data-act="discard">Discard</button><button class="btn" type="submit" form="wform" id="wgo">Publish changes</button></div>`;
    ["ann", "ig", "faq"].forEach(bindList);

    const collect = () => {
      const out = clone(S.settings);
      $$("input[data-field]", view).forEach(el => {
        const t = el.dataset.t;
        const v = t === "bool" ? el.checked : t === "money" ? num(el.value) : el.value.trim();
        const k = el.dataset.field;
        setAt(out, k, k === "brand.instagram" ? String(v).replace(/^@+/, "") : k === "orders.prefix" ? String(v).toUpperCase() : v);
      });
      $$("[data-ann]", view).forEach(el => { ann[+el.dataset.ann] = el.value.replace(/·/g, " ").replace(/\s+/g, " ").trim(); });
      $$("[data-ig]", view).forEach(el => { const x = ig.find(o => o.k === el.dataset.ig); if (x) x.url = el.value.trim(); });
      $$("[data-fq]", view).forEach(el => { const x = faq.find(o => o.k === el.dataset.fq); if (x) x.q = el.value.trim(); });
      $$("[data-fa]", view).forEach(el => { const x = faq.find(o => o.k === el.dataset.fa); if (x) x.a = el.value.trim(); });
      out.announcement = ann.filter(Boolean).join(" · ");
      out.instagramPosts = ig.map(x => ({ url: x.url, image: x.blob ? `pending:${x.k}` : x.image }));
      out.faq = faq.filter(x => x.q || x.a).map(x => ({ q: x.q, a: x.a }));
      return out;
    };
    const validate = out => {
      const e = {};
      secs.forEach(s => (s.fields || []).forEach(([path, , o]) => {
        if (o.sw) return;
        const v = getAt(out, path);
        const m = o.money ? CHECK.money(v) : o.v ? CHECK[o.v](v ?? "") : "";
        if (m) e[path] = m;
      }));
      ig.forEach(x => { if (!/^https:\/\/(www\.)?instagram\.com\/\S+$/.test(x.url)) e[`ig-${x.k}`] = "Paste the post's link, starting with https://www.instagram.com/"; });
      faq.forEach(x => { if ((x.q || x.a) && !(x.q && x.a)) e[`faq-${x.k}`] = x.q ? "Add the answer, or remove the question." : "Add the question, or remove the answer."; });
      return e;
    };
    const initial = JSON.stringify(collect());
    const isDirty = () => JSON.stringify(collect()) !== initial;
    const refresh = () => {
      const d = isDirty();
      $("#wbar").hidden = !d;
      document.body.classList.toggle("editing", d);
      const prev = $("#ann-prev"); if (prev) prev.textContent = ann.filter(Boolean).join("  ✦  ") || "No messages: the bar is hidden.";
    };
    S.dirty = isDirty;

    view.oninput = e => { if (e.target.matches("[aria-invalid]")) e.target.removeAttribute("aria-invalid"); refresh(); };
    view.onchange = refresh;
    noEnterSubmit($("#wform"));
    view.onclick = async e => {
      const j = e.target.closest("[data-jump]");
      if (j) { e.preventDefault(); $(`#ws-${j.dataset.jump}`).scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      const b = e.target.closest("[data-act]"); if (!b) return;
      collect();
      switch (b.dataset.act) {
        case "ann-add": ann.push(""); drawList("ann"); { const l = $$("#l-ann [data-ann]").pop(); if (l) l.focus(); } break;
        case "ann-rm": ann.splice(+b.dataset.i, 1); drawList("ann"); break;
        case "ig-rm": ig = ig.filter(x => x.k !== b.dataset.item); drawList("ig"); break;
        case "faq-add": faq.push({ k: `f${uid++}`, q: "", a: "" }); drawList("faq"); { const l = $$("#l-faq [data-fq]").pop(); if (l) l.focus(); } break;
        case "faq-rm": faq = faq.filter(x => x.k !== b.dataset.item); drawList("faq"); break;
        case "discard":
          if (await ask({ title: "Discard your changes?", body: "Everything you changed on this page since the last publish will be undone.", ok: "Discard", danger: true })) { S.dirty = null; document.body.classList.remove("editing"); route(); }
          break;
      }
    };
    $("#wform").addEventListener("submit", async e => {
      e.preventDefault();
      const out = collect();
      if (!showErrors(view, validate(out))) { toast("Check the highlighted fields.", "err"); return; }
      const btn = $("#wgo");
      await run(async () => {
        setBusy(btn, true);
        try {
          const blobs = [];
          for (const x of ig) if (x.blob) {
            if (!x.sha) x.sha = await uploadBlob(x.blob);
            x.path = x.path || `images/instagram/${stamp()}${uid++}.jpg`;
            blobs.push({ path: x.path, sha: x.sha });
          }
          out.instagramPosts = ig.map(x => ({ url: x.url, image: x.blob ? x.path : x.image }));
          const before = S.settings;
          const paths = diffPaths(before, out);
          if (!paths.length) { toast("Nothing to publish: no changes."); return; }
          const names = [...new Set(paths.map(p => sectionName(p)))];
          const removed = (before.instagramPosts || []).map(x => x && x.image).filter(img => img && !out.instagramPosts.some(y => y.image === img));
          await publish(`Update website: ${names.join(", ")}`, dd => {
            paths.forEach(p => setAt(dd.settings, p, clone(getAt(out, p) ?? null)));
            return { blobs, remove: removed };
          });
          ig.forEach(x => { if (x.blob) { S.imgCache.set(x.path, x.url_); x.image = x.path; delete x.blob; } });
          toast("Website details published.");
          if (current !== mine) return;
          S.dirty = null; document.body.classList.remove("editing");
          route();
        } finally { setBusy(btn, false); }
      });
    });
    refresh();
  }
  function diffPaths(a, b, pre = "") {
    const out = [];
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
      const x = a ? a[k] : undefined, y = b ? b[k] : undefined, p = pre ? `${pre}.${k}` : k;
      const obj = v => v && typeof v === "object" && !Array.isArray(v);
      if (obj(x) && obj(y)) out.push(...diffPaths(x, y, p));
      else if (!same(x, y)) out.push(p);
    }
    return out;
  }
  function sectionName(path) {
    const top = path.split(".")[0];
    return { announcement: "announcement", brand: "contact details", store: "studio details", payments: "payments", shipping: "shipping", instagramPosts: "Instagram photos", faq: "questions", marketplaces: "marketplaces", orders: "orders" }[top] || top;
  }

  /* ================= Activity ================= */
  async function vActivity(view) {
    const list = await gh.get(gh.r(`/commits?sha=${BRANCH}&per_page=30`));
    const headIsAdmin = list[0] && isAdminCommit(list[0].commit.message) && list[0].parents && list[0].parents.length;
    view.innerHTML = `
      <div class="v-head"><div><h1>Activity</h1><p>Everything published to the website, newest first.</p></div>
        <div class="acts"><a class="btn ghost sm" href="https://github.com/${esc(gh.repo)}/commits/${BRANCH}" target="_blank" rel="noopener">${I.external}Full history</a></div></div>
      ${list.length ? `<div class="acts-list">${list.map((c, i) => {
        const msg = c.commit.message || "", first = msg.split("\n")[0], admin = isAdminCommit(msg);
        const by = (msg.match(/^Edited by (.+) in Moksh admin\s*$/m) || [])[1];
        const who = by || (c.commit.author && c.commit.author.name) || (c.author && c.author.login) || "Someone";
        const when = ago((c.commit.author && c.commit.author.date) || (c.commit.committer && c.commit.committer.date));
        return `<div class="act${admin ? "" : " dev"}"><span class="a-ic">${admin ? (/^Undo:/.test(first) ? I.undo : /^Delete/.test(first) ? I.trash : /^Add/.test(first) ? I.plus : I.edit) : I.code}</span>
          <div style="min-width:0"><div class="a-msg">${esc(first)}</div><div class="a-sub">${esc(who)} · ${esc(when)}${admin ? "" : " · website code"}</div></div>
          ${i === 0 && headIsAdmin ? `<button class="btn ghost sm" type="button" data-act="undo" data-sha="${esc(c.sha)}">${I.undo}Undo</button>` : ""}</div>`;
      }).join("")}</div>` : `<div class="empty">${I.activity}<h2>Nothing yet</h2></div>`}`;
    view.onclick = async e => {
      const b = e.target.closest("[data-act=undo]"); if (!b) return;
      const c = list.find(x => x.sha === b.dataset.sha); if (!c) return;
      const title = c.commit.message.split("\n")[0];
      if (!(await ask({ title: "Undo this change?", body: `"${title}" will be reversed and the website updated.`, ok: "Undo change" }))) return;
      await run(async () => {
        setBusy(b, true, "Undoing…");
        status("busy", "Publishing…");
        try {
          const head = await headSha();
          if (head !== c.sha) throw new Error("Something else was published since. Open Activity again and try once more.");
          const cur = await gh.get(gh.r(`/git/commits/${c.sha}`));
          const parent = await gh.get(gh.r(`/git/commits/${cur.parents[0].sha}`));
          const nc = await gh.post(gh.r("/git/commits"), { message: `Undo: ${title.replace(/^Undo: /, "")}\n\n${trailer()}`, tree: parent.tree.sha, parents: [c.sha], author: await author() });
          await gh.patch(gh.r(`/git/refs/heads/${BRANCH}`), { sha: nc.sha, force: false });
          S.lastPublish = Date.now();
          await loadAll();
          watchDeploy(nc.sha);
          toast("Change undone.");
        } catch (err) { status("fail", "Not published"); throw err; }
        finally { setBusy(b, false); }
      });
      route();
    };
  }

  /* ================= Start ================= */
  async function start() {
    shell();
    current = "";
    if (!location.hash) history.replaceState(null, "", "#/listings");
    await route();
  }
  async function boot() {
    gh.repo = pref.get(K.repo) || guessRepo();
    const key = keyStore.get();
    if (!key) return vSignIn();
    gh.key = key;
    try {
      const [user] = await Promise.all([gh.get("/user").catch(e => { if (e.status === 401) throw e; return null; }), loadAll()]);
      S.user = user;
      S.who = pref.get(K.name) || (user && (user.name || user.login)) || "";
      shell();
      if (!location.hash) history.replaceState(null, "", "#/listings");
      await route();
    } catch (e) {
      if (e.status === 401) { keyStore.clear(); gh.key = ""; return vSignIn("Your access key has expired or was removed. Sign in with a new key."); }
      $("#app").innerHTML = `<div class="signin-main" style="min-height:100vh"><div class="signin-card"><span class="word">${WORD}</span><h1>Couldn't open the admin</h1><p class="signin-err">${esc(explain(e))}</p><p style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="button" id="b-retry">Try again</button><button class="btn ghost" type="button" id="b-out">Sign out</button></p></div></div>`;
      $("#b-retry").onclick = () => location.reload();
      $("#b-out").onclick = signOut;
    }
  }
  boot();
})();
