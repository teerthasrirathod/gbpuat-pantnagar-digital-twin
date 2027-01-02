// Messages between two people, about an offer, in groups, and with the team.
import test from "node:test";
import assert from "node:assert/strict";
import { world, refused, nothing, EVERYBODY, NOBODY, WHO, SECRET } from "./people.mjs";

const others = (...inside) => EVERYBODY.filter((p) => !inside.includes(p)), people = (...inside) => others(NOBODY, ...inside);

test("two people read what they wrote to each other", () => world(async ({ as }) => {
  for (const [me, you] of [["asha", "bala"], ["bala", "asha"]]) {
    const [r] = await as(me).call("chat_open", { k: `p.${WHO[you]}` }); assert.ok(r.chat_open.list.some((m) => m.body === SECRET.direct)); assert.equal(r.chat_open.name, you === "asha" ? "Asha Example" : "Bala Example");
    assert.equal((await as(me).call("dm_with", { other: WHO[you] }))[0].dm_with.list.length, 2);
    assert.equal((await as(me).call("dm_list")).length, 1); assert.ok((await as(me).call("chat_list")).some((c) => c.key === `p.${WHO[you]}`));
  }
}));

test("nobody else reads them, the team and the owner included", () => world(async ({ as }) => {
  for (const p of EVERYBODY) for (const t of ["direct", "reacts", "room_marks", "team_mail"]) for (const q of [`select * from public.${t}`, `delete from public.${t}`]) await refused(as(p).run(q), /permission denied/);
  for (const p of EVERYBODY) await refused(as(p).run("update public.direct set body = 'changed'"), /permission denied/);
  for (const p of people("asha", "bala")) for (const you of ["asha", "bala"]) {
    const [r] = await as(p).call("chat_open", { k: `p.${WHO[you]}` }); assert.ok(!JSON.stringify(r).includes(SECRET.direct), `${p} reads a message to ${you}`); assert.deepEqual(r.chat_open?.list ?? [], []);
    assert.deepEqual((await as(p).call("dm_with", { other: WHO[you] }))[0].dm_with?.list ?? [], []);
  }
}));

test("nobody else changes, takes back or reacts to a message", () => world(async ({ as, at, sql }) => {
  for (const p of others("asha", "bala")) for (const k of [`p.${WHO.asha}`, `p.${WHO.bala}`, `${at.offer}.${WHO.bala}`, `g.${at.closed}`]) for (const msg of [at.direct, at.message, at.post]) {
    if (p === "meera" && k.startsWith("g.") && msg === at.post) continue;   // she is in the group and may react
    await refused(as(p).call("chat_edit", { k, msg, words: "changed" })); await refused(as(p).call("chat_undo", { k, msg })); await refused(as(p).call("chat_react", { k, msg, face: "👍" }), /./, /^(42501|P0001|P0002)$/);
    if (p !== NOBODY) await nothing(as(p).call("chat_info", { k, msg }));
  }
  // Nor does the other person in the conversation.
  await refused(as("asha").call("chat_edit", { k: `p.${WHO.bala}`, msg: at.direct, words: "changed" })); await refused(as("asha").call("chat_undo", { k: `p.${WHO.bala}`, msg: at.direct }));
  await refused(as("asha").call("chat_edit", { k: `${at.offer}.${WHO.bala}`, msg: at.message, words: "changed" })); await refused(as("meera").call("chat_undo", { k: `g.${at.closed}`, msg: at.post }));
  // The writer does.
  await as("bala").call("chat_edit", { k: `p.${WHO.asha}`, msg: at.direct, words: "changed by its writer" }); await as("bala").call("chat_undo", { k: `${at.offer}.${WHO.bala}`, msg: at.message });
  assert.deepEqual(await sql("select d.body d, m.body m, p.body p from public.direct d, public.messages m, public.posts p where d.id = $1 and m.id = $2 and p.id = $3", [at.direct, at.message, at.post]), [{ d: "changed by its writer", m: "-", p: SECRET.closed }]);
  assert.ok(!JSON.stringify(await as("asha").call("chat_open", { k: `${at.offer}.${WHO.bala}` })).includes(SECRET.offer), "taken back means gone");
}));

test("one may write first only to people who can be found, and not after being blocked", () => world(async ({ as }) => {
  await refused(as("chitra").call("dm_send", { other: WHO.bala, words: "hello" }), /cannot write/); await refused(as("chitra").call("chat_send", { k: `p.${WHO.bala}`, words: "hello" }), /cannot write/);
  await as("chitra").call("dm_send", { other: WHO.asha, words: "hello" });
  await as("asha").call("dm_block", { other: WHO.chitra, yes: true }); await refused(as("chitra").call("dm_send", { other: WHO.asha, words: "hello again" }), /cannot write/);
  await as("chitra").call("dm_block", { other: WHO.chitra, yes: false }); await refused(as("chitra").call("dm_send", { other: WHO.asha, words: "hello again" }), /cannot write/);
}));

