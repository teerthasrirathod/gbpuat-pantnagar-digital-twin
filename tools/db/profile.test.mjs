// A person's own row: name, email address, phone number, student ID, and the marks that give rights.
import test from "node:test";
import assert from "node:assert/strict";
import { world, refused, nothing, person, mail, phone, EVERYBODY, NOBODY, WHO, SECRET } from "./people.mjs";

test("each person reads their own row and nobody else's, the team included", () => world(async ({ as }) => {
  for (const p of EVERYBODY) if (p !== NOBODY) assert.deepEqual((await as(p).rows("select id, email from public.profiles")).map((r) => [r.id, r.email]), [[WHO[p], mail(p)]], p);
  await refused(as(NOBODY).rows("select * from public.profiles"));
}));

test("nobody reaches the accounts behind the app", () => world(async ({ as }) => {
  for (const p of EVERYBODY) { await refused(as(p).rows("select email, phone from auth.users")); await refused(as(p).rows("select * from auth.identities")); }
}));

test("a person changes their own page, and cannot change another's", () => world(async ({ as, sql }) => {
  assert.equal((await as("asha").run("update public.profiles set about = 'I draw' where id = $1", [WHO.asha])).count, 1);
  for (const p of EVERYBODY) if (p !== "asha" && p !== NOBODY) await nothing(as(p).run("update public.profiles set about = 'changed by another', name = 'Not Asha' where id = $1", [WHO.asha]));
  await refused(as(NOBODY).run("update public.profiles set about = 'x'"));
  assert.deepEqual(await sql("select name, about from public.profiles where id = $1", [WHO.asha]), [{ name: "Asha Example", about: "I draw" }]);
}));

test("nobody gives themselves a mark or a right", () => world(async ({ as }) => {
  for (const p of EVERYBODY) for (const set of ["admin = true", "confirmed = true", "university_email = true", "blocked = false", "email = 'x@gbpuat.ac.in'", "created_at = now()", "id = gen_random_uuid()"])
    await refused(as(p).run(`update public.profiles set ${set}`), /permission denied/);
  for (const p of EVERYBODY) await refused(as(p).run("insert into public.profiles (id, admin) values (gen_random_uuid(), true)"), /permission denied/);
  for (const p of EVERYBODY) await refused(as(p).run("delete from public.profiles"), /permission denied/);
}));

test("only the owner chooses the team", () => world(async ({ as, sql }) => {
  for (const p of EVERYBODY) for (const t of ["team", "team_invites", "team_log", "space_admins", "space_members"]) await refused(as(p).rows(`select * from public.${t}`), /permission denied/);
  for (const p of EVERYBODY.filter((x) => x !== "owner")) {
    await refused(as(p).run("insert into public.team (person, powers) values ($1, '{posts,people,news,ids_m}')", [WHO[p] ?? WHO.asha]));
    for (const who of [WHO[p] ?? WHO.asha, WHO.bala]) await refused(as(p).call("team_set", { who, new_title: "", new_powers: ["posts", "people", "news", "ids_m"] }));
    await refused(as(p).call("team_invite", { mail: mail("bala"), new_title: "", new_powers: ["posts"] }));
    await refused(as(p).call("team_drop", { who: WHO.posts }));
    if (p !== NOBODY) { await nothing(as(p).call("team_waiting")); await nothing(as(p).call("team_find", { q: "Example" })); }
  }
  assert.deepEqual((await sql("select count(*)::int n from public.team"))[0], { n: 5 });
  await as("owner").call("team_set", { who: WHO.bala, new_title: "Helper", new_powers: ["news"] });
  assert.deepEqual(await sql("select admin from public.profiles where id = $1", [WHO.bala]), [{ admin: true }]);
  await as("owner").call("team_drop", { who: WHO.bala });
  assert.deepEqual(await sql("select admin from public.profiles where id = $1", [WHO.bala]), [{ admin: false }]);
}));

test("an invited address typed by hand gives nothing; shown by Google it does", () => world(async ({ as, db, sql }) => {
  await as("owner").call("team_invite", { mail: "helper@example.com", new_title: "", new_powers: ["posts"] });
  const come = async (meta) => {
    const [{ id }] = await sql("insert into auth.users (email, email_confirmed_at, raw_app_meta_data) values ('helper@example.com', now(), $1) returning id", [meta]);
    WHO.guest = id; try { await as("guest").run("update public.profiles set name = 'Guest Example', college = 'x', year = 'x', ready = true where id = $1", [id]); } finally { delete WHO.guest; }
    const [r] = await sql("select admin from public.profiles where id = $1", [id]); await db.query("delete from auth.users where id = $1", [id]); return r.admin;
  };
  assert.equal(await come({ provider: "email", providers: ["email"] }), false);
  assert.equal(await come({ provider: "google", providers: ["google"] }), true);
}));

