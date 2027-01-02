// Offers, prices sent for a wish, orders at shops, reports, feedback, surveys, discussions and study papers; and what each power opens.
import test from "node:test";
import assert from "node:assert/strict";
import { world, refused, nothing, EVERYBODY, NOBODY, TEAM, WHO, SECRET } from "./people.mjs";

const others = (...inside) => EVERYBODY.filter((p) => !inside.includes(p)), people = (...inside) => others(NOBODY, ...inside);

test("an offer is changed and deleted by its owner only", () => world(async ({ as, at, sql }) => {
  for (const p of people("asha")) { assert.equal((await as(p).rows("select title from public.offers where id = $1", [at.offer])).length, 1); await nothing(as(p).run("update public.offers set title = 'Not hers', price = 1 where id = $1", [at.offer])); await nothing(as(p).run("delete from public.offers where id = $1", [at.offer])); }
  for (const q of ["select * from public.offers", "delete from public.offers"]) await refused(as(NOBODY).run(q));
  for (const p of EVERYBODY) for (const set of ["owner = auth.uid()", "by_name = 'x'", "hidden = false", "held = false", "bids = 9"]) await refused(as(p).run(`update public.offers set ${set}`), /permission denied/);
  await refused(as("chitra").run("insert into public.offers (kind, title, owner) values ('skill', 'Forged', $1)", [WHO.asha]), /permission denied/);
  await refused(as("chitra").run("insert into public.offers (kind, title, photo) values ('skill', 'Lessons', $1)", [`${WHO.asha}/lamp.jpg`]), /not your photo/);
  assert.equal((await as("asha").run("update public.offers set price = 120 where id = $1", [at.offer])).count, 1); assert.deepEqual(await sql("select title, price::int p from public.offers where id = $1", [at.offer]), [{ title: "A study lamp", p: 120 }]);
}));

test("a hidden offer is seen by its owner only, and the owner cannot bring it back", () => world(async ({ as, at, sql }) => {
  for (const p of ["bala", "chitra", "meera"]) await as(p).run("insert into public.reports (offer, reason) values ($1, 'x')", [at.offer]);
  for (const p of people("asha")) await nothing(as(p).rows("select * from public.offers where id = $1", [at.offer]));
  await as("asha").run("update public.offers set title = 'A fine study lamp', open = true where id = $1", [at.offer]); assert.deepEqual(await sql("select hidden from public.offers where id = $1", [at.offer]), [{ hidden: true }]);
}));

test("a price sent for a wish is seen by the two of them", () => world(async ({ as, at }) => {
  assert.deepEqual((await as("asha").rows("select bidder from public.bids")).map((b) => b.bidder), [WHO.asha]); assert.equal((await as("bala").rows("select * from public.bids")).length, 2); assert.deepEqual((await as("chitra").rows("select bidder from public.bids")).map((b) => b.bidder), [WHO.chitra]);
  for (const p of people("asha", "bala", "chitra")) await nothing(as(p).rows("select * from public.bids")); await refused(as(NOBODY).rows("select * from public.bids"));
  for (const p of EVERYBODY) for (const q of ["update public.bids set picked = true", "insert into public.bids (want, bidder, price, days) select want, bidder, 1, 1 from public.bids"]) await refused(as(p).run(q), /permission denied/);
  for (const p of people("asha")) await nothing(as(p).run("delete from public.bids where bidder = $1", [WHO.asha])); for (const p of others("bala")) await refused(as(p).call("pick_bid", { w: at.want, who: WHO.asha }));
  await as("bala").call("pick_bid", { w: at.want, who: WHO.asha }); await nothing(as("asha").run("delete from public.bids"));
}));

test("orders at a shop: the student changes their own; the team sees numbers, never who", () => world(async ({ as, at, sql }) => {
  for (const p of EVERYBODY) for (const q of ["select * from public.shop_taps", "update public.shop_taps set spent = 9", "delete from public.shop_taps", "select * from public.shops", "update public.shops set name = 'Mine'"]) await refused(as(p).run(q), /permission denied/);
  for (const p of people("asha")) { await as(p).call("shop_bought", { shop: at.shop, amount: 49000 }); await as(p).call("shop_tap", { n: at.order, shop: at.shop, how: "order", items: JSON.stringify([{ n: "Tea", q: 99 }]) }).catch((e) => assert.equal(e.code, "42501")); }
  assert.deepEqual(await sql("select person, total::int, answered, spent from public.shop_taps where id = $1", [at.order]), [{ person: WHO.asha, total: 30, answered: false, spent: null }]);
  for (const p of people(...TEAM)) for (const [f, a] of [["shop_numbers", { days: 30 }], ["shop_days", { shop: null, days: 30 }], ["shop_wanted", { shop: null, days: 30 }]]) await nothing(as(p).call(f, a));
  const seen = JSON.stringify([await as("owner").call("shop_numbers", { days: 30 }), await as("owner").call("shop_wanted", { shop: null, days: 30 })]); assert.match(seen, /Tea/); assert.ok(!seen.includes(WHO.asha) && !seen.includes("Asha"));
  await as("asha").call("shop_bought", { shop: at.shop, amount: 30 }); assert.deepEqual(await sql("select spent::int s from public.shop_taps where id = $1", [at.order]), [{ s: 30 }]);
}));