test("messages about an offer: the seller and the one who asked, nobody else", () => world(async ({ as, at }) => {
  const k = `${at.offer}.${WHO.bala}`;
  for (const p of ["asha", "bala"]) { assert.ok((await as(p).rows("select body from public.messages where offer = $1", [at.offer])).some((m) => m.body === SECRET.offer)); assert.equal((await as(p).call("chat_open", { k }))[0].chat_open.list.length, 1); }
  for (const p of people("asha", "bala")) { await nothing(as(p).rows("select id, body from public.messages where offer = $1", [at.offer])); await nothing(as(p).call("chat_open", { k })); await nothing(as(p).run("update public.messages set read = true where id = $1", [at.message])); }
  await refused(as(NOBODY).rows("select * from public.messages"));
  for (const p of EVERYBODY) for (const q of ["update public.messages set body = 'changed'", "delete from public.messages", "insert into public.messages (offer, buyer, seller, sender, body) select offer, buyer, seller, buyer, 'forged' from public.messages"]) await refused(as(p).run(q), /permission denied/);
}));

test("nobody writes in the name of another, or into a conversation of others", () => world(async ({ as, at, sql }) => {
  for (const p of others("bala", "asha")) { await refused(as(p).run("insert into public.messages (offer, buyer, body) values ($1, $2, 'forged')", [at.offer, WHO.bala])); await refused(as(p).call("chat_send", { k: `${at.offer}.${WHO.bala}`, words: "forged" })); }
  await refused(as("asha").run("insert into public.messages (offer, buyer, body) values ($1, $2, 'nobody asked')", [at.offer, WHO.chitra]), /nobody asked/);
  for (const p of EVERYBODY) await refused(as(p).run("insert into public.posts (space, author, body) values ($1, $2, 'forged')", [at.closed, WHO.asha]), /permission denied/);
  assert.deepEqual(await sql("select 1 from public.messages where body = 'forged'"), []);
}));

test("a group is read and written by its members only", () => world(async ({ as, at }) => {
  for (const [space, inside, words] of [[at.closed, ["asha", "meera"], SECRET.closed], [at.klass, ["asha"], SECRET.klass]]) {
    for (const p of inside) { assert.ok((await as(p).rows("select body from public.posts where space = $1", [space])).some((r) => r.body === words)); assert.ok((await as(p).call("chat_open", { k: `g.${space}` }))[0].chat_open.list.some((m) => m.body === words)); assert.ok((await as(p).call("space_people", { s: space })).length); }
    for (const p of people(...inside)) {
      await nothing(as(p).rows("select * from public.posts where space = $1", [space])); await nothing(as(p).rows("select * from public.spaces where id = $1", [space])); await nothing(as(p).call("chat_open", { k: `g.${space}` }));
      await nothing(as(p).call("space_people", { s: space })); await nothing(as(p).call("group_admins", { s: space })); assert.ok(!(await as(p).call("my_spaces")).some((r) => r.id === space)); assert.ok(!(await as(p).call("chat_list")).some((c) => c.key === `g.${space}`));
      await refused(as(p).run("insert into public.posts (space, body) values ($1, 'let me in')", [space])); await refused(as(p).call("chat_send", { k: `g.${space}`, words: "let me in" }));
      await nothing(as(p).run("delete from public.posts where space = $1", [space])); await refused(as(p).run("insert into public.post_reports (post) select $1", [space === at.closed ? at.post : at.classPost]));
    }
  }
  for (const t of ["posts", "spaces"]) await refused(as(NOBODY).rows(`select * from public.${t}`));
  for (const p of EVERYBODY) { await refused(as(p).run("update public.posts set body = 'changed'"), /permission denied/); await refused(as(p).run("insert into public.space_members (space, person) values ($1, $2)", [at.closed, WHO[p] ?? WHO.chitra]), /permission denied/); }
}));

test("a hidden group message is seen by its writer only", () => world(async ({ as, at }) => {
  assert.equal((await as("asha").rows("select 1 from public.posts where id = $1", [at.hiddenPost])).length, 1); await nothing(as("meera").rows("select * from public.posts where id = $1", [at.hiddenPost]));
  for (const p of people("asha")) assert.ok(!JSON.stringify([await as(p).call("chat_open", { k: `g.${at.closed}` }), await as(p).call("chat_list")]).includes(SECRET.hidden), p);
}));

test("a closed group opens when its starter says yes, and to nobody else's yes", () => world(async ({ as, at }) => {
  for (const p of others("asha")) { await refused(as(p).call("group_let", { s: at.closed, who: WHO.dev, yes: true })); if (p !== NOBODY) assert.deepEqual((await as(p).call("group_asks")).filter((r) => r.space === at.closed), []); }
  assert.equal((await as("chitra").call("join_group", { s: at.closed }))[0].join_group, "asked"); await nothing(as("chitra").rows("select * from public.posts where space = $1", [at.closed]));
  await as("asha").call("group_let", { s: at.closed, who: WHO.dev, yes: true }); assert.ok((await as("dev").rows("select 1 from public.posts where space = $1", [at.closed])).length);
  await as("asha").call("group_let", { s: at.closed, who: WHO.bala, yes: true }); await nothing(as("bala").rows("select * from public.posts where space = $1", [at.closed]));   // never asked
  await as("asha").call("group_remove", { s: at.closed, who: WHO.dev }); await nothing(as("dev").rows("select * from public.posts where space = $1", [at.closed]));
}));

