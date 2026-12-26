/* Shops on campus: the menu, a list with the total, a call. What a shop pays attention to later (calls, lists, what students say they bought)
   is counted in the database (supabase/migrations/20261226_shops.sql). Students' names are never shown to a shop. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  A.SHOP = { food: ["Food", "bowl", "o"], stationery: ["Stationery", "study", "b"], grocery: ["Grocery", "market", "g"], print: ["Print and photocopy", "dues", "k"], repair: ["Repair", "service", "t"], medical: ["Medical", "help", "r"], clothes: ["Clothes", "product", "p"], other: ["Other", "more", "c"] };
  A.PLACES = ["Chhoti Market", "Badi Market"];
  A.money = (n) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  // A menu as people write it, one thing on each line with its price at the end; a line that ends with ":" starts a part.
  // "Samosa 10", "Tea - Rs. 10/-", "Maggi 30/50" (half and full), "Chart paper" (price asked at the shop).
  A.readMenu = (text) => {
    const out = [], seen = new Set(); let g = "";
    const add = (n, p) => { n = A.text(n.replace(/[\s.:=\-–—|]+$/, "").replace(/^[\s.•*\-–—]+/, ""), 60); const k = g + "|" + n.toLowerCase(); if (!n || seen.has(k) || out.length >= 400) return; seen.add(k); out.push({ g, n, p }); };
    for (const raw of String(text || "").split(/\r?\n/)) {
      const line = raw.replace(/\s+/g, " ").trim(); if (!line) continue;
      if (/^[^\d₹]+:$/.test(line)) { g = A.text(line.slice(0, -1), 30); continue; }
      const m = /^(.*?[^\d\s₹.,].*?)[\s.:=\-–—|]+(?:₹|rs\.?|inr)?\s*(\d{1,5}(?:\.\d{1,2})?)(?:\s*\/\s*(\d{1,5}))?\s*(?:\/-|\/|₹|rs\.?|rupees)?-?$/i.exec(line);
      if (!m) add(line, null); else if (m[3]) { add(m[1] + ", half", +m[2]); add(m[1] + ", full", +m[3]); } else add(m[1], +m[2]);
    }
    return out;
  };
  A.writeMenu = (l) => { let g = ""; return (l || []).map((x) => { const h = x.g && x.g !== g ? x.g + ":\n" : ""; g = x.g; return h + x.n + (x.p == null ? "" : " " + x.p); }).join("\n"); };
  A.listSum = (menu, picked) => { let n = 0, sum = 0, open = false; const l = []; for (const x of menu) { const q = picked[x.n]; if (!(q > 0)) continue; n += q; if (x.p == null) open = true; else sum += q * x.p; l.push({ n: x.n, q, p: x.p }); } return { l, n, sum, open }; };
  A.findShops = (list, kind, q) => { const w = String(q || "").toLowerCase().split(/\s+/).filter(Boolean); return list.filter((s) => !kind || s.kind === kind).map((s) => { const head = `${s.name} ${s.place} ${(A.SHOP[s.kind] || [""])[0]} ${s.note}`.toLowerCase(), hits = w.length ? s.menu.filter((x) => w.every((v) => `${x.n} ${x.g}`.toLowerCase().includes(v))) : []; return !w.length || hits.length || w.every((v) => head.includes(v)) ? { s, hits } : null; }).filter(Boolean); };
  A.waList = (s, r, who) => `Hello ${s.name}, I found you on Pantnagar Campus.\n${r.l.length ? "I need:\n" + r.l.map((x) => `${x.q} x ${x.n}`).join("\n") + (r.sum ? `\nAbout ${A.money(r.sum)} on your prices.` : "") + "\nIs it available?" : "Are you open now?"}${who ? "\n" + who : ""}`;
  // What a shop is told: only counts, and money only when students said that they bought.
  A.shopWords = (s, r, wanted, from, to) => [`${s.name} on Pantnagar Campus`, `${from} to ${to}`, "", `${r.calls} calls and ${r.chats} WhatsApp lists, from ${r.callers} students`, `${r.seen} students opened your page`, +r.listed ? `Their lists were worth about ${A.money(r.listed)} on your prices` : "", r.buys ? `${r.buys} of them told us they bought, for ${A.money(r.spent)}` : "", wanted.length ? "Most asked for: " + wanted.slice(0, 5).map((w) => w.name).join(", ") : "", "", "A call is counted when a student taps Call in the app."].filter((x, i, l) => x || (i && l[i - 1])).join("\n");
  if (typeof document === "undefined") return;

  const get = (k, d) => { try { return JSON.parse(localStorage.getItem("pantnagar-app:v1:" + k)) || d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem("pantnagar-app:v1:" + k, JSON.stringify(v)); } catch { /* kept until the app closes */ } };
  // Calls work without internet, so what could not be counted now is counted later.
  const flush = async () => { const l = get("shop-wait", []); if (!l.length) return; put("shop-wait", []); for (const x of l) try { await C.shopTap(x.id, x.shop, x.how, x.items); } catch (e) { if (e.offline) put("shop-wait", [...get("shop-wait", []), x].slice(-30)); } };
  const count = (shop, how, items = []) => { const x = { id: crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)), shop, how, items }; C.shopTap(x.id, shop, how, items).then(flush).catch((e) => { if (e.offline && how !== "open") put("shop-wait", [...get("shop-wait", []), x].slice(-30)); }); };

  A.shopScreens = ({ S, app, $, page, esc, ul, icon, toast, onForm, share, openMap }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash, may = () => live() && C.profile.admin;
    const failed = (box, e, again) => { if (!box) return; box.innerHTML = `<p class="err" role="alert">${esc(e.status === 404 ? "Shops open soon." : C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const tone = (k) => A.SHOP[k] || A.SHOP.other, pic = (s) => (s.photo ? `<img class="want-pic" src="${esc(C.shopPic(s.photo))}" alt="" loading="lazy">` : `<span class="found t-${tone(s.kind)[2]}">${icon(tone(s.kind)[1])}</span>`);
    let all = get("shops", []), at0 = 0;
    const load = async (fresh) => { if (!fresh && all.length && Date.now() - at0 < 6e4) return all; try { all = await C.shops(); at0 = Date.now(); put("shops", all); } catch (e) { if (!all.length || !e.offline) throw e; } return all; };
    const dayOf = (t) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

    S.shops = async () => {
      if (!live()) { location.replace("#market"); return; }
      const at = here(), st = S.shops.st || (S.shops.st = { kind: "", q: "" });
      page("Shops", `${A.marketTabs("shops")}<label class="seekbar">${A.glyph("seek")}<input type="search" data-q placeholder="Samosa, notebook, a shop" aria-label="Search all shops" autocomplete="off" value="${esc(st.q)}"></label><div data-kinds></div><div data-list aria-live="polite"><p class="dim">Loading…</p></div>${may() ? '<div class="acts"><a class="btn" href="#shopedit/new">Add a shop</a><a class="btn" href="#shopnums">Numbers</a></div>' : ""}`); A.bindMarketTabs();
      let l; try { l = await load(); } catch (e) { if (here() === at) failed($("[data-list]"), e, S.shops); return; } if (here() !== at) return;
      const draw = () => {
        const kinds = [...new Set(l.map((s) => s.kind))]; if (!kinds.includes(st.kind)) st.kind = "";
        $("[data-kinds]").innerHTML = kinds.length > 1 ? `<div class="pills" role="group" aria-label="Show">${[["", "All"], ...kinds.map((k) => [k, tone(k)[0]])].map(([k, t]) => `<button type="button" data-kind="${k}" aria-pressed="${st.kind === k}">${t}</button>`).join("")}</div>` : "";
        for (const b of app.querySelectorAll("[data-kind]")) b.onclick = () => { st.kind = b.dataset.kind; draw(); };
        const hit = A.findShops(l, st.kind, st.q), places = [...new Set(hit.map((h) => h.s.place))].sort((a, b) => (A.PLACES.indexOf(b) - A.PLACES.indexOf(a)) || a.localeCompare(b));
        $("[data-list]").innerHTML = hit.length ? places.map((p) => `<h2>${esc(p || "On campus")}</h2>${ul(hit.filter((h) => h.s.place === p).map(({ s, hits }) => `<li><a class="hit" href="#shop/${s.id}">${pic(s)}<span class="mid"><b>${esc(s.name)}</b><small class="one">${hits.length ? hits.slice(0, 3).map((x) => esc(x.n) + (x.p == null ? "" : " " + A.money(x.p))).join(", ") : [tone(s.kind)[0], s.hours].filter(Boolean).map(esc).join(", ")}</small></span>${s.live ? '<span class="go" aria-hidden="true">›</span>' : '<span class="tag">Not shown yet</span>'}</a></li>`).join(""))}`).join("") + (hit.some((h) => h.s.lat) ? '<button class="btn wide" data-map>See them on the map</button>' : "")
          : l.length ? "<p>No shop has that yet.</p>" : '<div class="empty"><b>Shops are coming</b><p>We are visiting the markets one by one. Soon you see what each shop sells, make your list and call from here.</p></div>';
        const m = $("[data-map]"); if (m) m.onclick = () => openMap({ choose: false, pins: hit.filter((h) => h.s.lat).map(({ s }) => ({ place: { lat: s.lat, lng: s.lng }, name: s.name, go: "#shop/" + s.id })) });
      };
      $("[data-q]").oninput = (e) => { st.q = e.target.value; draw(); }; draw();
    };

    S["shop/id"] = async (id) => {
      if (!live()) { location.replace("#market"); return; }
      const at = here(); page("Shop", '<div data-box><p class="dim">Loading…</p></div>', "#shops");
      let s; try { s = (await load()).find((x) => x.id === +id) || (await load(true)).find((x) => x.id === +id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["shop/id"](id)); return; }
      if (here() !== at) return; if (!s) { page("Shop", "<p>This shop is not here any more.</p>", "#shops"); return; }
      if (s.live) count(s.id, "open");
      const key = "shop-list-" + s.id, picked = get(key, {}), parts = [...new Set(s.menu.map((x) => x.g))];
      const row = (x) => { const i = s.menu.indexOf(x), q = picked[x.n] || 0; return `<li><div class="row shopit" data-i="${i}"><span class="mid"><b>${esc(x.n)}</b><small>${x.p == null ? "Ask the price" : A.money(x.p)}</small></span><span class="qty">${q ? `<button type="button" data-less aria-label="One less ${esc(x.n)}">−</button><b>${q}</b>` : ""}<button type="button" data-more aria-label="Add ${esc(x.n)}">+</button></span></div></li>`; };
      page(s.name, `<p class="shophead">${[tone(s.kind)[0], s.place, s.hours].filter(Boolean).map(esc).join(", ")}</p>${s.live ? "" : '<div class="note"><b>Not shown yet.</b> Only the team sees this page.</div>'}${s.photo ? `<img class="shoppic" src="${esc(C.shopPic(s.photo))}" alt="${esc(s.name)}">` : ""}${s.note ? `<p>${esc(s.note)}</p>` : ""}
        <div class="acts">${s.lat ? '<button class="btn" data-map>On the map</button><a class="btn" href="../#shop=' + s.id + '">See it in 3D</a>' : ""}<button class="btn" data-share>Share</button>${may() ? `<a class="btn" href="#shopedit/${s.id}">Change</a><a class="btn" href="#shopnums/${s.id}">Numbers</a>` : ""}</div>
        ${s.menu.length > 12 ? `<label class="seekbar">${A.glyph("seek")}<input type="search" data-q placeholder="Search this shop" aria-label="Search this shop" autocomplete="off"></label>` : ""}<div data-menu></div>${s.menu.length ? `<p class="dim">Prices written down on ${dayOf(s.updated_at)}. The shop may have changed them.</p>` : '<p>Its menu is not written down yet. Call and ask.</p>'}<div class="buybar" data-bar></div>`, "#shops");
      const q = $("[data-q]"), menu = () => { const w = q ? q.value.trim().toLowerCase() : ""; $("[data-menu]").innerHTML = parts.map((g) => { const l = s.menu.filter((x) => x.g === g && (!w || `${x.n} ${x.g}`.toLowerCase().includes(w))); return l.length ? `${g ? `<h2>${esc(g)}</h2>` : ""}${ul(l.map(row).join(""))}` : ""; }).join("") || (s.menu.length ? "<p>Not on the menu.</p>" : ""); };
      const bar = () => { const r = A.listSum(s.menu, picked); $("[data-bar]").innerHTML = r.n || s.phone ? `<button class="btn main" data-list>${r.n ? `My list: ${r.n} ${r.n === 1 ? "thing" : "things"}${r.sum ? ", " + A.money(r.sum) : ""}` : "Call the shop"}</button>` : ""; const b = $("[data-list]"); if (b) b.onclick = open; };
      const ring = (how, r) => { count(s.id, how, r.l.map(({ n, q: k }) => ({ n, q: k }))); put("shop-ask", { shop: s.id, name: s.name, sum: r.sum, at: Date.now() }); };
      const open = () => {
        const r = A.listSum(s.menu, picked), me = C.profile.name || "";
        const d = A.sheet(`<h2>${r.n ? "My list" : esc(s.name)}</h2>${r.n ? `<ul class="slist">${r.l.map((x) => `<li><b>${x.q} ×</b><span>${esc(x.n)}</span><em>${x.p == null ? "ask" : A.money(x.p * x.q)}</em></li>`).join("")}</ul><p class="stotal"><span>About</span><b>${A.money(r.sum)}${r.open ? " and more" : ""}</b></p>` : ""}${s.phone ? `<p class="dim">Read your list on the call. The shop tells you the final price.</p><a class="btn main wide" data-call href="tel:${s.phone.length === 10 ? "+91" + s.phone : s.phone}">Call ${esc(s.phone)}</a>${s.whatsapp && /^[6-9]/.test(s.phone) ? `<a class="btn wide" data-wa target="_blank" rel="noopener" href="https://wa.me/91${s.phone}?text=${encodeURIComponent(A.waList(s, r, me))}">Send it on WhatsApp</a>` : ""}` : "<p>This shop gave no number. Show your list at the counter.</p>"}${r.n ? '<button class="btn wide" data-clear>Clear the list</button>' : ""}`, "long");
        const c = d.querySelector("[data-call]"), w = d.querySelector("[data-wa]"), x = d.querySelector("[data-clear]"); if (c) c.onclick = () => ring("call", r); if (w) w.onclick = () => ring("whatsapp", r);
        if (x) x.onclick = () => { for (const k of Object.keys(picked)) delete picked[k]; put(key, picked); d.close(); menu(); bar(); };
      };
      $("[data-menu]").onclick = (e) => { const b = e.target.closest("button"), li = e.target.closest("[data-i]"); if (!b || !li) return; const x = s.menu[+li.dataset.i], n = Math.max(0, Math.min(99, (picked[x.n] || 0) + ("more" in b.dataset ? 1 : -1))); if (n) picked[x.n] = n; else delete picked[x.n]; put(key, picked); li.parentElement.outerHTML = row(x); const f = $(`[data-i="${li.dataset.i}"] [data-more]`); if (f) f.focus({ preventScroll: true }); bar(); };
      if (q) q.oninput = menu; menu(); bar();
      const m = $("[data-map]"); if (m) m.onclick = () => openMap({ choose: false, pins: [{ place: { lat: s.lat, lng: s.lng }, name: s.name }] });
      $("[data-share]").onclick = () => share(s.name, `${s.name}, ${s.place || "Pantnagar"}: menu and prices on Pantnagar Campus ${location.href.split("#")[0]}#shop/${s.id}`);
    };

    // Asked once, when the student is back in the app after the call.
    A.askBought = () => {
      const a = get("shop-ask", null); if (!a || !live() || document.hidden || document.querySelector("dialog[open]")) return; const age = Date.now() - a.at; if (age < 45e3 || (a.later && Date.now() < a.later)) return; if (age > 6 * 864e5) { put("shop-ask", null); return; }
      const d = A.sheet(`<h2>Did you buy from ${esc(a.name)}?</h2><p>It helps the shop see that students come from here. The shop never sees your name.</p><form><label>How much, about? <small>(₹)</small><input name="n" inputmode="numeric" maxlength="6" autocomplete="off" value="${a.sum ? Math.round(a.sum) : ""}"></label><p class="err" role="alert"></p><button class="btn main wide">Yes, I bought</button></form><button class="btn wide" data-no>No</button><button class="btn wide" data-later>Not yet</button>`);
      const say = async (n) => { put("shop-ask", null); d.close(); try { await C.shopBought(a.shop, n); if (n) toast("Thank you"); } catch (e) { if (e.offline) put("shop-ask", { ...a, later: Date.now() + 36e5 }); } };
      d.querySelector("form").onsubmit = (e) => { e.preventDefault(); const n = +String(e.target.n.value).replace(/[₹,\s]/g, ""); if (!(n > 0 && n <= 50000)) { d.querySelector(".err").textContent = "Write the amount in rupees."; return; } say(n); };
      d.querySelector("[data-no]").onclick = () => say(0); d.querySelector("[data-later]").onclick = () => { put("shop-ask", { ...a, later: Date.now() + 864e5 / 2 }); d.close(); };
      put("shop-ask", { ...a, later: Date.now() + 864e5 / 2 });
    };
    document.addEventListener("visibilitychange", () => { if (!document.hidden && live()) { setTimeout(A.askBought, 700); flush(); } });

    // --- The team ---------------------------------------------------------------------------------------------------
    const edit = async (id) => {
      if (!may()) { location.replace("#shops"); return; }
      const at = here(); page(id ? "Change the shop" : "Add a shop", '<div data-box><p class="dim">Loading…</p></div>', id ? "#shop/" + id : "#shops");
      let s = { name: "", kind: "food", place: "", phone: "", whatsapp: false, hours: "", note: "", photo: "", menu: [], agreed: false, live: false, lat: null, lng: null };
      if (id) { try { s = (await load(true)).find((x) => x.id === +id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => edit(id)); return; } if (!s) { location.replace("#shops"); return; } } if (here() !== at) return;
      const st = { place: s.lat ? { lat: s.lat, lng: s.lng, name: "Marked on the map" } : null, blob: null };
      page(id ? "Change the shop" : "Add a shop", `<form><label>Name on the board<input name="name" maxlength="60" required autocomplete="off" value="${esc(s.name)}"></label>
        <fieldset class="picks"><legend>What kind?</legend>${Object.entries(A.SHOP).map(([k, [t]]) => `<label><input type="radio" name="kind" value="${k}"${k === s.kind ? " checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>
        <label>Which market?<input name="place" list="shop-places" maxlength="60" autocomplete="off" value="${esc(s.place)}" placeholder="Chhoti Market"></label><datalist id="shop-places">${A.PLACES.map((p) => `<option value="${p}">`).join("")}</datalist>
        <p class="lab">Where it stands</p><button type="button" class="btn wide" data-where>${st.place ? "Marked. Change it" : "Mark it on the map"}</button><p class="warn1">Stand in front of the shop and tap "Where I am". Move the pin if it is on the wrong shop.</p>
        <label>Phone<input name="phone" type="tel" maxlength="16" autocomplete="off" value="${esc(s.phone)}"></label><label class="latt"><input type="checkbox" name="whatsapp"${s.whatsapp ? " checked" : ""}><span>This number has WhatsApp</span></label>
        <label>Open <small>(if you know)</small><input name="hours" maxlength="60" autocomplete="off" value="${esc(s.hours)}" placeholder="8 am to 9 pm, closed on Tuesday"></label>
        <label>Menu or things it sells<textarea name="menu" rows="10" placeholder="Snacks:&#10;Samosa 10&#10;Maggi 30/50&#10;Drinks:&#10;Tea 10">${esc(A.writeMenu(s.menu))}</textarea></label><p class="warn1" data-read></p>
        <label>One line about it <small>(if you want)</small><input name="note" maxlength="160" autocomplete="off" value="${esc(s.note)}"></label>
        <p class="lab">Photo of the shop</p><label class="drop"><span data-prev>${s.photo ? `<img src="${esc(C.shopPic(s.photo))}" alt=""><em>Change it</em>` : `${A.UI.camera}<b>Front of the shop</b><small>No people in the photo</small>`}</span><input type="file" accept="image/*" data-photo aria-label="Photo of the shop"></label>
        <label class="latt"><input type="checkbox" name="agreed"${s.agreed ? " checked" : ""}><span>The owner said yes to showing the name, number and prices</span></label><label class="latt"><input type="checkbox" name="live"${s.live ? " checked" : ""}><span>Show it to everybody</span></label>
        <p class="err" role="alert"></p><button class="btn main">Save</button></form>${id ? '<button class="btn stop wide" data-del>Remove the shop</button>' : ""}`, id ? "#shop/" + id : "#shops");
      const f = $("form"), read = () => { const l = A.readMenu(f.menu.value), no = l.filter((x) => x.p == null).length; $("[data-read]").textContent = l.length ? `${l.length} things${no ? `, ${no} without a price` : ""}. Last one: ${l[l.length - 1].n}${l[l.length - 1].p == null ? "" : ", " + A.money(l[l.length - 1].p)}` : "One thing on each line, the price at the end."; }; f.menu.oninput = read; read();
      $("[data-where]").onclick = async (e) => { const b = e.currentTarget, p = await openMap({ at: st.place }); if (p) { st.place = p; b.textContent = "Marked. Change it"; } };
      $("[data-photo]").onchange = async (e) => { const x = e.target.files[0]; if (!x) return; try { st.blob = await C.small(x); $("[data-prev]").innerHTML = `<img src="${URL.createObjectURL(st.blob)}" alt=""><em>Take it again</em>`; } catch { toast("That picture could not be read."); } };
      onForm((v) => {
        const phone = String(v.phone || "").replace(/\D/g, "").replace(/^(?:91|0)(?=[6-9]\d{9}$)/, ""); if (phone && !/^(0\d{10}|[6-9]\d{9})$/.test(phone)) return "Check the phone number."; if (v.live && !v.agreed) return "Ask the owner first, then tick both boxes."; if (v.live && !st.place) return "Mark it on the map first.";
        const b = $("form .main"); b.disabled = true; b.textContent = "Saving…";
        C.shopSave(id ? +id : null, { name: v.name, kind: v.kind, place: v.place, lat: st.place ? st.place.lat : null, lng: st.place ? st.place.lng : null, phone, whatsapp: !!v.whatsapp, hours: v.hours, note: v.note, photo: s.photo, menu: A.readMenu(v.menu), agreed: !!v.agreed, live: !!v.live }, st.blob).then((r) => { at0 = 0; all = []; toast("Saved"); location.hash = "#shop/" + r; }).catch((x) => { b.disabled = false; b.textContent = "Save"; $(".err").textContent = C.say(x); }); return "";
      });
      const del = $("[data-del]"); if (del) del.onclick = async () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = "Tap again. Its numbers go too"; return; } del.disabled = true; try { await C.shopDrop(+id); at0 = 0; all = []; location.hash = "#shops"; } catch (e) { del.disabled = false; toast(C.say(e)); } };
    };
    S["shopedit/new"] = () => edit(""); S["shopedit/id"] = (id) => edit(id);

    const SPAN = [[7, "7 days"], [14, "14 days"], [30, "30 days"], [90, "3 months"]];
    const numbers = async (id) => {
      if (!may()) { location.replace("#home"); return; }
      const at = here(), st = numbers.st || (numbers.st = { days: 14 }), back = id ? "#shopnums" : "#dashboard"; page("Shop numbers", '<div data-box><p class="dim">Loading…</p></div>', back);
      let l, days, want; try { [l, days, want] = await Promise.all([C.shopNumbers(st.days), C.shopDays(id ? +id : null, Math.min(st.days, 90)), C.shopWanted(id ? +id : null, st.days)]); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => numbers(id)); return; } if (here() !== at) return;
      const one = id ? l.find((x) => x.id === +id) : null; if (id && !one) { location.replace("#shopnums"); return; }
      const sum = (k) => l.reduce((n, x) => n + Number(x[k]), 0), r = one || { seen: sum("seen"), calls: sum("calls"), chats: sum("chats"), callers: sum("callers"), listed: sum("listed"), buys: sum("buys"), spent: sum("spent") }, top = Math.max(1, ...days.map((d) => +d.calls)), short = (d) => new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      page(one ? one.name : "Shop numbers", `<div class="pills" role="group" aria-label="How long">${SPAN.map(([n, t]) => `<button type="button" data-days="${n}" aria-pressed="${n === st.days}">${t}</button>`).join("")}</div>
        <div class="nums">${[[r.calls, "calls"], [r.chats, "WhatsApp lists"], [one ? r.callers : r.seen, one ? "students called or wrote" : "shop pages opened"], [one ? r.seen : l.filter((x) => x.live).length, one ? "students opened the page" : "shops shown"], [A.money(r.listed), "worth of their lists"], [A.money(r.spent), `${r.buys} said they bought`]].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join("")}</div>
        <h2>Calls and lists, day by day</h2><div class="days" role="img" aria-label="${esc(days.map((d) => short(d.d) + ": " + d.calls).join(", "))}">${days.map((d) => `<span><em>${days.length <= 14 && +d.calls ? d.calls : ""}</em><i style="height:${Math.round((d.calls / top) * 90)}px"></i></span>`).join("")}</div><div class="ends"><span>${short(days[0].d)}</span><span>Today</span></div>
        ${want.length ? `<h2>Most asked for</h2>${ul(want.map((w) => `<li><div class="row"><span class="mid">${esc(w.name)}</span><b>${Number(w.times)}</b></div></li>`).join(""))}` : ""}
        ${one ? '<button class="btn main wide" data-share>Send this to the shop</button>' : `<h2>Each shop</h2>${l.length ? ul(l.map((x) => `<li><a class="hit" href="#shopnums/${x.id}"><span class="found t-${tone(x.kind)[2]}">${icon(tone(x.kind)[1])}</span><span class="mid"><b>${esc(x.name)}</b><small>${+x.calls + +x.chats} calls and lists, ${x.seen} opened it</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join("")) : '<p>No shop yet.</p><a class="btn main" href="#shopedit/new">Add a shop</a>'}`}
        <p class="dim">A call is a tap on Call; the app cannot hear if somebody answered. Rupees are what students told us, never a guess. Taps by the team are left out. Shops see only these counts, no names.</p>`, back);
      for (const b of app.querySelectorAll("[data-days]")) b.onclick = () => { st.days = +b.dataset.days; numbers(id); };
      const s = $("[data-share]"); if (s) s.onclick = () => share(one.name, A.shopWords(one, r, want, dayOf(Date.now() - (st.days - 1) * 864e5), dayOf(Date.now())));
    };
    S.shopnums = () => numbers(""); S["shopnums/id"] = (id) => numbers(id);
  };
})();
