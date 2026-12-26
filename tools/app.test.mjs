// Checks the Pantnagar Campus app's storage and calculations without a browser: node --test tools/app.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { indexOf, readGuides } from "./guides.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const box = { crypto: globalThis.crypto, URLSearchParams };
box.window = box;
vm.createContext(box);
for (const f of ["logic.js", "groups.js", "ask.js", "who.js", "heritage.js", "sky.js", "weather.js", "find.js", "market.js", "wanted.js", "people.js", "talk.js", "cases.js", "gym.js", "hub.js", "chat.js", "safety.js", "shops.js", "usage.js", "ids.js", "team.js", "watch.js", "outlines.js", "study.js", "guides.js", "studio.js", "learn.js", "quiz.js", "syllabus.js", "mindmap.js", "exams.js", "services.js", "surveys.js"]) vm.runInContext(fs.readFileSync(path.join(root, "campus/app", f), "utf8"), box);
const A = box.CampusApp;
const memory = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };
const plain = (v) => JSON.parse(JSON.stringify(v));
const place = { lat: 29.02, lng: 79.49, name: "Tagore Bhawan" };

test("records are saved, changed, removed, and survive damaged storage", () => {
  const s = memory(), db = A.createStore(s), id = A.newId("R");
  assert.ok(db.put("reports", { id, kind: "light", place, at: 5 }));
  assert.ok(db.put("reports", { ...db.get("reports", id), done: 9 }));
  assert.equal(db.all("reports").length, 1);
  assert.equal(db.get("reports", id).done, 9);
  db.remove("reports", id); assert.equal(db.all("reports").length, 0);
  s.m.set("pantnagar-app:v1:trees", "{broken"); assert.deepEqual(plain(db.all("trees")), []);
});
test("a failed write is reported", () => {
  const db = A.createStore({ getItem: () => null, setItem() { throw new Error("full"); } });
  assert.equal(db.put("trees", { id: "T-1234" }), false);
});
test("backup moves to another phone, never overwrites, and refuses other files", () => {
  const a = A.createStore(memory()), b = A.createStore(memory());
  a.put("trees", { id: "T-AAAA", species: "Neem", place }); a.put("reports", { id: "R-AAAA", kind: "waste", place });
  b.put("trees", { id: "T-AAAA", species: "Mango", place });
  assert.equal(b.restore(a.backup()), 1);
  assert.equal(b.get("trees", "T-AAAA").species, "Mango");
  assert.equal(b.restore(a.backup()), 0);
  for (const bad of ["", "[]", "{}", '{"app":"other"}']) assert.equal(b.restore(bad), null);
  assert.equal(b.restore('{"app":"pantnagar-campus","trees":[null,{"id":"<img>"},{"id":"T-BBBB","girth":"x","health":"??"}]}'), 1);
  assert.equal(b.get("trees", "T-BBBB").health, "Good"); assert.equal(b.get("trees", "T-BBBB").girth, null);
});
test("a tree tag carries the whole record and bad tags are refused", () => {
  const t = A.clean("trees", { id: "T-7K2QMN", species: "Neem (Azadirachta indica)", girth: 142, height: 11.5, health: "Fair", place, at: 1766000000000 });
  const r = A.readTag(new URLSearchParams(A.tagHash(t).split("?")[1]));
  for (const k of ["id", "species", "girth", "height", "health", "at"]) assert.equal(r[k], t[k]);
  assert.ok(Math.abs(r.place.lat - place.lat) < 1e-5);
  assert.equal(A.readTag(new URLSearchParams("s=Neem")), null);
  assert.equal(A.readTag(new URLSearchParams("i=T-1234&a=999&o=79")).place.lat, 90);
});
test("CSV cells cannot run as formulas, and quotes survive", () => {
  const out = A.csv([{ a: '=HYPERLINK("x")', b: 'say "hi", ok', c: -4.5 }], [["a", (r) => r.a], ["b", (r) => r.b], ["c", (r) => r.c]]);
  assert.equal(out, '\ufeffa,b,c\r\n"\'=HYPERLINK(""x"")","say ""hi"", ok",-4.5\r\n');
});
test("food: waste per person and the next amount to cook", () => {
  const m = (o) => A.clean("meals", { id: "F-1234", day: "2026-12-20", meal: "Lunch", mess: "A", people: 200, cooked: 100, left: 12, plate: 8, ...o });
  const s = A.foodStats([m(), m({ people: 100, cooked: 50, left: 6, plate: 4 })]);
  assert.equal(s.gramsEach, 100); assert.equal(s.share, 0.2);
  assert.ok(Math.abs(A.cookFor([m()], 300) - 0.44 * 300 * 1.05) < 1e-9);
  assert.equal(A.foodStats([]), null);
  for (const bad of [{ people: 0 - 0, cooked: "" }, { left: 90, plate: 20 }, { day: "today" }, { people: "" }]) assert.equal(m(bad), null);
});
test("water: reuse is capped by what is treated and by what is needed", () => {
  const r = A.water({ people: 100, perPerson: 100, greyShare: 50, recover: 80, flush: 30, garden: 0, gardenRate: 0 });
  assert.equal(r.used, 10000); assert.equal(r.treated, 4000); assert.equal(r.reused, 3000); assert.equal(r.saved, 0.3); assert.equal(r.tank, 3); assert.equal(r.year, 1095);
  assert.equal(A.water({ people: 100, perPerson: 100, greyShare: 10, recover: 50, flush: 30, garden: 0 }).reused, 500);
  assert.equal(A.water({ people: 0, garden: 0 }).saved, 0);
});
test("no dues is complete only when every office has cleared", () => {
  const d = (...st) => A.duesState(A.clean("dues", { id: "D-1234", steps: st.map((state, i) => ({ office: "O" + i, state })) }));
  assert.equal(d("clear", "waiting").all, false); assert.equal(d("clear", "held").held, 1); assert.equal(d("clear", "clear").all, true); assert.equal(d().all, false);
});
test("GeoJSON has longitude first and only records with a place", () => {
  const g = JSON.parse(A.geojson([{ id: "a", place }, { id: "b", place: null }]));
  assert.equal(g.features.length, 1); assert.deepEqual(g.features[0].geometry.coordinates, [79.49, 29.02]);
});
test("exam data is complete, in range and holds no student IDs, rooms or teachers", () => {
  const E = box.CAMPUS_EXAMS;
  assert.equal(E.rows.length, 668);
  for (const [code, name, date, meeting] of E.rows) {
    assert.match(code, /^[A-Z][A-Z0-9/]+$/); assert.ok(name.length > 3 && !/Deptt|\bDr\b|\d{5}/.test(name), name);
    assert.ok(date >= "2026-12-28" && date <= "2027-01-13" && new Date(date).getUTCDay() !== 0 && E.times[meeting], code + date);
  }
});
test("exams are found by code however it is typed, and by name", () => {
  const R = box.CAMPUS_EXAMS.rows, first = (q) => A.findExams(R, q)[0];
  for (const q of ["TME322", "tme 322", "TME-322"]) assert.deepEqual([...first(q)], ["TME322", "Kinematics of Machines", "2026-12-29", 1]);
  assert.equal(first("kinematics machines")[0], "TME322");
  assert.equal(first("BBC218")[0], "AGP218/BBC218");
  assert.equal(A.findExams(R, "t").length, 0); assert.equal(A.findExams(R, "zzzz").length, 0);
  assert.equal(A.myExams(R, ["TIT308"]).length, 2);
  const mine = A.myExams(R, ["TME416", "AECN202", "TIT308"]).map((r) => r[2]); assert.deepEqual([...mine], [...mine].sort());
});
test("services link only to known official sites over https, and phone numbers are numbers", () => {
  const V = box.CAMPUS_SERVICES, hosts = new Set(["gbpuat.ac.in", "ifmspantnagar.org", "auams.gbpuat.org.in", "www.gbpuat-tech.ac.in", "nad.digilocker.gov.in", "scholarships.gov.in", "www.onos.gov.in", "krishikosh.egranth.ac.in", "shodhganga.inflibnet.ac.in"]);
  for (const [, , u] of [...V.papers, ...V.study, ...V.library, ...V.help, ...V.fees.more, ["", "", V.fees.pay], ["", "", V.fees.steps]]) { const x = new URL(u); assert.ok(x.protocol === "https:" && hosts.has(x.host), u); }
  for (const [, , n] of [...V.urgent, ...V.phones]) assert.match(n, /^(112|\+?\d{10,13})$/);
});
test("groups follow from who a student is, and are not made twice", () => {
  const me = A.cleanMe({ name: "Demo", college: "Basic Sciences & Humanities", programme: "B.Tech Biotechnology", from: "2023", to: "2027", department: "Molecular Biology & Genetic Engineering", hostel: "Tagore Bhawan", lab: "Lab 1", societies: "Dance\n\nQuiz" });
  const g = A.groupsFor(me);
  assert.deepEqual(plain(g.map((x) => x.type)), ["class", "department", "lab", "college", "hostel", "society", "society"]);
  assert.equal(g[0].name, "B.Tech Biotechnology 2023–27");
  assert.equal(A.missingGroups(me, [{ type: "hostel", name: "tagore bhawan" }]).length, 6);
  assert.equal(A.missingGroups(me, g).length, 0);
  assert.equal(A.cleanMe({ name: " " }), null);
});
test("a student never gets the staff room or another student's complaint, at any kind of group", () => {
  for (const t of Object.keys(A.TYPES)) { assert.ok(!A.rooms(t, 1).includes("staff")); assert.ok(A.rooms(t, 2).includes("staff") && A.rooms(t, 3).includes("staff")); assert.deepEqual(plain(A.rooms(t, 0)), ["posts"]); }
  const c = { room: "complaints", by: "Asha" };
  assert.equal(A.seesItem(c, 1, "Asha"), true); assert.equal(A.seesItem(c, 1, "Ravi"), false); assert.equal(A.seesItem(c, 2, "Warden"), true);
  assert.equal(A.seesItem({ room: "staff", by: "Asha" }, 1, "Asha"), false);
  assert.equal(A.mayWrite("posts", 1), false); assert.equal(A.mayWrite("complaints", 1), true); assert.equal(A.mayWrite("roll", 1), false);
});
test("attendance counts and task states", () => {
  const db = A.createStore(memory());
  db.put("rolls", { id: "L-1111", group: "G-1111", day: "2026-12-23", names: ["A", "B"], present: ["A", "Z"] }); db.put("rolls", { id: "L-2222", group: "G-1111", day: "2026-12-24", names: ["A", "B", "C"], present: ["A", "B"] });
  assert.deepEqual(plain(A.presence(db.all("rolls"))), [{ name: "A", here: 2, of: 2 }, { name: "B", here: 1, of: 2 }, { name: "C", here: 0, of: 1 }]);
  assert.deepEqual(["todo", "doing", "done"].map(A.nextState), ["doing", "done", "todo"]);
  assert.equal(A.dueTasks([{ state: "todo", due: "2026-12-22" }, { state: "done", due: "2026-12-22" }, { state: "todo", due: "" }, { state: "doing", due: "2026-12-25" }], "2026-12-23").length, 1);
  assert.equal(db.put("tasks", { id: "K-1111", title: "x" }), false);
});
test("sign-in: only university addresses count, and only the right people confirm a student", () => {
  assert.equal(A.uniEmail(" 12345@GBPUAT.ac.in "), "12345@gbpuat.ac.in"); assert.equal(A.uniEmail("a.b@gbpuat-tech.ac.in"), "a.b@gbpuat-tech.ac.in");
  for (const e of ["a@gmail.com", "x@gbpuat.ac.in.evil.com", "x@evilgbpuat.ac.in", "x@y@gbpuat.ac.in", ""]) assert.equal(A.uniEmail(e), "");
  assert.deepEqual([1, 1.5, 2, 3].map((l) => A.mayConfirm("hostel", l)), [false, true, true, true]);
  assert.deepEqual([1, 2, 3].map((l) => A.mayConfirm("class", l)), [false, false, true]);
  assert.equal(A.mayConfirm("society", 3), false);
  assert.ok(!A.rooms("hostel", 1.5).includes("staff") && !A.seesItem({ room: "complaints", by: "Asha" }, 1.5, "Counsellor"));
  const me = A.cleanMe({ name: "Asha" });
  assert.equal(A.isIn(me, []), false); assert.equal(A.isIn(me, [{ mine: true, state: "waiting" }]), false); assert.equal(A.isIn(me, [{ mine: false, state: "approved" }]), false);
  assert.equal(A.isIn(me, [{ mine: true, state: "approved" }]), true); assert.equal(A.isIn(A.cleanMe({ name: "Asha", email: "1234@gbpuat.ac.in" }), []), true);
});
test("asks: repeats are caught, unrelated ones are not", () => {
  const L = [{ title: "Can anyone build a sanitary napkin dispensing machine for Mandakini Bhawan?" }, { title: "Can anybody give a blanket to a stray dog?" }, { title: "Is the reading room open on Sunday?" }], s = (t) => plain(A.similarAsks(L, t).map((x) => L.indexOf(x)));
  assert.deepEqual(s("Need sanitary napkins machine in Mandakini bhavan"), [0]);
  assert.deepEqual(s("old blankets for stray dogs"), [1]);
  assert.deepEqual(s("Can anyone help me"), []); assert.deepEqual(s("machine learning notes"), []); assert.deepEqual(s(""), []);
});
test("asks: closing needs an answer, order and search work, anonymous stores no name", () => {
  const db = A.createStore(memory()), put = (o) => db.put("asks", { id: A.newId("A"), at: 1, title: "x", ...o });
  put({ title: "Old", at: 1, same: 9 }); put({ title: "New", at: 5 }); put({ title: "Lab coat", at: 3, state: "solved", answer: "Ask the store room" }); put({ title: "No answer", at: 2, state: "solved" }); assert.equal(put({ title: "  " }), false);
  assert.deepEqual(plain(A.askList(db.all("asks"), "open").map((x) => x.title)), ["Old", "New", "No answer"]);
  assert.deepEqual(plain(A.askList(db.all("asks"), "solved", "store").map((x) => x.title)), ["Lab coat"]);
  assert.equal(A.askList(db.all("asks"), "open", "zebra").length, 0);
  put({ title: "Secret", by: "" }); assert.equal(db.all("asks").find((x) => x.title === "Secret").by, "");
});

