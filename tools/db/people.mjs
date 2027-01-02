// The made-up people of these tests and what each of them owns, and the way a test acts as one of them.
import assert from "node:assert/strict";
import { build } from "./database.mjs";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const WHO = {
  asha: id(1),      // student A, can be found by others; lives in a women's hostel, waiting for her ID to be checked
  bala: id(2),      // student B, a private account; writes with Asha, lives in a men's hostel
  chitra: id(3),    // a student of another college who has nothing to do with the two
  meera: id(4),     // a student in Asha's closed group
  dev: id(5),       // a student whose ID still waits for a men's hostel
  kavita: id(6),    // looks after Asha's hostel
  blocked: id(7),   // was blocked by the team
  newcomer: id(8),  // has an account and has not filled in anything
  claims: id(9),    // says they are a teacher; nobody confirmed it
  teacher: id(10),  // a confirmed teacher of Asha's college
  posts: id(11), people: id(12), news: id(13), ids: id(14),   // four on the team, with one power each
  owner: id(15),
};
export const TEAM = ["posts", "people", "news", "ids", "owner"];
export const NOBODY = "nobody";                                // logged out
export const EVERYBODY = [NOBODY, ...Object.keys(WHO)];
export const mail = (who) => `${who}.private@example.com`, phone = (who) => `9199000${WHO[who].slice(-5)}`;

// Words that must not travel. The tests look for them in everything that a person can get out of the database.
export const SECRET = {
  direct: "two people only 7c1e", offer: "about the lamp only 5d2f", closed: "closed group only 9a3b", klass: "first year only 4e6d", hidden: "hidden group line 8b0c",
  feedback: "said to the team 3f7a", report: "what he did 6c9d", offerReport: "why this offer 2e8b", survey: "my own answer 1d5c", mail: "asked the team 0b4e", talk: "held for a look 7e2a",
  paper: "a hidden paper, reported by three 5a9c", bid: "my best price 4c8f", ashaNum: "5170431", devNum: "5170452", balaNum: "5170463", push: "phone-of-asha-6d1b", card: "cardofasha6e2d",
  // Only in the story of rides (`drive` below): papers of two drivers, where Asha waits and where her driver is, and what was said about a ride.
  devPaper: "licenceofdev3b7e", claimsPaper: "licenceofclaims8c2a", pickup: "29.0264713", position: "29.0213379", rideReport: "he drove too fast 5e1d", rideWords: "words with the stars 2a6f",
};
export const COLLEGE = "College of Basic Sciences", OTHER = "College of Technology";

export async function person(db, who, meta = { provider: "email", providers: ["email"] }) {
  await db.query("insert into auth.users (id, email, phone, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values ($1, $2, $3, now(), $4, $5)", [WHO[who], mail(who), phone(who), meta, { full_name: `${who} Example` }]);
}

// Runs one query the way the web API does: as the role of the person, with their signed token. After an error the test can go on.
export function acting(db) {
  return (who) => {
    const sub = WHO[who], role = who === "server" ? "service_role" : sub ? "authenticated" : "anon";
    assert.ok(sub || who === NOBODY || who === "server", `there is no ${who}`);
    const open = `savepoint one; select set_config('role', '${role}', true), set_config('request.jwt.claims', '${JSON.stringify(sub ? { sub, role, email: mail(who) } : { role })}', true)`;
    const run = async (sql, params = []) => {
      try {
        await db.exec(open);
        const r = await db.query(sql, params);
        await db.exec("select set_config('role', 'none', true), set_config('request.jwt.claims', '', true); release savepoint one");
        return { rows: r.rows, count: r.affectedRows ?? 0 };
      } catch (e) { await db.exec("rollback to savepoint one; release savepoint one"); throw e; }
    };
    return {
      who, run,
      rows: async (sql, params) => (await run(sql, params)).rows,
      one: async (sql, params) => Object.values((await run(sql, params)).rows[0] ?? {})[0],
      // call("dm_send", { other, words }) is POST /rest/v1/rpc/dm_send. Gives back all rows.
      call: async (fn, args = {}) => (await run(`select * from public.${fn}(${Object.keys(args).map((k, i) => `${k} => $${i + 1}`).join(", ")})`, Object.values(args))).rows,
    };
  };
}

