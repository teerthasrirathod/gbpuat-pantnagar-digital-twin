// Tuk-tuk rides in the database: every step, every wrong step, and everybody who has nothing to do with it.
// Asha, Bala, Chitra and Meera ask; Dev, Claims and Teacher drive. "Later" moves the stored times back instead of waiting.
import test from "node:test";
import assert from "node:assert/strict";
import { world, refused, EVERYBODY, NOBODY, WHO, mail, phone } from "./people.mjs";

const TAGORE = { lat: 29.0205, lng: 79.4935, name: "Tagore Bhawan" }, LIBRARY = { lat: 29.0265, lng: 79.4885, name: "Library" };
const DRIVERS = { dev: ["Ramesh Example", "UK06 TA 1"], claims: ["Suresh Example", "UK06 TA 2"], teacher: ["Imran Example", "UK06 TA 3"] };
const no = (attempt, code) => refused(attempt, new RegExp(`^ride:${code}$`));

// A morning on the campus. `near`: how far each driver is, in hundredths of a degree north of the pickup.
const campus = (fn, { near = { dev: 0.001, claims: 0.004, teacher: 0.008 }, adults = true, open = true } = {}) => world(async (w) => {
  const { as, sql } = w, papers = (who, w = "") => ["licence", "registration", "insurance"].map((k) => [k, `${WHO[who]}/${k}${w}.jpg`]),
    // Who asks to drive has sent three photos before, unless a test says otherwise.
    give = async (who, l) => { for (const [, name] of l) await sql("insert into storage.objects (bucket_id, name) values ('driver_papers', $1) on conflict do nothing", [name]); return Object.fromEntries(l); },
    one = async (who, f, args = {}) => sent(who, f, f === "apply" && !("licence" in args) ? { ...args, ...(await give(who, papers(who))) } : args),
    sent = async (who, f, args) => Object.values((await as(who).call(`ride_${f}`, Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v && typeof v === "object" ? JSON.stringify(v) : v]))))[0])[0];
  // One connection: what is asked at once stands in a line, as behind the lock.
  let line = Promise.resolve(); const go = (...a) => { const r = line.then(() => one(...a)); line = r.catch(() => {}); return r; };
  if (open) assert.equal(await go("owner", "set_open", { yes: true }), true);
  if (adults) for (const who of ["asha", "bala", "chitra", "meera", ...Object.keys(DRIVERS)]) await as(who).call("agree", { version: "2026-12-29", adult: true });
  const at = (who, d = near[who] ?? 0.002) => ({ lat: TAGORE.lat + d, lng: TAGORE.lng, heading: 90, speed: 3 });
  for (const who of Object.keys(DRIVERS)) await as(who).run(`update public.profiles set year = 'Driver' where id = '${WHO[who]}'`);
  const hire = async (who) => { await go(who, "apply", { called: DRIVERS[who][0], number: DRIVERS[who][1] }); await go("owner", "decide", { who: WHO[who], what: "ok", words: "" }); };
  const duty = async (who) => { await go(who, "duty", { yes: true, device: `phone-of-${who}` }); return go(who, "here", at(who)); };
  if (adults) for (const who of Object.keys(near)) { await hire(who); await duty(who); }
  const later = async (s) => { const back = (c) => `${c} = ${c} - interval '${s} seconds'`;
    await sql(`update private.ride_offers set ${back("until")}`); await sql(`update private.ride_drivers set ${back("at")}, ${back("asked_at")}`);
    await sql(`update private.rides set ${["asked_at", "accepted_at", "arrived_at", "started_at", "ended_at", "locked_until"].map(back).join(", ")}`); };
  const awake = async () => { for (const who of Object.keys(near)) await go(who, "here", at(who)); };
  const ask = async (who = "asha", people = 2) => (await go(who, "ask", { a: TAGORE, b: LIBRARY, heads: people })).ride;
  const state = (who) => go(who, "here"), mine = async (who = "asha") => (await go(who, "mine")).ride;
  const accept = async (who = "dev") => (await go(who, "answer", { offer: (await state(who)).offer.id, yes: true })).ride;
  // Up to a state of the ride, with Asha and Dev.
  const until = async (s) => { let r = await ask(); if (s === "searching") return r; r = await accept(); if (s === "accepted") return r; await go("dev", "arrived", { ride: r.id }); if (s === "arrived") return mine();
    await go("dev", "start", { ride: r.id, code: (await mine()).code }); if (s === "riding") return mine(); await go("dev", "end", { ride: r.id }); return mine(); };
  const pushes = async () => (await sql("select body from net.sent order by id")).map((x) => x.body).filter((b) => b.what.startsWith("ride"));
  return fn({ ...w, papers, give, go, at, hire, duty, later, awake, ask, state, mine, accept, until, pushes });
});

test("a whole ride, seen from both sides", () => campus(async ({ go, ask, state, mine, accept, at }) => {
  const q = await go("asha", "quote", { a: TAGORE, b: LIBRARY });
  assert.deepEqual(q, { km: 1.1, minutes: 4, drivers: 3, wait: 1 });
  const r = await ask();
  assert.equal(r.state, "searching"); assert.match(r.id, /^[0-9a-f-]{36}$/); assert.equal(r.code, null); assert.equal(r.driver, null); assert.deepEqual(r.from, TAGORE);
  const o = (await state("dev")).offer;
  assert.ok(o.left >= 19 && o.left <= 20); assert.deepEqual([o.people, o.km, o.rider, o.to.name], [2, 1.1, { name: "Asha", rating: null }, "Library"]);
  for (const other of ["claims", "teacher"]) assert.equal((await state(other)).offer, null);
  const d = await accept();
  assert.equal(d.state, "accepted"); assert.equal(d.code, null, "the driver never sees the code"); assert.deepEqual(d.rider, { name: "Asha", rating: null });
  let s = await mine();
  assert.match(s.code, /^\d{4}$/); assert.equal(s.rider, null); assert.deepEqual([s.driver.name, s.driver.tag, s.driver.heading], ["Ramesh", "UK06 TA 1", 90]); assert.ok(Math.abs(s.driver.lat - at("dev").lat) < 1e-9);
  assert.equal((await go("dev", "arrived", { ride: r.id })).ride.state, "arrived");
  s = await mine(); assert.ok(!JSON.stringify(await state("dev")).includes(`"${s.code}"`));
  assert.equal((await go("dev", "start", { ride: r.id, code: s.code })).ride.state, "riding");
  s = await mine(); assert.equal(s.code, null); assert.ok(s.driver.lat);
  assert.equal((await go("dev", "end", { ride: r.id })).ride.state, "done");
  s = await mine(); assert.equal(s.state, "done"); assert.equal(s.driver.lat, null, "no position after the end");
  await go("asha", "rate", { ride: r.id, stars: 5, words: "Kind" }); await go("dev", "rate", { ride: r.id, stars: 4, words: "" });
  assert.equal((await mine()).my_stars, 5); assert.equal((await state("dev")).ride.my_stars, 4);
  const day = (await go("dev", "today")).rides; assert.deepEqual([day.length, day[0].state, day[0].rider.name, day[0].code], [1, "done", "Asha", null]); assert.deepEqual((await go("claims", "today")).rides, []); assert.equal((await go("asha", "history")).list.length, 1); assert.equal((await go("dev", "history")).list.length, 0);
}));