test("a pasted outline becomes units and topics, also when copied from a PDF with broken lines", () => {
  const p = (s) => plain(A.parseOutline(s));
  assert.deepEqual(p("Unit 1: Basics\nClassification, active site (shape, charge), cofactors\n\nUnit II - Kinetics\nMichaelis-Menten\nInhibition"), [
    { name: "Unit 1: Basics", topics: ["Classification", "active site (shape, charge)", "cofactors"] }, { name: "Unit II: Kinetics", topics: ["Michaelis-Menten", "Inhibition"] }]);
  assert.deepEqual(p("Structure of DNA, forms of\nDNA, replication in pro-\nkaryotes, repair"), [{ name: "Topics", topics: ["Structure of DNA", "forms of DNA", "replication in prokaryotes", "repair"] }]);
  assert.equal(p("UNIT-I: Cells: membrane, nucleus UNIT-II: Genes: operon, codon").length, 2);
  assert.deepEqual(p("  \n , "), []);
});
test("an outline survives a link, loses what was studied, and a broken link gives nothing", () => {
  const o = A.clean("outlines", { id: "O-222222", code: "AGP218/BBC218", units: [{ name: "A & B", topics: ["x=1", "<b>y"] }], done: ["x=1", "gone"] });
  assert.deepEqual(plain(o.done), ["x=1"]);
  const back = A.readOutline(new URLSearchParams(A.outlineHash(o).split("?")[1]));
  assert.deepEqual(plain(back), { code: "AGP218/BBC218", units: [{ name: "A & B", topics: ["x=1", "<b>y"] }] });
  for (const q of ["", "c=BMB311&o=[", "c=BMB311&o=5", "c=<x>&o=[[\"a\",\"b\"]]"]) assert.equal(A.readOutline(new URLSearchParams(q)), null);
});
test("pace and cards respect the exam date", () => {
  const o = { units: [{ name: "u", topics: ["a", "b", "c", "d", "e", "f", "g", "h"] }], done: [] };
  assert.equal(A.pace(o, "2026-12-23", "2026-12-28").perDay, 2);
  assert.equal(A.pace(o, "2026-12-27", "2026-12-28").perDay, 8);
  assert.equal(A.pace(o, "2026-12-28", "2026-12-28").perDay, null);
  assert.deepEqual(plain(A.nextCard({ box: 3 }, true, "2026-12-23", "2026-12-28")), { box: 4, due: "2026-12-27" });
  assert.deepEqual(plain(A.nextCard({ box: 3 }, false, "2026-12-23", "2026-12-28")), { box: 0, due: "2026-12-23" });
  assert.deepEqual(plain(A.nextCard(null, true, "2026-12-31", null)), { box: 1, due: "2027-01-01" });
});
test("starter decks point at real exam courses and have unique, storable cards", () => {
  const codes = new Set(box.CAMPUS_EXAMS.rows.map((r) => r[0])), ids = new Set();
  for (const d of A.DECKS) { for (const c of d.codes) assert.ok(codes.has(c), c); for (const c of d.cards) { assert.ok(c.q && c.a && c.why && c.trap && !ids.has(c.id)); ids.add(c.id); assert.ok(A.clean("marks", { id: c.id, code: d.codes[0], box: 1, due: "2026-12-24" })); } }
  assert.ok(box.CAMPUS_EXAMS.rows.every((r) => A.okCode(r[0])));
});

