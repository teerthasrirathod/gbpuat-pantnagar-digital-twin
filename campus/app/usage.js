/* Who uses the app: people a day, a week, a month, who comes back and who stops. For the admins only, totals and no names.
   Counted and checked in the database (supabase/migrations/20261226_usage.sql). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  A.pct = (n, of) => (of > 0 ? Math.round((n / of) * 100) + "%" : "–");
  // The share of a month's people who come on a usual day. Today is not over, so it is left out as soon as another day exists.
  A.stick = (d) => { const l = d.days.slice(0, -1).slice(-7), use = l.length ? l : d.days; return A.pct(use.reduce((s, x) => s + x.n, 0) / Math.max(1, use.length), d.mau); };
  A.usageText = (d, day) => [`Pantnagar Campus, ${day(d.at)}`, `Today: ${d.dau}`, `This week: ${d.wau}`, `This month: ${d.mau}`, `Accounts: ${d.people}, installed ${A.pct(d.installed, d.people)}`, ...d.keep.filter((k) => k.base).map((k) => `Back on day ${k.n}: ${A.pct(k.back, k.base)}${k.done ? "" : " so far"}`), ...d.churn.filter((k) => k.ready).map((k) => `Stopped in ${k.n} days: ${A.pct(k.gone, k.base)}`)].join("\n");
  if (typeof document === "undefined") return;
  A.usageScreens = ({ S, app, $, page, esc, ul, toast }) => {
    const here = () => location.hash, day = (t) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }), later = (d, n) => new Date(new Date(d).getTime() + n * 864e5);
    const NAMES = { student: "Students, year not said", alumni: "Alumni", teacher: "Teachers", retired: "Retired teachers", staff: "Staff", driver: "Tuk-tuk drivers", "not said": "Not said yet" };
    const line = (t, s, v, w) => `<li><div class="row use"><span><b>${t}</b>${s ? `<small>${s}</small>` : ""}${w == null ? "" : `<i style="width:${Math.max(1, Math.min(100, Math.round(w * 100)))}%"></i>`}</span><b>${v}</b></div></li>`;
    S.numbers = async () => {
      if (!(C.on && C.session && C.profile && C.profile.ready && C.profile.admin)) { location.replace("#home"); return; }
      const at = here(); page("People and use", '<div data-box><p class="dim">Loading…</p></div>', "#dashboard");
      const draw = async () => {
        let d; try { d = await C.usage(); } catch (e) { if (here() !== at) return; $("[data-box]").innerHTML = `<p>${esc(C.say(e))}</p><button class="btn main" data-again>Try again</button>`; $("[data-again]").onclick = draw; return; }
        if (here() !== at) return;
        const top = Math.max(1, ...d.days.map((x) => x.n)), old = Math.round((new Date(d.at) - new Date(d.first)) / 864e5), full = d.days.filter((x) => x.d >= d.full_from).length;
        $("[data-box]").innerHTML = `<div class="nums use3"><div><b>${d.dau}</b><small>today</small></div><div><b>${d.wau}</b><small>in 7 days</small></div><div><b>${d.mau}</b><small>in 30 days</small></div></div>
          ${old < 30 ? `<p class="dim">The app is ${old < 2 ? "new" : old + " days old"}, so ${old < 7 ? "the week and the month still show the same people" : "the month is not full yet"}.</p>` : ""}
          <h2>Each day</h2><div class="days use" role="img" aria-label="${esc(d.days.map((x) => `${day(x.d)}: ${x.n}, ${x.new} new`).join("; "))}">${d.days.map((x) => { const n = Math.min(x.new, x.n); return `<span><em>${d.days.length < 16 ? x.n || "" : ""}</em><i class="o" style="height:${Math.round(((x.n - n) / top) * 90)}px"></i><i style="height:${Math.round((n / top) * 90)}px"></i></span>`; }).join("")}</div><div class="ends"><span>${day(d.days[0].d)}</span><span>Today</span></div><p class="key"><i></i>New that day <i class="o"></i>Came back</p>
          <h2>Do they come back?</h2>${ul(line("Came back on another day", `Of ${d.before} who joined before today`, A.pct(d.again, d.before), d.again / Math.max(1, d.before)) + d.keep.map((k) => (k.base ? line(k.n === 1 ? "The day after joining" : `${k.n} days after joining`, `${k.back} of ${k.base}${k.done ? "" : ", today still counts"}`, A.pct(k.back, k.base), k.back / k.base) : line(`${k.n} days after joining`, `First number on ${day(later(d.first, k.n) > new Date(d.full_from) ? later(d.first, k.n) : later(d.full_from, k.n))}`, "–"))).join(""))}
          <h2>Who stopped</h2>${ul(d.churn.map((k) => (k.ready ? line(`In ${k.n} days`, `${k.gone} of ${k.base} who came in the ${k.n} days before`, A.pct(k.gone, k.base), k.gone / Math.max(1, k.base)) : line(`In ${k.n} days`, `First number on ${day(k.from)}. It compares two ${k.n === 7 ? "weeks" : "months"}.`, "–"))).join("") + line("Not here for 7 days", `Of ${d.people} accounts`, d.quiet))}
          ${d.weeks.length ? `<h2>By the week they joined</h2><div class="g-table"><table><tr><th>Week of</th><th>Joined</th>${d.weeks.reduce((n, w) => Math.max(n, w.here.length), 1) > 1 ? d.weeks.reduce((l, w) => (w.here.length > l.length ? w.here : l), []).map((_, i) => `<th>${i ? "+" + i : "Same"}</th>`).join("") : "<th>Same week</th>"}</tr>${d.weeks.map((w) => `<tr><td>${day(w.w)}</td><td>${w.size}</td>${d.weeks.reduce((l, x) => (x.here.length > l.length ? x.here : l), []).map((_, i) => `<td>${i < w.here.length ? A.pct(w.here[i], w.size) : ""}</td>`).join("")}</tr>`).join("")}</table></div>` : ""}
          <h2>How much</h2>${ul(line("Come on a usual day", "Share of the month's people. It is called DAU by MAU.", A.stick(d)) + line("Days a week for each person", "", d.per == null ? "–" : d.per) + line("Installed", `${d.installed} of ${d.people}`, A.pct(d.installed, d.people), d.installed / Math.max(1, d.people)))}
          ${d.did.length ? `<h2>What they did in 7 days</h2>${ul(d.did.map((x) => line(esc(x.what), "", `${x.n} ${x.n === 1 ? "person" : "people"}`)).join(""))}` : ""}
          <h2>Who came in 7 days</h2>${ul(d.who.map((x) => line(NAMES[x.k] || esc(x.k), `${x.here} of ${x.all}`, A.pct(x.here, x.all), x.here / Math.max(1, x.all))).join(""))}
          <button class="btn main wide" data-copy>Copy these numbers</button><p class="dim">People are counted once a day, when they open the app while logged in. Visitors without an account are not in these numbers. ${full < d.days.length ? `Days before ${day(d.full_from)} are lower than they really were, because counting began then.` : ""}</p>`;
        $("[data-copy]").onclick = async () => { try { await navigator.clipboard.writeText(A.usageText(d, day)); toast("Copied."); } catch { toast("Could not copy."); } };
      };
      await draw();
    };
  };
})();
