// Everybody tries everything: each table, and each function with many arguments, also those that will be added later.
// Afterwards nobody may have seen a word that is not theirs, and no ordinary person may have changed a thing of somebody else.
import test from "node:test";
import assert from "node:assert/strict";
import { world, drive, EVERYBODY, NOBODY, TEAM, WHO, SECRET, mail, phone } from "./people.mjs";

// Who may meet each of the secret words (people.mjs says where they stand). Everybody may see their own email address; a phone number nobody.
const MAY = {
  direct: ["asha", "bala"], offer: ["asha", "bala"], bid: ["asha", "bala"], closed: ["asha", "meera"], klass: ["asha"], hidden: ["asha"],
  feedback: TEAM, report: ["posts", "owner"], offerReport: [], survey: ["news", "owner"], mail: ["asha", ...TEAM], talk: ["asha", "posts", "owner"], paper: ["bala", "posts", "owner"],
  ashaNum: ["asha", "kavita"], devNum: ["dev", "ids", "owner"], balaNum: ["bala"], push: [], card: ["asha", "kavita", "owner"],   // the owner gets the address of a card to delete it, and cannot open it
  devPaper: ["dev", "people", "owner"], claimsPaper: ["claims", "people", "owner"], pickup: ["asha", "dev"], position: ["asha", "dev"], rideReport: ["people", "owner"], rideWords: [],
};
// People without any power over others in this story. What they do may change only what is theirs.
const ORDINARY = [NOBODY, "bala", "chitra", "meera", "dev", "blocked", "newcomer", "claims"];

// Deleting one's own account or offer takes along what others attached to it. profile.test.mjs and market.test.mjs look at these.
const TAKES_ALONG = ["delete_me", "delete from offers"];

const q = (v) => (v === null ? "null" : `'${String(v).replaceAll("'", "''")}'`);
const PLACE = '{"lat": 29.0265, "lng": 79.4885, "name": "Library"}';
const LONG = 32;   // at most so many different calls of one function for each person

// Good arguments, by the name of the argument, else by its type. A new function that needs something else: add it here.
const values = (at, me) => ({
  k: [`p.${WHO.asha}`, `p.${WHO.bala}`, `${at.offer}.${WHO.bala}`, `${at.want}.${WHO.asha}`, `g.${at.closed}`, `g.${at.klass}`, `g.${at.campus}`], msg: [at.direct, at.message, at.post, at.classPost],
  who: [WHO.asha, WHO.bala, me, WHO.dev, WHO.claims, null], other: [WHO.asha, WHO.bala, WHO.claims], s: [at.closed, at.klass, at.women, at.men, at.campus, at.survey], hostel: [at.women, at.men], "w:uuid": [at.want], "w:text": ["tea"], post: [null, at.talk, at.said],
  kind: ["offer", "post", "talk"], "id:text": [at.offer, at.post, at.hiddenPost, at.talk, at.said], what: ["keep", "remove", "block"], tab: ["home", "all", "media", "mine", "waiting", "alumni"],
  c: ["PHY101"], who_as: ["student"], dept: ["Physics", "Chemistry"], q: ["Example", "private@", "asha"], words: ["hello there"], title: ["A new group"], why: ["study"], about_it: [""], reason: ["fake"], face: ["👍"], how: ["order", "open"], mail: [mail("bala")],
  new_title: ["Helper"], new_powers: ["{posts,people,news,ids_m}"], num: [SECRET.ashaNum, "5170499"], joined: [2025], sex: ["f", "m"], card: [""], regarding: [""], pics: ["{}"], url: [""], place: [""], year: [null], before: [null], old: [""], pic: [""], once: [null], reply_to: [null],
  e: ["https://fcm.googleapis.com/another"], "k:push_on": ["k".repeat(87)], "a:text": ["a".repeat(22)], "a:jsonb": ["{}"], t: ["000000000"], n: [at.order, "00000000-0000-4000-8000-000000000901"], shop: [at.shop, null], items: ['[{"n": "Tea", "q": 2}]'], v: ['{"name": "Mine", "kind": "food", "agreed": true, "live": true}'],
  amount: [5], in_days: [3], days: [30], report: [at.report], seen: [true], lateral_entry: [false], version: ["2026-12-28"], age: ["adult"],
  // rides (people.mjs, drive)
  ride: [at.ride, at.oldRide], offer: [at.asked], "code:ride_start": [at.code, "0000"], "what:ride_decide": ["ok", "no", "stopped"], "who:ride_decide": [WHO.dev, WHO.claims], "report:ride_report_close": [at.rideReport], "a:ride_quote": [PLACE], "a:ride_ask": [PLACE], b: ['{"lat": 29.0205, "lng": 79.4935, "name": "Tagore"}'], heads: [1], stars: [5], device: ["three"], called: ["Somebody Else"], number: ["UK06 X 9"],
  ...Object.fromEntries(["licence", "registration", "insurance"].map((k, i) => [k, [...new Set([(at.papers[Object.keys(WHO).find((w) => WHO[w] === me)] ?? at.papers.dev)[i], at.papers.dev[i]])]])), lat: [29.0222, null], lng: [79.49], heading: [1], speed: [1], "double precision": [1],
  uuid: [WHO.asha, WHO.bala, at.closed, at.offer, at.talk, at.survey], "uuid[]": [`{${Object.values(WHO)}}`], boolean: [true, false], bigint: [at.direct, at.message, at.post, at.shop], integer: [1, 30], text: ["Example", "", WHO.asha, `p.${WHO.asha}`], jsonb: ["{}"], "text[]": ["{}"], numeric: [5], "timestamp with time zone": [null],
});

