// The boxes of files. Upload, list, download, overwrite, move and delete are queries on storage.objects, run as the person who asks.
import test from "node:test";
import assert from "node:assert/strict";
import { world, refused, nothing, EVERYBODY, NOBODY, WHO } from "./people.mjs";

const people = (...inside) => EVERYBODY.filter((p) => p !== NOBODY && !inside.includes(p));
// Who, besides the owner of the file, may see Asha's file in each box, and who may delete it.
const MAY = {
  cards: { see: ["kavita"], drop: ["kavita"] },                 // the woman who looks after the hostel where Asha waits
  offers: { see: [], drop: [] }, chat: { see: [], drop: [] },
  study: { see: people("asha", "newcomer", "blocked"), drop: ["posts", "owner"] },   // it belongs to a paper that everybody can read
  talk: { see: ["posts", "owner"], drop: ["posts", "owner"] },
  driver_papers: { see: ["people", "owner"], drop: ["people", "owner"] },   // who looks after drivers; papers.test.mjs has the rest
};
const put = (as, p, box, name) => as(p).run("insert into storage.objects (bucket_id, name) values ($1, $2)", [box, name]);

for (const [box, may] of Object.entries(MAY)) {
  test(`${box}: another person's file cannot be listed or read`, () => world(async ({ as, at }) => {
    const name = at.file[box].asha; assert.equal((await as("asha").rows("select 1 from storage.objects where bucket_id = $1 and name = $2", [box, name])).length, 1);
    for (const p of people("asha", ...may.see)) { await nothing(as(p).rows("select name from storage.objects where bucket_id = $1 and name = $2", [box, name])); await nothing(as(p).rows("select name from storage.objects where bucket_id = $1 and name like $2", [box, `${WHO.asha}/%`])); }
    for (const p of may.see) assert.equal((await as(p).rows("select 1 from storage.objects where bucket_id = $1 and name = $2", [box, name])).length, 1, `${p} may see it`);
    await nothing(as(NOBODY).rows("select * from storage.objects"));
  }));
  test(`${box}: another person's file cannot be overwritten, moved, taken over or deleted`, () => world(async ({ as, at, sql }) => {
    const name = at.file[box].asha, row = () => sql("select bucket_id, name, owner, metadata from storage.objects where bucket_id = $1 and name = $2", [box, name]), before = await row();
    for (const p of [NOBODY, ...people("asha")]) {
      await refused(put(as, p, box, `${WHO.asha}/planted.jpg`), /row-level security/);
      await refused(as(p).run("insert into storage.objects (bucket_id, name) values ($1, $2) on conflict (bucket_id, name) do update set metadata = '{\"size\": 1}'", [box, name]), /row-level security/);
      await nothing(as(p).run("update storage.objects set metadata = '{}', owner = $3 where bucket_id = $1 and name = $2", [box, name, WHO[p] ?? null])); await nothing(as(p).run("update storage.objects set name = $3 where bucket_id = $1 and name = $2", [box, name, `${WHO[p]}/mine.jpg`]));
      if (!may.drop.includes(p)) await nothing(as(p).run("delete from storage.objects where bucket_id = $1 and name = $2", [box, name]));
    }
    assert.deepEqual(await row(), before);
  }));
  test(`${box}: a person deletes their own file`, () => world(async ({ as, at }) => {
    for (const p of may.drop) { await sqlBack(as, p, box, at.file[box].asha); }
    assert.equal((await as("asha").run("delete from storage.objects where bucket_id = $1 and name = $2", [box, at.file[box].asha])).count, 1);
  }));
}
// Deletes as this person and brings the file back, so that the next one can try.
async function sqlBack(as, p, box, name) { assert.equal((await as(p).run("delete from storage.objects where bucket_id = $1 and name = $2", [box, name])).count, 1, `${p} may delete it`); await as("server").run("insert into storage.objects (bucket_id, name) values ($1, $2)", [box, name]); }

test("photos of offers and study files go into one's own folder; cards, chats and discussions take no files any more, and papers only from drivers", () => world(async ({ as }) => {
  for (const p of people("newcomer", "blocked")) { for (const box of ["offers", "study"]) await put(as, p, box, `${WHO[p]}/new.jpg`); for (const box of ["cards", "chat", "talk", "driver_papers"]) await refused(put(as, p, box, `${WHO[p]}/new.jpg`), /row-level security/); }
  for (const p of [NOBODY, "newcomer", "blocked"]) for (const box of Object.keys(MAY)) await refused(put(as, p, box, `${WHO[p]}/new.jpg`), /row-level security/);
  for (const name of ["new.jpg", `x/${WHO.chitra}/new.jpg`, `${WHO.asha}/${WHO.chitra}/new.jpg`, `/${WHO.chitra}/new.jpg`, `${WHO.chitra}x/new.jpg`]) for (const box of ["offers", "study"]) await refused(put(as, "chitra", box, name), /row-level security/);
}));

test("the file of a hidden study paper closes with it", () => world(async ({ as, at }) => {
  const q = ["select 1 from storage.objects where bucket_id = 'study' and name = $1", [at.file.study.bala]];
  for (const p of people("bala", "posts", "owner")) await nothing(as(p).rows(...q)); for (const p of ["bala", "posts", "owner"]) assert.equal((await as(p).rows(...q)).length, 1);
}));

test("the card of a man is opened by the team member for it; after the check nobody opens it", () => world(async ({ as, at, sql }) => {
  const name = `${WHO.dev}/cardofdev0001.jpg`; await sql("insert into storage.objects (bucket_id, name) values ('cards', $1)", [name]); await sql("update public.student_ids set card = $1 where person = $2", [name, WHO.dev]);
  const can = async () => { const l = []; for (const p of people("dev")) if ((await as(p).rows("select 1 from storage.objects where bucket_id = 'cards' and name = $1", [name])).length) l.push(p); return l; };
  assert.deepEqual(await can(), ["ids", "owner"]); await as("ids").call("id_decide", { who: WHO.dev, yes: true, reason: "" }); assert.deepEqual(await can(), []);
  await as("kavita").call("id_decide", { who: WHO.asha, yes: false, reason: "not clear" }); await nothing(as("kavita").rows("select 1 from storage.objects where bucket_id = 'cards' and name = $1", [at.file.cards.asha]));
}));

test("the boxes themselves cannot be changed", () => world(async ({ as }) => {
  for (const p of EVERYBODY) { await nothing(as(p).rows("select * from storage.buckets")); await nothing(as(p).run("update storage.buckets set public = true")); await nothing(as(p).run("delete from storage.buckets")); await refused(as(p).run("insert into storage.buckets (id, name, public) values ('mine', 'mine', true)"), /row-level security/); }
}));
