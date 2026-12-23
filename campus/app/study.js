/* Study for exams: course outlines, a topic map, flashcards and a pace until the exam. The model, without DOM code.
   There is no server: an outline is typed or pasted on one phone and travels to another inside a link. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const squash = (s) => A.text(s, 90).replace(/\s+/g, " ").replace(/^[\s\-–•*·.:,)]+|[\s\-–:,.;(]+$/g, "");
  const UNIT = /^\s*(?:unit|module|chapter|block|section|part|इकाई)\s*[-–:.]?\s*(?:\d{1,2}|[ivx]{1,5})\b/i;
  // "a, b (c, d), e" -> three topics: a comma inside brackets does not split.
  const split = (s) => { const out = []; let cur = "", deep = 0; for (const c of s) { if (c === "(") deep++; if (c === ")") deep = Math.max(0, deep - 1); if (!deep && (c === "," || c === ";" || c === "\n" || c === "•")) { out.push(cur); cur = ""; } else cur += c; } return [...out, cur]; };

  // Text pasted from a syllabus -> units with topics. Text copied from a PDF breaks in the middle of a sentence, so where
  // commas or semicolons do the separating, a line break counts as a space.
  A.parseOutline = (raw) => {
    const src = String(raw || "").slice(0, 12000).replace(/\r/g, "").replace(/\u00ad/g, "").replace(/([^\n])\s+(?=(?:unit|module)\s*[-–:.]?\s*(?:\d{1,2}|[ivx]{1,5})\s*[-–:.])/gi, "$1\n");
    const units = [];
    let name = "", body = [];
    const push = () => {
      const lines = body.filter((l) => l.trim()), text = lines.join("\n"), marks = (text.match(/[,;]/g) || []).length;
      const flat = lines.length > 1 && marks >= lines.length ? text.replace(/-\n(?=[a-z])/g, "").replace(/\n/g, " ").replace(/\.\s+(?=[A-Z])/g, ";") : text.replace(/\.\s+(?=[A-Z])/g, ";");
      const seen = new Set(), topics = split(flat).map((t) => squash(t.replace(/^\s*\d{1,2}(\.\d+)*[.)]\s*/, "").replace(/^\s*and\s+/i, ""))).filter((t) => t.length > 2 && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
      if (topics.length) units.push({ name: squash(name) || (units.length ? "More" : "Topics"), topics: topics.slice(0, 60) });
    };
    for (const line of src.split("\n")) {
      if (!UNIT.test(line)) { body.push(line); continue; }
      push(); body = [];
      const head = line.match(UNIT)[0], rest = line.slice(head.length).replace(/^\s*[-–:.)]+\s*/, ""), cut = rest.search(/:\s/);
      if (cut > 0 && cut < 70) { name = `${head.trim()}: ${rest.slice(0, cut)}`; body.push(rest.slice(cut + 1)); }
      else if (/[,;]/.test(rest)) { name = head; body.push(rest); } else name = rest ? `${head.trim()}: ${rest}` : head;
    }
    push();
    return units.slice(0, 20);
  };
  const cleanUnits = (v) => (Array.isArray(v) ? v : []).slice(0, 20).map((u) => ({ name: A.text(u && u.name, 90) || "Topics", topics: [...new Set((Array.isArray(u && u.topics) ? u.topics : []).map((t) => A.text(t, 90)).filter(Boolean))].slice(0, 60) })).filter((u) => u.topics.length);
  A.okCode = (c) => /^[A-Z0-9/&-]{4,24}$/.test(String(c));
  A.cleanStudy = (list, r, base) => {
    if (!A.okCode(r.code)) return null;
    if (list === "outlines") { const units = cleanUnits(r.units), all = new Set(units.flatMap((u) => u.topics)); return units.length ? { ...base, code: r.code, units, done: [...new Set(Array.isArray(r.done) ? r.done : [])].filter((t) => all.has(t)) } : null; }
    if (list === "cards") return A.text(r.q, 240) && A.text(r.a, 500) ? { ...base, code: r.code, q: A.text(r.q, 240), a: A.text(r.a, 500) } : null;
    return { ...base, code: r.code, box: Math.round(A.num(r.box, 0, 4, 0)), due: /^\d{4}-\d\d-\d\d$/.test(r.due) ? r.due : "" };
  };
  A.outlineText = (units) => units.map((u, i) => `Unit ${i + 1}: ${u.name.replace(/^(unit|module)\s*[-–:.]?\s*(\d+|[ivx]+)\s*[-–:.]?\s*/i, "") || "Topics"}\n${u.topics.join("\n")}`).join("\n\n");

  // An outline inside a link, so it reaches a classmate without a server. What has been studied is not included.
  A.outlineHash = (o) => "#learn/add?" + new URLSearchParams({ c: o.code, o: JSON.stringify(o.units.map((u) => [u.name, ...u.topics])) }).toString();
  A.readOutline = (q) => { try { const v = JSON.parse(String(q.get("o")).slice(0, 40000)), code = q.get("c"), units = cleanUnits(v.map((u) => ({ name: u[0], topics: u.slice(1) }))); return A.okCode(code) && units.length ? { code, units } : null; } catch { return null; } };

  const DAY = 86400000, addDays = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * DAY).toISOString().slice(0, 10);
  A.daysTo = (from, to) => Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / DAY);
  // How many topics a day, keeping the last day before the exam for revision when there is more than one.
  A.pace = (outline, today, exam) => { const all = outline.units.flatMap((u) => u.topics).length, left = all - outline.done.length, days = exam ? A.daysTo(today, exam) : null; return { all, left, days, perDay: days > 0 && left ? Math.ceil(left / Math.max(1, days - 1)) : null }; };
  // Known: comes back after 1, 2, 4, then 7 days, but never later than the day before the exam. Not known: back today.
  A.nextCard = (m, knew, today, exam) => {
    const box = knew ? Math.min(4, (m ? m.box : 0) + 1) : 0;
    let due = addDays(today, [0, 1, 2, 4, 7][box]);
    if (knew && exam) { const last = addDays(exam, -1); if (due > last && last > today) due = last; }
    return { box, due };
  };
  A.dueCards = (cards, marks, today) => { const by = new Map(marks.map((m) => [m.id, m])); return cards.filter((c) => { const m = by.get(c.id); return !m || m.due <= today; }).sort((a, b) => (by.has(b.id) ? 1 : 0) - (by.has(a.id) ? 1 : 0)); };
  A.decksFor = (code) => A.DECKS.filter((d) => d.codes.includes(code));

  // Published outlines (outlines.js), as { code: units }.
  A.OUTLINES = Object.fromEntries(Object.entries(window.CAMPUS_OUTLINES || {}).map(([c, us]) => [c, us.map(([name, ...topics]) => ({ name, topics }))]));
  // For any topic of any course: a topic counts as studied when these can be answered without notes.
  A.PROBES = [["Say it", "Explain it aloud in three sentences, to someone who has never heard of it."], ["Why", "Why is it so? What would break if it were missing or reversed?"], ["Use it", "Draw it, or solve one example, on a blank page."], ["Trap", "What is it most easily confused with? Say the one difference that decides."]];
  // Questions that ask for a reason or a prediction: the answer, why it is so, and the trap. Written only for courses whose
  // published outline is in outlines.js, from topics in it. No teacher has checked them yet.
  const deck = (code, cards) => ({ codes: [code], cards: cards.map(([q, a, why, trap], i) => ({ id: `D-${code}-${i + 1}`, q, a, why, trap })) });
  A.DECKS = [
    deck("TME201", [
      ["A bent bar is pinned at its two ends and carries no load between them. Along which line do the end forces act?", "Along the straight line joining the two pins.", "With two forces only, moments balance only when both share one line of action. They are equal and opposite.", "Drawing the force along the bent shape of the bar."],
      ["At a truss joint only two members meet, not in one line, and no load acts there. What are the two member forces?", "Both are zero.", "Take components perpendicular to one member: only the other can contribute, so it must be zero. Then the first is zero too.", "Using the rule when the joint carries a load or a support reaction."],
      ["A block rests on a 20° incline. μs = 0.5. Does it slip, and how large is friction?", "It stays. Friction is W sin 20°, about 0.34 W.", "It slips only when tan θ exceeds μs, and tan 20° = 0.36. Friction supplies just what balance needs.", "Writing friction = μN. That is its largest possible value, reached only at the point of slipping."],
      ["A rope makes one full turn around a fixed post, μ = 0.3. How much larger can the pull on one side be?", "About 6.6 times.", "T₁/T₂ = e^(μθ) = e^(0.3 × 2π) ≈ 6.6. It grows exponentially with the angle.", "Expecting a thicker post to hold better. The radius is not in the formula."],
      ["A wheel rolls without slipping at speed v. How fast do its top point and its contact point move?", "Top 2v, contact point 0.", "The contact point is the instantaneous centre. The speed of any other point grows with its distance from it.", "Giving every point on the rim the speed v."],
    ]),
    deck("TME325", [
      ["A wire of radius 2 mm gets plastic insulation, k = 0.2 W/mK, in air with h = 10 W/m²K. Does it lose less heat?", "No. It loses more, until the outer radius is 20 mm.", "Insulation adds conduction resistance but also outer surface. For a cylinder the balance turns at r = k/h = 0.02 m.", "Believing insulation always reduces heat loss. On large pipes it does, on thin wires it may not."],
      ["The Biot number of a small hot ball is 0.02. May you treat its temperature as uniform?", "Yes, the lumped method is fine.", "Bi = hL/k compares resistance inside with resistance at the surface. Below about 0.1 the inside evens out quickly.", "Putting the fluid's k into Bi. That gives the Nusselt number. Biot uses k of the solid."],
      ["Two layers of equal thickness form a wall in steady state. Which has the larger temperature drop?", "The one with the lower k.", "The same heat flux passes through both. ΔT = qL/k, so a poor conductor needs the larger drop.", "Saying that more heat flows through the better conductor. In series the flux is equal."],
      ["A black surface goes from 300 K to 600 K. How much more does it radiate?", "16 times.", "Emission follows T⁴, and 2⁴ = 16.", "Using °C. From 27 °C to 327 °C is not a factor of 12. Only kelvin works here."],
      ["Steam condenses on one side of a heat exchanger. Is counter-flow better than parallel flow?", "For that case they are equal.", "The steam stays at one temperature, so its direction has no meaning. Then ε = 1 − e^(−NTU) for every arrangement.", "Repeating that counter-flow is always better. It needs both streams to change temperature."],
    ]),
    deck("TME319", [
      ["An air-standard Otto cycle has compression ratio 8, γ = 1.4. What is its efficiency, and does more fuel raise it?", "About 56.5%, and no.", "η = 1 − 1/r^(γ−1) = 1 − 1/8^0.4 = 0.565. The heat added cancels out.", "Thinking that more heat added means a higher ideal efficiency. It means more work, at the same efficiency."],
      ["At equal compression ratio and heat added, Otto beats Diesel. Why are real diesel engines still more efficient?", "They run at a much higher compression ratio.", "A diesel compresses only air, so knock does not limit r as it does in a petrol engine. It also needs no throttle.", "Comparing the cycles at equal r and applying that to real engines."],
      ["A fuel with a long ignition delay: good for a petrol engine, a diesel engine or both?", "Good for petrol, bad for diesel.", "In SI the end gas must not ignite by itself. In CI a long delay lets fuel collect and then burn all at once.", "Treating knock as one problem. It comes at the end of combustion in SI and at the start in CI."],
      ["You add a supercharger. Does the knocking tendency rise in SI engines, in CI engines or in both?", "It rises in SI and falls in CI.", "Higher pressure and temperature shorten the ignition delay. That hurts SI and helps CI.", "Assuming that boost is equally risky for both."],
      ["A petrol engine runs at an air-fuel ratio of 12 : 1. Rich or lean, and what is φ?", "Rich, φ ≈ 1.2.", "The chemically correct ratio is about 14.7. φ = 14.7/12 ≈ 1.2, and above 1 means rich.", "Reading the smaller number as less fuel. The ratio is air to fuel."],
    ]),
    deck("TME322", [
      ["Five links form one closed chain with five pin joints. How many motors does it need?", "Two.", "Degrees of freedom = 3(5 − 1) − 2 × 5 = 2. A four-bar chain gives 1.", "Forgetting to subtract the fixed link."],
      ["Links of 20, 40, 50 and 60 mm. You fix the 20 mm link. What do its two neighbours do?", "Both turn fully: a double crank.", "Shortest + longest = 80, less than 40 + 50 = 90, so Grashof holds. With the shortest link fixed, both neighbours are cranks.", "Checking Grashof and stopping there. Which link is fixed decides the motion."],
      ["Where does a Coriolis component appear: an ordinary crank and slider, or a slotted-lever quick return?", "In the slotted lever.", "It needs a point sliding along a link that itself rotates: 2ωv. In the crank and slider the guide is fixed.", "Adding 2ωv wherever there is a slider."],
      ["Same material and same angle of lap. Why does a V-belt pull more than a flat belt?", "The groove wedges it: μ acts as μ / sin β.", "The two sides press with more force than the belt tension alone would give. β is half the groove angle.", "Saying it is because of more contact area."],
      ["You put an idler between two gears. What happens to speed ratio and direction?", "Same ratio, direction reversed.", "The idler's teeth cancel: (T₁/T₂)(T₂/T₃) = T₁/T₃. Each extra mesh reverses the rotation.", "Including the idler's teeth in the ratio. That is right only for a compound gear."],
    ]),
    deck("TME424", [
      ["A water jet hits a fixed flat plate, then a fixed cup that turns it back by 180°. How do the forces compare?", "The cup feels twice the force.", "Force is change of momentum. The plate takes ρAv², the cup reverses the jet: 2ρAv². Friction is neglected.", "Looking only at the speed of the jet and not at its direction afterwards."],
      ["In an ideal Pelton wheel, how fast should the buckets move for best efficiency?", "Half the speed of the jet.", "Then the water leaves with almost no velocity and has given up its energy. Too slow or too fast carries energy away.", "Choosing the jet speed itself. Then the water never catches the bucket and does no work."],
      ["Site A has 600 m head and little water, site B 10 m head and a big river. Which turbine for each?", "A: Pelton. B: Kaplan.", "Specific speed is low for high head and small flow, high for low head and large flow. It decides the runner shape.", "Reading specific speed as the actual speed of the machine."],
      ["You add a second equal pump in parallel to a pipeline. Does the flow double?", "No, it rises by less than double.", "At equal head the two flows add, but more flow means more pipe friction. The new point lies where both curves meet.", "Forgetting the system curve. Pumps in series add head, in parallel they add flow."],
      ["A pump begins to rattle after it was moved higher above the sump. What happened?", "Cavitation is likely.", "More suction lift lowers the pressure at the impeller eye. Below vapour pressure bubbles form, then collapse: available NPSH fell under the required one.", "Closing the suction valve to calm it. That lowers the pressure further."],
    ]),
    deck("TME255", [
      ["Grain size is made four times smaller. What happens to the grain-size part of the yield strength?", "It doubles.", "Hall-Petch: σ = σ₀ + k/√d, and √4 = 2. Grain boundaries stop dislocations.", "Expecting four times. Or forgetting that σ₀ does not change."],
      ["The same eutectoid steel is cooled slowly, then in another test quenched in water. What forms each time?", "Slowly: pearlite. Quenched: martensite.", "Slow cooling gives carbon time to form cementite layers. Quenching traps it and strains the lattice, which makes it hard and brittle.", "Thinking that quenching adds carbon. Only its place changes."],
      ["An alloy has 40% B. At this temperature α has 20% B and liquid 60% B. How much of each is there?", "Half α, half liquid.", "Lever rule: (60 − 40)/(60 − 20) = 0.5 for α. Each phase uses the opposite arm.", "Taking the arm on the same side. The mistake hides here because the arms are equal."],
      ["After the maximum of the stress-strain curve the engineering stress falls. Has the metal become weaker?", "No. It is necking.", "Load is divided by the original area while the neck gets thinner. True stress keeps rising until fracture.", "Reading the engineering curve as what the metal feels."],
      ["Copper bends easily, zinc at room temperature much less. What in the crystal explains it?", "The number of slip systems that work.", "FCC copper has 12. HCP zinc slips mainly on one plane, with 3, so grains cannot all adapt to a general shape change.", "Explaining it by bond strength or density alone."],
    ]),
  ];
})();