test("a shop is written by the team; without an account its number stays away", () => world(async ({ as, at }) => {
  for (const p of others("posts", "owner")) { await refused(as(p).call("shop_save", { shop: at.shop, v: { name: "Mine", kind: "food" } })); await refused(as(p).call("shop_drop", { shop: at.shop })); }
  for (const p of [NOBODY, "newcomer", "blocked"]) assert.deepEqual((await as(p).call("shops_list")).map((s) => s.phone), [""]); assert.deepEqual((await as("asha").call("shops_list")).map((s) => s.phone), ["9999900000"]);
  await as("posts").call("shop_save", { shop: null, v: { name: "Not agreed yet", kind: "food" } }); for (const p of others("posts", "owner")) assert.equal((await as(p).call("shops_list")).length, 1);
}));

test("reports are read by the person on the team who answers them, and never by the one they are about", () => world(async ({ as, at, sql }) => {
  for (const p of EVERYBODY) for (const t of ["person_reports", "reports", "post_reports", "talk_reports", "study_reports"]) for (const q of [`select * from public.${t}`, `delete from public.${t}`]) await refused(as(p).run(q), /permission denied/);
  for (const p of people("posts", "owner")) await nothing(as(p).call("reports_list")); for (const p of others("posts", "owner")) await refused(as(p).call("report_close", { report: at.report, block: true }));
  assert.equal((await as("posts").call("reports_list"))[0].body, SECRET.report);
  // About somebody on the team: the owner alone. About the owner: nobody on the team.
  await as("asha").call("person_report", { other: WHO.posts, reason: "other", words: "about a helper", block: false }); await as("asha").call("person_report", { other: WHO.owner, reason: "other", words: "about the owner", block: false });
  assert.deepEqual((await as("posts").call("reports_list")).map((r) => r.who), [WHO.claims]); assert.deepEqual((await as("owner").call("reports_list")).map((r) => r.who).sort(), [WHO.claims, WHO.posts].sort());
  await as("posts").call("report_close", { report: at.report, block: true }); assert.deepEqual(await sql("select blocked from public.profiles where id = $1", [WHO.claims]), [{ blocked: true }]);
}));

test("feedback and answers to a survey go in, and come out for the team only", () => world(async ({ as, at }) => {
  for (const p of EVERYBODY) for (const t of ["feedback", "survey_answers"]) for (const q of [`select * from public.${t}`, `update public.${t} set person = null`, `delete from public.${t}`]) await refused(as(p).run(q), /permission denied/);
  for (const p of EVERYBODY) { await refused(as(p).run("insert into public.feedback (person, mood) values ($1, 1)", [WHO.asha]), /permission denied/); await refused(as(p).run("insert into public.survey_answers (survey, person, answers) values ($1, $2, '[]')", [at.survey, WHO.bala]), /permission denied/); }
  for (const p of others(...TEAM)) { await refused(as(p).call("dashboard")); await refused(as(p).call("usage_numbers")); }
  assert.ok(JSON.stringify(await as("posts").call("dashboard")).includes(SECRET.feedback));
  for (const p of others("news", "owner")) { await refused(as(p).call("survey_results", { s: at.survey })); await refused(as(p).call("audience_size", { a: {} })); await refused(as(p).run("insert into public.surveys (title, questions) values ('Mine', '[1]')")); if (p !== NOBODY) { await nothing(as(p).rows("select * from public.surveys")); await nothing(as(p).run("update public.surveys set open = false")); await nothing(as(p).run("delete from public.surveys")); } }
  assert.ok(JSON.stringify(await as("news").call("survey_results", { s: at.survey })).includes(SECRET.survey));
  await as("bala").run("insert into public.survey_answers (survey, answers) values ($1, '[\"fine\"]')", [at.survey]); await refused(as("newcomer").run("insert into public.survey_answers (survey, answers) values ($1, '[]')", [at.survey]));
}));