function calls(fns, at, me) {
  const good = values(at, me), out = [];
  for (const { f, args, types, writes } of fns) {
    const lists = args.map((a, i) => { const l = good[`${a}:${f}`] ?? good[`${a}:${types[i]}`] ?? good[a] ?? good[types[i]]; assert.ok(l, `tools/db/sweep.test.mjs needs example values for "${a} ${types[i]}" of ${f}`); return l; });
    const all = lists.reduce((n, l) => n * l.length, 1), step = Math.max(1, all / LONG);
    for (let x = 0; x < all; x += step) { let n = Math.floor(x); const v = lists.map((l) => { const y = l[n % l.length]; n = Math.floor(n / l.length); return y; }); out.push([f, `select jsonb_agg(t)::text from public.${f}(${v.map((y, i) => `${args[i]} => ${q(y)}::${types[i]}`).join(", ")}) t`, writes]); }
  }
  return out;
}

// What belongs to others than `me`, in one line of text; also everybody's rights, mine included.
const others = (me) => {
  const id = q(me), rows = (t, whose, cols, more = "true") => `(select jsonb_agg(jsonb_build_array(${cols}) order by ${cols}) from ${t} where ${whose} is distinct from ${id}::uuid and ${more})`;
  return `select md5(concat_ws('|', (select jsonb_agg(jsonb_build_array(id, admin, confirmed, blocked, university_email, email) order by id) from public.profiles), (select jsonb_agg(to_jsonb(t) - 'told' order by person) from public.team t), ${[
    rows("public.profiles", "id", "id, name, role, college, about, seen_as, icon, ticks, lastseen"), rows("public.direct", "sender", "id, body, photo, gone_at, edited_at"), rows("public.messages", "sender", "id, body, photo, gone_at, edited_at"), rows("public.posts", "author", "id, body, hidden, gone_at, edited_at"),
    rows("public.student_ids", "person", "person, num, space, state, card"), rows("public.space_members", "person", "space, person"), rows("public.space_admins", "person", "space, person"), rows("public.space_asks", "person", "space, person"), rows("public.spaces", "owner", "id, name, owner, gate, sex", "kind in ('made', 'hostel')"),
    rows("public.offers", "owner", "id, title, note, price, open, hidden"), rows("public.bids", "bidder", "want, bidder, price, days, note"), rows("public.shop_taps", "person", "id, total, spent"), rows("public.push_subs", "person", "endpoint, person"),
    rows("public.feedback", "person", "id, body"), rows("public.survey_answers", "person", "survey, person, answers"), rows("public.person_reports", "by", "id, body, state"), rows("public.team_mail", "person", "id, body, from_team"), rows("public.talk", "person", "id, body, hidden, ok"), rows("public.study_papers", "person", "id, body, hidden"),
    rows("private.direct_blocks", "by", "by, who"), rows("storage.objects", "owner", "bucket_id, name, metadata"), rows("private.ride_drivers", "person", "person, name, tag, state, note, duty, phone, lat, licence, registration, insurance"), rows("private.ride_reports", "by", "id, why, note, closed_at"),
    `(select jsonb_agg(jsonb_build_array(r.id, r.state, r.driver, r.from_lat, r.code, r.driver_stars, r.rider_stars) order by r.id) from private.rides r where ${id}::uuid is distinct from r.student and ${id}::uuid is distinct from r.driver)`, "(select jsonb_agg(person) from private.ride_testers)", "(select on_ from private.ride_switch)", "(select jsonb_agg(jsonb_build_array(id, name, menu, live) order by id) from public.shops)", "(select jsonb_agg(word order by word) from private.held_words)",
  ].join(", ")}))`;
};