test("only the starter and the admins of a group run it", () => world(async ({ as, at }) => {
  for (const p of others("asha")) { await refused(as(p).call("group_remove", { s: at.closed, who: WHO.meera })); await refused(as(p).call("keeper_set", { s: at.closed, who: WHO.meera, yes: true })); if (p !== NOBODY) await nothing(as(p).call("keeper_people", { s: at.closed })); }
  for (const p of others("asha", "posts", "owner")) await refused(as(p).call("close_group", { s: at.closed }));
  await as("asha").call("keeper_set", { s: at.closed, who: WHO.meera, yes: true }); await refused(as("meera").call("group_remove", { s: at.closed, who: WHO.asha }));
  assert.equal((await as("meera").run("delete from public.posts where id = $1", [at.post])).count, 1); await as("asha").call("close_group", { s: at.closed });
}));

test("groups for teachers and hostels open only after somebody has checked", () => world(async ({ as, at }) => {
  assert.ok(!(await as("claims").call("my_spaces")).some((s) => s.kind === "teachers")); assert.ok((await as("teacher").call("my_spaces")).some((s) => s.kind === "teachers"));
  for (const [p, h] of [["asha", at.women], ["dev", at.men]]) { assert.ok(!(await as(p).call("my_spaces")).some((s) => s.id === h)); assert.equal((await as(p).call("join_group", { s: h }))[0].join_group, "asked"); await nothing(as(p).rows("select * from public.spaces where id = $1", [h])); }
  for (const p of ["bala", "dev"]) { await refused(as(p).call("join_group", { s: at.women })); await refused(as(p).call("id_claim", { num: "5170499", joined: 2025, sex: "m", lateral_entry: false, hostel: at.women, seen: true }), /not valid/, /^22023$/); }
  assert.equal((await as("chitra").call("id_claim", { num: "5170488", joined: 2025, sex: "f", lateral_entry: false, hostel: at.women, seen: true }))[0].id_claim, "waiting");   // the phone's word opens no women's hostel
  await refused(as("teacher").call("join_group", { s: at.men }), /students only/); await refused(as("chitra").call("group_let", { s: at.women, who: WHO.chitra, yes: true }));
  for (const p of others("owner")) await refused(as(p).call("keeper_set", { s: at.women, who: WHO.asha, yes: true }));
}));

test("mail to the team is read by its writer and the team, and only the team answers as the team", () => world(async ({ as }) => {
  assert.equal((await as("asha").call("team_thread"))[0].team_thread.list[0].body, SECRET.mail); assert.ok((await as("news").call("team_inbox")).some((r) => r.body === SECRET.mail));
  for (const p of ["bala", "chitra", "kavita", "blocked", "newcomer", "claims", "teacher"]) {
    await nothing(as(p).call("team_inbox")); for (const who of [WHO.asha, WHO[p]]) { await refused(as(p).call("team_thread", { who })); await refused(as(p).call("team_say", { who, words: "I am the team", once: null })); }
    assert.ok(!JSON.stringify([await as(p).call("team_thread"), await as(p).call("team_row")]).includes(SECRET.mail));
  }
  await as("news").call("team_say", { who: WHO.asha, words: "We looked at it", once: null }); assert.equal((await as("asha").call("team_thread"))[0].team_thread.list.length, 2);
}));

test("live updates and phone alerts carry no words of a private message", () => world(async ({ sql }) => {
  assert.deepEqual(await sql("select distinct payload from realtime.sent"), [{ payload: {} }]);
  for (const { body } of await sql("select body from net.sent")) assert.deepEqual(Object.keys(body).sort(), ["id", "page", "what"]);
  const keys = (await sql("select key from private.lines")).map((r) => r.key), topics = (await sql("select distinct topic from realtime.sent")).map((r) => r.topic);
  assert.ok(topics.length > 3); for (const t of topics) { assert.match(t, /^c-[0-9a-f]{32}$/); assert.ok(!keys.some((k) => t.includes(k))); }
}));

test("the arrival mark that a closed phone sends tells nothing and changes nothing else", () => world(async ({ as, sql }) => {
  const before = await sql("select body, read, seen_at from public.direct order by id"), [{ tick }] = await sql("select tick from public.direct limit 1");
  for (const t of [tick, "000000000", "%", "' or true --"]) await nothing(as(NOBODY).call("chat_tick", { t }).then((r) => r.filter((x) => x.chat_tick)));
  assert.deepEqual(await sql("select body, read, seen_at from public.direct order by id"), before);
}));