test("each power opens its own work and no other", () => world(async ({ as, at }) => {
  for (const p of others("posts", "owner")) {
    if (p !== NOBODY) { await nothing(as(p).call("held_list")); await nothing(as(p).call("held_words")); assert.ok(!JSON.stringify(await as(p).call("talk_list", { tab: "waiting" })).includes(SECRET.talk)); }
    await refused(as(p).call("talk_ok", { post: at.talk })); await refused(as(p).call("held_word", { w: "tea", on_list: true })); if (p !== "bala") await refused(as(p).call("talk_drop", { post: at.said }));
    for (const what of ["keep", "remove", "block"]) await refused(as(p).call("held_decide", { kind: "offer", id: at.offer, what }));
  }
  for (const p of others("news", "owner")) { await refused(as(p).run("insert into public.notices (title) values ('Forged')")); if (p !== NOBODY) await nothing(as(p).run("delete from public.notices")); }
  for (const p of others(...TEAM)) if (p !== NOBODY) for (const f of ["team_list", "team_history", "team_inbox", "id_counts", "keepers"]) await nothing(as(p).call(f));
  assert.ok((await as("posts").call("talk_list", { tab: "waiting" })).some((t) => t.id === at.talk)); await as("posts").call("talk_ok", { post: at.talk });
  assert.equal((await as("news").run("delete from public.notices")).count, 1); await as("posts").call("held_decide", { kind: "offer", id: at.offer, what: "block" });
}));

test("discussions go through the functions; a held post waits unseen", () => world(async ({ as, at, sql }) => {
  for (const p of EVERYBODY) for (const t of ["talk", "talk_likes"]) for (const q of [`select * from public.${t}`, `delete from public.${t}`, `update public.${t} set person = null`]) await refused(as(p).run(q), /permission denied/);
  for (const p of people("asha", "posts", "owner")) { for (const a of [{ tab: "home" }, { tab: "all" }, { tab: "waiting" }, { tab: "", post: at.talk }]) assert.ok(!JSON.stringify(await as(p).call("talk_list", a)).includes(SECRET.talk), p); await refused(as(p).call("talk_like", { post: at.talk })); }
  const [t] = (await as("chitra").call("talk_list", { tab: "home" })).filter((x) => x.id === at.said); assert.equal(t.who, null, "a private person's page is not linked"); assert.equal((await as("chitra").call("talk_like", { post: at.said }))[0].talk_like, true);
  await as("bala").call("talk_drop", { post: at.said }); assert.deepEqual(await sql("select 1 from public.talk where id = $1", [at.said]), []);
}));

test("study papers: read by students who are ready, taken back by the giver", () => world(async ({ as, at }) => {
  for (const p of people("newcomer", "blocked")) assert.ok((await as(p).rows("select id from public.study_papers")).some((r) => r.id === at.paper)); await refused(as(NOBODY).rows("select * from public.study_papers"));
  for (const p of people("bala", "posts", "owner")) await nothing(as(p).rows("select * from public.study_papers where id = $1", [at.hiddenPaper])); for (const p of people("asha", "posts", "owner")) await nothing(as(p).run("delete from public.study_papers where id = $1", [at.paper]));
  for (const p of EVERYBODY) await refused(as(p).run("update public.study_papers set hidden = false"), /permission denied/); await refused(as("chitra").run("insert into public.study_papers (code, kind, files) values ('PHY101', 'outline', $1)", [[at.file.study.asha]]), /not your file/);
  await as("asha").run("insert into public.class_papers (class, year, code) values ('btech', 1, 'PHY101')"); for (const p of people("asha", "posts", "owner")) await nothing(as(p).run("delete from public.class_papers"));
  assert.equal((await as("asha").run("delete from public.study_papers where id = $1", [at.paper])).count, 1);
}));

test("the address and the keys of a phone stay on the server", () => world(async ({ as, sql }) => {
  for (const p of EVERYBODY) { await refused(as(p).rows("select * from public.push_subs"), /permission denied/); for (const q of ["push_config()", "push_job('direct', '1', 0)", "push_set_key('x', '{}')", "push_gone('{}')"]) await refused(as(p).rows(`select public.${q}`), /permission denied/); }
  const e = `https://fcm.googleapis.com/${SECRET.push}`; for (const p of people("asha")) await as(p).call("push_off", { e }); assert.equal((await sql("select 1 from public.push_subs")).length, 1); await as("asha").call("push_off", { e }); assert.equal((await sql("select 1 from public.push_subs")).length, 0);
  assert.equal((await as("server").call("push_config")).length, 1);
}));