test("the university mark needs an address that Google has shown", () => world(async ({ sql }) => {
  const mark = async (email, provider) => { const [{ id }] = await sql("insert into auth.users (email, email_confirmed_at, raw_app_meta_data) values ($1, now(), $2) returning id", [email, { provider, providers: [provider] }]); return (await sql("select university_email m from public.profiles where id = $1", [id]))[0].m; };
  assert.equal(await mark("90001@gbpuat.ac.in", "email"), false);
  assert.equal(await mark("90002@gbpuat.ac.in", "google"), true);
  for (const e of ["90003@gbpuat.ac.in.example.com", "90003@notgbpuat.ac.in", "gbpuat.ac.in@example.com"]) assert.equal(await mark(e, "google"), false, e);
}));

test("a teacher is confirmed by the team or a confirmed teacher of the same college, never by themselves", () => world(async ({ as, sql }) => {
  for (const p of EVERYBODY.filter((x) => !["owner", "people", "teacher"].includes(x))) { await refused(as(p).call("confirm_person", { who: WHO.claims })); if (p !== NOBODY) await nothing(as(p).call("people_waiting")); }
  assert.deepEqual((await as("teacher").call("people_waiting")).map((r) => r.id), [WHO.claims]);
  await as("teacher").call("confirm_person", { who: WHO.claims });
  // A new name, role or college has to be confirmed again.
  for (const set of ["name = 'Somebody Else'", "role = 'staff'", "college = 'College of Technology'"]) {
    await sql("update public.profiles set confirmed = true where id = $1", [WHO.claims]);
    await as("claims").run(`update public.profiles set ${set} where id = $1`, [WHO.claims]);
    assert.deepEqual(await sql("select confirmed from public.profiles where id = $1", [WHO.claims]), [{ confirmed: false }], set);
  }
  await refused(as("teacher").call("confirm_person", { who: WHO.claims }));   // now of another college
}));

test("a confirmed teacher who moves to another college cannot confirm people there", () => world(async ({ as, sql }) => {
  await sql("update public.profiles set college = 'College of Technology' where id = $1", [WHO.claims]);
  await as("teacher").run("update public.profiles set college = 'College of Technology' where id = $1", [WHO.teacher]);
  await refused(as("teacher").call("confirm_person", { who: WHO.claims }));
}));

test("a private person's page does not open; a public one shows no email address and no phone number", () => world(async ({ as }) => {
  for (const p of EVERYBODY.filter((x) => x !== NOBODY && x !== "bala")) await nothing(as(p).call("person", { who: WHO.bala }));
  assert.equal((await as("bala").call("person", { who: WHO.bala })).length, 1);
  const [a] = await as("chitra").call("person", { who: WHO.asha }); assert.equal(a.name, "Asha Example");
  for (const v of [mail("asha"), phone("asha")]) assert.ok(!JSON.stringify(a).includes(v));
  const found = await as("chitra").call("find_people", { q: "Example" }); assert.ok(found.some((r) => r.id === WHO.asha)); assert.ok(!found.some((r) => r.id === WHO.bala));
  await nothing(as("chitra").call("department_people", { dept: "Chemistry" }));
  assert.equal((await as("chitra").call("find_people", { q: "blocked" })).length, 0);
}));