async function fill(db) {
  const as = acting(db), at = {}, val = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
  for (const who of Object.keys(WHO)) await person(db, who);
  // Everybody registers through the app's own way: a change of their own row.
  const join = (who, v) => { const k = Object.keys(v); return as(who).run(`update public.profiles set ready = true, listed = true, ${k.map((x, i) => `${x} = $${i + 1}`).join(", ")} where id = '${WHO[who]}'`, Object.values(v)); };
  const student = { role: "student", college: COLLEGE, degree: "BSc", department: "Physics", year: "1st year", seen_as: "public" };
  await join("asha", { ...student, name: "Asha Example" });
  await join("bala", { ...student, name: "Bala Example", department: "Chemistry", year: "2nd year", seen_as: "private" });
  await join("chitra", { ...student, name: "Chitra Example", college: OTHER, degree: "BTech", department: "Civil Engineering", year: "3rd year" });
  await join("meera", { ...student, name: "Meera Example", department: "Botany" });
  await join("dev", { ...student, name: "Dev Example", department: "Zoology" });
  await join("kavita", { ...student, name: "Kavita Example", department: "Maths" });
  await join("blocked", { ...student, name: "Blocked Example" });
  await join("claims", { name: "Claims Example", role: "teacher", college: COLLEGE, department: "Physics", year: "Teacher" });
  await join("teacher", { name: "Teacher Example", role: "teacher", college: COLLEGE, department: "Physics", year: "Teacher" });
  for (const who of TEAM) await join(who, { ...student, name: `${who} Helper`, department: `Office ${who}`, college: "College of Agriculture" });
  // Set by hand, as docs/database.md says: the first person who runs the app. The owner does the rest.
  await db.query("update public.profiles set admin = true where id = $1", [WHO.owner]);
  await db.query("insert into public.team (person, owner, told) values ($1, true, true)", [WHO.owner]);
  for (const [who, power] of [["posts", "posts"], ["people", "people"], ["news", "news"], ["ids", "ids_m"]]) await as("owner").call("team_set", { who: WHO[who], new_title: "Helper", new_powers: [power] });
  await as("people").call("confirm_person", { who: WHO.teacher });

  // Hostels: Kavita first, because the owner has met her; then Asha waits for Kavita, and Dev for the team.
  const hostel = (key) => val("select id from public.spaces where key = $1", [`hostel:${key}`]);
  at.women = await hostel("sarojini"); at.men = await hostel("nehru"); at.otherWomen = await hostel("kasturba"); at.otherMen = await hostel("pant");
  const claim = (who, num, sex, h) => as(who).call("id_claim", { num, joined: 2025, sex, lateral_entry: false, hostel: h, seen: false });
  await claim("kavita", "5170474", "f", at.women); await as("owner").call("keeper_set", { s: at.women, who: WHO.kavita, yes: true });
  await claim("asha", SECRET.ashaNum, "f", at.women); await claim("dev", SECRET.devNum, "m", at.men);
  await claim("bala", SECRET.balaNum, "m", at.men); await as("ids").call("id_decide", { who: WHO.bala, yes: true, reason: "" });

  // Between two people, about an offer, and in groups.
  at.direct = (await as("bala").call("dm_send", { other: WHO.asha, words: SECRET.direct }))[0].dm_send;
  await as("asha").call("chat_send", { k: `p.${WHO.bala}`, words: `${SECRET.direct}, and an answer` });
  at.offer = await as("asha").one("insert into public.offers (kind, title, note, price) values ('product', 'A study lamp', 'Works well', 150) returning id");
  await as("bala").run("insert into public.messages (offer, buyer, body) values ($1, $2, $3)", [at.offer, WHO.bala, SECRET.offer]);
  at.message = await val("select id from public.messages where body = $1", [SECRET.offer]);
  at.closed = (await as("asha").call("start_group", { title: "Four friends", why: "friends", about_it: "Closed", closed: true }))[0].start_group;
  await as("meera").call("join_group", { s: at.closed }); await as("asha").call("group_let", { s: at.closed, who: WHO.meera, yes: true });
  await as("dev").call("join_group", { s: at.closed });       // asks, and is not let in
  const post = (who, space, words) => as(who).run("insert into public.posts (space, body) values ($1, $2)", [space, words]).then(() => val("select id from public.posts where body = $1", [words]));
  at.klass = await val("select s.id from public.spaces s join public.space_members m on m.space = s.id where s.kind = 'class' and m.person = $1", [WHO.asha]);
  at.campus = await val("select id from public.spaces where kind = 'campus'");
  at.post = await post("asha", at.closed, SECRET.closed); at.classPost = await post("asha", at.klass, SECRET.klass);
  at.hiddenPost = await post("asha", at.closed, SECRET.hidden); await db.query("update public.posts set hidden = true where id = $1", [at.hiddenPost]);

  // Market: Bala wants something, Asha and Chitra send a price; a shop with one order.
  at.want = await as("bala").one("insert into public.offers (kind, title, price) values ('want', 'A poster drawn', 500) returning id");
  await as("asha").call("make_bid", { w: at.want, amount: 321, in_days: 4, words: SECRET.bid });
  await as("chitra").call("make_bid", { w: at.want, amount: 400, in_days: 9, words: "" });
  at.shop = (await as("posts").call("shop_save", { shop: null, v: { name: "Test Canteen", kind: "food", phone: "9999900000", agreed: true, live: true, menu: [{ g: "Tea", n: "Tea", p: 10 }] } }))[0].shop_save;
  at.order = id(900); await as("asha").call("shop_tap", { n: at.order, shop: at.shop, how: "order", items: JSON.stringify([{ n: "Tea", q: 3 }]) });

  // Said to the team, or about somebody.
  await as("asha").run("insert into public.feedback (mood, body) values (4, $1)", [SECRET.feedback]);
  await as("asha").call("person_report", { other: WHO.claims, reason: "fake", words: SECRET.report, block: false });
  at.report = await val("select id from public.person_reports");
  await as("asha").run("insert into public.reports (offer, reason) values ($1, $2)", [at.want, SECRET.offerReport]);
  await as("asha").call("team_say", { who: null, words: SECRET.mail, once: null });
  at.survey = await as("news").one("insert into public.surveys (title, questions) values ('A short one', '[{\"q\": \"How is it?\"}]') returning id");
  await as("asha").run("insert into public.survey_answers (survey, answers) values ($1, $2)", [at.survey, JSON.stringify([SECRET.survey])]);
  at.talk = (await as("asha").call("talk_say", { words: `${SECRET.talk} tobacco`, pics: [], url: "", place: "", year: null, reply_to: null }))[0].talk_say;   // a word on the list holds it back
  at.said = (await as("bala").call("talk_say", { words: "The library is open late", pics: [], url: "", place: "", year: null, reply_to: null }))[0].talk_say;
  await as("asha").call("guide_check", { c: "PHY101", who_as: "student", yes: true });
  await as("asha").call("push_on", { e: `https://fcm.googleapis.com/${SECRET.push}`, k: "k".repeat(87), a: "a".repeat(22) });
  await as("news").run("insert into public.notices (title, body) values ('Holiday', 'The library is closed')");

  // One file for each of two people in every box. Cards and photos in talks are no longer taken in, but older ones may be there.
  at.file = {};
  for (const [box, end] of [["cards", "jpg"], ["offers", "jpg"], ["study", "pdf"], ["talk", "jpg"], ["chat", "jpg"], ["driver_papers", "jpg"]]) for (const who of ["asha", "bala"]) {
    const name = `${WHO[who]}/${box === "cards" && who === "asha" ? SECRET.card : `${box}of${who}0001`}.${end}`; (at.file[box] ??= {})[who] = name;
    await db.query("insert into storage.objects (bucket_id, name, owner, owner_id) values ($1, $2, $3::uuid, $3::uuid::text)", [box, name, WHO[who]]);
  }
  await db.query("update public.student_ids set card = $1 where person = $2", [at.file.cards.asha, WHO.asha]);
  const paper = (who, body, files) => as(who).one("insert into public.study_papers (code, kind, body, files) values ('PHY101', 'outline', $1, $2) returning id", [body, files]);
  at.paper = await paper("asha", "Unit one: motion. Unit two: heat.", [at.file.study.asha]);
  at.hiddenPaper = await paper("bala", SECRET.paper, [at.file.study.bala]); await db.query("update public.study_papers set hidden = true where id = $1", [at.hiddenPaper]);

  await db.query("update public.profiles set blocked = true where id = $1", [WHO.blocked]);
  return at;
}

