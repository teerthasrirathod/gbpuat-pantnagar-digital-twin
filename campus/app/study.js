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

  // Starter cards: common textbook points, NOT taken from a Pantnagar syllabus. Every screen that shows them says so.
  // codes: exam-list courses with that subject in the name. Add outlines collected from students to OUTLINES, checked by a teacher.
  A.OUTLINES = {};
  const deck = (id, name, codes, cards) => ({ id, name, codes, cards: cards.map(([q, a], i) => ({ id: `S-${id}-${i + 1}`, q, a })) });
  A.DECKS = [
    deck("molbio", "Molecular biology", ["BMBN111", "BMB621", "BMB437", "BMBN311"], [
      ["In which direction does DNA polymerase build a new strand?", "5′ to 3′. It adds each nucleotide to the free 3′-OH."],
      ["Why does the lagging strand need Okazaki fragments?", "The strands are antiparallel and polymerase only works 5′ to 3′, so one strand is made in short pieces, away from the fork."],
      ["What does primase do?", "Makes a short RNA primer, because DNA polymerase cannot start a strand from nothing."],
      ["What did the Meselson and Stahl experiment show?", "DNA replication is semiconservative: each new duplex keeps one old strand."],
      ["What does the sigma factor do in bacteria?", "Lets RNA polymerase recognise the promoter. It usually leaves after transcription starts."],
      ["Name three changes to a eukaryotic pre-mRNA.", "5′ cap, splicing out of introns, 3′ poly-A tail."],
      ["When is the lac operon strongly on?", "Lactose present and glucose absent: the repressor is released and CAP-cAMP helps RNA polymerase."],
      ["What does tryptophan do in the trp operon?", "Acts as a corepressor: with it, the trp repressor binds the operator and switches the operon off."],
      ["What is wobble?", "Looser pairing at the third base of a codon, so one tRNA can read more than one codon."],
      ["Which are the stop codons?", "UAA, UAG and UGA in the standard code."],
    ]),
    deck("enzyme", "Enzymology", ["BBC381", "BBCN311", "BBC731"], [
      ["Write the Michaelis-Menten equation.", "v = Vmax[S] / (Km + [S])"],
      ["What is Km, read from the graph?", "The substrate concentration at which v is half of Vmax."],
      ["Competitive inhibitor: what happens to Km and Vmax?", "Apparent Km rises, Vmax stays the same."],
      ["Pure non-competitive inhibitor: Km and Vmax?", "Vmax falls, Km stays the same."],
      ["Uncompetitive inhibitor: Km and Vmax?", "Both fall by the same factor, so Lineweaver-Burk lines are parallel."],
      ["Lineweaver-Burk plot: what are the intercepts?", "y-intercept = 1/Vmax, x-intercept = −1/Km."],
      ["What is kcat?", "Turnover number: Vmax divided by total enzyme. Substrate molecules turned over per active site per second."],
      ["What does kcat/Km tell you?", "Catalytic efficiency. Its upper limit is set by diffusion."],
      ["How does an enzyme change ΔG of a reaction?", "It does not. It lowers the activation energy, so equilibrium is reached faster."],
      ["Give two reasons to immobilise an enzyme.", "It can be reused, and it is easily separated from the product. Often it is also more stable."],
    ]),
    deck("immuno", "Immunology", ["BMB311", "BMBN314", "VMC605"], [
      ["Innate or adaptive: which one has memory in the classical sense?", "Adaptive immunity, through memory B and T cells."],
      ["Which cells see antigen on MHC class I, and which on class II?", "CD8 T cells on class I, CD4 T cells on class II."],
      ["Where do B cells and T cells mature in mammals?", "T cells in the thymus. B cells in the bone marrow in humans and mice."],
      ["Which antibody class appears first in a primary response?", "IgM."],
      ["Which antibody class crosses the human placenta?", "IgG."],
      ["Epitope and paratope: which is which?", "Epitope is the part of the antigen that is bound. Paratope is the binding site on the antibody."],
      ["What is class switching?", "A B cell changes the heavy-chain constant region, for example IgM to IgG. The antigen specificity stays."],
      ["Name the three complement pathways.", "Classical, lectin and alternative. They meet at C3."],
      ["Which hypersensitivity type is IgE-mediated allergy?", "Type I, immediate."],
      ["Why are hybridoma cells useful?", "A B cell fused with a myeloma cell makes one antibody and keeps dividing: monoclonal antibodies."],
    ]),
    deck("genomics", "Genomics and proteomics", ["BMB400", "BMBN312", "BMB730"], [
      ["What stops the chain in Sanger sequencing?", "A dideoxynucleotide. It has no 3′-OH, so nothing can be added after it."],
      ["Phred score Q30 means what error rate?", "1 in 1000, or 99.9% accuracy per base. Q = −10 log10(P)."],
      ["What does Illumina sequencing read?", "Fluorescent, reversible-terminator nucleotides added one at a time to clusters of copies."],
      ["What does a nanopore sequencer measure?", "Changes in ionic current while a DNA or RNA strand passes through a pore."],
      ["What is N50 of an assembly?", "The contig length at which contigs that long or longer hold half of the assembly."],
      ["What are the two dimensions of 2D gel electrophoresis?", "Isoelectric point first, then molecular mass by SDS-PAGE."],
      ["What does a mass spectrometer measure?", "The mass-to-charge ratio (m/z) of ions."],
      ["Orthologue and paralogue: what is the difference?", "Orthologues separated by speciation, paralogues by gene duplication."],
      ["Why can mRNA level not simply stand for protein level?", "Translation rate, protein breakdown and modification also decide how much active protein there is."],
      ["What does the yeast two-hybrid test look for?", "Two proteins that bind each other: binding rebuilds a transcription factor and turns on a reporter."],
    ]),
    deck("genetics", "Genetics", ["AGPN311", "AGP601N", "BMBN212"], [
      ["Phenotype ratio of a dihybrid F2 with independent genes?", "9 : 3 : 3 : 1."],
      ["What is a test cross for?", "To find an unknown genotype, by crossing with a homozygous recessive."],
      ["How do you get map distance from recombination?", "Percent recombinants = centimorgans, good for short distances."],
      ["In a three-point cross, which class is the rarest?", "The double crossovers. They tell you which gene is in the middle."],
      ["Epistasis: 9 : 3 : 4 means what?", "Recessive epistasis: a homozygous recessive at one gene hides the other gene."],
      ["State Hardy-Weinberg for two alleles.", "p² + 2pq + q² = 1, with p + q = 1. It needs a large, randomly mating population without selection, mutation or migration."],
      ["When does crossing over take place?", "Pachytene of prophase I of meiosis."],
      ["Trisomy: how many chromosomes?", "2n + 1. Monosomy is 2n − 1."],
      ["Paracentric or pericentric inversion: which includes the centromere?", "Pericentric."],
      ["Autopolyploid and allopolyploid: what is the difference?", "Auto: extra sets from the same species. Allo: sets from different species, as in bread wheat."],
    ]),
    deck("cellbio", "Cell biology", ["BMBN112", "BMB631"], [
      ["What does the sodium-potassium pump move?", "3 Na⁺ out and 2 K⁺ in for each ATP."],
      ["Which checkpoint asks whether all chromosomes are attached?", "The spindle checkpoint, before anaphase."],
      ["Which protein pair pushes a cell from G2 into mitosis?", "Cyclin B with CDK1."],
      ["Where are most proteins for secretion made?", "On ribosomes of the rough endoplasmic reticulum. They then go through the Golgi."],
      ["What takes a protein to the lysosome in animal cells?", "A mannose-6-phosphate tag, added in the Golgi."],
      ["Three parts of the cytoskeleton?", "Actin filaments, microtubules, intermediate filaments."],
      ["Kinesin and dynein: which way do they walk?", "Most kinesins to the plus end of a microtubule, dynein to the minus end."],
      ["Where in a mitochondrion is the electron transport chain?", "In the inner membrane. Protons are pumped into the intermembrane space."],
      ["What does cytochrome c do in apoptosis?", "Leaves the mitochondrion, helps form the apoptosome and so activates caspase-9."],
      ["What does a G protein do when its receptor is activated?", "The alpha subunit swaps GDP for GTP and separates to act on its target."],
    ]),
  ];
})();
