// What the student's phone read on the card: shown to the person who decides, cleaned, and deleted with the decision. Goes into tools/db/.
import test from "node:test"; import assert from "node:assert/strict"; import { world, refused, EVERYBODY, NOBODY, WHO } from "./people.mjs";
test("what the card says reaches the person who decides, and nobody else", () => world(async ({ as, at, sql }) => {
  const claim = (more) => as("dev").call("id_claim", { num: "5170452", joined: 2025, sex: "m", lateral_entry: false, hostel: at.men, seen: false, ...more }), seen = async (p = "ids") => (await as(p).call("id_list")).find((r) => r.person === WHO.dev)?.card_says, kept = async () => (await sql("select card_says c from public.student_ids where person = $1", [WHO.dev]))[0].c;
  assert.deepEqual(await seen(), {}); await claim({ card_says: { name: true, course: "B.Sc. Agriculture", year: 2025, other: "x" } }); assert.deepEqual(await seen(), { name: true, course: "B.Sc. Agriculture", year: 2025 }); assert.ok(await seen("owner"));
  for (const p of EVERYBODY) if (![NOBODY, "ids", "owner"].includes(p)) assert.equal(await seen(p), undefined, p); for (const p of EVERYBODY) await refused(as(p).run("select card_says from public.student_ids"));
  await claim({}); assert.equal((await seen()).name, true, "the same details keep it"); await claim({ num: "5170453" }); assert.deepEqual(await seen(), {}, "a new number does not");
  let n = 0; for (const [bad, good] of [[{ name: "yes", year: "2025", course: 5 }, { name: false, course: "5" }], [{ year: 1e9 }, { name: false }], [[1], {}], ["x", {}], [{ course: "c".repeat(900) }, { name: false, course: "c".repeat(80) }]]) { await claim({ num: String(5170454 + n++), card_says: JSON.stringify(bad) }); assert.deepEqual(await seen(), good, JSON.stringify(bad).slice(0, 40)); }
  await claim({ card_says: { name: true } }); await as("ids").call("id_decide", { who: WHO.dev, yes: false, reason: "You do not live in this hostel." }); assert.deepEqual(await kept(), {}, "deleted with the decision"); assert.equal((await as("dev").call("id_mine"))[0].why, "You do not live in this hostel.");
}));
test("the phone's word opens no hostel", () => world(async ({ as, at }) => {
  assert.equal((await as("chitra").call("id_claim", { num: "5170400", joined: 2025, sex: "f", lateral_entry: false, hostel: at.women, seen: false, card_says: { name: true, year: 2025 } }))[0].id_claim, "waiting");
}));
