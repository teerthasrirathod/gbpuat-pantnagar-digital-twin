// Every table, function, view and file rule, also those of the future: nothing is open by accident.
import test from "node:test";
import assert from "node:assert/strict";
import { world } from "./people.mjs";

// Functions that a logged-out person may call. Before you add one: what does it tell somebody who has no account?
const OPEN = [
  "chat_tick(text)",   // a closed phone says "arrived"; nothing comes back
  "shops_list()",      // the 3D map shows shops to everybody, without their phone numbers
  "crash_note(text,text,integer,text,text,text)",   // a broken screen is reported without a login; nothing comes back
];
// Only the push function on the server may call these.
const SERVER = ["push_config()", "push_gone(text[])", "push_job(text,text,integer)", "push_set_key(text,jsonb)"];
// Files in these boxes open for anyone who has the address.
const OPEN_BOXES = ["offers", "talk"];

const FIND = {
  "a table without row level security": `select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity`,
  "a view (it passes over the rules of its tables)": `select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm', 'f') and not coalesce('security_invoker=true' = any (c.reloptions), false)`,
  "a table or view that logged-out people have a right to": `select c.relname from pg_class c, unnest(array['select', 'insert', 'update', 'references']) r
    where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relkind in ('r', 'p', 'v', 'm', 'f') and (has_any_column_privilege('anon', c.oid, r) or has_table_privilege('anon', c.oid, 'delete') or has_table_privilege('anon', c.oid, 'truncate'))`,
  "a table that anybody with an account may empty (truncate passes over the rules)": `select c.relname from pg_class c where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relkind in ('r', 'p') and has_table_privilege('authenticated', c.oid, 'truncate')`,
  "a private table that the app can reach": `select c.relname from pg_class c, unnest(array['select', 'insert', 'update']) r where c.relnamespace = 'private'::regnamespace and c.relkind in ('r', 'p', 'v', 'm') and (has_any_column_privilege('authenticated', c.oid, r) or has_table_privilege('authenticated', c.oid, 'delete'))`,
  "a function that logged-out people can call and that is not on the list": `select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') and p.oid::regprocedure::text <> all ('{${OPEN.map((f) => `"${f}"`)}}')`,
  "a function for the server that others can call": `select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'push\\_%' and p.proname not in ('push_on', 'push_off')) and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`,
  "a function with higher rights and no search_path": `select p.oid::regprocedure::text from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef and not coalesce('search_path=""' = any (p.proconfig), false)`,
  "a rule that is not only for people with an account": `select schemaname || '.' || tablename || ': ' || policyname from pg_policies where schemaname in ('public', 'storage') and roles <> '{authenticated}'`,
  "a file rule that does not name its box": `select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and coalesce(qual, with_check) !~ '^\\(\\(bucket_id = ''[a-z_]+''::text\\) AND '`,
  "a box that is open to anyone with the address": `select id from storage.buckets where public and id <> all ('{${OPEN_BOXES}}')`,
};
const look = async (sql) => Object.fromEntries(await Promise.all(Object.entries(FIND).map(async ([k, q]) => [k, [...new Set((await sql(q)).flatMap((r) => Object.values(r)))]])));

for (const k of Object.keys(FIND)) test(`there is not ${k}`, () => world(async ({ sql }) => assert.deepEqual((await look(sql))[k], [])));

test("the lists above name only what exists", () => world(async ({ sql }) => {
  const all = (await sql("select p.oid::regprocedure::text f from pg_proc p where p.pronamespace = 'public'::regnamespace")).map((r) => r.f);
  assert.deepEqual([...OPEN, ...SERVER].filter((f) => !all.includes(f)), []);
  assert.deepEqual((await sql("select id from storage.buckets order by id")).map((r) => r.id), ["cards", "chat", "driver_papers", "offers", "study", "talk"], "a new box needs tests in files.test.mjs, and a place in C.BOXES in cloud.js");
}));

// The check itself is checked: each mistake that a new migration could make has to be found.
for (const [k, mistake, name] of [
  ["a table without row level security", "create table public.oops (a int)", "oops"],
  ["a table or view that logged-out people have a right to", "create table public.oops (a int); alter table public.oops enable row level security", "oops"],
  ["a table that anybody with an account may empty (truncate passes over the rules)", "create table public.oops (a int)", "oops"],
  ["a view (it passes over the rules of its tables)", "create view public.oops as select * from public.direct", "oops"],
  ["a private table that the app can reach", "grant select on private.push_config to authenticated", "push_config"],
  ["a function that logged-out people can call and that is not on the list", "create function public.oops() returns int language sql as 'select 1'", "oops()"],
  ["a function that logged-out people can call and that is not on the list", "create function public.oops() returns int language sql as 'select 1'; revoke all on function public.oops() from anon", "oops()"],   // still open through `public`
  ["a function for the server that others can call", "grant execute on function public.push_config() to authenticated", "push_config()"],
  ["a function with higher rights and no search_path", "create function private.oops() returns int language sql security definer as 'select 1'", "private.oops()"],
  ["a rule that is not only for people with an account", "create policy oops on public.offers for select using (true)", "public.offers: oops"],
  ["a file rule that does not name its box", "create policy oops on storage.objects for select to authenticated using (true)", "oops"],
  ["a box that is open to anyone with the address", "update storage.buckets set public = true where id = 'cards'", "cards"],
]) test(`it would find: ${mistake}`, () => world(async ({ db, sql }) => { await db.exec(mistake); assert.ok((await look(sql))[k].includes(name)); }));
