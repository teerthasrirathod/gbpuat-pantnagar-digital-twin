/* Case studies: how one question becomes work, told as the conversation it could be (Mission Latency: a student meets both kinds of
   alumni, those who went on to study and those who went to work). The conversations are written as examples and say so on every
   screen; seniors have a role, never a name. What stands under `end` is real and can be opened. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const T = ["Teertha Sri Rathod", "Student, Biotechnology", "t"], PHD = ["A senior", "Alumni, now doing a PhD in neuroscience", "r"], WORK = ["A senior", "Alumni, now testing medical devices", "g"];
  const S1 = ["A student", "Hostel resident", "t"], OPS = ["A senior", "Alumni, now running city deliveries", "r"], CODE = ["Another student", "Computer Engineering", "b"];
  A.CASES = [
    { id: "electrodes", kind: "Technology", title: "When an electrode in the brain fails, what failed?", from: "One question", to: "A preprint anyone can read",
      steps: [
        ["The question", [[T, "When microelectrode arrays fail in the brain, is it hardware failure or biological failure?"]]],
        ["Seniors make it sharper", [
          [PHD, "Both happen. The metal and the insulation can break down. The brain also reacts: a scar forms and nerve cells near the tip are lost. A weaker signal alone does not tell you which one it was. What do papers count when they say an array got worse?"],
          [T, "Often the number of active electrodes. An electrode is called active if it picks up more than a set number of spikes. When that number falls, people read it as the array getting worse."],
          [WORK, "In testing, my first question is always: who set the limit? Move the limit and a good part fails. Is it the same limit in every paper?"]]],
        ["Start with what is open", [
          [T, "I do not know. There is a public dataset of nerve cells growing on electrode arrays in dishes, with every spike time. It is not a brain, but I can count it again myself."],
          [PHD, "Good. Write your plan down before you look. And keep broken electrodes apart: see if the dataset lists the faulty ones."]]],
        ["What came out", [
          [T, "Same recordings, two limits. At 1 spike a minute, 381 to 384 of 384 electrodes are active at every time point. At 10 spikes a minute, the same recordings fall from 321 to 103."],
          [WORK, "So the fall depends on where you put the limit."],
          [T, "Yes. And their own record allows at most one failed electrode on each human plate. So this count does not tell you how many electrodes still work."],
          [PHD, "Then write exactly that, and claim nothing about the brain."]]],
        ["Out in the world", [[T, "It is out. It is a preprint, so it has not been peer reviewed yet. The code is open too. My first question about the brain is still open, and that is what I work on next.", "end"]]]],
      end: { real: "This preprint is real. Teertha wrote it alone, as an independent researcher.", links: [["An undeclared free parameter underneath in vitro microelectrode array metrics", "Research Square, 14 September 2026", "https://doi.org/10.21203/rs.3.rs-11004484/v1"], ["The code", "GitHub", "https://github.com/teerthasrirathod/mea-active-electrode-criterion"]] } },
    { id: "tuktuk", kind: "Daily work", title: "Why do we wait for a tuk-tuk that is standing empty?", from: "One complaint", to: "A live map in this app",
      steps: [
        ["The question", [[S1, "I wait at the hostel gate and no tuk-tuk comes. Then I see them standing empty somewhere else. Do we need more tuk-tuks?"]]],
        ["Seniors make it sharper", [
          [OPS, "Maybe not. In deliveries we ask first: is there too little, or is it in the wrong place? You cannot see the drivers and they cannot see you. That is a problem of seeing, not of number."],
          [CODE, "So before anything else, show both sides where the other one is."]]],
        ["Start small", [
          [CODE, "We have the campus map with its roads. A driver switches on when free, a student taps to call, and the nearest free driver gets the call."],
          [OPS, "Make it easy for the driver first. If signing up is hard, nobody switches on, and the student sees an empty map."],
          [S1, "Then sign-up should be in Hindi, with only a phone number."]]],
        ["Out in the world", [[CODE, "It is in the app. It works only when drivers switch on, so the next job is to go and talk to them.", "end"]]]],
      end: { real: "The tuk-tuk map is real. How much waiting it saves has not been measured yet.", links: [["Open the tuk-tuk map", "In this app", "../tuktuk/#student"]] } },
  ];
  // Kumaon's copper pot is beaten in two halves and joined (Kumaoni Bujji, report 1). Here: students below, alumni above.
  A.pot = () => `<svg class="pot" viewBox="0 0 120 132" aria-hidden="true"><defs><linearGradient id="cu" x1="0" x2="1"><stop stop-color="#a34725"/><stop offset=".34" stop-color="#e9a877"/><stop offset=".62" stop-color="#c0653d"/><stop offset="1" stop-color="#6b2815"/></linearGradient></defs>
    <path fill="url(#cu)" d="M12 80h96c0 26-18 46-48 48C30 126 12 106 12 80z"/><g fill="none" stroke="#ffd2a1" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round">${[[26, 92], [42, 95], [60, 96], [78, 95], [94, 92], [34, 106], [51, 109], [69, 109], [86, 106], [46, 119], [60, 121], [74, 119]].map(([x, y]) => `<path d="M${x - 5} ${y}q5 4 10 0"/>`).join("")}</g>
    <g class="top"><path fill="url(#cu)" d="M12 76c0-18 14-30 30-36 2-8 0-14-8-24h52c-8 10-10 16-8 24 16 6 30 18 30 36z"/><ellipse cx="60" cy="16" rx="26" ry="5" fill="#3a110a"/><ellipse cx="60" cy="16" rx="26" ry="5" fill="none" stroke="#f0b27f" stroke-width="2"/><g fill="none" stroke="#ffd2a1" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round">${[[30, 64], [46, 66], [62, 66], [78, 66], [92, 64], [42, 54], [60, 55], [77, 54]].map(([x, y]) => `<path d="M${x - 5} ${y}q5 4 10 0"/>`).join("")}</g></g>
    <path class="seam" d="M12 78h96" stroke="#ffc83d" stroke-width="5" stroke-linecap="round"/></svg>`;
  A.caseCard = () => `<section class="cases"><div class="cases-top">${A.pot()}<div><h2>One question can become real work</h2><p>In Kumaon a copper pot is beaten in two halves, then joined. Here students are one half and alumni the other.</p></div></div>${A.CASES.map((c) => `<a href="#cases/${c.id}"><span><small>${c.kind} · Demo</small><b>${c.title}</b><i>${c.from} → ${c.to}</i></span><span aria-hidden="true">›</span></a>`).join("")}</section>`;
  // One tap from home, for everybody.
  A.seniorStrip = () => `<a class="senior" href="#cases">${A.pot()}<span><b>Ask a senior</b><small>Alumni and students, one question at a time</small></span><i aria-hidden="true">›</i></a>`;
  A.caseScreens = ({ S, page, esc }) => {
    const live = () => A.cloud.on && A.cloud.session && A.cloud.profile && A.cloud.profile.ready;
    S.cases = () => {
      if (!live()) { location.replace("#home"); return; }
      const alum = A.cloud.profile.role === "alumni";
      page("Ask a senior", `<p>${alum ? "Give students a real problem from your lab or your work, or answer one of theirs." : "Stuck on something? Seniors who studied here and teachers can answer you."}</p><a class="btn main" href="#talk/new?ask">${alum ? "Give a problem" : "Ask your question"}</a>${A.caseCard()}<h2>From alumni</h2><div data-alumni aria-live="polite"><p class="dim">Loading…</p></div>`);
      A.fromAlumni(document.querySelector("[data-alumni]"));
    };
    S["cases/id"] = (id) => {
      const c = A.CASES.find((x) => x.id === id); if (!live() || !c) { location.replace(live() ? "#cases" : "#home"); return; }
      const link = ([t, s, u]) => `<a class="tw-link case-link" href="${esc(u)}"${/^https/.test(u) ? ' target="_blank" rel="noopener"' : ""}><span><b>${esc(t)}</b><small>${esc(s)}</small></span><span aria-hidden="true">${/^https/.test(u) ? "↗" : "›"}</span></a>`;
      const say = ([[name, line, col], words, end]) => `<article class="tw"><span class="tw-face">${A.face(name, col, "")}</span><div><p class="tw-who"><b>${esc(name)}</b>${/^Alumni/.test(line) ? ' <span class="tag">Alumni</span>' : ""}</p><p class="tw-line">${esc(line.replace(/^Alumni, now /, "Now "))}</p><p class="tw-text">${esc(words)}</p>${end ? c.end.links.map(link).join("") : ""}</div></article>`;
      const other = A.CASES.find((x) => x.id !== id), alum = A.cloud.profile.role === "alumni";
      page(c.kind, `<p class="note case-note"><b>Demo.</b> This conversation is written to show how it can go. ${esc(c.end.real)}</p><h2 class="case-h">${esc(c.title).replace(/tuk-tuk/g, "<span class=\"one\">$&</span>")}</h2><ol class="case">${c.steps.map(([h, says]) => `<li><h3>${esc(h)}</h3>${says.map(say).join("")}</li>`).join("")}</ol>
        <h2>${alum ? "What is stuck where you are?" : "What are you stuck on?"}</h2><p>${alum ? "Give students a real problem from your lab or your work. Or answer one of theirs." : "Ask it the same way. One clear question is enough. Seniors and teachers can answer under it."}</p><a class="btn main" href="#talk/new?ask">${alum ? "Give a problem" : "Ask your question"}</a>
        <a class="next" href="#cases/${other.id}"><span><b>${esc(other.title)}</b><small>${other.kind} · Demo</small></span></a>`, "#cases");
    };
  };
})();