// Rides, for a test that wants them (they are not there otherwise): Dev drives Asha, and drove Meera before; the teacher is free and is asked
// for Bala; Claims sent papers and waits. All times lie in the future, so that nothing runs out while a test is slow.
export async function drive({ as, sql, at }) {
  const go = async (who, f, a = {}) => Object.values((await as(who).call(`ride_${f}`, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v && typeof v === "object" ? JSON.stringify(v) : v]))))[0])[0], place = (lat) => ({ lat: +lat, lng: 79.4885, name: "Library" });
  await go("owner", "set_open", { yes: true }); const papers = {};
  for (const who of ["asha", "bala", "meera", "dev", "claims", "teacher"]) await as(who).call("agree", { version: "2026-12-29", adult: true });
  for (const [who, first] of [["dev", SECRET.devPaper], ["claims", SECRET.claimsPaper], ["teacher", "licenceofteacher"]]) {
    await as(who).run(`update public.profiles set year = 'Driver' where id = '${WHO[who]}'`); papers[who] = [first, `registrationof${who}`, `insuranceof${who}`].map((n) => `${WHO[who]}/${n}.jpg`);
    for (const n of papers[who]) await as(who).run("insert into storage.objects (bucket_id, name, owner) values ('driver_papers', $1, $2)", [n, WHO[who]]);
    await go(who, "apply", { called: `${who} Driver`, number: `UK06 ${who.toUpperCase()}`.slice(0, 14), licence: papers[who][0], registration: papers[who][1], insurance: papers[who][2] });
    if (who === "claims") continue; await go("owner", "decide", { who: WHO[who], what: "ok", words: "" });
  }
  const trip = async (rider, driver, from, end) => {
    const { ride } = await go(rider, "ask", { a: place(from), b: place(29.0205), heads: 1 }), { offer } = await go(driver, "here"); await go(driver, "answer", { offer: offer.id, yes: true }); await go(driver, "arrived", { ride: ride.id }); const { code } = (await go(rider, "mine")).ride;
    if (end) { await go(driver, "start", { ride: ride.id, code }); await go(driver, "end", { ride: ride.id }); } return { id: ride.id, code };
  };
  await go("dev", "duty", { yes: true, device: "one" }); await go("dev", "here", { lat: +SECRET.position, lng: 79.49, heading: 1, speed: 1 });
  const old = await trip("meera", "dev", 29.03, true); await go("meera", "rate", { ride: old.id, stars: 2, words: SECRET.rideWords }); await go("meera", "report", { ride: old.id, reason: "Unsafe driving", words: SECRET.rideReport });
  const now = await trip("asha", "dev", SECRET.pickup, false);
  await go("teacher", "duty", { yes: true, device: "two" }); await go("teacher", "here", { lat: 29.0215, lng: 79.49, heading: 1, speed: 1 }); await go("bala", "ask", { a: place(29.025), b: place(29.0205), heads: 1 });
  await sql("update private.ride_offers set until = until + interval '1 day' where state = 'open'"); await sql("update private.ride_drivers set at = at + interval '1 day'"); await sql("update private.rides set asked_at = asked_at + interval '1 day', accepted_at = accepted_at + interval '1 day', arrived_at = arrived_at + interval '1 day', started_at = started_at + interval '1 day', ended_at = ended_at + interval '1 day'");
  return { papers, ride: now.id, code: now.code, oldRide: old.id, asked: (await sql("select id from private.ride_offers where state = 'open'"))[0].id, rideReport: (await sql("select id from private.ride_reports"))[0].id };
}

// Built once for all test files (they run in one process), then never changed: each test undoes what it did.
let ready;
const start = async () => { const db = await build(); await db.exec("begin"); const at = await fill(db); await db.exec("commit"); return { db, at, as: acting(db), who: WHO }; };
export async function world(fn) {
  const w = await (ready ??= start());
  await w.db.exec("begin");
  try { return await fn({ ...w, sql: async (q, p) => (await w.db.query(q, p)).rows }); } finally { await w.db.exec("rollback"); }
}

// Three ways to be told no: the rules refuse, the function refuses with its own words, or there is simply nothing there.
export async function refused(attempt, words = /./, code = /^(42501|P0001)$/) {
  let r; try { r = await attempt; } catch (e) { assert.match(e.code ?? "", code, `refused, but for another reason: ${e.message}`); assert.match(e.message, words); return; }
  assert.fail(`this should have been refused, and gave ${JSON.stringify(r)}`);
}
export async function nothing(attempt) {
  const r = await attempt, rows = Array.isArray(r) ? r : r.rows, all = rows.flatMap((x) => Object.values(x)).filter((v) => v !== null);
  assert.deepEqual(all, [], "this should have given nothing"); if (!Array.isArray(r)) assert.equal(r.count, 0, "this should have changed nothing");
}