// Runs a list of calls as one person, inside the database because there are thousands. Each call is undone at once.
const RUNNER = `create schema trial; create function trial.run(who text, claims text, list text[], writes boolean[], secrets text[], mark text) returns table (nr int, worked boolean, leaked text[], moved boolean) language plpgsql as $f$
declare got text; first text; now_ text; begin
  if mark <> '' then execute mark into first; end if;
  for i in 1 .. cardinality(list) loop
    nr := i; got := null; now_ := first; worked := false;
    begin
      perform set_config('role', who, true), set_config('request.jwt.claims', claims, true);
      if list[i] ~ '^select' then execute list[i] into got; else execute list[i]; end if;
      perform set_config('role', 'none', true); if mark <> '' and writes[i] then execute mark into now_; end if;
      raise exception 'undo' using errcode = 'TR000';
    exception when sqlstate 'TR000' then worked := true; when others then null; end;
    leaked := array(select s from unnest(secrets) s where position(s in got) > 0); moved := now_ is distinct from first;
    return next;
  end loop;
end $f$`;

const HOW = `select p.proname f, p.provolatile = 'v' writes, coalesce(p.proargnames[1:p.pronargs], '{}') args, array(select format_type(x, null) from unnest(p.proargtypes) x) types from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' order by 1`;
const COLUMNS = `select c.oid::regclass::text t, array_agg(quote_ident(a.attname) order by a.attnum) filter (where has_column_privilege('authenticated', c.oid, a.attnum, 'select')) see, jsonb_object_agg(a.attname, format_type(a.atttypid, null)) filter (where has_column_privilege('authenticated', c.oid, a.attnum, 'update')) change
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped where c.relkind in ('r', 'p', 'v', 'm') and (c.relnamespace = 'public'::regnamespace or c.oid = 'storage.objects'::regclass) group by c.oid order by 1`;

const secrets = (who) => [...Object.entries(MAY).filter(([, l]) => !l.includes(who)).map(([s]) => SECRET[s]), ...Object.keys(WHO).flatMap((p) => (p === who ? [phone(p)] : [mail(p), phone(p)]))];

test("nobody sees or changes what is not theirs, whatever they call", () => world(async ({ db, as, at: base, sql }) => {
  const at = { ...base, ...(await drive({ as, sql, at: base })) }; await db.exec(RUNNER); const fns = await sql(HOW), tables = await sql(COLUMNS), used = new Set(), bad = [];
  assert.deepEqual(Object.keys(SECRET).filter((s) => !MAY[s]), []);
  for (const who of EVERYBODY) {
    const me = WHO[who] ?? null, list = calls(fns, at, me);
    for (const { t, see, change } of tables) {
      if (see) list.push([t, `select jsonb_agg(t)::text from (select ${see} from ${t}) t`, false]); list.push([t, `delete from ${t}`, true]);
      for (const [c, type] of Object.entries(change ?? {})) list.push([t, `update ${t} set ${c} = ${{ boolean: `not ${c}`, text: "'zzz'", integer: "2020", numeric: "7", jsonb: "'{}'", uuid: "gen_random_uuid()" }[type] ?? c}`, true]);
    }
    const r = await sql("select * from trial.run($1, $2, $3, $4, $5, $6)", [me ? "authenticated" : "anon", JSON.stringify(me ? { sub: me, role: "authenticated" } : { role: "anon" }), list.map((c) => c[1]), list.map((c) => c[2]), secrets(who), ORDINARY.includes(who) ? others(me) : ""]);
    for (const { nr, worked, leaked, moved } of r) { const [f, call] = list[nr - 1]; if (worked) used.add(f); if (leaked.length) bad.push(`${who} saw "${leaked.join('", "')}": ${call}`); if (moved && !TAKES_ALONG.some((x) => call.includes(x))) bad.push(`${who} changed something of another: ${call}`); }
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} calls`);
  // A function that never ran was not tested at all.
  assert.deepEqual(fns.map((x) => x.f).filter((f) => !used.has(f) && !["push_config", "push_gone", "push_job", "push_set_key"].includes(f)), [], "these never worked for anybody: give them better example values above");
}));

test("every secret can be found by those who may see it, so the search above would notice it", () => world(async (w) => {
  const { sql } = w; await drive(w);
  for (const s of Object.values(SECRET)) { let n = 0; for (const { t } of await sql("select c.oid::regclass::text t from pg_class c where c.relkind = 'r' and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace, 'storage'::regnamespace)")) n += (await sql(`select count(*)::int n from ${t} x where position($1 in x::text) > 0`, [s]))[0].n; assert.ok(n > 0, s); }
}));