test("no name, number or address of anybody goes to the other side", () => campus(async ({ go, until, state, mine }) => {
  await until("riding");
  const all = JSON.stringify([await state("dev"), await mine(), await go("asha", "history")]);
  for (const w of ["asha", "dev"]) for (const s of [mail(w), phone(w), WHO[w], "Example"]) assert.ok(!all.includes(s), s);
  await go("asha", "cancel", { ride: (await mine()).id, reason: "x" }).then(() => assert.fail(), () => {});
}));
test("phone numbers and addresses are taken out of texts the other one reads", () => campus(async ({ go, state, mine, accept }) => {
  await go("asha", "ask", { a: { ...TAGORE, name: "Gate <b>98765 43210</b> me@example.com" }, b: LIBRARY, heads: 1 });
  assert.equal((await state("dev")).offer.from.name, "Gate  b  /b"); const r = await accept();
  await go("dev", "cancel", { ride: r.id, reason: "call 9876543210" }); assert.equal((await mine()).why, "call");
}));

test("an offer goes to the nearest, then on, also when only the student's phone is awake", () => campus(async ({ ask, state, mine, later, sql }) => {
  const open = async () => (await sql("select driver from private.ride_offers where state = 'open'")).map((x) => Object.keys(WHO).find((k) => WHO[k] === x.driver));
  await ask(); assert.deepEqual(await open(), ["dev"]);
  await later(19); await mine(); assert.deepEqual(await open(), ["dev"], "20 seconds are 20 seconds");
  await later(4); await mine(); assert.deepEqual(await open(), ["claims"]);
  await later(23); await mine(); assert.deepEqual(await open(), ["teacher"]);
  await later(23); await mine(); assert.deepEqual(await open(), ["dev"], "who let it pass is asked again, last");
  await later(120); assert.equal((await mine()).state, "nobody"); assert.deepEqual(await open(), []); assert.equal((await state("dev")).offer, null);
}));
test("only a driver's phone is awake: it moves the offer too", () => campus(async ({ ask, state, later }) => {
  await ask(); await later(23); assert.ok((await state("claims")).offer); assert.equal((await state("dev")).offer, null);
}));
test("everybody was asleep: the first one who asks finds the truth", () => campus(async ({ ask, state, mine, later, duty }) => {
  await ask(); await later(600); assert.equal((await state("teacher")).offer, null);
  assert.equal((await mine()).state, "nobody"); await later(601); assert.equal(await mine(), null); await duty("dev"); assert.equal((await ask()).state, "searching");
}));
test("the minute clock of the database does the same, without anybody", () => campus(async ({ ask, later, sql }) => {
  await ask(); await later(23); await sql("select private.ride_move()"); assert.equal((await sql("select 1 from private.ride_offers where state = 'open'")).length, 1);
}));
test("a 'no' goes on at once and is never asked again", () => campus(async ({ go, ask, state, later, awake }) => {
  await ask(); const o = (await state("dev")).offer; await go("dev", "answer", { offer: o.id, yes: false }); assert.ok((await state("claims")).offer);
  await go("claims", "answer", { offer: (await state("claims")).offer.id, yes: false }); await go("teacher", "answer", { offer: (await state("teacher")).offer.id, yes: false });
  await later(30); await awake(); for (const d of Object.keys(DRIVERS)) assert.equal((await state(d)).offer, null);
}));
test("a late answer is refused, two seconds of slow internet are not", () => campus(async ({ go, ask, state, later }) => {
  await ask(); const o = (await state("dev")).offer.id; await later(21); assert.equal((await go("dev", "answer", { offer: o, yes: true })).ride.state, "accepted");
  await ask("bala"); const p = (await state("claims")).offer.id; await later(23); await no(go("claims", "answer", { offer: p, yes: true }), "gone");
}));
test("a driver who comes on duty later is asked", () => campus(async ({ ask, state, hire, duty }) => {
  await ask(); await hire("teacher"); assert.ok((await duty("teacher")).offer);
}, { near: {} }));

