/* Ask Pantnagar: anyone can ask for anything, small or big, by name or anonymously. The model, without DOM code.
   Kept uncluttered by three rules: a repeat is caught while it is typed; "I want this too" replaces repeat comments;
   and a question can only be closed with a one-line answer, which is then all that the list shows. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  A.ASK_KINDS = { need: "I need something", build: "Can someone build this?", give: "Give or donate", know: "A question", idea: "An idea" };
  A.ASK_STATES = { open: "Open", helping: "Being helped", solved: "Solved" };
  const COMMON = new Set("a an and any anybody anyone are at be build built can could do does for from get give have help how i in is it like make me my need of on or our please someone some somebody that the there this to want we what where which who will with would you".split(" "));
  A.askWords = (s) => new Set(String(s).toLowerCase().replace(/bhavan/g, "bhawan").split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 2 && !COMMON.has(w)).map((w) => (/^[a-z]+$/.test(w) ? w.replace(/(ing|es|s)$/, "") : w)));
  // Asks that share at least half of the words of the shorter one, and at least two words (or the only one).
  A.similarAsks = (asks, title, max = 3) => {
    const a = A.askWords(title);
    if (!a.size) return [];
    return asks.map((x) => { const b = A.askWords(x.title), n = [...a].filter((w) => b.has(w)).length; return { x, n, score: n / Math.max(1, Math.min(a.size, b.size)) }; })
      .filter((s) => s.score >= 0.5 && s.n >= Math.min(2, a.size)).sort((p, q) => q.score - p.score || q.n - p.n).slice(0, max).map((s) => s.x);
  };
  // What the list shows: open ones by how many want them, then the newest; solved ones newest first.
  A.askList = (asks, tab, query = "") => {
    const words = [...A.askWords(query)], raw = query.trim().toLowerCase();
    return asks.filter((x) => (tab === "mine" ? x.mine : tab === "solved" ? x.state === "solved" : x.state !== "solved"))
      .filter((x) => !raw || (words.length ? words.every((w) => [...A.askWords([x.title, x.note, x.place, x.answer].join(" "))].some((v) => v.startsWith(w))) : x.title.toLowerCase().includes(raw)))
      .sort((p, q) => (tab === "open" ? q.same - p.same : 0) || q.at - p.at);
  };
})();
