/* Campus market: a skill, a product or a service that someone on campus offers. The model, without DOM code.
   No server yet: an offer is kept on the phone that wrote it and reaches others inside a link. The app takes no money. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  A.OFFER = { skill: ["Skill", "I teach you or join you", "Not free now"], product: ["Product", "You buy or borrow it", "Sold"], service: ["Service", "I do the job for you", "Not taking work"] };
  A.WANT = ["Wanted", "Somebody needs this", "Closed"];   // the fourth kind, `want`, has its own screens (wanted.js)
  A.kindOf = (k) => (k === "want" ? A.WANT : A.OFFER[k]);
  // The same three kinds, said to the person who is selling.
  A.SELL = { product: ["A thing", "Sell or lend it"], service: ["A service", "I do the job"], skill: ["A skill", "I teach it"] };
  // "i want to sell my old cycle" -> "old cycle"
  A.sellTitle = (q) => { const t = A.text(q, 80), s = t.replace(/^(?:i\s+)?(?:(?:want|need|have)\s+)?(?:to\s+)?(?:sell|buy|offer|teach)(?:ing)?\s+(?:(?:my|a|an|the)\s+)?/i, "").trim(); return s || t; };
  A.UNITS = { all: "", hour: "an hour", each: "each", gram: "a gram", day: "a day" };
  A.cleanOffer = (r, base) => (A.text(r.title, 80) && A.text(r.by, 60) ? { ...base, kind: A.OFFER[r.kind] ? r.kind : "skill", title: A.text(r.title, 80), by: A.text(r.by, 60), place: A.text(r.place, 60), price: r.price == null || r.price === "" ? null : A.num(r.price, 0, 1e6), unit: r.unit in A.UNITS ? r.unit : "all", open: r.open !== false,
    photo: typeof r.photo === "string" && r.photo.length < 250000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.photo) ? r.photo : "" } : null);
  A.priceText = (o) => (o.kind === "want" ? (o.price ? `Up to ₹${o.price.toLocaleString("en-IN")}` : "Name your price") : o.price == null ? "Price in chat" : o.price === 0 ? "Free" : `₹${o.price.toLocaleString("en-IN")}${A.UNITS[o.unit] ? " " + A.UNITS[o.unit] : ""}`);
  // No look-behind in patterns anywhere: iPhones before iOS 16.4 refuse the whole file.
  A.hasPhone = (s) => /(?:^|\D)(?:91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)/.test(s);
  A.findOffers = (list, kind, q) => { const w = String(q).toLowerCase().split(/\s+/).filter(Boolean); return list.filter((o) => (!kind || o.kind === kind) && w.every((x) => `${o.title} ${o.note} ${o.place} ${o.by}`.toLowerCase().includes(x))).sort((a, b) => b.open - a.open || b.at - a.at); };
  // Open offers that could answer an ask: they share a meaningful word with it. A word in the title counts double.
  A.fitOffers = (list, ask, max = 2) => { const a = A.askWords(ask), hits = (v) => [...A.askWords(v)].filter((w) => a.has(w)).length; return list.filter((o) => o.open && !o.mine).map((o) => ({ o, n: hits(o.title) * 2 + hits(o.note) })).filter((s) => s.n >= 2).sort((p, q) => q.n - p.n || q.o.at - p.o.at).slice(0, max).map((s) => s.o); };
  // The photo stays behind: it is too long for a link.
  A.offerHash = (o) => "#market/open?" + new URLSearchParams(Object.entries({ k: o.kind, t: o.title, b: o.by, l: o.place, p: o.price, u: o.unit, n: o.note, a: o.at }).filter(([, v]) => v != null && v !== "")).toString();
  A.readOffer = (q) => A.clean("offers", { id: "M-LINK", kind: q.get("k"), title: q.get("t"), by: q.get("b"), place: q.get("l"), price: q.get("p"), unit: q.get("u"), note: q.get("n"), at: q.get("a") });
  const X = (n, kind, title, price, unit, by, place, note) => ({ id: "M-EX" + n, at: 1, kind, title, price, unit, by, place, note });
  A.OFFER_EXAMPLES = [
    X(1, "service", "3D printing from your file", 6, "gram", "Dev", "College canteen", "PLA, up to 20 cm. Bring an STL file."), X(2, "skill", "Build your first prototype with me", null, "all", "Kabir", "Library steps", "Arduino, sensors, soldering. You build it, I sit with you."),
    X(3, "product", "Drafter and drawing board", 350, "all", "Asha", "Library steps", "Used for one year. The scale has a small scratch."), X(4, "skill", "Guitar for beginners", 100, "hour", "Sana", "Music room", "Weekends."),
    X(5, "product", "Mushrooms, grown on campus", 40, "each", "Meena", "Hostel gate", "200 g packs."), X(6, "service", "Cycle puncture and brakes", 30, "each", "Ravi", "Cycle stand", "After 5 pm. Parts cost extra."),
  ];
})();
