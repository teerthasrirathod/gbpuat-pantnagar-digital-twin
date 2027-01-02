// The three papers of a driver: none missing, private, and asked for from those who drove before.
import test from "node:test";
import assert from "node:assert/strict";
import { world, refused, EVERYBODY, NOBODY, WHO } from "./people.mjs";
const K = ["licence", "registration", "insurance"], no = (a, c) => refused(a, new RegExp(`^ride:${c}$`));
const start = (fn) => world(async (w) => {
  const { as, sql } = w, go = async (who, f, a = {}) => Object.values((await as(who).call(`ride_${f}`, a))[0])[0], put = (who, name) => as(who).run("insert into storage.objects (bucket_id, name) values ('driver_papers', $1)", [name]);
  for (const who of ["dev", "claims", "asha"]) await as(who).call("agree", { version: "2026-12-31", adult: true }); for (const who of ["dev", "claims"]) await as(who).run(`update public.profiles set year = 'Driver' where id = '${WHO[who]}'`);
  await go("owner", "set_open", { yes: true });
  const paths = (who, s = "a") => Object.fromEntries(K.map((k) => [k, `${WHO[who]}/${k}${s}.jpg`])), send = async (who, s) => { const l = paths(who, s); for (const k of K) await put(who, l[k]); return l; };
  const apply = (who, l, name = "Ramesh Example") => go(who, "apply", { called: name, number: "UK06 TA 1", ...l }), decide = (who, what, words = "") => go("owner", "decide", { who: WHO[who], what, words }), duty = (who) => go(who, "duty", { yes: true, device: "p" });
  const seen = (who) => as(who).rows("select name from storage.objects where bucket_id = 'driver_papers' and name like $1", [WHO.dev + "/%"]), pushes = async () => (await sql("select body from net.sent order by id")).map((x) => x.body).filter((b) => b.what === "ridepapers");
  return fn({ as, sql, go, put, paths, send, apply, decide, duty, seen, pushes });
});
test("without all three papers nobody can ask to drive", () => start(async ({ put, paths, apply, send, go }) => {
  const l = paths("dev"); await no(apply("dev", l), "papers"); await put("dev", l.licence); await put("dev", l.registration); await no(apply("dev", l), "papers");
  await no(apply("dev", { ...l, insurance: l.licence }), "papers"); await no(apply("dev", { ...l, insurance: "" }), "papers"); await no(apply("dev", { ...l, insurance: null }), "papers");
  const other = await send("claims"); await no(apply("dev", { ...l, insurance: other.insurance }), "papers"); assert.equal((await go("dev", "driver_me")).state, "none");
  await put("dev", l.insurance); assert.equal((await apply("dev", l)).state, "waiting");
}));
test("a yes needs the papers, and new papers need a new yes", () => start(async ({ send, apply, decide, duty, go, as }) => {
  const l = await send("dev"); await apply("dev", l); await no(duty("dev"), "not_driver"); await decide("dev", "ok"); assert.equal((await duty("dev")).duty, true); await go("dev", "duty", { yes: false, device: "" });
  assert.equal((await apply("dev", l)).state, "ok", "the same once more changes nothing"); assert.equal((await apply("dev", await send("dev", "b"))).state, "waiting"); await no(duty("dev"), "not_driver"); await decide("dev", "ok"); await duty("dev"); await go("dev", "duty", { yes: false, device: "" });
  await as("dev").run("delete from storage.objects where bucket_id = 'driver_papers' and name like '%licenceb%'"); await no(duty("dev"), "papers"); assert.equal((await go("dev", "driver_me")).state, "papers"); await no(decide("dev", "ok"), "papers");
}));
test("who was let in before papers were asked for", () => start(async ({ sql, go, duty, decide, send, apply, as, pushes }) => {
  for (const [who, tag, st] of [["dev", "UK06 TA 1", "ok"], ["claims", "UK06 TA 2", "stopped"]]) await sql(`insert into private.ride_drivers (person, name, tag, state) values ('${WHO[who]}', 'Old Driver', '${tag}', '${st}')`);
  assert.equal((await go("dev", "driver_me")).state, "papers"); await no(duty("dev"), "papers"); const l = await go("owner", "drivers"); assert.deepEqual(l.map((d) => [d.state, d.papers]).sort(), [["papers", null], ["stopped", null]]);
  assert.deepEqual(await go("owner", "remind"), { missing: 1, told: 0 }); await sql(`insert into public.push_subs (person, endpoint, p256dh, auth) values ('${WHO.dev}', 'https://fcm.googleapis.com/fcm/send/abcdefgh', '${"B".repeat(87)}', '${"a".repeat(22)}')`); assert.deepEqual(await go("owner", "remind"), { missing: 1, told: 1 }); assert.equal((await pushes()).length, 1);
  const job = async () => (await as("server").call("push_job", { what: "ridepapers", row_id: WHO.dev, page: 0 }))[0].push_job; assert.match((await job()).body, /cannot go on duty/); assert.equal((await job()).url, "#drive"); assert.equal((await job()).to.length, 1);
  await apply("dev", await send("dev")); assert.equal(await job(), null, "no alert once they are there"); await decide("dev", "ok"); assert.equal((await duty("dev")).duty, true);
  await no(duty("claims"), "blocked"); await refused(send("claims"), /row-level security/); await decide("claims", "ok"); assert.equal((await go("claims", "driver_me")).state, "papers"); await no(duty("claims"), "papers");
}));
test("only the driver and the team that checks drivers see the papers; nobody else can add, open, change or delete them", () => start(async ({ send, apply, seen, as, put, go, decide, sql }) => {
  const l = await send("dev"); await apply("dev", l);
  for (const who of EVERYBODY) assert.equal((await seen(who)).length, ["dev", "owner", "people"].includes(who) ? 3 : 0, who);
  for (const who of EVERYBODY.filter((x) => !["dev", "owner", "people"].includes(x))) { assert.equal((await as(who).run("delete from storage.objects where bucket_id = 'driver_papers' and name like $1", [WHO.dev + "/%"])).count, 0, who); await refused(put(who, `${WHO.dev}/x.jpg`), /row-level security/); await refused(go(who, "remind"), /not_allowed|login|permission denied/); await refused(go(who, "drivers"), /not_allowed|login|permission denied/); }
  await refused(put("asha", `${WHO.asha}/x.jpg`), /row-level security/); assert.equal((await as("dev").run("update storage.objects set name = name || 'x' where bucket_id = 'driver_papers'")).count, 0);
  for (let i = 0; i < 9; i++) await put("dev", `${WHO.dev}/n${i}.jpg`); await refused(put("dev", `${WHO.dev}/one-more.jpg`), /row-level security/);
  assert.equal((await sql("select public from storage.buckets where id = 'driver_papers'"))[0].public, false);
  await decide("dev", "no", "The licence cannot be read"); const me = await go("dev", "driver_me"); assert.deepEqual([me.state, me.note], ["none", "The licence cannot be read"]); assert.equal((await go("owner", "drivers"))[0].papers, null);
}));
test("the team with the power for people approves drivers; the main switch stays with the owner", () => start(async ({ send, apply, go, duty }) => {
  await apply("dev", await send("dev")); await go("people", "decide", { who: WHO.dev, what: "ok", words: "" }); assert.equal((await duty("dev")).duty, true); assert.equal((await go("people", "drivers")).length, 1); assert.deepEqual(await go("people", "remind"), { missing: 0, told: 0 }); await go("people", "set_tester", { who: WHO.asha, yes: true }); assert.equal((await go("people", "testers")).length, 1); assert.deepEqual(await go("people", "reports"), []);
  for (const who of ["people", "posts", "news", "ids", "asha"]) await no(go(who, "set_open", { yes: false }), "not_allowed"); for (const who of ["posts", "news", "ids", "asha"]) await no(go(who, "decide", { who: WHO.dev, what: "stopped", words: "" }), "not_allowed"); assert.equal(await go("owner", "set_open", { yes: false }), false);
}));
test("only a driver's account that is not blocked may send papers, and only into its own folder", () => start(async ({ as, put, sql, send, apply, decide }) => {
  for (const who of EVERYBODY.filter((x) => !["dev", "claims"].includes(x))) await refused(put(who, `${WHO[who]}/licence.jpg`), /row-level security/);
  for (const name of [`${WHO.claims}/licence.jpg`, "licence.jpg", `x/${WHO.dev}/licence.jpg`, `${WHO.claims}/${WHO.dev}/licence.jpg`]) await refused(put("dev", name), /row-level security/);
  await sql(`update public.profiles set blocked = true where id = '${WHO.claims}'`); await refused(put("claims", `${WHO.claims}/licence.jpg`), /row-level security/);
  await apply("dev", await send("dev")); await decide("dev", "stopped"); await refused(put("dev", `${WHO.dev}/again.jpg`), /row-level security/);
}));
test("a driver never gets the file names back, and one driver learns nothing about another", () => start(async ({ send, apply, go, decide, as }) => {
  await apply("dev", await send("dev")); await apply("claims", await send("claims"), "Suresh Example"); await decide("dev", "ok");
  for (const who of ["dev", "claims", "asha"]) { const t = JSON.stringify(await go(who, "driver_me")); assert.doesNotMatch(t, /\.jpg|papers_at/); if (who !== "dev") assert.doesNotMatch(t, /Ramesh/); }
  for (const who of EVERYBODY) await refused(as(who).run("select licence from private.ride_drivers"), /permission denied/);
  for (const what of ["licencea", "registrationa", "insurancea"]) assert.equal((await as("claims").rows("select 1 from storage.objects where name like $1", [`${WHO.dev}/${what}%`])).length, 0);
}));
test("with the account go the driver's entry and the names of the papers", () => start(async ({ send, apply, as, sql }) => {
  await apply("dev", await send("dev")); await as("dev").run("delete from storage.objects where bucket_id = 'driver_papers'"); await as("dev").call("delete_me");   // the app empties every box first (C.BOXES)
  assert.deepEqual(await sql(`select 1 from private.ride_drivers where person = '${WHO.dev}'`), []); assert.deepEqual(await sql(`select 1 from storage.objects where name like '${WHO.dev}/%' and bucket_id = 'driver_papers'`), []);
}));
test("the older way to ask, without papers, is gone", () => start(async ({ as }) => { await assert.rejects(as("dev").call("ride_apply", { called: "Ramesh Example", number: "UK06 TA 1" }), /does not exist/); }));