test("student IDs: the student, the woman who looks after the hostel, or the team member for men; nobody else", () => world(async ({ as, at, sql }) => {
  for (const p of EVERYBODY) await refused(as(p).rows("select * from public.student_ids"), /permission denied/);
  for (const p of EVERYBODY) await refused(as(p).run("update public.student_ids set state = 'ok'"), /permission denied/);
  const sees = { kavita: [SECRET.ashaNum], ids: [SECRET.devNum], owner: [SECRET.devNum] };
  for (const p of EVERYBODY.filter((x) => x !== NOBODY)) assert.deepEqual((await as(p).call("id_list")).map((r) => r.num), sees[p] ?? [], `what ${p} sees of the waiting IDs`);
  for (const p of EVERYBODY.filter((x) => x !== NOBODY)) assert.deepEqual((await as(p).call("id_mine")).map((r) => r.num), { asha: [SECRET.ashaNum], bala: [SECRET.balaNum], dev: [SECRET.devNum], kavita: ["5170474"] }[p] ?? [], `the ID of ${p}`);
  for (const p of EVERYBODY.filter((x) => x !== "kavita")) await refused(as(p).call("id_decide", { who: WHO.asha, yes: true, reason: "" }));
  for (const p of EVERYBODY.filter((x) => !["ids", "owner"].includes(x))) await refused(as(p).call("id_decide", { who: WHO.dev, yes: true, reason: "" }));
  assert.equal((await as("asha").call("id_mine"))[0].state, "waiting");
  await as("kavita").call("id_decide", { who: WHO.asha, yes: true, reason: "" });
  assert.equal((await as("asha").call("id_mine"))[0].inside, true);
  assert.deepEqual(await sql("select card from public.student_ids where person = $1", [WHO.asha]), [{ card: "" }]);
  assert.equal((await sql("select count(*)::int n from public.space_members where space = $1 and person = $2", [at.women, WHO.asha]))[0].n, 1);
}));

test("a student may delete the ID details", () => world(async ({ as }) => {
  await as("asha").call("id_forget"); await nothing(as("asha").call("id_mine"));
  await as("bala").call("id_forget"); assert.equal((await as("bala").call("id_mine"))[0].num, "");
  assert.equal((await as("dev").call("id_mine"))[0].num, SECRET.devNum);
}));

test("deleting an account deletes that one, with all of its rows", () => world(async ({ as, sql }) => {
  await refused(as(NOBODY).call("delete_me"));
  await as("asha").call("delete_me");
  assert.deepEqual(await sql("select id from auth.users where id = any ($1)", [[WHO.asha, WHO.bala]]), [{ id: WHO.bala }]);
  const left = await sql("select c.conrelid::regclass::text t, a.attname f from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass");
  assert.ok(left.length > 30);
  for (const { t, f } of left) assert.deepEqual(await sql(`select 1 from ${t} where ${f} = $1`, [WHO.asha]), [], `${t}.${f}`);
  assert.deepEqual(await sql("select 1 from public.direct where sender = $1", [WHO.asha]), []);
}));

test("an account that has not filled in anything can write nothing", () => world(async ({ as, at }) => {
  for (const p of ["newcomer", "blocked"]) {
    await refused(as(p).run("insert into public.offers (kind, title) values ('skill', 'Lessons')"));
    await refused(as(p).run("insert into public.messages (offer, buyer, body) values ($1, $2, 'hello')", [at.offer, WHO[p]]));
    await refused(as(p).run("insert into public.posts (space, body) values ($1, 'hello')", [at.campus]));
    await refused(as(p).run("insert into public.feedback (mood, body) values (1, 'hello')"));
    await refused(as(p).run("insert into public.study_papers (code, kind, body) values ('PHY101', 'outline', 'a body that is long enough')"));
    await refused(as(p).call("dm_send", { other: WHO.asha, words: "hello" }));
    await refused(as(p).call("chat_send", { k: `p.${WHO.asha}`, words: "hello" }));
    await refused(as(p).call("talk_say", { words: "hello", pics: [], url: "", place: "", year: null, reply_to: null }));
    await refused(as(p).call("start_group", { title: "A new group", why: "study", about_it: "" })); await refused(as(p).call("join_group", { s: at.closed }));
    await refused(as(p).call("team_say", { who: null, words: "hello", once: null })); await refused(as(p).call("make_bid", { w: at.want, amount: 1, in_days: 1, words: "" }));
    await nothing(as(p).call("talk_list", { tab: "home" })); await nothing(as(p).rows("select * from public.study_papers")); await nothing(as(p).call("my_spaces"));
  }
}));

test("a blocked person loses their groups and cannot unblock themselves by filling in the answers again", () => world(async ({ as, sql }) => {
  await sql("update public.profiles set blocked = true where id = $1", [WHO.meera]);
  await as("meera").run("update public.profiles set ready = true, listed = true, year = '2nd year' where id = $1", [WHO.meera]);
  await nothing(as("meera").rows("select * from public.posts")); await nothing(as("meera").call("my_spaces"));
  assert.deepEqual(await sql("select blocked from public.profiles where id = $1", [WHO.meera]), [{ blocked: true }]);
  // Somebody on the team who is blocked has no power left.
  await sql("update public.profiles set blocked = true where id = $1", [WHO.posts]); await nothing(as("posts").call("held_list")); await refused(as("posts").call("dashboard"));
}));