test("fifty requests at once: one ride for each student, one driver for each ride", () => campus(async ({ go, sql, state, ask }) => {
  const r = await Promise.all(Array.from({ length: 50 }, (_, i) => ask(["asha", "bala", "chitra", "meera"][i % 4])));
  assert.equal(new Set(r.map((x) => x.id)).size, 4);
  const offers = await sql("select ride, driver from private.ride_offers where state = 'open'"); assert.equal(offers.length, 3); assert.equal(new Set(offers.map((o) => o.driver)).size, 3); assert.equal(new Set(offers.map((o) => o.ride)).size, 3);
  // Everybody says yes ten times, to their own offer and to those of the others.
  const ids = []; for (const d of Object.keys(DRIVERS)) ids.push((await state(d)).offer.id);
  const got = await Promise.allSettled(Array.from({ length: 90 }, (_, i) => go(Object.keys(DRIVERS)[i % 3], "answer", { offer: ids[Math.floor(i / 3) % 3], yes: true })));
  assert.equal(got.filter((x) => x.status === "fulfilled").length, 30);
  const rides = await sql("select driver from private.rides where state = 'accepted'"); assert.equal(rides.length, 3); assert.equal(new Set(rides.map((x) => x.driver)).size, 3);
}));
test("two rides for one driver, or two drivers for one ride, cannot even be written by hand", () => campus(async ({ db, sql, ask }) => {
  const a = await ask("asha"), b = await ask("bala"), row = `state = 'accepted', driver = '${WHO.dev}', accepted_at = now()`;
  await sql(`update private.rides set ${row} where id = '${a.id}'`);
  const fails = async (q) => { await db.exec("savepoint x"); await assert.rejects(db.query(q), /duplicate key/); await db.exec("rollback to savepoint x"); };
  await fails(`update private.rides set ${row} where id = '${b.id}'`);
  await fails(`insert into private.ride_offers (ride, driver, until) values ('${a.id}', '${WHO.teacher}', now()), ('${a.id}', '${WHO.dev}', now())`);
  await fails(`insert into private.rides (student, from_name, to_name, people, km, asked_at) values ('${WHO.asha}', 'a', 'b', 1, 1, now())`);
}));
test("everything that changes a ride holds the one lock, so that two phones are never inside at the same moment", () => campus(async ({ sql }) => {
  // One connection cannot race with itself. So the text is read: the lock has to come before the first row that is read for a change.
  const f = Object.fromEntries((await sql("select proname, prosrc from pg_proc where proname like 'ride\\_%' or proname = 'delete_me'")).map((x) => [x.proname, x.prosrc]));
  const locks = (n, before) => { const s = f[n], i = s.search(/ride_lock\(\)|ride_side\(|ride_as_driver\(/), j = before ? s.indexOf(before) : s.search(/\b(insert into|update|delete from|select \* into|if exists) (private\.ride|auth\.users)/); assert.ok(i >= 0 && (i < j || j < 0), n); };
  for (const n of ["ride_ask", "ride_answer", "ride_duty", "ride_apply", "ride_side", "delete_me"]) locks(n);
  for (const n of ["ride_cancel", "ride_rate", "ride_report", "ride_arrived", "ride_start", "ride_end", "ride_as_driver"]) assert.match(f[n], /declare[^;]*;?[^;]*(ride_side|ride_as_driver)\(/, n);
  locks("ride_decide", "update private"); locks("ride_set_open", "update private"); locks("ride_set_tester", "insert into private"); locks("ride_move", "perform private.ride_clean"); locks("ride_here", "update private"); assert.match(f.ride_blocked, /ride_lock\(\).*ride_stop/);
  const known = ["ask", "answer", "duty", "apply", "side", "cancel", "rate", "report", "arrived", "start", "end", "decide", "move", "adult", "set_open", "set_tester", "here", "report_close", "clean", "drop", "stop"].map((x) => `ride_${x}`);
  assert.deepEqual(Object.keys(f).filter((n) => /insert into private\.|update private\.|delete from private\./.test(f[n]) && !known.includes(n)), [], "a new function that writes: does it take the lock?");
}));

test("double taps change nothing", () => campus(async ({ go, ask, accept, mine, sql, state, pushes }) => {
  const r = await ask(), o = (await state("dev")).offer.id; await accept(); assert.equal((await go("dev", "answer", { offer: o, yes: true })).ride.id, r.id);
  for (const _ of [1, 2]) assert.equal((await go("dev", "arrived", { ride: r.id })).ride.state, "arrived"); const code = (await mine()).code;
  for (const _ of [1, 2]) assert.equal((await go("dev", "start", { ride: r.id, code })).ride.state, "riding");
  assert.equal((await go("dev", "arrived", { ride: r.id })).ride.state, "riding");
  for (const _ of [1, 2]) assert.equal((await go("dev", "end", { ride: r.id })).ride.state, "done");
  assert.equal((await sql("select 1 from private.rides")).length, 1); assert.deepEqual((await pushes()).map((x) => x.id), [`${r.id}.accepted`, `${r.id}.arrived`], "one alert each");
}));

test("wrong codes: five lock it for a minute, and the count stays", () => campus(async ({ go, until, mine, later, state }) => {
  const r = await until("arrived"), bad = r.code === "0000" ? "1111" : "0000", start = (code) => go("dev", "start", { ride: r.id, code });
  for (const left of [4, 3, 2, 1]) assert.deepEqual(await start(bad), { error: "wrong_code", left });
  assert.deepEqual(await start(null), { error: "locked", wait: 60 });
  assert.equal((await start(r.code)).error, "locked", "not even the right one"); assert.equal((await mine()).state, "arrived");
  await later(61); assert.deepEqual(await start(bad), { error: "wrong_code", left: 4 }); assert.equal((await start(r.code)).ride.state, "riding"); assert.equal((await state("dev")).ride.state, "riding");
}));
test("steps out of order are refused", () => campus(async ({ go, until, mine }) => {
  let r = await until("accepted"); await no(go("dev", "start", { ride: r.id, code: (await mine()).code }), "gone"); await no(go("dev", "end", { ride: r.id }), "gone"); await no(go("asha", "rate", { ride: r.id, stars: 5, words: "" }), "gone");
  await go("dev", "arrived", { ride: r.id }); await no(go("dev", "end", { ride: r.id }), "gone");
  for (const f of ["arrived", "start"]) await no(go("asha", f, { ride: r.id, ...(f === "start" ? { code: "1" } : {}) }), "not_allowed");
}));

for (const s of ["searching", "accepted", "arrived"]) for (const who of ["asha", "dev"]) if (s !== "searching" || who === "asha") test(`${who === "asha" ? "the student" : "the driver"} cancels a ride that is ${s}`, () => campus(async ({ go, until, mine, state, ask }) => {
  const r = await until(s), a = await go(who, "cancel", { ride: r.id, reason: "Plans changed" });
  assert.deepEqual([a.ride.state, a.ride.cancelled_by, a.ride.why], ["cancelled", who === "asha" ? "student" : "driver", "Plans changed"]); assert.equal((await mine()).state, "cancelled");
  assert.equal((await go(who, "cancel", { ride: r.id, reason: "again" })).ride.why, "Plans changed"); assert.equal((await state("dev")).offer, null);
  if (s !== "searching") { await no(go("dev", "arrived", { ride: r.id }), "gone"); assert.equal((await state("dev")).ride.state, "cancelled"); }
  assert.equal((await ask()).state, "searching", "both are free again"); assert.ok((await state("dev")).offer);
}));
test("a ride that has begun cannot be cancelled, one that is over neither", () => campus(async ({ go, until }) => {
  const r = await until("riding"); for (const w of ["asha", "dev"]) await no(go(w, "cancel", { ride: r.id, reason: "" }), "riding");
  await no(go("asha", "end", { ride: r.id }), "riding"); await go("dev", "end", { ride: r.id }); for (const w of ["asha", "dev"]) await no(go(w, "cancel", { ride: r.id, reason: "" }), "gone");
}));
test("cancel and accept at the same moment: whoever is second hears it", () => campus(async ({ go, ask, state, mine }) => {
  const r = await ask(), o = (await state("dev")).offer.id; await go("asha", "cancel", { ride: r.id, reason: "" }); await no(go("dev", "answer", { offer: o, yes: true }), "gone"); assert.equal((await mine()).state, "cancelled");
}));
test("a forgotten ride ends by itself, and the student can end it after five minutes", () => campus(async ({ go, until, mine, later, state }) => {
  let r = await until("riding"); await later(301); assert.equal((await go("asha", "end", { ride: r.id })).ride.state, "done"); assert.equal((await state("dev")).ride.state, "done");
}));
test("rides that nobody touches: an hour after accepting, three hours after the start", () => campus(async ({ until, mine, later, state, sql }) => {
  await until("accepted"); await later(3601); assert.deepEqual([(await mine()).state, (await mine()).cancelled_by], ["cancelled", "time"]); await sql("delete from private.rides");
  await sql(`update private.ride_drivers set duty = true, at = now(), lat = 29.02, lng = 79.49 where person = '${WHO.dev}'`);
  await until("riding"); await later(3 * 3600 - 60); assert.equal((await mine()).state, "riding"); await later(61); assert.equal((await state("dev")).ride.state, "done");
}));

test("who may not ask", () => campus(async ({ go, sql, ask, later, state }) => {
  const a = { a: TAGORE, b: LIBRARY, heads: 1 };
  await refused(go(NOBODY, "ask", a), /permission denied/); await no(go("blocked", "ask", a), "blocked"); await no(go("newcomer", "ask", a), "profile"); await no(go("kavita", "ask", a), "adult"); await no(go("dev", "ask", a), "on_duty");
  await no(go("kavita", "adult"), "terms"); await sql(`insert into private.agreements (person, version) values ('${WHO.kavita}', '2026-12-29')`); assert.equal(await go("kavita", "adult"), true); assert.equal((await ask("kavita")).state, "searching");
  await no(go("asha", "ask", { ...a, heads: 5 }), "place"); await no(go("asha", "ask", { ...a, heads: 0 }), "place"); await no(go("asha", "ask", { ...a, b: TAGORE }), "place");
  for (const bad of [{}, [], null, { lat: "29.02", lng: 79.49 }, { lat: 28.6, lng: 77.2 }, { lat: 1e300, lng: 79.49 }]) await no(go("asha", "ask", { ...a, a: bad }), "place");
  for (let i = 0; i < 12; i++) { const r = await ask("bala"); await go("bala", "cancel", { ride: r.id, reason: "" }); } await no(go("bala", "ask", a), "slow");
  await later(3601); assert.ok(await ask("bala")); assert.equal((await state("teacher")).ride, null);
}));
test("without a word about 18 nobody asks and nobody drives", () => campus(async ({ go }) => { await no(go("asha", "ask", { a: TAGORE, b: LIBRARY, heads: 1 }), "adult"); await no(go("dev", "apply", { called: "Ramesh", number: "UK06" }), "adult"); }, { adults: false }));

test("becoming a driver: asked, looked at by the owner, yes", () => campus(async ({ go, sql, ask, state }) => {
  assert.equal((await go("teacher", "driver_me")).state, "none"); await no(go("teacher", "duty", { yes: true, device: "x" }), "not_driver");
  await no(go("bala", "apply", { called: "Bala", number: "UK06" }), "not_driver"); for (const number of ["", "x", "UK06'; --", "1".repeat(15)]) await no(go("teacher", "apply", { called: "Imran", number }), "profile");
  assert.deepEqual(await go("teacher", "apply", { called: "Imran Example", number: "uk06 ta 3" }), { state: "waiting", name: "Imran Example", tag: "UK06 TA 3", note: "", rating: null });
  await no(go("teacher", "duty", { yes: true, device: "x" }), "not_driver"); assert.equal((await go("teacher", "here", { lat: 29.02, lng: 79.49 })).duty, false); assert.equal((await sql(`select lat from private.ride_drivers where person = '${WHO.teacher}'`))[0].lat, null);
  await ask(); assert.equal((await state("teacher")).offer, null);
  assert.equal((await go("people", "drivers")).length, 2, "who looks after people sees the drivers"); await no(go("people", "set_open", { yes: true }), "not_allowed");   // the switch is only the owner's
  for (const who of EVERYBODY.filter((x) => !["owner", "people"].includes(x))) for (const [f, a] of [["drivers", {}], ["reports", {}], ["decide", { who: WHO.teacher, what: "ok", words: "" }], ["report_close", { report: 1, words: "" }], ["set_open", { yes: false }], ["testers", {}], ["set_tester", { who: WHO.asha, yes: true }]]) await refused(go(who, f, a), /not_allowed|login|permission denied/);
  await go("owner", "decide", { who: WHO.teacher, what: "no", words: "Bring the papers" }); let me = await go("teacher", "driver_me"); assert.deepEqual([me.state, me.note], ["none", "Bring the papers"]);
  assert.equal((await go("teacher", "apply", { called: "Imran Example", number: "UK06 TA 3" })).state, "waiting"); await go("owner", "decide", { who: WHO.teacher, what: "ok", words: "" });
  assert.equal((await go("teacher", "duty", { yes: true, device: "x" })).duty, true); await no(go("teacher", "apply", { called: "Imran", number: "OTHER 1" }), "on_duty"); await go("teacher", "duty", { yes: false, device: "" });
  assert.equal((await go("teacher", "apply", { called: "Imran", number: "OTHER 1" })).state, "waiting", "another number needs another yes");
  const l = await go("owner", "drivers"); assert.equal(l[0].state, "waiting"); assert.deepEqual(Object.keys(l[0]).sort(), ["asked_at", "id", "name", "note", "on", "papers", "rating", "rides", "state", "tag"]);
  await no(go("owner", "decide", { who: WHO.asha, what: "ok", words: "" }), "gone"); await no(go("owner", "decide", { who: WHO.dev, what: "king", words: "" }), "failed");
}, { near: { dev: 0.001 } }));

test("nobody drives without three papers, and only the driver and who looks after drivers can open them", () => campus(async ({ go, as, sql, papers, give, ask, state }) => {
  const three = Object.fromEntries(papers("teacher")), a = { called: "Imran", number: "UK06 TA 3" }; await no(go("teacher", "apply", { ...a, ...three }), "papers"); await give("teacher", papers("teacher").slice(1)); await no(go("teacher", "apply", { ...a, ...three }), "papers");
  await give("dev", papers("dev")); await no(go("teacher", "apply", { ...a, ...Object.fromEntries(papers("dev")) }), "papers"); await no(go("teacher", "apply", { ...a, licence: three.insurance, registration: three.insurance, insurance: three.insurance }), "papers");
  await give("teacher", papers("teacher")); assert.equal((await go("teacher", "apply", { ...a, ...three })).state, "waiting"); const see = (who) => as(who).rows("select name from storage.objects where bucket_id = 'driver_papers' and name like $1", [WHO.teacher + "/%"]);
  for (const who of ["teacher", "owner", "people"]) assert.equal((await see(who)).length, 3); for (const who of ["asha", "dev", "ids", "news", "posts"]) assert.equal((await see(who)).length, 0, who);
  await go("owner", "decide", { who: WHO.teacher, what: "ok", words: "" }); await sql("delete from storage.objects where name = $1", [three.licence]); await no(go("teacher", "duty", { yes: true, device: "" }), "papers"); assert.equal((await go("teacher", "driver_me")).state, "papers"); await no(go("owner", "decide", { who: WHO.teacher, what: "ok", words: "" }), "papers");
  assert.equal((await go("owner", "remind")).missing, 1); await refused(go("asha", "remind"), /not_allowed/); await ask(); assert.equal((await state("teacher")).offer, null);
}, { near: {} }));

for (const how of ["the owner stops", "the team blocks"]) for (const s of ["searching", "accepted", "arrived", "riding"]) test(`${how} the driver while a ride is ${s}`, () => campus(async ({ go, until, mine, state, sql }) => {
  const r = await until(s); if (how === "the owner stops") await go("owner", "decide", { who: WHO.dev, what: "stopped", words: "Come to the office" }); else await sql(`update public.profiles set blocked = true where id = '${WHO.dev}'`);
  assert.equal((await go("dev", "driver_me")).state, "stopped"); const me = await state("dev"); assert.equal(me.offer, null);
  if (s === "searching") assert.ok((await state("claims")).offer, "the next one is asked at once");
  else if (s === "riding") { assert.equal(me.ride.state, "riding", "nobody is left on the road"); assert.equal((await go("dev", "end", { ride: r.id })).ride.state, "done"); } else assert.deepEqual([(await mine()).state, (await mine()).cancelled_by], ["cancelled", "team"]);
  assert.equal((await state("dev")).duty, false); assert.equal((await sql(`select lat from private.ride_drivers where person = '${WHO.dev}'`))[0].lat, null); await no(go("dev", "duty", { yes: true, device: "" }), "blocked"); await no(go("dev", "apply", { called: "Ramesh", number: "UK06" }), "blocked");
}));

test("booking is closed until the owner opens it", () => campus(async ({ go, sql, hire, duty, state, ask, at }) => {
  const a = { a: TAGORE, b: LIBRARY, heads: 1 };
  assert.equal(await go("asha", "open"), false); assert.equal(await go("asha", "allowed"), false); assert.equal(await go("owner", "allowed"), true); await refused(go(NOBODY, "open"), /permission denied/);
  await no(go("asha", "ask", a), "closed"); await no(go("kavita", "ask", a), "closed"); await hire("dev"); await no(go("dev", "duty", { yes: true, device: "" }), "closed"); assert.equal((await go("dev", "here", at("dev"))).duty, false);
  assert.equal(await go("owner", "set_open", { yes: true }), true); assert.equal(await go("asha", "open"), true); await duty("dev"); await ask(); assert.ok((await state("dev")).offer);
  assert.deepEqual((await sql("select what from public.team_log where what like '%booking'")).map((x) => x.what), ["opened the tuk-tuk booking"]); await no(go("owner", "set_open", { yes: null }), "failed");
}, { near: {}, open: false }));
test("while it is closed the owner and the testers can use everything, only among themselves", () => campus(async ({ go, hire, duty, state, ask, accept, mine }) => {
  await go("owner", "set_tester", { who: WHO.asha, yes: true }); await go("owner", "set_tester", { who: WHO.asha, yes: true }); await hire("dev"); await hire("claims");
  assert.deepEqual((await go("owner", "testers")).map((x) => [x.id, x.name]), [[WHO.asha, "Asha Example"]]); assert.equal(await go("asha", "allowed"), true); assert.equal(await go("asha", "open"), false);
  await ask(); await no(go("dev", "duty", { yes: true, device: "" }), "closed"); await go("owner", "set_tester", { who: WHO.dev, yes: true }); assert.ok((await duty("dev")).offer);
  assert.equal((await go("asha", "nearby")).length, 1); assert.equal((await go("bala", "nearby")).length, 0, "others see no tester on the map"); await no(go("bala", "ask", { a: TAGORE, b: LIBRARY, heads: 1 }), "closed");
  const r = await accept(); await go("dev", "arrived", { ride: r.id }); await go("dev", "start", { ride: r.id, code: (await mine()).code }); await go("owner", "set_tester", { who: WHO.dev, yes: false }); assert.equal((await go("dev", "end", { ride: r.id })).duty, false);
  await no(go("owner", "set_tester", { who: "00000000-0000-4000-8000-000000000999", yes: true }), "gone");
}, { near: {}, open: false }));
for (const s of ["searching", "accepted", "arrived", "riding"]) test(`the owner closes the booking while a ride is ${s}`, () => campus(async ({ go, sql, until, mine, state }) => {
  const r = await until(s), offer = (await sql("select id from private.ride_offers"))[0].id; await go("owner", "set_open", { yes: false });
  assert.equal((await sql("select 1 from private.ride_offers where state = 'open'")).length, 0); assert.equal((await state("claims")).duty, false); assert.equal((await sql(`select 1 from private.ride_drivers where lat is not null`)).length, s === "searching" ? 0 : 1, "only who is on a ride keeps a position");
  if (s === "searching") { await refused(go("dev", "answer", { offer, yes: true }), /ride:(gone|closed)/); assert.deepEqual([(await mine()).state, (await mine()).cancelled_by], ["cancelled", "team"]); }
  else { assert.equal((await go("asha", "ask", { a: TAGORE, b: LIBRARY, heads: 1 })).ride.id, r.id, "a page opened again finds the ride"); if (s === "accepted") await go("dev", "arrived", { ride: r.id }); if (s !== "riding") await go("dev", "start", { ride: r.id, code: (await mine()).code });
    const e = await go("dev", "end", { ride: r.id }); assert.deepEqual([e.ride.state, e.duty], ["done", false]); await go("asha", "rate", { ride: r.id, stars: 5, words: "" }); }
  await no(go("asha", "ask", { a: TAGORE, b: LIBRARY, heads: 1 }), "closed");
}));

test("a student who is blocked while searching: the search ends", () => campus(async ({ ask, sql, state, mine }) => {
  await ask(); await sql(`update public.profiles set blocked = true where id = '${WHO.asha}'`); assert.equal((await state("dev")).offer, null); assert.deepEqual([(await mine()).state, (await mine()).cancelled_by], ["cancelled", "team"]);
}));
test("the part that sets the minute clock runs where pg_cron is there, and stops nothing where it fails", () => campus(async ({ db, sql, ask, later }) => {
  // pg_cron cannot be loaded here: its one function and table stand in for it, and what it would run is run by hand.
  const { readFile } = await import("node:fs/promises"), file = (await readFile(new URL("../../supabase/migrations/20261230_tuktuk_rides.sql", import.meta.url), "utf8").catch(() => readFile(new URL("../../supabase/migrations/20261232_tuktuk_rides.sql", import.meta.url), "utf8"))).replaceAll("\r\n", "\n");
  const block = /do \$\$ begin\n {2}if exists \(select 1 from pg_catalog\.pg_available_extensions[\s\S]*?\nend \$\$;/.exec(file)[0].replace(/if exists \(select 1 from pg_catalog\.pg_available_extensions[^\n]*then/, "if true then");
  await db.exec(block); assert.equal((await sql("select 1 from pg_namespace where nspname = 'cron'")).length, 0, "it could not be loaded, and the migration goes on");
  await db.exec("create schema cron; create table cron.job (jobid bigint generated always as identity, jobname text unique, schedule text, command text); create table cron.job_run_details (jobid bigint, end_time timestamptz); create function cron.schedule(a text, b text, c text) returns bigint language sql as $f$ insert into cron.job (jobname, schedule, command) values (a, b, c) on conflict (jobname) do update set command = c returning jobid $f$; insert into cron.job_run_details values (1, now() - interval '2 days'), (1, now()), (99, now() - interval '2 days')");
  await db.exec(block.replace(/execute 'create extension[^\n]*/, "")); const jobs = await sql("select jobname, schedule, command from cron.job order by jobid"); assert.deepEqual(jobs.map((j) => [j.jobname, j.schedule]), [["tuktuk-rides", "* * * * *"], ["tuktuk-rides-log", "17 3 * * *"]]);
  await ask(); await later(121); for (const j of jobs) await db.exec(j.command); assert.equal((await sql("select 1 from private.ride_drivers where lat is not null")).length, 0); assert.equal((await sql("select 1 from cron.job_run_details")).length, 2, "only its own old lines");
}));

test("two people who blocked each other never meet", () => campus(async ({ as, ask, state }) => {
  await as("asha").call("dm_block", { other: WHO.dev, yes: true }); await ask(); assert.equal((await state("dev")).offer, null); assert.ok((await state("claims")).offer);
}));

test("strangers get nothing and change nothing, whatever they call", () => campus(async ({ go, sql, until, state, as, mine }) => {
  const r = await until("arrived"), code = r.code, offer = (await sql("select id from private.ride_offers"))[0].id;
  const all = async () => JSON.stringify([await sql("select * from private.rides order by id"), await sql("select * from private.ride_offers order by id"), await sql("select * from private.ride_drivers order by person"), await sql("select * from private.ride_reports")]);
  const calls = [["cancel", { ride: r.id, reason: "x" }], ["rate", { ride: r.id, stars: 1, words: "" }], ["report", { ride: r.id, reason: "x", words: "" }], ["arrived", { ride: r.id }], ["start", { ride: r.id, code }], ["end", { ride: r.id }], ["answer", { offer, yes: true }], ["answer", { offer, yes: false }]];
  const looks = [["mine", {}], ["here", {}], ["here", { lat: 29.02, lng: 79.49 }], ["history", {}], ["driver_me", {}], ["today", {}], ["nearby", {}], ["quote", { a: TAGORE, b: LIBRARY }]];
  const before = await all();
  for (const who of EVERYBODY.filter((x) => !["asha", "dev"].includes(x))) {
    for (const [f, a] of calls) await refused(go(who, f, a), /ride:(gone|login)|permission denied/);
    for (const [f, a] of looks) { if (Object.keys(DRIVERS).includes(who) && a.lat && f === "here") continue; let v; try { v = JSON.stringify(await go(who, f, a)); } catch (e) { assert.match(e.message, /permission denied/); assert.equal(who, NOBODY); continue; } for (const s of [r.id, `"${code}"`, "Ramesh", "UK06 TA 1", WHO.dev, WHO.asha]) assert.ok(!v.includes(s), `${who} saw ${s} in ${f}`); }
  }
  assert.equal(await all(), before);
  for (const who of [NOBODY, "asha", "dev", "owner"]) for (const t of ["rides", "ride_offers", "ride_drivers", "ride_reports"]) for (const q of [`select * from private.${t}`, `delete from private.${t}`]) await refused(as(who).run(q), /permission denied/);
  for (const f of ["ride_move()", "ride_clean()", `ride_stop('${WHO.dev}')`, `ride_student_state('${WHO.asha}')`, `ride_driver_state('${WHO.dev}')`]) for (const who of [NOBODY, "bala"]) await refused(as(who).run(`select private.${f}`), /permission denied/);
  assert.equal((await mine()).state, "arrived"); assert.equal((await state("dev")).ride.state, "arrived");
}));
// ride_may_send is used in a row rule: it tells people only whether they may send papers themselves.
test("logged-out people can call none of the functions, and tables are closed", () => campus(async ({ sql }) => {
  assert.deepEqual(await sql("select p.oid::regprocedure::text f from pg_proc p where p.proname like 'ride\\_%' and (has_function_privilege('anon', p.oid, 'execute') or p.pronamespace = 'private'::regnamespace and p.proname <> 'ride_may_send' and has_function_privilege('authenticated', p.oid, 'execute'))"), []);
  assert.deepEqual(await sql("select relname from pg_class where relnamespace = 'private'::regnamespace and relkind = 'r' and relname like 'ride%' and not relrowsecurity"), []);
  assert.deepEqual(await sql("select oid::regprocedure::text f from pg_proc where proname like 'ride\\_%' and not coalesce('search_path=\"\"' = any (proconfig), false)"), []);
}));

test("the free tuk-tuks on the map are rounded and have no name", () => campus(async ({ go, ask, accept }) => {
  const l = await go("asha", "nearby"); assert.equal(l.length, 3); for (const x of l) { assert.deepEqual(Object.keys(x).sort(), ["heading", "lat", "lng"]); assert.equal(x.lat, Math.round(x.lat * 1000) / 1000); }
  await ask(); await accept(); assert.equal((await go("bala", "nearby")).length, 2); await refused(go(NOBODY, "nearby"), /permission denied/);
}));
test("a position: only on duty, only the newest, gone after two minutes of silence, off duty after fifteen", () => campus(async ({ go, sql, later, state, at, until, mine }) => {
  const pos = async () => (await sql(`select lat, duty from private.ride_drivers where person = '${WHO.dev}'`))[0];
  await go("dev", "here", { lat: 29.03, lng: 79.49 }); assert.equal((await pos()).lat, 29.03);
  await go("dev", "here", { lat: 28.6, lng: 77.2 }); assert.equal((await pos()).lat, null, "outside the campus nothing is kept"); await go("dev", "here", at("dev"));
  const r = await until("accepted"); await later(121); assert.equal((await mine()).driver.lat, null); assert.equal((await pos()).lat, null); await later(900); await mine(); assert.equal((await pos()).duty, true, "not during a ride"); await go("dev", "here", at("dev")); assert.ok((await mine()).driver.lat);
  await no(go("dev", "duty", { yes: false, device: "" }), "on_duty"); await go("asha", "cancel", { ride: r.id, reason: "" });
  await go("dev", "duty", { yes: false, device: "" }); assert.deepEqual(await pos(), { lat: null, duty: false }); await go("dev", "here", at("dev")); assert.equal((await pos()).lat, null, "off duty nothing is kept");
  await go("dev", "duty", { yes: true, device: "one" }); assert.equal((await state("dev")).phone, "one"); await go("dev", "duty", { yes: true, device: "two" }); assert.equal((await state("dev")).phone, "two"); await later(901); assert.deepEqual([(await state("dev")).duty, (await state("dev")).phone], [false, null]);
}));
test("opening the app clears too, and never fails because of it", () => campus(async ({ as, sql, later, db }) => {
  const open = () => as("chitra").run(`update public.profiles set last_seen = now() where id = '${WHO.chitra}'`); await later(121); await open(); assert.equal((await sql("select 1 from private.ride_drivers where lat is not null")).length, 0);
  await db.exec("create or replace function private.ride_old() returns boolean language plpgsql as $$ begin raise exception 'broken'; end $$"); assert.equal((await open()).count, 1);
}));
test("points go after 24 hours, a ride after 90 days unless a report is open", () => campus(async ({ go, sql, until, later, mine }) => {
  const r = await until("done"); await go("asha", "report", { ride: r.id, reason: "Unsafe driving", words: "Too fast" });
  await later(86399); await mine(); assert.ok((await go("asha", "history")).list[0].from.lat); await later(2); await mine(); const h = (await go("asha", "history")).list[0]; assert.deepEqual(h.from, { name: "Tagore Bhawan", lat: null, lng: null }); assert.equal(h.to.lat, null);
  await later(90 * 86400); await mine(); assert.equal((await sql("select 1 from private.rides")).length, 1); const [x] = await go("owner", "reports"); assert.deepEqual([x.by, x.why, x.note, x.from, x.to, x.driver, x.rider.name], ["student", "Unsafe driving", "Too fast", "Tagore Bhawan", "Library", { id: WHO.dev, name: "Ramesh Example", tag: "UK06 TA 1" }, "Asha Example"]);
  await go("owner", "report_close", { report: x.id, words: "Spoke with him" }); assert.deepEqual(await go("owner", "reports"), []); await mine(); assert.equal((await sql("select 1 from private.rides")).length, 0);
}));
test("stars show from three on, and a report twice is one report", () => campus(async ({ go, until, state, mine, sql, later }) => {
  for (const n of [1, 2, 3]) { const r = await until("done"); await no(go("asha", "rate", { ride: r.id, stars: 6, words: "" }), "failed"); await go("asha", "rate", { ride: r.id, stars: 3 + (n === 1), words: "" }); await go("asha", "report", { ride: r.id, reason: "a", words: "" }); await go("asha", "report", { ride: r.id, reason: "b", words: "" }); assert.equal((await mine()).driver.rating, n < 3 ? null : 3.3); }
  assert.equal((await sql("select 1 from private.ride_reports")).length, 3); assert.equal((await go("dev", "driver_me")).rating, 3.3); const r = await mine(); await later(8 * 86400); await no(go("asha", "rate", { ride: r.id, stars: 1, words: "" }), "gone"); assert.ok(await state("dev"));
}));

for (const s of ["searching", "accepted", "arrived", "riding", "done"]) {
  test(`the student deletes the account while a ride is ${s}`, () => campus(async ({ as, sql, until, state, ask }) => {
    await until(s); await as("asha").call("delete_me"); assert.equal((await sql("select 1 from private.rides")).length, 0); const d = await state("dev"); assert.deepEqual([d.ride, d.offer, d.duty], [null, null, true]); await ask("bala"); assert.ok((await state("dev")).offer);
  }));
  test(`the driver deletes the account while a ride is ${s}`, () => campus(async ({ as, sql, until, mine, state }) => {
    await until(s); await as("dev").call("delete_me"); assert.equal((await sql(`select 1 from private.ride_drivers where person = '${WHO.dev}'`)).length, 0); const r = await mine(); assert.equal(r.driver, null);
    assert.equal(r.state, { searching: "searching", accepted: "cancelled", arrived: "cancelled" }[s] ?? "done"); if (s === "searching") assert.ok((await state("claims")).offer);
  }));
}
test("an account that is deleted by hand, without the app, leaves no open ride either", () => campus(async ({ sql, until, mine }) => { await until("arrived"); await sql(`delete from auth.users where id = '${WHO.dev}'`); assert.equal((await mine()).state, "cancelled"); }));

test("phone alerts: the driver for an offer, the student for accepted and arrived, the other one for a cancelled ride", () => campus(async ({ go, as, sql, ask, accept, state, pushes, later, mine }) => {
  await as("dev").call("push_on", { e: "https://fcm.googleapis.com/phone-of-dev", k: "k".repeat(87), a: "a".repeat(22) });   // Asha has one already (people.mjs)
  const job = async (p) => (await as("server").call("push_job", { what: p.what, row_id: p.id, page: p.page }))[0].push_job, last = async () => (await pushes()).at(-1);
  const r = await ask(), offer = await last(); let j = await job(offer); assert.deepEqual([j.title, j.url, j.urgent, j.to.length, j.to[0].e], ["New ride: Tagore Bhawan", "#drive", true, 1, "https://fcm.googleapis.com/phone-of-dev"]); assert.ok(j.ttl > 15 && j.ttl <= 20);
  await accept(); assert.equal(await job(offer), null, "an offer that is over is not sent any more"); const yes = await last(); j = await job(yes); assert.deepEqual([j.title, j.body, j.url, j.to.length], ["Your tuk-tuk is coming", "Ramesh, UK06 TA 1. Pickup: Tagore Bhawan", "#ride", 1]);
  await go("dev", "arrived", { ride: r.id }); j = await job(await last()); assert.equal(j.title, "Your tuk-tuk is here"); assert.ok(!JSON.stringify(j).includes((await mine()).code)); assert.equal(await job(yes), null);
  await go("asha", "cancel", { ride: r.id, reason: "" }); j = await job(await last()); assert.deepEqual([j.title, j.url], ["The ride was cancelled", "#drive"]);
  await ask(); await accept(); await go("dev", "cancel", { ride: (await state("dev")).ride.id, reason: "" }); assert.equal((await job(await last())).title, "Your ride was cancelled");
  assert.equal((await pushes()).length, 7); assert.equal((await as("server").call("push_job", { what: "notice", row_id: (await sql("select id from public.notices"))[0].id, page: 0 }))[0].push_job.title, "Holiday", "the other alerts still work");
  await refused(as("dev").call("push_job", { what: "ride", row_id: "x", page: 0 }), /permission denied/); await later(1);
}));

test("the app's own file (campus/tuktuk/rides.js) and this database fit together", () => campus(async ({ as }) => {
  const { readFile } = await import("node:fs/promises"), vm = await import("node:vm"), box = { console, URL, AbortController, setTimeout, clearTimeout }; box.window = box;
  vm.runInContext(await readFile(new URL("../../campus/tuktuk/rides.js", import.meta.url), "utf8"), vm.createContext(box));
  let line = Promise.resolve();   // one connection
  const app = (who) => box.TukTuk.createRides({ settings: { url: "https://x.supabase.co", key: "k" }, on() {}, page: { visibilityState: "visible" }, store: { getItem: () => JSON.stringify({ access: "a", refresh: "r", uid: WHO[who], until: Date.now() + 9e6 }) },
    fetch: (url, o) => { const a = JSON.parse(o.body), f = url.split("/").pop(); return (line = line.catch(() => {}).then(async () => { try { const v = Object.values((await as(who).call(f, Object.fromEntries(Object.entries(a).map(([k, x]) => [k, x && typeof x === "object" ? JSON.stringify(x) : x]))))[0] ?? {})[0], t = v == null || v === "" ? "" : JSON.stringify(v); return { status: 200, ok: true, text: async () => t }; } catch (e) { return { status: e.code === "42501" ? 403 : 400, ok: false, text: async () => JSON.stringify({ code: e.code, message: e.message }) }; } })); } });
  const asha = app("asha"), dev = app("dev"), owner = app("owner"), from = TAGORE, to = LIBRARY, plain = (x) => JSON.parse(JSON.stringify(x ?? null));
  assert.equal((await asha.quote({ from, to, people: 1 })).drivers, 3); assert.equal((await asha.nearby()).length, 3); let last, seen; const stop = asha.watch((r) => { last = r; }), off = dev.watchDriver((s) => { seen = s; });
  const r = await asha.ask({ from, to, people: 3 }); assert.equal(r.state, "searching"); await dev.here({ lat: 29.021, lng: 79.4935, heading: 5, speed: 1 }); await dev.here({ lat: 29.021, lng: 79.4935, heading: 5, speed: 1 });
  const s = await dev.duty(true, "p"); assert.equal(s.offer.people, 3); assert.equal((await dev.answer(s.offer.id, true)).ride.state, "accepted"); assert.equal((await dev.arrived(r.id)).state, "arrived");
  const { code } = await asha.mine(); assert.equal(last.code, code); const e = await dev.start(r.id, code === "0000" ? "1111" : "0000").catch((x) => x); assert.deepEqual([e.code, e.left], ["wrong_code", 4]);
  assert.equal((await dev.start(r.id, code)).state, "riding"); assert.equal((await asha.cancel(r.id, "x").catch((x) => x)).code, "riding"); assert.equal((await dev.end(r.id)).state, "done"); assert.equal(seen.ride.state, "done");
  await asha.rate(r.id, 5, "good"); await asha.report(r.id, "other", ""); await dev.rate(r.id, 5); assert.equal((await asha.mine()).my_stars, 5); assert.equal((await dev.today()).rides[0].id, r.id); assert.equal((await asha.history())[0].id, r.id);
  const [x] = await owner.reports(); await owner.closeReport(x.id, "ok"); assert.equal((await owner.reports()).length, 0); assert.equal((await owner.drivers()).length, 3); assert.equal(await asha.open(), true); await owner.setTester(WHO.asha, true); assert.equal((await owner.testers())[0].id, WHO.asha); assert.equal(await owner.setOpen(false), false); assert.equal(await asha.allowed(), true); assert.equal((await dev.duty(true, "p").catch((y) => y)).say, "Booking is not open yet."); assert.equal((await asha.setOpen(true).catch((y) => y)).code, "not_allowed"); await owner.decide(WHO.dev, "stopped", "why"); assert.deepEqual(plain(await dev.me()), { state: "stopped", name: "Ramesh Example", tag: "UK06 TA 1", note: "why", rating: null });
  assert.equal((await asha.drivers().catch((y) => y)).code, "not_allowed"); assert.equal(await asha.adult(), true); assert.equal((await asha.apply({ name: "Asha", tag: "UK06", papers: { licence: "a", registration: "b", insurance: "c" } }).catch((y) => y)).code, "not_driver"); assert.equal((await dev.duty(true, "").catch((y) => y)).code, "blocked"); stop(); off();
}));
