/* CivicServe shared application logic */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var taka = function (n) { return "৳" + Number(n || 0).toLocaleString("en-IN"); };
  var qs = new URLSearchParams(location.search);

  /* ---------- storage ---------- */
  function load(key, fallback) { try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  var K = { users: "cs_users", session: "cs_session", apps: "cs_applications", reports: "cs_reports", appts: "cs_appointments", pays: "cs_payments", saved: "cs_saved", notifs: "cs_notifications", msgs: "cs_messages", news: "cs_newsletter", seeded: "cs_seeded_v1", draft: "cs_apply_draft" };

  function notify(title, body) {
    var list = load(K.notifs, []);
    list.unshift({ id: Date.now(), title: title, body: body, at: new Date().toISOString(), read: false });
    save(K.notifs, list.slice(0, 40));
  }

  /* seed one existing application so tracking works immediately */
  if (!localStorage.getItem(K.seeded)) {
    var apps = load(K.apps, []);
    if (!apps.some(function (a) { return a.ref === "CS-2026-104827"; })) {
      var submitted = new Date(Date.now() - 4 * 864e5);
      apps.unshift({
        ref: "CS-2026-104827", serviceId: "trade-licence", serviceName: "Trade Licence (New & Renewal)",
        applicant: "MD Tamim Hasan", phone: "01712-345678", email: "", ward: "Ward 12 — Northgate",
        address: "Shop 14, Northgate Market Road", details: "Renewal of trade licence TL-2025-8841 for general retail shop, 2026–27 year.",
        fee: 2500, status: "Under review", owner: "",
        submittedAt: submitted.toISOString(),
        history: [
          { stage: "Received", at: submitted.toISOString(), note: "Application received with all documents." },
          { stage: "Under review", at: new Date(submitted.getTime() + 2 * 864e5).toISOString(), note: "Licence officer is checking premises documents." }
        ]
      });
      save(K.apps, apps);
    }
    localStorage.setItem(K.seeded, "1");
  }

  /* ---------- theme + text size ---------- */
  var theme = localStorage.getItem("cs_theme") || "light";
  document.documentElement.setAttribute("data-theme", theme);
  if (localStorage.getItem("cs_fontsize") === "large") document.documentElement.style.setProperty("--fs", "18.5px");

  /* ---------- toast ---------- */
  function toast(msg, isErr) {
    var box = $("#toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
    var t = document.createElement("div");
    t.className = "toast" + (isErr ? " err" : "");
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, 4600);
  }
  window.csToast = toast;

  /* ---------- header state ---------- */
  function currentUser() {
    var email = load(K.session, "");
    if (!email) return null;
    return load(K.users, []).find(function (u) { return u.email === email; }) || null;
  }
  function renderAuth() {
    var slot = $("#auth-slot");
    if (!slot) return;
    var u = currentUser();
    if (u) {
      slot.innerHTML = '<a class="btn small" href="dashboard.html">' + esc(u.name.split(" ")[0]) + ' · Dashboard</a> <button class="icon-btn" id="logout-btn" type="button">Log out</button>';
      $("#logout-btn").addEventListener("click", function () {
        save(K.session, ""); toast("You have been logged out."); renderAuth();
        if (/dashboard\.html/.test(location.pathname)) location.href = "index.html";
      });
    } else {
      slot.innerHTML = '<a class="icon-btn hide-m" href="login.html" style="text-decoration:none">Log in</a> <a class="btn small amber" href="signup.html">Create account</a>';
    }
  }
  renderAuth();

  var burger = $("#burger"), mainNav = $("#main-nav");
  if (burger && mainNav) burger.addEventListener("click", function () { mainNav.classList.toggle("open"); });
  var themeBtn = $("#theme-btn");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("cs_theme", theme);
    toast(theme === "dark" ? "Dark theme on." : "Light theme on.");
  });
  var fontBtn = $("#font-btn");
  if (fontBtn) fontBtn.addEventListener("click", function () {
    var large = localStorage.getItem("cs_fontsize") === "large";
    localStorage.setItem("cs_fontsize", large ? "normal" : "large");
    document.documentElement.style.setProperty("--fs", large ? "16px" : "18.5px");
    toast(large ? "Text size: normal." : "Text size: larger.");
  });
  $$("nav.main a").forEach(function (a) {
    if (a.getAttribute("href") === location.pathname.split("/").pop()) a.classList.add("active");
  });

  /* ---------- validation helpers ---------- */
  function setErr(input, bad) {
    var f = input.closest(".field");
    if (f) f.classList.toggle("invalid", !!bad);
    return !bad;
  }
  function req(input) { return setErr(input, !input.value.trim()); }
  function emailOk(input) { return setErr(input, !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())); }
  function phoneOk(input) { return setErr(input, input.value.replace(/\D/g, "").length < 10); }
  window.csValidate = { req: req, emailOk: emailOk, phoneOk: phoneOk, setErr: setErr };

  /* ---------- password hashing ---------- */
  function simpleHash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) { var ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }
  function hashPassword(password, salt) {
    var text = salt + "::" + password;
    if (window.crypto && crypto.subtle && window.isSecureContext !== false) {
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      }).catch(function () { return simpleHash(text); });
    }
    return Promise.resolve(simpleHash(text));
  }
  function newSalt() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

  /* ---------- shared service card ---------- */
  function catName(id) { var c = (window.CS_CATEGORIES || []).find(function (x) { return x.id === id; }); return c ? c.name : id; }
  function isSaved(id) { return load(K.saved, []).indexOf(id) >= 0; }
  function serviceCard(s) {
    return '<article class="card svc-card">' +
      '<span class="cat">' + esc(catName(s.cat)) + '</span>' +
      '<h3><a href="service.html?id=' + s.id + '">' + esc(s.name) + '</a></h3>' +
      '<p>' + esc(s.desc.slice(0, 118)) + '…</p>' +
      '<div class="meta"><span>Fee <b>' + (s.fee ? taka(s.fee) : "Free") + '</b></span><span><b>' + s.days + '</b> working days</span><span>★ <b>' + s.rating + '</b> (' + s.reviews.toLocaleString() + ')</span></div>' +
      '<div class="card-actions"><a class="btn small" href="apply.html?service=' + s.id + '">Apply</a>' +
      '<a class="btn small ghost" href="service.html?id=' + s.id + '">Details</a>' +
      '<button type="button" class="save-btn' + (isSaved(s.id) ? " saved" : "") + '" data-save="' + s.id + '">' + (isSaved(s.id) ? "★ Saved" : "☆ Save") + '</button></div></article>';
  }
  function bindSaveButtons(root) {
    $$("[data-save]", root || document).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-save");
        var list = load(K.saved, []);
        var i = list.indexOf(id);
        if (i >= 0) { list.splice(i, 1); toast("Removed from your saved services."); }
        else { list.push(id); toast("Saved. Find it anytime in your dashboard."); }
        save(K.saved, list);
        btn.classList.toggle("saved", i < 0);
        btn.textContent = i < 0 ? "★ Saved" : "☆ Save";
      });
    });
  }
  window.csServiceCard = serviceCard; window.csBindSave = bindSaveButtons; window.csTaka = taka; window.csEsc = esc;

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function statusBadge(status) {
    var cls = /approved|ready|resolved|paid|confirmed|completed/i.test(status) ? "ok" : /review|verification|progress|scheduled/i.test(status) ? "warn" : /withdrawn|cancelled|rejected/i.test(status) ? "bad" : "";
    return '<span class="badge ' + cls + '">' + esc(status) + '</span>';
  }
  window.csFmtDate = fmtDate; window.csStatusBadge = statusBadge;

  /* ---------- home page ---------- */
  var heroSearch = $("#hero-search");
  if (heroSearch) heroSearch.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = $("#hero-q").value.trim();
    location.href = "services.html" + (q ? "?q=" + encodeURIComponent(q) : "");
  });
  var catGrid = $("#cat-grid");
  if (catGrid) catGrid.innerHTML = window.CS_CATEGORIES.map(function (c) {
    var n = window.CS_SERVICES.filter(function (s) { return s.cat === c.id; }).length;
    return '<a class="cat-card" href="services.html?cat=' + c.id + '"><span class="ico">' + c.icon + '</span><h3>' + esc(c.name) + '</h3><p>' + esc(c.blurb) + '</p><p style="margin-top:8px"><b>' + n + ' services →</b></p></a>';
  }).join("");
  var popGrid = $("#popular-grid");
  if (popGrid) {
    popGrid.innerHTML = window.CS_SERVICES.slice().sort(function (a, b) { return b.popular - a.popular; }).slice(0, 6).map(serviceCard).join("");
    bindSaveButtons(popGrid);
  }
  $$("[data-count]").forEach(function (el) {
    var target = parseInt(el.getAttribute("data-count"), 10), start = null;
    function tick(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / 1400);
      el.textContent = Math.round(target * p).toLocaleString("en-IN") + (el.getAttribute("data-suffix") || "");
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  var newsForm = $("#newsletter-form");
  if (newsForm) newsForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var input = $("#newsletter-email");
    if (!emailOk(input)) { toast("Please enter a valid email address.", true); return; }
    var list = load(K.news, []);
    if (list.indexOf(input.value.trim()) < 0) list.push(input.value.trim());
    save(K.news, list);
    input.value = "";
    toast("Subscribed. City notices will reach your inbox every Friday.");
    notify("Newsletter subscribed", "You will receive Riverbend City notices every Friday.");
  });

  /* ---------- services directory ---------- */
  var svcGrid = $("#services-grid");
  if (svcGrid) {
    var state = { q: qs.get("q") || "", cat: qs.get("cat") || "all", sort: "popular" };
    var searchInput = $("#svc-search"), sortSel = $("#svc-sort"), countEl = $("#svc-count");
    if (searchInput) searchInput.value = state.q;
    var chipsBox = $("#svc-chips");
    function renderChips() {
      var all = [{ id: "all", name: "All services" }].concat(window.CS_CATEGORIES);
      chipsBox.innerHTML = all.map(function (c) {
        return '<button type="button" class="chip' + (state.cat === c.id ? " active" : "") + '" data-cat="' + c.id + '">' + esc(c.name) + '</button>';
      }).join("");
      $$("[data-cat]", chipsBox).forEach(function (b) {
        b.addEventListener("click", function () { state.cat = b.getAttribute("data-cat"); renderChips(); render(); });
      });
    }
    function render() {
      var list = window.CS_SERVICES.filter(function (s) {
        var matchCat = state.cat === "all" || s.cat === state.cat;
        var q = state.q.toLowerCase();
        var matchQ = !q || (s.name + " " + s.desc + " " + catName(s.cat)).toLowerCase().indexOf(q) >= 0;
        return matchCat && matchQ;
      });
      if (state.sort === "popular") list.sort(function (a, b) { return b.popular - a.popular; });
      if (state.sort === "fee") list.sort(function (a, b) { return a.fee - b.fee; });
      if (state.sort === "days") list.sort(function (a, b) { return a.days - b.days; });
      if (state.sort === "rating") list.sort(function (a, b) { return b.rating - a.rating; });
      countEl.textContent = list.length + (list.length === 1 ? " service" : " services") + " found";
      svcGrid.innerHTML = list.length ? list.map(serviceCard).join("")
        : '<div class="card empty" style="grid-column:1/-1"><span class="ico">🔍</span><h3>No service matches that search</h3><p>Try a shorter word, or browse a category above.</p><button class="btn" id="svc-reset" type="button">Show all services</button></div>';
      bindSaveButtons(svcGrid);
      var reset = $("#svc-reset");
      if (reset) reset.addEventListener("click", function () { state.q = ""; state.cat = "all"; searchInput.value = ""; renderChips(); render(); });
    }
    if (searchInput) searchInput.addEventListener("input", function () { state.q = searchInput.value; render(); });
    if (sortSel) sortSel.addEventListener("change", function () { state.sort = sortSel.value; render(); });
    renderChips(); render();
  }

  /* ---------- service detail ---------- */
  var detailBox = $("#service-detail");
  if (detailBox) {
    var svc = window.CS_SERVICES.find(function (s) { return s.id === qs.get("id"); }) || window.CS_SERVICES[0];
    document.title = svc.name + " — CivicServe";
    var baseFee = svc.fee, serviceCharge = svc.fee ? Math.max(20, Math.round(svc.fee * 0.04)) : 0;
    detailBox.innerHTML =
      '<p><a href="services.html">← All services</a> · <span class="badge">' + esc(catName(svc.cat)) + '</span></p>' +
      '<h1 style="margin:8px 0">' + esc(svc.name) + '</h1>' +
      '<p style="color:var(--muted);max-width:720px">' + esc(svc.desc) + '</p>' +
      '<div class="meta" style="border:none;padding:0;margin:16px 0 26px"><span>Fee <b>' + (svc.fee ? taka(svc.fee) : "Free") + '</b></span><span>Processing <b>' + svc.days + ' working days</b></span><span>Resident rating <b>★ ' + svc.rating + '</b> from ' + svc.reviews.toLocaleString() + ' reviews</span></div>' +
      '<div class="split"><div>' +
      '<div class="card" style="margin-bottom:18px"><h3>Who can apply</h3><ul>' + svc.eligibility.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + '</ul></div>' +
      '<div class="card" style="margin-bottom:18px"><h3>Required documents</h3><p style="color:var(--muted)">Tick each document as you gather it — your checklist is kept on this device.</p>' +
      svc.docs.map(function (d, i) { return '<label class="check"><input type="checkbox" data-doc="' + svc.id + ':' + i + '"><span>' + esc(d) + '</span></label>'; }).join("") + '</div>' +
      '<div class="card"><h3>How it works</h3><ol class="timeline">' +
      ["Apply online or at a service centre", "We verify your documents", "Pay the fee if one applies", "Collect your document or receive the service"].map(function (s, i) {
        return '<li class="done"><span class="t-dot">' + (i + 1) + '</span><div><h4>' + s + '</h4><p>' + ["The form takes about ten minutes.", "Most checks finish within " + Math.max(1, svc.days - 2) + " working days.", svc.fee ? "Pay by mobile banking, card or cash." : "This service is free of charge.", "We notify you the moment it is ready."][i] + '</p></div></li>';
      }).join("") + '</ol></div></div>' +
      '<aside><div class="card"><h3>Fee breakdown</h3><table>' +
      '<tr><td>Service fee</td><td style="text-align:right">' + taka(baseFee) + '</td></tr>' +
      '<tr><td>Processing charge</td><td style="text-align:right">' + taka(serviceCharge) + '</td></tr>' +
      '<tr class="total"><td>Total payable</td><td style="text-align:right">' + taka(baseFee + serviceCharge) + '</td></tr></table>' +
      '<p style="color:var(--muted);font-size:.9rem">Pay online after approval, or in cash at any service centre. No payment is taken before your documents are accepted.</p>' +
      '<a class="btn amber" style="width:100%" href="apply.html?service=' + svc.id + '">Apply now</a>' +
      '<button type="button" class="save-btn' + (isSaved(svc.id) ? " saved" : "") + '" data-save="' + svc.id + '" style="width:100%;margin-top:10px">' + (isSaved(svc.id) ? "★ Saved to your list" : "☆ Save for later") + '</button>' +
      '<p style="margin-top:14px"><a href="appointments.html">Prefer in person? Book an appointment →</a></p></div></aside></div>' +
      '<h2 style="margin:40px 0 18px">Related services</h2><div class="grid3">' +
      window.CS_SERVICES.filter(function (s) { return s.cat === svc.cat && s.id !== svc.id; }).concat(window.CS_SERVICES.filter(function (s) { return s.cat !== svc.cat; })).slice(0, 3).map(serviceCard).join("") + '</div>';
    bindSaveButtons(detailBox);
    var docState = load("cs_doc_checks", {});
    $$("[data-doc]", detailBox).forEach(function (cb) {
      cb.checked = !!docState[cb.getAttribute("data-doc")];
      cb.addEventListener("change", function () { docState[cb.getAttribute("data-doc")] = cb.checked; save("cs_doc_checks", docState); });
    });
  }

  /* ---------- apply flow ---------- */
  var applyRoot = $("#apply-root");
  if (applyRoot) {
    var svcId = qs.get("service") || "birth-certificate";
    var svc2 = window.CS_SERVICES.find(function (s) { return s.id === svcId; }) || window.CS_SERVICES[0];
    var user = currentUser();
    var draft = load(K.draft, {});
    if (draft.serviceId !== svc2.id) draft = { serviceId: svc2.id };
    var step = 1;
    $("#apply-title").textContent = svc2.name;
    $("#apply-meta").textContent = (svc2.fee ? "Fee " + taka(svc2.fee) : "Free service") + " · about " + svc2.days + " working days · " + catName(svc2.cat);
    var wardSel = $("#ap-ward");
    wardSel.innerHTML = window.CS_WARDS.map(function (w) { return '<option>' + esc(w) + '</option>'; }).join("");
    var fields = { name: $("#ap-name"), phone: $("#ap-phone"), email: $("#ap-email"), nid: $("#ap-nid"), ward: wardSel, address: $("#ap-address"), details: $("#ap-details"), forWhom: $("#ap-for") };
    if (user) { fields.name.value = draft.name || user.name || ""; fields.phone.value = draft.phone || user.phone || ""; fields.email.value = draft.email || user.email || ""; fields.address.value = draft.address || user.address || ""; }
    ["name", "phone", "email", "nid", "address", "details"].forEach(function (k) { if (draft[k] && !fields[k].value) fields[k].value = draft[k]; });
    if (draft.ward) wardSel.value = draft.ward;
    var docsBox = $("#ap-docs");
    docsBox.innerHTML = svc2.docs.map(function (d, i) {
      return '<label class="check"><input type="checkbox" class="ap-doc" value="' + esc(d) + '"><span>' + esc(d) + '<small>I have this document ready to show</small></span></label>';
    }).join("");
    function autosave() {
      var d = { serviceId: svc2.id };
      Object.keys(fields).forEach(function (k) { d[k] = fields[k].value; });
      save(K.draft, d);
      var note = $("#draft-note"); if (note) note.textContent = "Draft saved on this device at " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) + ".";
    }
    Object.keys(fields).forEach(function (k) { fields[k].addEventListener("input", autosave); fields[k].addEventListener("change", autosave); });
    function showStep(n) {
      step = n;
      [1, 2, 3, 4].forEach(function (i) { $("#apply-step-" + i).style.display = i === n ? "block" : "none"; });
      $("#apply-progress").style.width = (n * 25) + "%";
      $("#apply-step-label").textContent = "Step " + n + " of 4 — " + ["Applicant details", "Service details", "Documents & declaration", "Review & submit"][n - 1];
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    function validStep(n) {
      if (n === 1) return [req(fields.name), phoneOk(fields.phone), emailOk(fields.email), setErr(fields.nid, fields.nid.value.replace(/\D/g, "").length < 10)].every(Boolean);
      if (n === 2) return [req(fields.address), req(fields.details)].every(Boolean);
      if (n === 3) {
        var allDocs = $$(".ap-doc", docsBox).every(function (c) { return c.checked; });
        var declared = $("#ap-declare").checked;
        if (!allDocs) toast("Please confirm each required document is ready.", true);
        else if (!declared) toast("Please accept the declaration to continue.", true);
        return allDocs && declared;
      }
      return true;
    }
    $$("[data-next]").forEach(function (b) { b.addEventListener("click", function () { if (validStep(step)) { if (step === 3) renderReview(); showStep(step + 1); } }); });
    $$("[data-back]").forEach(function (b) { b.addEventListener("click", function () { showStep(Math.max(1, step - 1)); }); });
    function renderReview() {
      $("#apply-review").innerHTML = '<dl class="kv">' +
        "<dt>Service</dt><dd>" + esc(svc2.name) + "</dd>" +
        "<dt>Applicant</dt><dd>" + esc(fields.name.value) + " (" + esc(fields.forWhom.value) + ")</dd>" +
        "<dt>Phone</dt><dd>" + esc(fields.phone.value) + "</dd>" +
        "<dt>Email</dt><dd>" + esc(fields.email.value) + "</dd>" +
        "<dt>Ward</dt><dd>" + esc(fields.ward.value) + "</dd>" +
        "<dt>Address</dt><dd>" + esc(fields.address.value) + "</dd>" +
        "<dt>Details</dt><dd>" + esc(fields.details.value) + "</dd>" +
        "<dt>Fee payable</dt><dd>" + (svc2.fee ? taka(svc2.fee) + " after approval" : "Free") + "</dd></dl>";
    }
    $("#apply-submit").addEventListener("click", function () {
      var ref = "CS-2026-" + Math.floor(100000 + Math.random() * 900000);
      var app = {
        ref: ref, serviceId: svc2.id, serviceName: svc2.name, applicant: fields.name.value.trim(),
        phone: fields.phone.value.trim(), email: fields.email.value.trim(), ward: fields.ward.value,
        address: fields.address.value.trim(), details: fields.details.value.trim(), fee: svc2.fee,
        status: "Received", owner: user ? user.email : fields.email.value.trim(),
        submittedAt: new Date().toISOString(),
        history: [{ stage: "Received", at: new Date().toISOString(), note: "Application received. A confirmation was sent to " + fields.email.value.trim() + "." }]
      };
      var apps = load(K.apps, []); apps.unshift(app); save(K.apps, apps);
      localStorage.removeItem(K.draft);
      notify("Application submitted", svc2.name + " · reference " + ref);
      $("#apply-form-wrap").style.display = "none";
      var done = $("#apply-success");
      done.style.display = "block";
      done.innerHTML = '<div class="card success-box"><div class="big-ico">✓</div><h2>Application submitted</h2>' +
        '<p>Your reference number is</p><div class="ref-code">' + ref + '</div>' +
        '<p style="color:var(--muted)">' + esc(svc2.name) + ' for ' + esc(app.applicant) + '. Expected completion within ' + svc2.days + ' working days. Keep the reference safe — you need it to track progress.</p>' +
        '<p><a class="btn" href="track.html?ref=' + ref + '">Track this application</a> <a class="btn ghost" href="services.html">Browse more services</a></p></div>';
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    showStep(1);
  }

  /* ---------- tracking ---------- */
  function findRecord(ref) {
    ref = ref.trim().toUpperCase();
    var app = load(K.apps, []).find(function (a) { return a.ref === ref; });
    if (app) return { kind: "application", rec: app };
    var rep = load(K.reports, []).find(function (r) { return r.ref === ref; });
    if (rep) return { kind: "report", rec: rep };
    return null;
  }
  function stageTimeline(rec, stages) {
    var currentIdx = stages.indexOf(rec.status);
    if (currentIdx < 0) currentIdx = 0;
    return '<ol class="timeline">' + stages.map(function (stage, i) {
      var hist = (rec.history || []).find(function (h) { return h.stage === stage; });
      var cls = i < currentIdx || rec.status === stages[stages.length - 1] && i <= currentIdx ? "done" : i === currentIdx ? "now" : "";
      var when = hist ? fmtDate(hist.at) : i > currentIdx ? "Expected within " + (i - currentIdx) * 2 + " working days" : "";
      return '<li class="' + cls + '"><span class="t-dot">' + (cls === "done" ? "✓" : i + 1) + '</span><div><h4>' + stage + '</h4><p>' + esc(when) + (hist && hist.note ? " — " + esc(hist.note) : "") + '</p></div></li>';
    }).join("") + '</ol>';
  }
  var trackForm = $("#track-form");
  if (trackForm) {
    var resultBox = $("#track-result"), recentBox = $("#track-recent");
    function renderRecent() {
      var items = load(K.apps, []).slice(0, 4).map(function (a) { return { ref: a.ref, title: a.serviceName, status: a.status, at: a.submittedAt }; })
        .concat(load(K.reports, []).slice(0, 2).map(function (r) { return { ref: r.ref, title: "Problem report — " + r.category, status: r.status, at: r.submittedAt }; }));
      recentBox.innerHTML = items.length ? items.map(function (i) {
        return '<div class="list-row"><div><h4>' + esc(i.title) + '</h4><p>' + esc(i.ref) + ' · submitted ' + fmtDate(i.at) + '</p></div><div>' + statusBadge(i.status) + ' <button class="btn small ghost" data-track="' + esc(i.ref) + '" type="button">Track</button></div></div>';
      }).join("") : '<div class="empty"><span class="ico">🗂️</span><p>No applications on this device yet.</p><a class="btn" href="services.html">Apply for a service</a></div>';
      $$("[data-track]", recentBox).forEach(function (b) { b.addEventListener("click", function () { $("#track-ref").value = b.getAttribute("data-track"); doTrack(b.getAttribute("data-track")); }); });
    }
    function doTrack(ref) {
      var found = findRecord(ref || "");
      if (!found) {
        resultBox.innerHTML = '<div class="card empty"><span class="ico">🔎</span><h3>We could not find that reference</h3><p>Check the number on your receipt — applications start with CS and problem reports with RP, for example CS-2026-104827. If you applied at a service centre, the reference is printed at the top of your paper receipt.</p><a class="btn ghost" href="contact.html">Contact the helpline</a></div>';
        return;
      }
      var rec = found.rec;
      var stages = found.kind === "application" ? ["Received", "Under review", "Verification", "Approved / Ready"] : ["Received", "Crew assigned", "Work in progress", "Resolved"];
      resultBox.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><span class="badge">' + esc(rec.ref) + '</span><h2 style="margin:8px 0 4px">' + esc(found.kind === "application" ? rec.serviceName : "Problem report — " + rec.category) + '</h2><p style="color:var(--muted);margin:0">Submitted ' + fmtDate(rec.submittedAt) + (rec.ward ? " · " + esc(rec.ward) : "") + '</p></div>' + statusBadge(rec.status) + '</div>' +
        '<hr style="border:none;border-top:1px solid var(--border);margin:20px 0">' + stageTimeline(rec, stages) +
        '<dl class="kv">' + (found.kind === "application"
          ? "<dt>Applicant</dt><dd>" + esc(rec.applicant) + "</dd><dt>Address</dt><dd>" + esc(rec.address) + "</dd><dt>Fee</dt><dd>" + (rec.fee ? taka(rec.fee) + " payable after approval" : "Free") + "</dd>"
          : "<dt>Location</dt><dd>" + esc(rec.location) + "</dd><dt>Urgency</dt><dd>" + esc(rec.urgency) + "</dd><dt>Description</dt><dd>" + esc(rec.description) + "</dd>") + '</dl></div>';
      resultBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    trackForm.addEventListener("submit", function (e) { e.preventDefault(); doTrack($("#track-ref").value); });
    renderRecent();
    if (qs.get("ref")) { $("#track-ref").value = qs.get("ref"); doTrack(qs.get("ref")); }
  }

  /* ---------- report a problem ---------- */
  var reportForm = $("#report-form");
  if (reportForm) {
    var chosen = "Pothole / road damage";
    $$("[data-report-cat]").forEach(function (card) {
      card.addEventListener("click", function () {
        $$("[data-report-cat]").forEach(function (c) { c.classList.remove("sel"); });
        card.classList.add("sel"); chosen = card.getAttribute("data-report-cat");
      });
    });
    var wardSel2 = $("#rp-ward");
    wardSel2.innerHTML = window.CS_WARDS.map(function (w) { return '<option>' + esc(w) + '</option>'; }).join("");
    reportForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var loc = $("#rp-location"), desc = $("#rp-desc"), name = $("#rp-name"), phone = $("#rp-phone");
      var ok = [req(loc), setErr(desc, desc.value.trim().length < 12), req(name), phoneOk(phone)].every(Boolean);
      if (!ok) { toast("Please complete the highlighted fields. Description needs at least 12 characters.", true); return; }
      var photo = $("#rp-photo");
      var ref = "RP-2026-" + Math.floor(100000 + Math.random() * 900000);
      var rec = {
        ref: ref, category: chosen, ward: wardSel2.value, location: loc.value.trim(), description: desc.value.trim(),
        urgency: $("#rp-urgency").value, reporter: name.value.trim(), phone: phone.value.trim(),
        photoName: photo && photo.files && photo.files[0] ? photo.files[0].name : "",
        status: "Received", submittedAt: new Date().toISOString(),
        history: [{ stage: "Received", at: new Date().toISOString(), note: "Report logged and sent to the " + wardSel2.value.split(" — ")[0] + " works team." }]
      };
      var list = load(K.reports, []); list.unshift(rec); save(K.reports, list);
      notify("Problem report received", chosen + " · reference " + ref);
      reportForm.style.display = "none";
      var done = $("#report-success");
      done.style.display = "block";
      done.innerHTML = '<div class="card success-box"><div class="big-ico">✓</div><h2>Thank you — report received</h2><p>Your report reference is</p><div class="ref-code">' + ref + '</div>' +
        '<p style="color:var(--muted)">' + esc(chosen) + ' at ' + esc(rec.location) + ', ' + esc(rec.ward) + '. The works team reviews new reports every morning; urgent hazards are visited within 48 hours.</p>' +
        '<p><a class="btn" href="track.html?ref=' + ref + '">Track this report</a> <a class="btn ghost" href="report.html">Report another problem</a></p></div>';
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ---------- appointments ---------- */
  var apptRoot = $("#appt-root");
  if (apptRoot) {
    var officeSel = $("#appt-office"), svcSel = $("#appt-service");
    officeSel.innerHTML = window.CS_OFFICES.map(function (o) { return '<option value="' + o.id + '">' + esc(o.name) + ' — ' + esc(o.area) + '</option>'; }).join("");
    svcSel.innerHTML = window.CS_SERVICES.map(function (s) { return '<option>' + esc(s.name) + '</option>'; }).join("");
    var selDate = "", selSlot = "";
    var dateStrip = $("#appt-dates"), slotGrid = $("#appt-slots");
    var days = [];
    for (var i = 1; days.length < 14; i++) {
      var d = new Date(Date.now() + i * 864e5);
      if (d.getDay() === 5) continue; /* Friday closed */
      days.push(d);
    }
    function dateKey(d) { return d.toISOString().slice(0, 10); }
    function renderDates() {
      dateStrip.innerHTML = days.map(function (d) {
        var key = dateKey(d);
        return '<button type="button" class="date-chip' + (selDate === key ? " sel" : "") + '" data-date="' + key + '"><small>' + d.toLocaleDateString("en-GB", { weekday: "short" }) + '</small>' + d.getDate() + ' ' + d.toLocaleDateString("en-GB", { month: "short" }) + '</button>';
      }).join("");
      $$("[data-date]", dateStrip).forEach(function (b) { b.addEventListener("click", function () { selDate = b.getAttribute("data-date"); selSlot = ""; renderDates(); renderSlots(); }); });
    }
    function renderSlots() {
      if (!selDate) { slotGrid.innerHTML = '<p style="color:var(--muted)">Choose a date first to see available times.</p>'; return; }
      var takenSeed = (selDate + officeSel.value).split("").reduce(function (a, c) { return a + c.charCodeAt(0); }, 0);
      var times = ["9:00 AM", "9:40 AM", "10:20 AM", "11:00 AM", "11:40 AM", "12:20 PM", "2:00 PM", "2:40 PM", "3:20 PM", "4:00 PM"];
      var booked = load(K.appts, []).filter(function (a) { return a.date === selDate && a.officeId === officeSel.value && a.status !== "Cancelled"; }).map(function (a) { return a.slot; });
      slotGrid.innerHTML = times.map(function (t, idx) {
        var taken = booked.indexOf(t) >= 0 || (takenSeed + idx * 7) % 4 === 0;
        return '<button type="button" class="slot' + (selSlot === t ? " sel" : "") + (taken ? " taken" : "") + '" data-slot="' + t + '"' + (taken ? " disabled" : "") + '>' + t + (taken ? "<br><small>Booked</small>" : "") + '</button>';
      }).join("");
      $$("[data-slot]", slotGrid).forEach(function (b) { b.addEventListener("click", function () { selSlot = b.getAttribute("data-slot"); renderSlots(); }); });
    }
    officeSel.addEventListener("change", function () { selSlot = ""; renderSlots(); });
    renderDates(); renderSlots();
    function renderMyAppts() {
      var box = $("#my-appts");
      var list = load(K.appts, []);
      box.innerHTML = list.length ? list.map(function (a) {
        return '<div class="list-row"><div><h4>' + esc(a.service) + '</h4><p>' + esc(a.officeName) + ' · ' + fmtDate(a.date) + ' at ' + esc(a.slot) + ' · Token <b>' + esc(a.token) + '</b></p></div><div>' + statusBadge(a.status) + (a.status !== "Cancelled" ? ' <button class="btn small ghost" data-cancel-appt="' + a.id + '" type="button">Cancel</button>' : "") + '</div></div>';
      }).join("") : '<div class="empty"><span class="ico">📅</span><p>No appointments booked yet.</p></div>';
      $$("[data-cancel-appt]", box).forEach(function (b) {
        b.addEventListener("click", function () {
          var all = load(K.appts, []);
          var rec = all.find(function (a) { return String(a.id) === b.getAttribute("data-cancel-appt"); });
          if (rec) { rec.status = "Cancelled"; save(K.appts, all); toast("Appointment cancelled. The slot is free for others."); renderMyAppts(); renderSlots(); }
        });
      });
    }
    renderMyAppts();
    $("#appt-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("#appt-name"), phone = $("#appt-phone");
      if (![req(name), phoneOk(phone)].every(Boolean)) { toast("Please add your name and a valid phone number.", true); return; }
      if (!selDate || !selSlot) { toast("Please choose a date and a time slot.", true); return; }
      var office = window.CS_OFFICES.find(function (o) { return o.id === officeSel.value; });
      var token = office.id.slice(0, 2).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900);
      var rec = { id: Date.now(), officeId: office.id, officeName: office.name, service: svcSel.value, date: selDate, slot: selSlot, name: name.value.trim(), phone: phone.value.trim(), token: token, status: "Confirmed" };
      var list = load(K.appts, []); list.unshift(rec); save(K.appts, list);
      notify("Appointment confirmed", office.name + " · " + fmtDate(selDate) + " " + selSlot + " · token " + token);
      var done = $("#appt-success");
      done.style.display = "block";
      done.innerHTML = '<div class="card success-box"><div class="big-ico">📅</div><h2>Appointment confirmed</h2><div class="ref-code">Token ' + token + '</div>' +
        '<p style="color:var(--muted)">' + esc(rec.service) + ' at ' + esc(office.name) + '<br>' + fmtDate(selDate) + ' at ' + esc(selSlot) + ' · ' + esc(office.address) + '<br>Please arrive 10 minutes early with your national ID and documents.</p></div>';
      selSlot = ""; renderSlots(); renderMyAppts();
      done.scrollIntoView({ behavior: "smooth" });
    });
  }

  /* ---------- bills ---------- */
  var billForm = $("#bill-form");
  if (billForm) {
    var currentBill = null;
    function billFor(account) {
      var seed = account.split("").reduce(function (a, c) { return a * 31 + c.charCodeAt(0); }, 7);
      var rnd = function (n) { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
      var waterUnits = 8 + rnd(22), water = waterUnits * 18, waste = 150, holding = 420 + rnd(900), sewer = Math.round(water * 0.25);
      return { account: account, month: new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" }), waterUnits: waterUnits,
        lines: [["Water (" + waterUnits + " units)", water], ["Sewerage charge", sewer], ["Waste collection", waste], ["Holding tax (monthly instalment)", holding]],
        total: water + sewer + waste + holding, due: fmtDate(new Date(Date.now() + 12 * 864e5).toISOString()) };
    }
    function renderHistory() {
      var box = $("#pay-history");
      var list = load(K.pays, []);
      box.innerHTML = list.length ? '<table><tr><th>Date</th><th>Account</th><th>Amount</th><th>Transaction</th></tr>' + list.map(function (p) {
        return '<tr><td>' + fmtDate(p.at) + '</td><td>' + esc(p.account) + '</td><td>' + taka(p.amount) + '</td><td>' + esc(p.txn) + '</td></tr>';
      }).join("") + '</table>' : '<div class="empty"><span class="ico">🧾</span><p>No payments yet on this device. Paid bills will appear here with receipts.</p></div>';
    }
    renderHistory();
    billForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var acc = $("#bill-account");
      if (setErr(acc, acc.value.replace(/\D/g, "").length < 8) === false) { toast("Enter the account number from your bill (at least 8 digits).", true); return; }
      currentBill = billFor(acc.value.replace(/\D/g, ""));
      var box = $("#bill-result");
      box.style.display = "block";
      box.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px"><div><h3 style="margin:0">Bill for ' + esc(currentBill.month) + '</h3><p style="color:var(--muted);margin:4px 0">Account ' + esc(currentBill.account) + ' · due by ' + currentBill.due + '</p></div><span class="badge warn">Unpaid</span></div>' +
        '<table style="margin-top:14px">' + currentBill.lines.map(function (l) { return '<tr><td>' + esc(l[0]) + '</td><td style="text-align:right">' + taka(l[1]) + '</td></tr>'; }).join("") +
        '<tr class="total"><td>Total due</td><td style="text-align:right">' + taka(currentBill.total) + '</td></tr></table>' +
        '<div class="field" style="margin-top:16px"><label for="pay-method">Payment method</label><select id="pay-method"><option>Mobile banking (bKash / Nagad / Rocket)</option><option>Debit / credit card</option><option>Bank transfer</option></select></div>' +
        '<button class="btn amber" id="pay-btn" type="button" style="width:100%">Pay ' + taka(currentBill.total) + ' now</button>' +
        '<p style="color:var(--muted);font-size:.88rem">A receipt with transaction ID is issued instantly. Paying the full year of holding tax by 31 March earns a 5% rebate.</p></div>';
      $("#pay-btn").addEventListener("click", function () {
        var txn = "TXN" + Date.now().toString().slice(-8) + Math.floor(10 + Math.random() * 90);
        var list = load(K.pays, []);
        list.unshift({ account: currentBill.account, amount: currentBill.total, txn: txn, method: $("#pay-method").value, at: new Date().toISOString() });
        save(K.pays, list);
        notify("Bill paid", taka(currentBill.total) + " · transaction " + txn);
        box.innerHTML = '<div class="card success-box"><div class="big-ico">✓</div><h2>Payment successful</h2><div class="ref-code">' + txn + '</div>' +
          '<p style="color:var(--muted)">' + taka(currentBill.total) + ' paid for account ' + esc(currentBill.account) + ' (' + esc(currentBill.month) + ').<br>Keep this transaction ID as your receipt.</p>' +
          '<button class="btn ghost" type="button" onclick="window.print()">Print receipt</button></div>';
        renderHistory();
      });
      box.scrollIntoView({ behavior: "smooth" });
    });
  }

  /* ---------- notices ---------- */
  var noticeGrid = $("#notices-grid");
  if (noticeGrid) {
    var nState = { q: "", cat: "all" };
    var cats = ["all"].concat(Array.from(new Set(window.CS_NOTICES.map(function (n) { return n.cat; }))));
    var chips = $("#notice-chips");
    function renderNoticeChips() {
      chips.innerHTML = cats.map(function (c) { return '<button type="button" class="chip' + (nState.cat === c ? " active" : "") + '" data-ncat="' + c + '">' + (c === "all" ? "All notices" : c) + '</button>'; }).join("");
      $$("[data-ncat]", chips).forEach(function (b) { b.addEventListener("click", function () { nState.cat = b.getAttribute("data-ncat"); renderNoticeChips(); renderNotices(); }); });
    }
    function renderNotices() {
      var list = window.CS_NOTICES.filter(function (n) {
        return (nState.cat === "all" || n.cat === nState.cat) && (!nState.q || (n.title + " " + n.body).toLowerCase().indexOf(nState.q.toLowerCase()) >= 0);
      });
      noticeGrid.innerHTML = list.length ? list.map(function (n) {
        return '<article class="card"><span class="badge amber">' + esc(n.cat) + '</span> <span style="color:var(--muted);font-size:.88rem">' + fmtDate(n.date) + '</span><h3 style="margin:10px 0 6px">' + esc(n.title) + '</h3><p style="color:var(--muted)">' + esc(n.body.slice(0, 140)) + '…</p><button class="btn small ghost" data-notice="' + n.id + '" type="button">Read full notice</button></article>';
      }).join("") : '<div class="card empty" style="grid-column:1/-1"><span class="ico">📰</span><h3>No notices match</h3><p>Try another category or search word.</p></div>';
      $$("[data-notice]", noticeGrid).forEach(function (b) {
        b.addEventListener("click", function () {
          var n = window.CS_NOTICES.find(function (x) { return x.id === b.getAttribute("data-notice"); });
          $("#notice-modal-body").innerHTML = '<span class="badge amber">' + esc(n.cat) + '</span> <span style="color:var(--muted)">' + fmtDate(n.date) + '</span><h2>' + esc(n.title) + '</h2><p>' + esc(n.body) + '</p><p style="color:var(--muted)">Questions? Call the CivicServe helpline on <b>+880 1700-100100</b> (8:00 AM – 10:00 PM daily).</p>';
          $("#notice-modal").classList.add("show");
        });
      });
    }
    $("#notice-search").addEventListener("input", function () { nState.q = this.value; renderNotices(); });
    $("#notice-modal-close").addEventListener("click", function () { $("#notice-modal").classList.remove("show"); });
    $("#notice-modal").addEventListener("click", function (e) { if (e.target === this) this.classList.remove("show"); });
    renderNoticeChips(); renderNotices();
  }

  /* ---------- offices ---------- */
  var officeGrid = $("#offices-grid");
  if (officeGrid) {
    officeGrid.innerHTML = window.CS_OFFICES.map(function (o) {
      return '<article class="card office-card"><img src="' + o.img + '" alt="' + esc(o.name) + '"><div class="body">' +
        '<h3 style="margin:0 0 4px">' + esc(o.name) + '</h3><p style="color:var(--muted);margin:0">' + esc(o.address) + '</p>' +
        '<p style="margin:10px 0"><b>Hours:</b> ' + esc(o.hours) + '<br><b>Phone:</b> ' + esc(o.phone) + '<br><b>Current queue wait:</b> about ' + o.wait + ' minutes</p>' +
        '<p>' + o.services.map(function (s) { return '<span class="badge" style="margin:0 4px 6px 0">' + esc(s) + '</span>'; }).join("") + '</p>' +
        '<a class="btn small" href="appointments.html">Book an appointment</a></div></article>';
    }).join("");
  }
  var homeOffices = $("#home-offices");
  if (homeOffices) {
    homeOffices.innerHTML = window.CS_OFFICES.slice(0, 3).map(function (o) {
      return '<article class="card office-card"><img src="' + o.img + '" alt="' + esc(o.name) + '"><div class="body"><h3 style="margin:0 0 4px">' + esc(o.name) + '</h3><p style="color:var(--muted);margin:0">' + esc(o.address) + '<br>' + esc(o.hours) + '</p><p style="margin-top:10px"><a href="offices.html">Details & queue time →</a></p></div></article>';
    }).join("");
  }

  /* ---------- FAQ ---------- */
  var faqBox = $("#faq-list");
  if (faqBox) {
    function renderFaq(q) {
      var list = window.CS_FAQS.filter(function (f) { return !q || (f.q + " " + f.a).toLowerCase().indexOf(q.toLowerCase()) >= 0; });
      faqBox.innerHTML = list.length ? list.map(function (f) {
        return '<div class="acc-item"><button class="acc-q" type="button">' + esc(f.q) + '<span>＋</span></button><div class="acc-a">' + esc(f.a) + '</div></div>';
      }).join("") : '<div class="empty"><span class="ico">❓</span><p>No answer matches that search. <a href="contact.html">Ask us directly</a>.</p></div>';
      $$(".acc-q", faqBox).forEach(function (b) {
        b.addEventListener("click", function () {
          var item = b.parentElement, open = item.classList.contains("open");
          $$(".acc-item", faqBox).forEach(function (i) { i.classList.remove("open"); });
          if (!open) item.classList.add("open");
        });
      });
    }
    renderFaq("");
    var faqSearch = $("#faq-search");
    if (faqSearch) faqSearch.addEventListener("input", function () { renderFaq(this.value); });
  }
  var homeFaq = $("#home-faq");
  if (homeFaq) {
    homeFaq.innerHTML = window.CS_FAQS.slice(0, 4).map(function (f) {
      return '<div class="acc-item"><button class="acc-q" type="button">' + esc(f.q) + '<span>＋</span></button><div class="acc-a">' + esc(f.a) + '</div></div>';
    }).join("");
    $$(".acc-q", homeFaq).forEach(function (b) { b.addEventListener("click", function () { b.parentElement.classList.toggle("open"); }); });
  }

  /* ---------- contact ---------- */
  var contactForm = $("#contact-form");
  if (contactForm) contactForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("#ct-name"), email = $("#ct-email"), subject = $("#ct-subject"), msg = $("#ct-msg");
    if (![req(name), emailOk(email), req(subject), setErr(msg, msg.value.trim().length < 10)].every(Boolean)) { toast("Please complete the highlighted fields.", true); return; }
    var list = load(K.msgs, []);
    list.unshift({ name: name.value.trim(), email: email.value.trim(), subject: subject.value.trim(), message: msg.value.trim(), at: new Date().toISOString() });
    save(K.msgs, list);
    contactForm.reset();
    toast("Message sent. We reply within two working days — reference MSG-" + String(list.length).padStart(4, "0") + ".");
    notify("Message sent to CivicServe", subject.value.trim());
  });

  /* ---------- auth pages ---------- */
  var signupForm = $("#signup-form");
  if (signupForm) signupForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("#su-name"), email = $("#su-email"), phone = $("#su-phone"), pass = $("#su-pass"), pass2 = $("#su-pass2");
    var ok = [req(name), emailOk(email), phoneOk(phone), setErr(pass, pass.value.length < 8), setErr(pass2, pass2.value !== pass.value)].every(Boolean);
    if (!ok) { toast("Please fix the highlighted fields. Password needs at least 8 characters.", true); return; }
    var users = load(K.users, []);
    if (users.some(function (u) { return u.email === email.value.trim().toLowerCase(); })) { toast("An account with this email already exists. Please log in.", true); return; }
    var salt = newSalt();
    hashPassword(pass.value, salt).then(function (hash) {
      users.push({ name: name.value.trim(), email: email.value.trim().toLowerCase(), phone: phone.value.trim(), address: "", salt: salt, passHash: hash, createdAt: new Date().toISOString() });
      save(K.users, users);
      save(K.session, email.value.trim().toLowerCase());
      notify("Welcome to CivicServe", "Your account is ready, " + name.value.trim().split(" ")[0] + ".");
      toast("Account created. Welcome to CivicServe!");
      setTimeout(function () { location.href = "dashboard.html"; }, 700);
    });
  });
  var loginForm = $("#login-form");
  if (loginForm) loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = $("#li-email"), pass = $("#li-pass");
    if (![emailOk(email), req(pass)].every(Boolean)) return;
    var user = load(K.users, []).find(function (u) { return u.email === email.value.trim().toLowerCase(); });
    if (!user) { toast("No account found with this email. Create one first.", true); return; }
    hashPassword(pass.value, user.salt).then(function (hash) {
      if (hash !== user.passHash) { toast("Incorrect password. Please try again or reset it.", true); return; }
      save(K.session, user.email);
      toast("Welcome back, " + user.name.split(" ")[0] + ".");
      setTimeout(function () { location.href = qs.get("next") || "dashboard.html"; }, 600);
    });
  });
  var forgotForm = $("#forgot-form");
  if (forgotForm) {
    var resetCode = "";
    forgotForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("#fp-email");
      if (!emailOk(email)) return;
      var user = load(K.users, []).find(function (u) { return u.email === email.value.trim().toLowerCase(); });
      if (!user) { toast("No account found with this email.", true); return; }
      resetCode = String(Math.floor(100000 + Math.random() * 900000));
      sessionStorage.setItem("cs_reset", JSON.stringify({ email: user.email, code: resetCode }));
      $("#reset-panel").style.display = "block";
      $("#reset-note").innerHTML = "A reset code was sent to <b>" + esc(user.email) + "</b>. For this device, your code is shown here so you can continue: <b style='font-size:1.2rem;letter-spacing:.15em'>" + resetCode + "</b>";
      toast("Reset code sent to your email.");
    });
    $("#reset-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var saved = JSON.parse(sessionStorage.getItem("cs_reset") || "{}");
      var code = $("#fp-code"), pass = $("#fp-pass"), pass2 = $("#fp-pass2");
      if (code.value.trim() !== saved.code) { setErr(code, true); toast("That reset code does not match.", true); return; }
      if (![setErr(pass, pass.value.length < 8), setErr(pass2, pass2.value !== pass.value)].every(Boolean)) { toast("Password needs at least 8 characters and both entries must match.", true); return; }
      var users = load(K.users, []);
      var user = users.find(function (u) { return u.email === saved.email; });
      user.salt = newSalt();
      hashPassword(pass.value, user.salt).then(function (hash) {
        user.passHash = hash; save(K.users, users);
        sessionStorage.removeItem("cs_reset");
        toast("Password updated. Please log in with your new password.");
        setTimeout(function () { location.href = "login.html"; }, 800);
      });
    });
  }

  /* ---------- dashboard ---------- */
  var dashRoot = $("#dashboard-root");
  if (dashRoot) {
    var me = currentUser();
    if (!me) { location.href = "login.html?next=dashboard.html"; return; }
    $("#dash-hello").textContent = "Assalamu alaikum, " + me.name.split(" ")[0];
    var myApps = load(K.apps, []).filter(function (a) { return !a.owner || a.owner === me.email; });
    var myReports = load(K.reports, []);
    var myAppts = load(K.appts, []).filter(function (a) { return a.status !== "Cancelled"; });
    var myPays = load(K.pays, []);
    $("#dash-stats").innerHTML =
      [["Applications", myApps.length], ["Problem reports", myReports.length], ["Upcoming appointments", myAppts.length], ["Bills paid", myPays.length]]
        .map(function (s) { return '<div class="dash-stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>'; }).join("");
    function appRows() {
      var box = $("#dash-apps");
      box.innerHTML = myApps.length ? myApps.map(function (a) {
        return '<div class="list-row"><div><h4>' + esc(a.serviceName) + '</h4><p>' + esc(a.ref) + ' · submitted ' + fmtDate(a.submittedAt) + '</p></div><div>' + statusBadge(a.status) +
          ' <a class="btn small ghost" href="track.html?ref=' + esc(a.ref) + '">Track</a>' +
          (a.status === "Received" || a.status === "Under review" ? ' <button class="btn small danger" data-withdraw="' + esc(a.ref) + '" type="button">Withdraw</button>' : "") + '</div></div>';
      }).join("") : '<div class="empty"><span class="ico">🗂️</span><p>No applications yet.</p><a class="btn" href="services.html">Apply for a service</a></div>';
      $$("[data-withdraw]", box).forEach(function (b) {
        b.addEventListener("click", function () {
          var all = load(K.apps, []);
          var rec = all.find(function (a) { return a.ref === b.getAttribute("data-withdraw"); });
          if (rec) { rec.status = "Withdrawn"; rec.history.push({ stage: "Withdrawn", at: new Date().toISOString(), note: "Withdrawn by applicant." }); save(K.apps, all); toast("Application " + rec.ref + " withdrawn."); location.reload(); }
        });
      });
    }
    appRows();
    $("#dash-reports").innerHTML = myReports.length ? myReports.map(function (r) {
      return '<div class="list-row"><div><h4>' + esc(r.category) + '</h4><p>' + esc(r.ref) + ' · ' + esc(r.location) + ' · ' + fmtDate(r.submittedAt) + '</p></div><div>' + statusBadge(r.status) + ' <a class="btn small ghost" href="track.html?ref=' + esc(r.ref) + '">Track</a></div></div>';
    }).join("") : '<div class="empty"><span class="ico">🛠️</span><p>No problem reports yet.</p><a class="btn" href="report.html">Report a problem</a></div>';
    $("#dash-appts").innerHTML = load(K.appts, []).length ? load(K.appts, []).map(function (a) {
      return '<div class="list-row"><div><h4>' + esc(a.service) + '</h4><p>' + esc(a.officeName) + ' · ' + fmtDate(a.date) + ' ' + esc(a.slot) + ' · Token ' + esc(a.token) + '</p></div>' + statusBadge(a.status) + '</div>';
    }).join("") : '<div class="empty"><span class="ico">📅</span><p>No appointments booked.</p><a class="btn" href="appointments.html">Book an appointment</a></div>';
    $("#dash-pays").innerHTML = myPays.length ? '<table><tr><th>Date</th><th>Account</th><th>Amount</th><th>Transaction</th></tr>' + myPays.map(function (p) {
      return '<tr><td>' + fmtDate(p.at) + '</td><td>' + esc(p.account) + '</td><td>' + taka(p.amount) + '</td><td>' + esc(p.txn) + '</td></tr>';
    }).join("") + '</table>' : '<div class="empty"><span class="ico">🧾</span><p>No bill payments yet.</p><a class="btn" href="bills.html">Pay a bill</a></div>';
    var savedSvcs = window.CS_SERVICES.filter(function (s) { return isSaved(s.id); });
    $("#dash-saved").innerHTML = savedSvcs.length ? '<div class="grid3">' + savedSvcs.map(serviceCard).join("") + '</div>' : '<div class="empty"><span class="ico">⭐</span><p>No saved services. Tap Save on any service to keep it here.</p><a class="btn" href="services.html">Browse services</a></div>';
    bindSaveButtons($("#dash-saved"));
    var notifs = load(K.notifs, []);
    $("#dash-notifs").innerHTML = notifs.length ? notifs.map(function (n) {
      return '<div class="list-row"><div><h4>' + esc(n.title) + '</h4><p>' + esc(n.body) + '</p></div><span style="color:var(--muted);font-size:.85rem">' + fmtDate(n.at) + '</span></div>';
    }).join("") : '<div class="empty"><span class="ico">🔔</span><p>No notifications yet. Updates about your applications will appear here.</p></div>';
    /* tabs */
    $$("[data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        $$("[data-tab]").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        $$("[data-panel]").forEach(function (p) { p.style.display = p.getAttribute("data-panel") === b.getAttribute("data-tab") ? "block" : "none"; });
      });
    });
    /* profile */
    $("#pf-name").value = me.name; $("#pf-phone").value = me.phone || ""; $("#pf-address").value = me.address || ""; $("#pf-email").value = me.email;
    $("#profile-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var users = load(K.users, []);
      var rec = users.find(function (u) { return u.email === me.email; });
      rec.name = $("#pf-name").value.trim(); rec.phone = $("#pf-phone").value.trim(); rec.address = $("#pf-address").value.trim();
      save(K.users, users); toast("Profile updated."); renderAuth();
    });
    $("#password-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var cur = $("#pw-current"), next = $("#pw-new"), next2 = $("#pw-new2");
      hashPassword(cur.value, me.salt).then(function (hash) {
        if (hash !== me.passHash) { setErr(cur, true); toast("Current password is incorrect.", true); return; }
        if (![setErr(next, next.value.length < 8), setErr(next2, next2.value !== next.value)].every(Boolean)) { toast("New password needs at least 8 characters and both entries must match.", true); return; }
        var users = load(K.users, []);
        var rec = users.find(function (u) { return u.email === me.email; });
        rec.salt = newSalt();
        hashPassword(next.value, rec.salt).then(function (h2) { rec.passHash = h2; save(K.users, users); toast("Password changed successfully."); e.target.reset(); });
      });
    });
  }
})();