test("published outlines are for courses in the exam list, survive cleaning whole, and every deck has one", () => {
  const codes = new Set(box.CAMPUS_EXAMS.rows.map((r) => r[0]));
  assert.equal(Object.keys(A.OUTLINES).length, 12);
  for (const [code, units] of Object.entries(A.OUTLINES)) { assert.ok(codes.has(code), code); assert.deepEqual(plain(A.clean("outlines", { id: "official-outline", code, units, done: [] }).units), plain(units)); }
  for (const d of A.DECKS) assert.ok(A.OUTLINES[d.codes[0]], d.codes[0]);
});

test("no dues: a hold keeps its reason, telling the office does not clear it, and a change takes the certificate back", () => {
  let d = A.clean("dues", { id: "D-222222", name: "A", prog: "phd", final: 5, steps: A.DUES.phd[1].map((office) => ({ office, state: "clear" })) });
  assert.equal(d.steps.length, 10); assert.equal(d.final, 5);
  d = A.clean("dues", A.duesSet(d, 8, "held", "2 books not returned"));
  assert.equal(d.final, 0); assert.equal(d.steps[8].why, "2 books not returned"); assert.equal(A.duesState(d).all, false);
  d = A.clean("dues", A.duesTold(d, 8)); assert.equal(d.steps[8].told, true); assert.equal(d.steps[8].state, "held");
  d = A.clean("dues", A.duesSet(d, 8, "clear")); assert.equal(d.steps[8].told, false); assert.equal(d.steps[8].why, ""); assert.ok(A.duesState(d).all);
  assert.equal(A.clean("dues", { id: "D-333333", prog: "x", steps: [] }).prog, "phd");
});

test("market: an offer survives its link without the photo, phone numbers are caught, a bad link gives nothing", () => {
  const o = A.clean("offers", { id: "M-222222", at: 7, kind: "product", title: "Drafter <b>", by: "Asha", price: "350", unit: "all", place: "Library", note: "a & b", photo: "data:image/jpeg;base64,AAAA" });
  assert.equal(o.photo.length > 0, true); const back = A.readOffer(new URLSearchParams(A.offerHash(o).split("?")[1]));
  assert.deepEqual(plain({ ...back, id: o.id }), plain({ ...o, photo: "" }));
  assert.equal(A.clean("offers", { ...plain(o), photo: "javascript:1" }).photo, "");
  assert.equal(A.priceText(o), "₹350"); assert.equal(A.priceText({ price: null }), "Price in chat"); assert.equal(A.priceText({ price: 0 }), "Free");
  for (const p of ["call 9876543210", "+91 98765 43210", "98765-43210"]) assert.ok(A.hasPhone(p), p);
  for (const p of ["₹350, 200 g, 2026", "B.Tech 2023-27", "1234567890123"]) assert.ok(!A.hasPhone(p), p);
  assert.equal(A.readOffer(new URLSearchParams("t=x")), null);
  assert.equal(A.findOffers(A.OFFER_EXAMPLES.map((e) => A.clean("offers", e)), "skill", "guitar").length, 1);
});

test("market and asks: an ask finds offers that fit, not unrelated, closed or own ones", () => {
  const o = (title, more = {}) => ({ title, note: "", kind: "service", open: true, mine: false, at: 1, ...more });
  const all = [o("3D printing from your file"), o("Guitar for beginners"), o("Printing notes", { open: false }), o("Printing cards", { mine: true })];
  assert.deepEqual(plain(A.fitOffers(all, "Where can I print at night?").map((x) => x.title)), ["3D printing from your file"]);
  assert.equal(A.fitOffers(all, "Need a blanket for a dog").length, 0);
});

