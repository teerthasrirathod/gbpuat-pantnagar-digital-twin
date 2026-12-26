/* Wanted: say what you want made or done, people send an offer (price, days), and you pick one.
   Who sees which offer is decided in the database (supabase/migrations/20261225_wanted_and_bids.sql), not here. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  A.day = (d) => { const t = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ""); return t ? new Date(+t[1], t[2] - 1, +t[3]).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""; };
  A.offersN = (n) => (n ? `${n} ${n === 1 ? "offer" : "offers"}` : "No offers yet");
  A.bidText = (b) => `${+b.price ? "₹" + (+b.price).toLocaleString("en-IN") : "Free"}, in ${b.days} ${+b.days === 1 ? "day" : "days"}`;
  // What a person typed -> an offer, or the first thing wrong in words.
  A.readBid = (v) => {
    const price = Number(v.price), days = Number(v.days);
    if (String(v.price == null ? "" : v.price).trim() === "" || !(price >= 0 && price <= 1e6)) return { error: "Write your price in rupees. 0 means free." };
    if (!Number.isInteger(days) || days < 1 || days > 365) return { error: "Write in how many days it is ready, from 1 to 365." };
    return { bid: { price: Math.round(price * 100) / 100, days, note: String(v.note || "").trim().slice(0, 300) } };
  };
  // "i want a shoe prototype" -> "shoe prototype"
  A.wantTitle = (q) => { const t = A.text(q, 80), s = t.replace(/^(?:i\s+)?(?:want|need|looking for|buy)\s+(?:to\s+buy\s+|to\s+get\s+)?(?:(?:a|an|the|some)\s+)?/i, "").trim(); return s || t; };

  A.wantedScreens = ({ S, app, $, page, esc, ul, icon, shrink, share, toast, onForm, removeBtn }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash;
    const failed = (box, e, again) => { box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const twice = (b, sure, fn) => { const was = b.textContent; b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = sure; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sure; b.textContent = was; } }, 3500); return; } b.disabled = true; try { await fn(); } catch (e) { b.disabled = false; delete b.dataset.sure; b.textContent = was; toast(C.say(e)); } }; };
    const facts = (o) => [A.priceText(o), o.need_by ? "by " + A.day(o.need_by) : "", o.mine ? "" : esc(o.by)].filter(Boolean).join(", ");
    const row = (o, bid) => `<li><a class="hit" href="#wanted/${o.id}">${o.photo ? `<img class="want-pic" src="${esc(o.photo)}" alt="" loading="lazy">` : `<span class="found t-p">${icon("ask")}</span>`}<span><b>${esc(o.title)}</b><small>${facts(o)}</small></span><span class="tag${o.open && (bid || o.bids) ? " g" : ""}">${!o.open ? "Closed" : bid ? "You offered" : A.offersN(o.bids)}</span></a></li>`;
    A.marketTabs = (on) => `<div class="tabs" role="tablist">${[["market", "For sale"], ["wanted", "Wanted"], ["shops", "Shops"]].map(([k, t]) => `<button type="button" role="tab" data-go="${k}" aria-selected="${k === on}">${t}</button>`).join("")}</div>`;
    A.bindMarketTabs = () => { for (const b of app.querySelectorAll("[data-go]")) b.onclick = () => { location.hash = "#" + b.dataset.go; }; };

    S.wanted = async () => {
      if (!live()) { location.replace("#market"); return; }
      const at = here(); page("Wanted", `${A.marketTabs("wanted")}<p>Want something made or done? Say what. People send you a price, and you pick.</p><a class="btn main" href="#wanted/new">Say what you want</a><div data-mine></div><div data-list aria-live="polite"><p class="dim">Loading…</p></div>`); A.bindMarketTabs();
      let all = [];
      const draw = async (more) => {
        const box = $("[data-list]");
        try {
          const [r, mine, bids] = await Promise.all([C.offers({ kind: "want", from: more ? all.length : 0 }), C.offers({ kind: "want", mine: true }), C.myBids()]); if (here() !== at) return;
          all = more ? [...all, ...r.list.filter((x) => !all.some((y) => y.id === x.id))] : r.list;
          const others = all.filter((o) => !o.mine), has = new Set(bids.map((b) => b.want));
          $("[data-mine]").innerHTML = mine.list.length ? `<h2>You asked for</h2>${ul(mine.list.map((o) => row(o)).join(""))}` : "";
          box.innerHTML = `<h2>What people need</h2>${others.length ? ul(others.map((o) => row(o, has.has(o.id))).join("")) : "<p>Nobody else has asked yet.</p>"}${r.more ? '<button class="btn" data-more style="width:100%;margin-top:12px">Show more</button>' : ""}`;
          const m = box.querySelector("[data-more]"); if (m) m.onclick = () => { m.disabled = true; draw(true); };
        } catch (e) { if (here() === at) failed(box, e, () => draw()); }
      };
      await draw();
    };

    S["wanted/new"] = async (_, q) => {
      if (!live()) { location.replace("#market"); return; }
      const id = q && q.get("e"); let o = null;
      if (id && C.isId(id)) { page("Change", '<p class="dim">Loading…</p>', "#wanted"); const at = here(); try { o = await C.offer(id); } catch (e) { toast(C.say(e)); } if (here() !== at) return; if (!o || !o.mine || o.kind !== "want") { location.hash = "#wanted"; return; } }
      const v0 = o || { title: A.text(q && q.get("t"), 80), note: "", price: null, need_by: "", place: "", photo: "" }, now = new Date(), min = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), put = o ? "Save" : "Ask everyone"; let blob = null;
      page(o ? "Change" : "What do you want?", `<form><label>What do you want made or done?<input name="title" maxlength="80" minlength="2" required autocomplete="off" placeholder="A shoe prototype from my sketch" value="${esc(v0.title)}"></label><label>Tell them how it should be<textarea name="note" maxlength="400" placeholder="Size, material, how many">${esc(v0.note)}</textarea></label><label>Photo or sketch <small>(optional)</small><input type="file" accept="image/*" data-photo></label><div data-prev>${v0.photo ? `<img src="${esc(v0.photo)}" alt="" style="width:100%;border-radius:20px;margin-top:10px">` : ""}</div><div class="two"><label>Most you will pay <small>(₹, optional)</small><input name="price" type="number" inputmode="decimal" min="0" max="1000000" step="any" value="${v0.price == null ? "" : v0.price}"></label><label>Needed by <small>(optional)</small><input name="need_by" type="date"${o ? "" : ` min="${min}"`} value="${esc(v0.need_by || "")}"></label></div><label>Where to meet <small>(optional)</small><input name="place" maxlength="60" autocomplete="off" placeholder="Library steps" value="${esc(v0.place)}"></label><p class="dim">Everyone signed in sees this with your name. No phone numbers, alcohol, tobacco, drugs, weapons, or work that will be marked as yours.</p><p class="err" role="alert"></p><button class="btn main">${put}</button></form>`, o ? "#wanted/" + o.id : "#wanted");
      $("[data-photo]").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const url = await shrink(f); blob = await (await fetch(url)).blob(); $("[data-prev]").innerHTML = `<img src="${url}" alt="Your picture" style="width:100%;border-radius:20px;margin-top:10px">`; } catch { toast("That picture could not be read."); } };
      onForm((v) => {
        if (A.text(v.title).length < 2) return "Write what you want.";
        if (A.hasPhone([v.title, v.note, v.place].join(" | "))) return "Take the phone number out. People can message you here.";
        const b = $("form > .main"); b.disabled = true; b.textContent = "Saving…";
        C.putOffer({ ...v, kind: "want", unit: "all" }, o, blob).then((r) => { toast(r.held ? "Saved. We look at it before others see it." : o ? "Saved" : "Everyone can see it now"); location.hash = "#wanted/" + r.id; }).catch((e) => { b.disabled = false; b.textContent = put; $(".err").textContent = C.say(e); });
        return "";
      });
    };

    S["wanted/id"] = async (id) => {
      if (!live() || !C.isId(id)) { location.replace("#wanted"); return; }
      const at = here(), again = () => { if (here() === at) S["wanted/id"](id); }; if (!$("[data-want]")) page("Wanted", '<div data-box><p class="dim">Loading…</p></div>', "#wanted");
      let o, bids; try { [o, bids] = await Promise.all([C.offer(id), C.bids(id)]); } catch (e) { if (here() === at) { page("Wanted", "<div data-box></div>", "#wanted"); failed($("[data-box]"), e, again); } return; }
      if (here() !== at) return;
      if (!o || o.kind !== "want") { page("Wanted", '<p>This is no longer there.</p><a class="btn main" href="#wanted">See what people need</a>', "#wanted"); return; }
      const my = bids.find((b) => b.bidder === C.uid()), who = esc(o.by.split(" ")[0]), chat = (b) => `#chats/${o.id}.${b}`;
      const offers = () => bids.sort((a, b) => b.picked - a.picked || a.price - b.price).map((b) => `<article class="card bid"><b>${esc(b.by_name || "Someone")}</b><strong>${A.bidText(b)}</strong>${b.note ? `<p>${esc(b.note)}</p>` : ""}${b.picked ? '<p class="tag g">You picked this one</p>' : ""}<div class="acts">${o.open ? `<button class="btn main" data-pick="${esc(b.bidder)}">Pick</button>` : ""}<a class="btn" href="${chat(esc(b.bidder))}">Message</a></div></article>`).join("");
      const form = `<form><div class="two"><label>Your price <small>(₹)</small><input name="price" type="number" inputmode="decimal" min="0" max="1000000" step="any" required value="${my ? +my.price : ""}"></label><label>Ready in <small>(days)</small><input name="days" type="number" inputmode="numeric" min="1" max="365" required value="${my ? my.days : ""}"></label></div><label>How will you do it? <small>(optional)</small><textarea name="note" maxlength="300">${esc(my ? my.note : "")}</textarea></label><p class="err" role="alert"></p><button class="btn main">${my ? "Change my offer" : "Send my offer"}</button></form>`;
      page("Wanted", `<div data-want>${o.photo ? `<img class="shot" src="${esc(o.photo)}" alt="">` : ""}<h2>${esc(o.title)}</h2><p class="want-price">${A.priceText(o)}</p><p class="dim">${[o.mine ? "You asked" : esc(o.by), o.need_by ? "needed by " + A.day(o.need_by) : "", o.place ? "meet at " + esc(o.place) : ""].filter(Boolean).join(", ")}</p>${o.note ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(o.note)}</p>` : ""}
        ${o.mine ? `${o.hidden ? `<div class="note"><b>Hidden.</b> ${o.held ? "We look at some posts before others see them. This one is waiting." : "Several people reported this. Only you see it now."}</div>` : ""}<h2>${A.offersN(bids.length)}</h2>${bids.length ? offers() : `<p>Send it to a few people who could do it.</p>`}<div class="acts"><button class="btn" data-send>Send to a friend</button><button class="btn" data-open>${o.open ? "Close it" : "Open it again"}</button><a class="btn" href="#wanted/new?e=${o.id}">Change</a><button class="btn stop" data-del>Delete</button></div>`
        : `${my && my.picked ? `<div class="note"><b>${who} picked your offer.</b> ${A.bidText(my)}.</div><a class="btn main" href="${chat(C.uid())}">Message ${who}</a>` : !o.open ? `<div class="note"><b>Closed.</b> ${my ? who + " picked somebody else, or no longer needs it." : "No more offers are taken."}</div>` : `<h2>${my ? "Your offer" : "Can you do this?"}</h2>${my ? `<p><b>${A.bidText(my)}</b></p><div class="acts"><a class="btn main" href="${chat(C.uid())}">Message ${who}</a><button class="btn" data-change>Change</button><button class="btn stop" data-back>Take it back</button></div><div data-form hidden>${form}</div>` : `${form}<a class="btn" style="margin-top:12px" href="${chat(C.uid())}">Ask ${who} a question first</a>`}<p class="dim">${A.offersN(o.bids)}. Only ${who} sees your price.</p>`}<div class="acts"><button class="btn" data-send>Send to a friend</button><button class="btn" data-bad>Report</button></div>`}
        <p class="dim">Agree on the details in messages, see the work first, and pay each other directly. This app takes no money.</p></div>`, "#wanted");
      $("[data-send]").onclick = () => share(o.title, `Can you do this? ${o.title}. ${A.priceText(o)}${o.need_by ? ", needed by " + A.day(o.need_by) : ""}. Send your offer on Pantnagar Campus:\n${C.here()}#wanted/${o.id}`);
      if (o.mine) {
        for (const b of app.querySelectorAll("[data-pick]")) twice(b, "Tap again to pick", async () => { await C.pickBid(o.id, b.dataset.pick); toast("Picked. They get a message now."); again(); });
        $("[data-open]").onclick = async () => { try { await C.openOffer(o, !o.open); again(); } catch (e) { toast(C.say(e)); } };
        removeBtn($("[data-del]"), async () => { try { await C.dropOffer(o); location.hash = "#wanted"; } catch (e) { toast(C.say(e)); } });
        return;
      }
      twice($("[data-bad]"), "Tap again to report", async () => { await C.report(o, "wanted"); toast("Thank you. We will look at it."); });
      if ($("[data-change]")) $("[data-change]").onclick = () => { const f = $("[data-form]"); f.hidden = !f.hidden; if (!f.hidden) $("[name=price]").focus(); };
      if ($("[data-back]")) twice($("[data-back]"), "Tap again", async () => { await C.dropBid(o.id); toast("Taken back"); again(); });
      if ($("form")) onForm((v) => { const r = A.readBid(v); if (r.error) return r.error; const b = $("form > .main"); b.disabled = true; C.putBid(o.id, r.bid).then(() => { toast(`Sent to ${o.by.split(" ")[0]}`); again(); }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); }); return ""; });
    };
    // On the home screen: what other people need. Nothing is shown when there is nothing.
    A.wantRows = async (el) => { if (!el || !live()) return; try { const l = (await C.offers({ kind: "want" })).list.filter((o) => o.open && !o.mine).slice(0, 3); if (el.isConnected && l.length) el.innerHTML = `<div class="h-row"><h2>Can you do this?</h2><a href="#wanted">See all</a></div>${ul(l.map((o) => row(o)).join(""))}`; } catch { /* shown next time */ } };
  };
})();
