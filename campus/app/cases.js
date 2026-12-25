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
  // The alumni space wears Kumaoni Bujji's second report: the bark of trees that grow at Pantnagar in place of the hills and borders,
  // and a basket of ringal, the thin hill bamboo, whose strips go over one and under the next. The large one weaves itself, once.
  const BARK = { electrodes: "poplar", tuktuk: "jarul" }; A.barkOf = (id) => BARK[id] || "semal";
  const TREE = { semal: "Semal. Grey-white, with thorns.", poplar: "Poplar. Thick ridges, deep cracks.", jarul: "Jarul. Smooth, with small papery flakes." };
  A.treeLine = (id) => `<p class="dim treeline">The bark at the top: ${TREE[A.barkOf(id)]} One of the trees listed at Pantnagar. Drawn by Kumaoni Bujji from descriptions.</p>`;
  A.basket = (weave) => (weave ? '<img class="weave" src="ringal.svg" width="640" height="440" alt="A basket of green and dark ringal strips, weaving itself">' : '<img class="basket" src="ringal.webp" width="295" height="340" alt="">');
  A.caseCard = () => `<section class="cases"><div class="cases-top">${A.basket()}<div><h2>One question can become real work</h2><p>In a ringal basket every strip goes over one and under the next, and that is what holds. Students and alumni can hold like that.</p></div></div>${A.CASES.map((c) => `<a href="#cases/${c.id}"><span><small>${c.kind} · Demo</small><b>${c.title}</b><i>${c.from} → ${c.to}</i></span><span aria-hidden="true">›</span></a>`).join("")}</section>`;
  // One tap from home, for everybody.
  A.seniorStrip = () => `<a class="senior" href="#cases">${A.basket()}<span><b>Ask a senior</b><small>Alumni and students, one question at a time</small></span><i aria-hidden="true">›</i></a>`;
  A.caseScreens = ({ S, page, esc }) => {
    const live = () => A.cloud.on && A.cloud.session && A.cloud.profile && A.cloud.profile.ready;
    S.cases = () => {
      if (!live()) { location.replace("#home"); return; }
      const alum = A.cloud.profile.role === "alumni";
      page("Ask a senior", `${A.basket(true)}<p>${alum ? "Give students a real problem from your lab or your work, or answer one of theirs." : "Stuck on something? Seniors who studied here and teachers can answer you."}</p><a class="btn main" href="#talk/new?ask">${alum ? "Give a problem" : "Ask your question"}</a>${A.caseCard()}<h2>From alumni</h2><div data-alumni aria-live="polite"><p class="dim">Loading…</p></div>${A.treeLine()}`);
      A.fromAlumni(document.querySelector("[data-alumni]"));
    };
    S["cases/id"] = (id) => {
      const c = A.CASES.find((x) => x.id === id); if (!live() || !c) { location.replace(live() ? "#cases" : "#home"); return; }
      const link = ([t, s, u]) => `<a class="tw-link case-link" href="${esc(u)}"${/^https/.test(u) ? ' target="_blank" rel="noopener"' : ""}><span><b>${esc(t)}</b><small>${esc(s)}</small></span><span aria-hidden="true">${/^https/.test(u) ? "↗" : "›"}</span></a>`;
      const say = ([[name, line, col], words, end]) => `<article class="tw"><span class="tw-face">${A.face(name, col, "")}</span><div><p class="tw-who"><b>${esc(name)}</b>${/^Alumni/.test(line) ? ' <span class="tag">Alumni</span>' : ""}</p><p class="tw-line">${esc(line.replace(/^Alumni, now /, "Now "))}</p><p class="tw-text">${esc(words)}</p>${end ? c.end.links.map(link).join("") : ""}</div></article>`;
      const other = A.CASES.find((x) => x.id !== id), alum = A.cloud.profile.role === "alumni";
      page(c.kind, `<p class="note case-note"><b>Demo.</b> This conversation is written to show how it can go. ${esc(c.end.real)}</p><h2 class="case-h">${esc(c.title).replace(/tuk-tuk/g, "<span class=\"nw\">$&</span>")}</h2><ol class="case">${c.steps.map(([h, says]) => `<li><h3>${esc(h)}</h3>${says.map(say).join("")}</li>`).join("")}</ol>
        <h2>${alum ? "What is stuck where you are?" : "What are you stuck on?"}</h2><p>${alum ? "Give students a real problem from your lab or your work. Or answer one of theirs." : "Ask it the same way. One clear question is enough. Seniors and teachers can answer under it."}</p><a class="btn main" href="#talk/new?ask">${alum ? "Give a problem" : "Ask your question"}</a>
        <a class="next" href="#cases/${other.id}"><span><b>${esc(other.title)}</b><small>${other.kind} · Demo</small></span></a>${A.treeLine(id)}`, "#cases");
    };
  };
})();