test("who you are: each kind of person is asked the right things", () => {
  const w = (r, v) => A.readWho(r, v, 2026);
  assert.match(w("student", { college: "Technology", year: "3rd year" }).error, /degree/i);
  assert.match(w("student", { degree: "B.Tech", college: "Technology", year: "3rd year" }).error, /branch/i);
  assert.equal(w("alumni", { degree: "B.Tech", college: "Technology", to_year: "1998" }).profile.year, "Class of 1998");
  assert.match(w("alumni", { degree: "B.Tech", college: "Technology", to_year: "98" }).error, /between/);
  assert.match(w("retired", { college: "Technology", department: "Physics", from_year: "2001", to_year: "1980" }).error, /first year/);
  assert.equal(w("student", { degree: "B.Tech", department: "Biotechnology", year: "4th year" }).profile.college, "Basic Sciences and Humanities");
  assert.equal(w("student", { degree: "B.V.Sc. & A.H.", year: "1st year" }).profile.college, "Veterinary and Animal Sciences");
  assert.match(w("student", { degree: "Ph.D.", department: A.OTHER, department_other: "Seed Science", year: "1st year" }).error, /college/);
  assert.equal(w("student", { degree: "Ph.D.", department: A.OTHER, department_other: "Seed Science", college: "Agriculture", year: "1st year" }).profile.department, "Seed Science");
  assert.equal(w("teacher", { department: "Physics", seen_as: "private" }).profile.seen_as, "private");
  for (const d of A.DEGREES) for (const [, l] of A.deptGroups(d)) for (const x of l) assert.ok(A.UNI.includes(A.collegeFor(d, x)), d + x);
  assert.equal(w("staff", { department: "Library" }).profile.college, "University office");
  assert.ok(w("boss", {}).error);
  for (const r of Object.keys(A.ROLES)) assert.ok(A.ROLES[r][0].length <= 20, "fits the year column");
});
test("old Kumaon: every design has a border and a source", () => {
  assert.equal(A.OLD.length, 4);
  for (const o of A.OLD) { assert.ok(A.BAND[o.band]); assert.ok(o.src.length && o.src.every(([, u]) => u.startsWith("https://"))); }
  for (const k of ["groups", "market", "hostels", "exams", "anything"]) assert.ok(A.BAND[A.bandOf(k)], k);
});
test("colleges: every one has a dean, and every department can be found and opened", () => {
  for (const c of A.SCHOOLS) { assert.ok(A.OFFICERS[c.dean], c.title); assert.ok(A.UNI.includes(c.name)); assert.equal(new Set(c.depts.map((d) => A.nameSlug(d[0]))).size, c.depts.length); }
  assert.equal(A.find(A.collegeIndex(), "plant patho")[0].h, "#colleges/agriculture?d=plant-pathology");
});
test("surveys: bad ones are refused in words, answers are counted, odd answers do no harm", () => {
  const d = { title: "Exam week", qs: [{ t: "How was it?", k: "stars" }, { t: "Which?", k: "many", o: "A\nB\nB\n" }, { t: "Say more", k: "text" }], roles: ["student"], college: "" };
  const { survey: v } = A.cleanSurvey(d); assert.deepEqual(plain(v.questions[1].o), ["A", "B"]); assert.deepEqual(plain(v.audience), { roles: ["student"] });
  assert.match(A.cleanSurvey({ ...d, qs: [{ t: "One?", k: "one", o: "only" }] }).error, /two answers/); assert.ok(A.cleanSurvey({ ...d, title: "" }).error); assert.ok(A.cleanSurvey({ ...d, qs: [] }).error);
  const rows = [{ name: "X", answers: ["4", ["A", "A", "B"], "good"] }, { name: "Y", answers: ["2", ["Z"], ""] }, { name: "Z", answers: { a: 1 } }];
  assert.equal(A.tally(v.questions[0], 0, rows).avg, "3.0"); assert.deepEqual(plain(A.tally(v.questions[1], 1, rows).bars), [{ o: "A", n: 1 }, { o: "B", n: 1 }]); assert.equal(A.tally(v.questions[2], 2, rows).texts.length, 1);
  assert.equal(A.audienceText({}), "everybody"); assert.equal(A.audienceText({ roles: ["alumni"], college: "Technology" }), "alumni in Technology"); assert.equal(A.audienceText({ market: true }), "people who use Campus Market");
});
test("hostels: every one has a warden who can be called and a chief warden", () => {
  assert.equal(new Set(A.HOSTELS.map((h) => h.id)).size, 25);
  for (const h of A.HOSTELS) { assert.match(h.phone, /^\+91[6-9]\d{9}$/, h.name); assert.ok(A.OFFICERS[h.chief], h.name); assert.ok(!h.mail || /^(warden|pantbhawan)/.test(h.mail), h.name); }
  assert.equal(A.find(A.hostelIndex(), "tagor")[0].h, "#hostels/tagore");
  assert.equal(A.find(A.hostelIndex(), "warden tagore")[0].t, "Tagore Bhawan");
});
test("sky: the sun over Pantnagar rises, stands and sets when it should", () => {
  const at = (h, m) => A.sun(Date.UTC(2026, 11, 23, h - 5, m - 30));
  assert.ok(at(6, 50).alt < -1 && at(6, 50).up); assert.ok(at(7, 20).alt > 0); assert.ok(Math.abs(at(12, 12).alt - 37.5) < 1); assert.ok(at(17, 35).alt < 0 && !at(17, 35).up); assert.ok(at(23, 0).alt < -50);
  for (const alt of [-90, -14, -3, 0, 12, 85]) assert.ok(A.skyColours(alt).every((c) => /^#[0-9a-f]{6}$/.test(c)));
});

test("search: finds by any word, in Hindi too, best match first", () => {
  const first = (q) => (A.find(A.SCREENS, q)[0] || {}).h;
  assert.equal(first("exam"), "#exams"); assert.equal(first("फीस"), "#fees"); assert.equal(first("pay fee"), "#fees"); assert.equal(first("tuk"), "../tuktuk/#student"); assert.equal(first("wi-fi"), "#report"); assert.equal(first("log out"), "#me");
  assert.equal(A.find(A.SCREENS, "zebra").length, 0); assert.equal(A.find(A.SCREENS, "  ").length, 0);
});

test("phone: numbers become one form, easy PINs are refused, the number reads well again", () => {
  for (const v of ["9876543210", "+91 98765 43210", "09876543210", "919876543210", "98765-43210"]) assert.equal(A.phone(v), "919876543210");
  for (const v of ["12345", "5876543210", "98765432101", "a@b.co", ""]) assert.equal(A.phone(v), "");
  assert.equal(A.loginId("98765 43210"), "919876543210@phone.pantnagar.invalid"); assert.equal(A.loginId(" Asha@X.in "), "asha@x.in"); assert.equal(A.showId("919876543210@phone.pantnagar.invalid"), "+91 98765 43210"); assert.equal(A.showId("a@b.co"), "a@b.co");
  for (const bad of ["12345", "123456", "654321", "111111", "121212", "543210", "987654"]) assert.ok(A.weak(bad, "9876543210"), bad);
  assert.equal(A.weak("482913", "9876543210"), ""); assert.ok(A.weak("482913", "a@b.co")); assert.ok(A.weak("password1", "a@b.co")); assert.equal(A.weak("mango-tree-7", "a@b.co"), "");
});

test("exam calendar: right hours in India and an alarm the evening before", () => {
  const c = A.examCalendar([["TME322", "Machines, Kinematics", "2026-12-29", 1], ["X1", "Late", "2027-01-02", 2]], Date.UTC(2026, 11, 23));
  assert.ok(c.includes("DTSTART:20261229T033000Z") && c.includes("DTEND:20261229T063000Z") && c.includes("DTSTART:20270102T083000Z"));
  assert.ok(c.includes("TRIGGER;VALUE=DATE-TIME:20261228T140000Z") && c.includes("SUMMARY:Exam: Machines\\, Kinematics")); assert.equal(c.split("BEGIN:VEVENT").length, 3);
});

test("demo offers: every one has a photo with its licence, a team with a page, and what they need", () => {
  const kinds = new Set();
  for (const [id, d] of Object.entries(A.DEMO_SERVICES)) {
    kinds.add(d.kind); assert.ok(id.startsWith("demo-") && d.title && d.price && d.what && d.needs.length > 1, id);
    assert.ok(fs.existsSync(new URL(`../campus/app/demo-${d.pic}.webp`, import.meta.url)), d.pic);
    const [who, page, [, terms]] = A.DEMO_PHOTOS[d.pic]; assert.ok(who); assert.match(page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/); assert.match(terms, /^https:\/\/creativecommons\.org\/licenses\/by/);
    for (const k of d.team) { const p = A.DEMO_PEOPLE[k]; assert.ok(p && p.line && p.skills.length && p.good.length && p.did.length && A.DEMO_PHOTOS[p.pic], k); }
  }
  assert.equal(kinds.size, 3);
});

test("installing: only Google Chrome counts as Chrome, and only screens travel in the link", () => {
  const w = (x) => `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) ${x}`;
  assert.ok(A.isChrome(w("Chrome/140.0.0.0 Mobile Safari/537.36")));
  for (const x of ["SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36", "Chrome/140.0.0.0 Mobile Safari/537.36 EdgA/140.0.0.0", "Chrome/140.0.0.0 Mobile Safari/537.36 OPR/90.0.0.0", "Version/4.0 Chrome/123 Mobile Safari/537.36 XiaoMi/MiuiBrowser/14.1", "Version/4.0 Chrome/112 Mobile Safari/537.36 VivoBrowser/12.1", "Version/4.0 Chrome/115 Mobile Safari/537.36 HeyTapBrowser/45.1", "Version/4.0 Chrome/100 UCBrowser/15.0 Mobile Safari/537.36", "Version/4.0 Chrome/140 Mobile Safari/537.36 Instagram 300"]) assert.ok(!A.isChrome(w(x)), x);
  assert.ok(!A.isChrome("Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0"));
  assert.ok(A.goodScreen("join/alumni")); for (const x of ["", "javascript:1", "a?b", "<b>", "x".repeat(91)]) assert.ok(!A.goodScreen(x), x);
});

test("talk: only Pantnagar with a place and a year, only known links, and no place hidden in a video", () => {
  const r = (v, n = 0) => plain(A.readTalk(v, n, 2026));
  assert.deepEqual(r({ words: " Hello " }), { post: { words: "Hello", url: "", place: "", year: null } });
  for (const [v, n, w] of [[{ words: "" }, 0, /link/], [{ words: "call 98765 43210" }, 0, /phone/], [{ link: "https://evil.example/x" }, 0, /Instagram/], [{ words: "x" }, 1, /where/], [{ spot: "Library", taken: "1890" }, 1, /1960/], [{ spot: "Library", taken: "2027" }, 1, /2026/]]) assert.match(r(v, n).error, w);
  assert.equal(r({ spot: "__other", other: "Nagla", taken: "1998" }, 2).post.place, "Nagla");
  assert.equal(A.embed("https://www.instagram.com/reel/Cabc123_x/?igsh=1"), "https://www.instagram.com/reel/Cabc123_x/embed/"); assert.equal(A.embed("https://instagram.com/teertha/p/Cabc12345/"), "https://www.instagram.com/p/Cabc12345/embed/");
  assert.equal(A.embed("https://youtu.be/dQw4w9WgXcQ?t=3"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1"); assert.equal(A.embed("https://www.facebook.com/x/videos/1"), "");
  const b = new TextEncoder().encode("....xyz+29.0222+079.4908/ end"), n = b.length; assert.equal(A.blankPlace(b), 1); assert.equal(new TextDecoder().decode(b), "....xyz+00.0000+000.0000/ end"); assert.equal(b.length, n);
  assert.equal(A.ago(1000, 1000 + 3 * 36e5), "3 h"); assert.ok(A.WHATSNEW.items.length < 6);
});

test("videos, reels and clubs: every address is well formed and listed once", () => {
  const ids = [...A.WATCH, ...A.SHORTS].map((v) => v[0]); assert.equal(new Set(ids).size, ids.length); for (const id of ids) assert.match(id, /^[\w-]{11}$/);
  for (const v of A.WATCH) { assert.equal(v.length, 6); assert.match(v[3], /^20\d\d(-\d\d)?$/); assert.match(v[4], /^\d+(:\d\d| min)$/); }
  for (const [u, n, s] of A.CLUBS) { assert.match(u, /^[a-z0-9_.]{3,30}$/); assert.ok(n && s); }
  const now = new Date(2026, 11, 24); assert.equal(A.since("2026-05", now), "7 months ago"); assert.equal(A.since("2022", now), "4 years ago"); assert.equal(A.since("2026-12", now), "This month"); assert.equal(A.since("2025-11", now), "1 year ago");
});

test("wanted: what is typed becomes an offer, and prices read well", () => {
  assert.equal(A.wantTitle("i want a shoe prototype"), "shoe prototype"); assert.equal(A.wantTitle("need"), "need");
  assert.ok(A.readBid({ price: "", days: "3" }).error); assert.ok(A.readBid({ price: "-1", days: "3" }).error); assert.ok(A.readBid({ price: "10", days: "0" }).error); assert.ok(A.readBid({ price: "10", days: "2.5" }).error);
  const { bid } = A.readBid({ price: "800.5", days: "5", note: " In TPU " }); assert.equal(bid.price, 800.5); assert.equal(bid.days, 5); assert.equal(bid.note, "In TPU");
  assert.equal(A.bidText({ price: "1200", days: 1 }), "₹1,200, in 1 day"); assert.equal(A.bidText({ price: 0, days: 3 }), "Free, in 3 days");
  assert.equal(A.priceText({ kind: "want", price: 1500 }), "Up to ₹1,500"); assert.equal(A.priceText({ kind: "want", price: null }), "Name your price"); assert.equal(A.priceText({ kind: "product", price: null }), "Price in chat");
  assert.equal(A.find(A.SCREENS, "prototype")[0].h, "#wanted/new"); assert.equal(A.find(A.SCREENS, "bid")[0].h, "#wanted"); assert.equal(A.offersN(1), "1 offer");
});

test("no function of the shared data is defined twice", () => {
  const names = [...fs.readFileSync(path.join(root, "campus/app/cloud.js"), "utf8").matchAll(/\bC\.(\w+) = (?:async )?\(/g)].map((m) => m[1]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test("older iPhones can read every file: no look-behind in patterns", () => {
  const dir = path.join(root, "campus/app"); for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".js"))) assert.ok(!/\(\?<[=!]/.test(fs.readFileSync(path.join(dir, f), "utf8")), f);
  for (const t of ["call 9876543210", "+91 98765 43210", "919876543210", "0-98765-43210"]) assert.ok(A.hasPhone(t), t); for (const t of ["2026 2027", "code 129876543210", "₹1500"]) assert.ok(!A.hasPhone(t), t);
});

test("study guides: in the exam list, list up to date, every question has one right answer, the plan holds every topic once", () => {
  const gs = readGuides(root), codes = new Set(box.CAMPUS_EXAMS.rows.map((r) => r[0]));
  assert.equal(fs.readFileSync(path.join(root, "campus/app/guides.js"), "utf8"), indexOf(gs), "run node tools/guides.mjs");
  for (const g of gs) {
    assert.ok(codes.has(g.code), g.code); const names = g.units.flatMap((u) => u.topics.map((t) => t.t)); assert.equal(new Set(names).size, names.length, g.code + " repeats a topic name");
    const units = A.GUIDES[g.code].units; assert.deepEqual(plain(A.clean("outlines", { id: "official-outline", code: g.code, units, done: [] }).units), plain(units));
    for (const q of g.quiz) assert.equal(new Set(q.slice(1, 5)).size, 4, q[0]);
    assert.ok(g.cards.length >= 8 && g.quiz.length >= 10 && g.links.length >= 2, g.code);
    for (const from of ["2026-12-25", "2026-12-28", "2027-01-04"]) for (const to of ["2027-01-04", "2027-01-05"]) { const p = A.classPlan([{ code: g.code, exam: to, skip: [names[0]] }], from); assert.deepEqual(plain(p.flatMap((d) => d.topics.map((t) => t.t))), names.slice(1)); }
  }
  const t = A.pickTest(gs[0].quiz); assert.equal(t.length, 10); for (const c of t) assert.ok(c.options.includes(c.right) && c.options.length === 4);
});

test("the plan of several courses finishes each one before its exam, and today's list stays put", () => {
  const today = "2026-12-25", list = ["AECN307", "AECN368", "AFTN311", "AFTN312", "AFTN315"].map((code) => ({ code, exam: box.CAMPUS_EXAMS.rows.find((r) => r[0] === code)[2], skip: [] })), p = A.classPlan(list, today);
  for (const c of list) { const names = A.GUIDES[c.code].units.flatMap((u) => u.topics), got = p.flatMap((d) => d.topics.filter((t) => t.code === c.code).map((t) => { assert.ok(d.day < Math.max(1, A.daysTo(today, c.exam) - 1), c.code); return t.t; })); assert.deepEqual(plain(got), plain(names)); assert.ok(p[A.daysTo(today, c.exam)].exams.includes(c.code)); }
  const s = memory(), tr = A.tracker(s), one = tr.plan(list, today), first = one[0].topics[0]; tr.mark(today, 1);
  const two = tr.plan(list.map((c) => (c.code === first.code ? { ...c, skip: [first.t] } : c)), today);
  assert.deepEqual(plain(two[0].topics), plain(one[0].topics)); assert.equal(tr.log()[today], 1);
  assert.equal(two.flatMap((d) => d.topics).length, one.flatMap((d) => d.topics).length);
  assert.equal(new Set(two.flatMap((d) => d.topics).map((t) => t.code + t.t)).size, two.flatMap((d) => d.topics).length);
  assert.equal(tr.plan([], today).length, 0);
});

test("the surprise comes once a day, after a while, and never on a screen where something is written", () => {
  const b = { matchMedia: () => ({ matches: false }), addEventListener() {}, setInterval() {}, localStorage: {}, document: {}, location: { hash: "" } }; b.window = b; vm.createContext(b);
  vm.runInContext(fs.readFileSync(path.join(root, "campus/app/surprise.js"), "utf8"), b); const ok = b.CampusApp.surpriseOk, now = { used: 200, seen: null, today: "2026-12-26" };
  for (const h of ["#home", "#market", "#exams", "#hostels/tagore", ""]) assert.equal(ok(h, now), true, h);
  for (const h of ["#chats", "#talk/3", "#reels", "#wanted/new", "#market/new", "#me/profile", "#driver", "#help", "#learn/test", "#learn/read/x", "#person/3"]) assert.equal(ok(h, now), false, h);
  assert.equal(ok("#home", { ...now, used: 40 }), false); assert.equal(ok("#home", { ...now, seen: "2026-12-26" }), false); assert.equal(ok("#home", { ...now, seen: "2026-12-25" }), true); assert.equal(ok("#home", { ...now, today: "2027-01-09" }), false);
});
test("sun and moon stand where they really are over Pantnagar", () => {
  const A = box.CampusApp, at = (s) => Date.parse(s + "+05:30"), noon = A.sunAt(at("2026-12-25T12:12:00")), eve = A.sunAt(at("2026-06-21T18:00:00"));
  assert.ok(Math.abs(noon.alt - 37.6) < 0.7 && Math.abs(noon.az - 180) < 1.5, JSON.stringify(noon)); assert.ok(eve.az > 270 && eve.az < 300);
  for (const t of ["2026-12-25T09:00:00", "2026-03-20T16:40:00"]) assert.ok(Math.abs(A.sunAt(at(t)).alt - A.sun(at(t)).alt) < 0.05);
  const st = A.sunTimes(at("2026-12-25T15:00:00")); assert.ok(Math.abs(st.rise - at("2026-12-25T07:04:00")) < 24e4 && Math.abs(st.set - at("2026-12-25T17:21:00")) < 24e4);
  const full = A.moonAt(at("2026-12-24T07:00:00")), dark = A.moonAt(at("2026-08-12T23:00:00")); assert.ok(full.lit > 0.98, full.lit); assert.ok(dark.lit < 0.02, dark.lit);
  const m = A.shadow(90, 10), n = A.shadow(180, 45); assert.ok(m[0] < -5 && Math.abs(m[1]) < 0.01, "morning shadows fall west"); assert.ok(Math.abs(n[1] + 1) < 0.01, "at noon they fall north");
});
test("weather is read hour by hour and never made up", () => {
  const A = box.CampusApp, n = 48, time = Array.from({ length: n }, (_, i) => new Date(Date.parse("2026-12-25T00:00Z") + i * 36e5).toISOString().slice(0, 16)), fill = (f) => Array.from({ length: n }, (_, i) => f(i));
  const hourly = { time, temperature_2m: fill((i) => i), relative_humidity_2m: fill(() => 80), precipitation: fill(() => 0), weather_code: fill((i) => (i < 10 ? 45 : 61)), cloud_cover: fill(() => 50), visibility: fill((i) => (i === 3 ? null : 200)), wind_speed_10m: fill(() => 5), wind_direction_10m: fill(() => 350) };
  const made = "2026-12-24T20:00:00Z", w = A.readWeather({ generatedAt: made, points: [{ hourly }] }, 0), at = (s) => A.weatherAt(w, Date.parse(s + "+05:30"));
  assert.equal(at("2026-12-25T06:30:00").temp, 6.5); assert.equal(at("2026-12-25T06:30:00").name, "Fog"); assert.equal(at("2026-12-25T09:40:00").name, "Rain", "a code is taken whole, not averaged");
  assert.equal(at("2026-12-24T23:00:00"), null); assert.equal(at("2026-12-28T00:00:00"), null); assert.ok(Number.isNaN(at("2026-12-25T03:10:00").vis)); assert.equal(A.weatherAt(null, 0), null);
  assert.equal(A.readWeather({ points: [{ hourly: { time } }] }, 0), null); assert.equal(A.readWeather({}, 0), null); assert.ok(A.readWeather([{ hourly }], 5).made === 5);
  assert.equal(A.weatherAge(w, Date.parse(made) + 36e5), "60 min old"); assert.equal(A.weatherAge(w, Date.parse(made) + 5 * 36e5), "5 hours old"); assert.equal(A.compass(350), "N");
});

test("case studies say they are demos, seniors have no names, and each ends in something that can be opened", () => {
  for (const c of A.CASES) { assert.match(c.id, /^[a-z]+$/); const says = c.steps.flatMap((s) => s[1]); assert.equal(says.filter((x) => x[2] === "end").length, 1); assert.equal(says[says.length - 1][2], "end"); assert.ok(c.end.links.length && c.end.real);
    for (const [[name, line], words] of says) { assert.ok(words.length <= 500); if (/^Alumni/.test(line)) assert.equal(name, "A senior"); assert.ok(!/GBPUAT|Pant University|\u2014/.test(words + line)); } }
  assert.match(A.caseCard(), /Demo/); assert.ok(JSON.stringify(A.CASES).includes("10.21203/rs.3.rs-11004484/v1"));
});

test("the twinkle of the stars never reaches the posts, which share its short name", () => {
  const css = fs.readFileSync(path.join(root, "campus/app/style.css"), "utf8"); assert.ok(!/(^|[}\s,])\.tw\s*\{[^}]*animation/m.test(css.replace(/\.stars \.tw/g, ".star-tw")));
});

test("gym: hours follow India's clock, body fat matches the published equations, and every exercise is complete", () => {
  const g = A.GYMS.find((x) => x.id === "sanctury"), at = (s) => A.gymOpen(g, Date.parse(s + "+05:30"));
  assert.equal(at("2026-12-25T08:00").open, true); assert.equal(at("2026-12-25T12:00").open, false); assert.match(at("2026-12-25T12:00").say, /4 pm/); assert.equal(at("2026-12-25T20:59").open, true); assert.equal(at("2026-12-27T08:00").open, false); assert.match(at("2026-12-27T08:00").say, /tomorrow at 5 am/); assert.match(at("2026-12-26T22:00").say, /Monday/);
  assert.equal(A.GYMS[0].id, "stadium"); assert.equal(A.GYMS.filter((x) => x.who).length, 1);
  const c = (s) => A.gymOpen(A.GYMS[0], Date.parse(s + "+05:30")); assert.equal(c("2026-12-25T05:15").open, false); assert.match(c("2026-12-25T07:00").say, /until 8 am/); assert.match(c("2026-12-25T10:00").say, /Opens at 4 pm/); assert.match(c("2026-12-25T17:00").say, /Women until 6 pm/); assert.match(c("2026-12-25T18:00").say, /Men until 8:15 pm/); assert.equal(c("2026-12-25T20:15").open, false); assert.match(c("2026-12-27T07:00").say, /Sunday/); assert.match(c("2026-12-26T21:00").say, /Sunday/);
  const want = 86.010 * Math.log10((82 - 37) / 2.54) - 70.041 * Math.log10(172 / 2.54) + 36.76; assert.ok(Math.abs(A.bodyFat({ sex: "m", height: 172, neck: 37, waist: 82 }) - want) <= 1.2);
  const wf = 163.205 * Math.log10((72 + 96 - 32) / 2.54) - 97.684 * Math.log10(162 / 2.54) - 78.387; assert.ok(Math.abs(A.bodyFat({ sex: "w", height: 162, neck: 32, waist: 72, hip: 96 }) - wf) <= 1.2); assert.equal(A.bodyFat({ sex: "m", height: 170, neck: 80, waist: 70 }), null);
  for (const [k, m] of Object.entries(A.MOVES)) { assert.ok(m[2].every((x) => A.MUSCLES[x]), k); assert.equal(m[4].length, 3); assert.equal(m[6].length, m[7].length, k); assert.ok(m[6].length === 7 || m[6].length === 9, k); }
  for (const k of Object.keys(A.MUSCLES)) assert.ok(Object.values(A.MOVES).some((m) => m[2].includes(k)), k);
  for (const p of Object.values(A.PLANS)) assert.ok(p[2].every((x) => A.MOVES[x]));
  assert.ok(Math.abs(A.FOODS.reduce((n, f) => n + f[3], 0) - 1) < 1e-9); assert.equal(A.weekOf({ "2026-12-24": { done: ["squat"] } }, "2026-12-25").filter((x) => x[1]).length, 1);
});

test("groups: hostels, societies and other groups are sorted apart, links open groups, and messages in a row share a name", () => {
  const l = [{ kind: "hostel", name: "Tagore Bhawan", about: "", purpose: "" }, { kind: "hostel", name: "Gandhi Bhawan", about: "", purpose: "" }, { kind: "made", name: "The Robotics Club", about: "Robots", purpose: "society" }, { kind: "made", name: "GATE 2027", about: "", purpose: "study" }], s = A.sortGroups(l);
  assert.deepEqual(plain(s.hostels.map((g) => g.name)), ["Gandhi Bhawan", "Tagore Bhawan"]); assert.equal(s.societies.length, 1); assert.equal(s.others.length, 1); assert.equal(A.sortGroups(l, "robot").hostels.length, 0); assert.equal(A.sortGroups(l, "hostel").hostels.length, 2);
  const id = "0a1b2c3d-0000-4000-8000-000000000001"; assert.match(A.groupLinks(`Join https://x.in/app/#groups/${id}`), new RegExp(`href="#groups/${id}"`)); assert.equal(A.groupLinks("https://evil.example/#groups/abc"), "https://evil.example/#groups/abc");
  const r = A.runs([{ author: "a", created_at: "2026-12-26T10:00:00Z" }, { author: "a", created_at: "2026-12-26T10:01:00Z" }, { author: "b", created_at: "2026-12-26T10:02:00Z" }]); assert.deepEqual(plain(r.map((m) => [m.first, m.last])), [[true, false], [false, true], [true, true]]);
  const sql = fs.readFileSync(new URL("../supabase/migrations/20261226_hostels_societies_faces.sql", import.meta.url), "utf8"); for (const h of A.HOSTELS) assert.ok(sql.includes(`('${h.id}','${h.name}',${h.who === "Boys" ? "false" : "true"})`), h.id);
});

test("quiz: every question has its unit, mistakes stay until right twice, and a practice paper is complete and the same for everybody", () => {
  const gs = readGuides(root); for (const g of gs) { for (const q of g.quiz) assert.ok(g.units[q[6]], g.code + ": " + q[0]); assert.equal(new Set(g.quiz.map((q) => q[0])).size, g.quiz.length); }
  const g = gs.find((x) => x.code === "TME318"), m = A.quizMarks(memory()), q = g.quiz[3][0]; m.add("TME318", q, false);
  assert.deepEqual(plain(A.quizOpen(g.quiz, m.of("TME318")).map((x) => x[0])), [q]); m.add("TME318", q, true); assert.equal(A.quizOpen(g.quiz, m.of("TME318")).length, 1); m.add("TME318", q, true); assert.equal(A.quizOpen(g.quiz, m.of("TME318")).length, 0);
  m.add("TME318", q, false); const run = A.pickQuiz(g.quiz, m.of("TME318"), { n: 5 }); assert.ok(run.some((c) => c.q === q)); for (const c of run) assert.ok(c.options.length === 4 && c.options.includes(c.right));
  assert.ok(A.pickQuiz(g.quiz, {}, { n: 12, unit: 2 }).every((c) => c.unit === 2)); assert.equal(A.quizScore(g, m.of("TME318")).reduce((n, u) => n + u.all, 0), g.quiz.length);
  for (const x of gs) for (const n of [1, 2]) { const units = A.GUIDES[x.code].units, p = A.makePaper(x.code, units, x, [], n); assert.equal(p.parts.reduce((s, y) => s + y.need * y.each, 0), p.total); assert.deepEqual(plain(p.parts.map((y) => y.qs.length)), [10, 6, 4], x.code); assert.equal(new Set(p.parts.flatMap((y) => y.qs.map((z) => z.q))).size, 20); assert.deepEqual(plain(A.makePaper(x.code, units, x, [], n)), plain(p)); for (const l of p.parts[2].qs) assert.equal(x.units[l.at[0]].topics[l.at[1]].t, l.q); }
  const o = A.clean("outlines", { id: "official-outline", code: "TME416", units: A.OUTLINES.TME416, done: [] }), p = A.makePaper("TME416", o.units, null); assert.equal(p.parts.reduce((s, y) => s + y.need * y.each, 0), p.total);
});
test("old papers: marks, time and topics are read, and a paper of the running exams cannot be chosen", () => {
  const f = A.paperFacts("Maximum Marks: 50   Time: 3 hours\n1. Explain nipping of leaf springs. (5)\n2. Derive the Lewis equation for spur gears [10]\nSolve (2) of these first", ["Leaf springs and nipping", "Belt drives", "Spur gears"]);
  assert.equal(f.total, 50); assert.equal(f.hours, 3); assert.deepEqual(plain(f.marks), [5, 10]); assert.deepEqual(plain(f.asked), ["Leaf springs and nipping", "Spur gears"]);
  assert.equal(A.askedTopics(["leaf springs nipping", "nipping in leaf springs, spur gears"], ["Spur gears", "Leaf springs and nipping"])[0][1], 2);
  assert.equal(A.paperYears("end", new Date(2026, 11, 26))[0], 2025); assert.equal(A.paperYears("mid", new Date(2026, 11, 26))[0], 2026); assert.equal(A.paperYears("end", new Date(2027, 1, 1))[0], 2026); assert.equal(A.yearName(2025), "2025-26");
});

test("student ID: batches, numbers and hostel suggestions follow what the students told us, and women and men never get each other's hostel", () => {
  const now = new Date(2026, 11, 26); assert.deepEqual(plain(A.batches(now)), [2026, 2025, 2024, 2023, 2022]); assert.equal(A.joinedIn("4th year", false, now), 2023); assert.equal(A.joinedIn("2nd year", true, now), 2026); assert.equal(A.joinedIn("1st year", false, new Date(2027, 2, 1)), 2026); assert.equal(A.joinedIn("Later", false, now), null);
  assert.equal(A.studentNo("59857@gbpuat.ac.in"), "59857"); assert.equal(A.studentNo("abc"), "");
  const T = "Technology", B = "Basic Sciences and Humanities", g = (sex, college, degree, department, year, lat) => plain(A.hostelGuess({ college, degree, department, year }, sex, lat));
  assert.deepEqual([1, 2, 3, 4].map((n) => g("m", T, "B.Tech", "Civil Engineering", n + "th year")[0]), ["bipin-rawat", "patel", "silver-jubilee", "vishvesharya"]); assert.deepEqual([1, 2, 3, 4].map((n) => g("m", B, "B.Tech", "Biotechnology", n + "th year")[0]), ["nehru", "tagore", "shivalik", "tagore"]);
  assert.deepEqual(g("m", T, "B.Tech", "Civil Engineering", "2nd year", true), ["tagore"]); assert.deepEqual(g("m", "Agriculture", "B.Tech", "Food Technology", "4th year"), ["chitranjan-1"]); assert.deepEqual(g("m", "Agriculture", "B.Tech", "Food Technology", "2nd year"), ["chitranjan-2"]); assert.deepEqual(g("m", "Veterinary and Animal Sciences", "B.V.Sc. & A.H.", "", "5th year"), ["pant"]); assert.deepEqual(g("m", B, "Ph.D.", "", "Later"), ["shivalik", "shastri"]);
  assert.deepEqual(g("f", B, "M.Sc.", "", "1st year"), ["golden-jubilee"]); assert.deepEqual(g("f", B, "B.Tech", "Biotechnology", "1st year"), ["saraswati"]); assert.equal(g("f", T, "B.Tech", "Civil Engineering", "3rd year").length, 4); assert.deepEqual(g("f", "Agriculture", "MBA", "", "1st year"), ["ambedkar"]); assert.deepEqual(g("f", "Fisheries", "B.F.Sc.", "", "4th year"), ["kasturba"]);
  const who = Object.fromEntries(A.HOSTELS.map((h) => [h.id, h.who])); who["mandakini-3"] = "Girls";
  for (const sex of ["f", "m"]) for (const c of A.COLLEGES) for (const d of A.DEGREES) for (const dep of ["", "Biotechnology", "Food Technology"]) for (const y of A.STUDY_YEARS) for (const h of g(sex, c, d, dep, y)) assert.equal(who[h], sex === "f" ? "Girls" : "Boys", [sex, c, d, y, h].join());
});

test("team: powers are named in plain words, and none of them opens the ID card of a woman", () => {
  const sql = fs.readFileSync(new URL("../supabase/migrations/20261226_team.sql", import.meta.url), "utf8"), keys = Object.keys(A.POWERS); assert.deepEqual(plain(keys), ["posts", "people", "news", "ids_m"]);
  assert.ok(sql.includes("powers <@ array['posts', 'people', 'news', 'ids_m']")); assert.ok(sql.includes("t.owner and p <> 'ids_f'")); assert.equal(A.powerLine(keys), "All powers"); assert.equal(A.powerLine([]), "Can look, not change"); assert.equal(A.powerLine(["news"]), "Notices and surveys");
});

test("messages: ticks, last seen, links, looks and the new groups", () => {
  assert.deepEqual(["wait", "seen", "got", "sent", "fail"], [{ wait: 1 }, { seen: true, got: true }, { got: true }, {}, { fail: "x", wait: 1 }].map(A.tickOf));
  const now = Date.parse("2026-12-26T12:00:00"); assert.equal(A.hereText("now"), "Online"); assert.equal(A.hereText("", now), ""); assert.match(A.hereText("2026-12-26T09:14:00", now), /^Last seen 9:14/i); assert.match(A.hereText("2026-12-25T21:00:00", now), /yesterday/);
  const x = A.chatText("see https://a.in/x?a=1&#38;b=2, ok"); assert.match(x, /href="https:\/\/a\.in\/x\?a=1&#38;b=2"/); assert.match(x, />a\.in\/x\?a=1&amp;b=2<\/a>, ok/); assert.equal(A.chatText("javascript:alert(1)"), "javascript:alert(1)");
  assert.deepEqual(plain(A.lookOf({ "": { tone: "green" }, k: { wall: "dots", tone: "nope" } }, "k")), { wall: "dots", tone: "blue", shape: "round" });
  const g = A.sortGroups([{ key: "sport:volleyball", kind: "made", purpose: "sport", name: "Volleyball", about: "" }, { key: "team:cricket", kind: "made", purpose: "team", name: "T", about: "" }, { key: "hobby:guitar", kind: "made", purpose: "hobby", name: "Guitar", about: "" }, { key: "", kind: "made", purpose: "sport", name: "Night cricket", about: "" }]); assert.deepEqual([g.sports.length, g.teams.length, g.hobbies.length, g.others.length], [1, 1, 1, 1]);
});
test("safety: a pause before private things, and no photo button outside the market, papers, card and own picture", () => {
  const r = A.risky; assert.equal(r("my OTP is 482913"), "secret"); assert.equal(r("password: hunter22"), "secret"); assert.equal(r("482913 is your otp"), "secret"); assert.equal(r("1234 5678 9012"), "id"); assert.equal(r("ABCDE1234F"), "id"); assert.equal(r("4111-1111-1111-1111"), "id");
  assert.equal(r("call 98765 43210", true), "phone"); assert.equal(r("call 98765 43210"), ""); assert.equal(r("+91 98765 43210"), ""); assert.equal(r("bring a pin and 2 chairs"), ""); assert.equal(r("meet at 5:30 near block 4", true), ""); assert.equal(r("exam is on 2026"), "");
  const read = (f) => fs.readFileSync(new URL("../campus/app/" + f, import.meta.url), "utf8"); assert.equal(/type="file"/.test(read("talk.js")), false); assert.equal((read("chat.js").match(/type="file"/g) || []).length, 1); // the wallpaper, which never leaves the phone
  for (const [f, k] of [["cloudui.js", "sell"], ["quiz.js", "paper"], ["app.js", "paper"], ["people.js", "me"], ["ids.js", "card"]]) assert.ok(read(f).includes("A.WARN." + k), f);
});
test("shops: a menu as people write it, the list, what a shop is told", () => {
  const m = plain(A.readMenu("Snacks:\nSamosa 10\nTea - Rs. 10/-\nMaggi 30/50\n\nCopies:\nClassmate 200 pages 45\nA4 paper 70 gsm\n• Chart paper\nPen....₹5\nSamosa 10"));
  assert.deepEqual(m.map((x) => [x.g, x.n, x.p]), [["Snacks", "Samosa", 10], ["Snacks", "Tea", 10], ["Snacks", "Maggi, half", 30], ["Snacks", "Maggi, full", 50], ["Copies", "Classmate 200 pages", 45], ["Copies", "A4 paper 70 gsm", null], ["Copies", "Chart paper", null], ["Copies", "Pen", 5], ["Copies", "Samosa", 10]]);
  assert.deepEqual(plain(A.readMenu(A.writeMenu(m))), m);
  const r = A.listSum(m, { Tea: 2, "Chart paper": 1 }); assert.equal(r.sum, 20); assert.equal(r.n, 3); assert.equal(r.open, true);
  const s = { name: "Test", place: "", kind: "food", note: "", menu: m }; assert.equal(A.findShops([s], "", "maggi half")[0].hits.length, 1); assert.equal(A.findShops([s], "print", "").length, 0); const o = A.orderText({ id: "4f7a1b2c-0000", name: "Test", ...r }, "Sam"); assert.match(o, /^Order PC-4F7A1 for Test\n2 x Tea = ₹20\n1 x Chart paper\nTotal: about ₹20 and more\nName: Sam/);
  const w = A.shopWords(s, { calls: 4, orders: 1, callers: 3, seen: 9, listed: 0, buys: 0, spent: 0 }, [], "a", "b"); assert.doesNotMatch(w, /₹|bought/); assert.match(w, /4 calls/);
});
test("a student card: what the phone reads against what was typed", () => {
  const t = "G.B. Pant University of Agriculture\n& Technology, Pantnagar\nName: AMIT KUMAR VERNA\nID No. 5O123";
  assert.equal(A.cardFits(t, "50123", "Amit Verma").ok, true); assert.equal(A.cardFits(t, "50124", "Amit Verma").num, false); assert.equal(A.cardFits(t, "50123", "Rahul Joshi").name, false); assert.equal(A.cardFits(t, "50123", "Sunil Kumar").name, false); assert.equal(A.cardFits("Name Amit 50123", "50123", "Amit").uni, false);
});

test("use of the app: shares, a usual day, and the words to copy", () => {
  assert.equal(A.pct(1, 3), "33%"); assert.equal(A.pct(0, 0), "–");
  const d = { at: "2026-12-28T10:00:00Z", dau: 10, wau: 80, mau: 100, people: 200, installed: 50, days: [{ n: 30 }, { n: 50 }, { n: 10 }], keep: [{ n: 1, base: 10, back: 4, done: true }, { n: 7, base: 0, back: 0, done: false }], churn: [{ n: 7, ready: false }] };
  assert.equal(A.stick(d), "40%", "today is not over"); const t = A.usageText(d, () => "28 Dec"); assert.match(t, /Back on day 1: 40%/); assert.doesNotMatch(t, /day 7|Stopped/);
});
