// Checks the Pantnagar Campus app's storage and calculations without a browser: node --test tools/app.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const box = { crypto: globalThis.crypto, URLSearchParams };
box.window = box;
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(root, "campus/app/logic.js"), "utf8"), box);
const A = box.CampusApp;
const memory = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };
const plain = (v) => JSON.parse(JSON.stringify(v));
const place = { lat: 29.02, lng: 79.49, name: "Tagore Bhawan" };

test("records are saved, changed, removed, and survive damaged storage", () => {
  const s = memory(), db = A.createStore(s), id = A.newId("R");
  assert.ok(db.put("reports", { id, kind: "light", place, at: 5 }));
  assert.ok(db.put("reports", { ...db.get("reports", id), done: 9 }));
  assert.equal(db.all("reports").length, 1);
  assert.equal(db.get("reports", id).done, 9);
  db.remove("reports", id); assert.equal(db.all("reports").length, 0);
  s.m.set("pantnagar-app:v1:trees", "{broken"); assert.deepEqual(plain(db.all("trees")), []);
});
test("a failed write is reported", () => {
  const db = A.createStore({ getItem: () => null, setItem() { throw new Error("full"); } });
  assert.equal(db.put("trees", { id: "T-1234" }), false);
});
test("backup moves to another phone, never overwrites, and refuses other files", () => {
  const a = A.createStore(memory()), b = A.createStore(memory());
  a.put("trees", { id: "T-AAAA", species: "Neem", place }); a.put("reports", { id: "R-AAAA", kind: "waste", place });
  b.put("trees", { id: "T-AAAA", species: "Mango", place });
  assert.equal(b.restore(a.backup()), 1);
  assert.equal(b.get("trees", "T-AAAA").species, "Mango");
  assert.equal(b.restore(a.backup()), 0);
  for (const bad of ["", "[]", "{}", '{"app":"other"}']) assert.equal(b.restore(bad), null);
  assert.equal(b.restore('{"app":"pantnagar-campus","trees":[null,{"id":"<img>"},{"id":"T-BBBB","girth":"x","health":"??"}]}'), 1);
  assert.equal(b.get("trees", "T-BBBB").health, "Good"); assert.equal(b.get("trees", "T-BBBB").girth, null);
});
test("a tree tag carries the whole record and bad tags are refused", () => {
  const t = A.clean("trees", { id: "T-7K2QMN", species: "Neem (Azadirachta indica)", girth: 142, height: 11.5, health: "Fair", place, at: 1766000000000 });
  const r = A.readTag(new URLSearchParams(A.tagHash(t).split("?")[1]));
  for (const k of ["id", "species", "girth", "height", "health", "at"]) assert.equal(r[k], t[k]);
  assert.ok(Math.abs(r.place.lat - place.lat) < 1e-5);
  assert.equal(A.readTag(new URLSearchParams("s=Neem")), null);
  assert.equal(A.readTag(new URLSearchParams("i=T-1234&a=999&o=79")).place.lat, 90);
});
test("CSV cells cannot run as formulas, and quotes survive", () => {
  const out = A.csv([{ a: '=HYPERLINK("x")', b: 'say "hi", ok', c: -4.5 }], [["a", (r) => r.a], ["b", (r) => r.b], ["c", (r) => r.c]]);
  assert.equal(out, '\ufeffa,b,c\r\n"\'=HYPERLINK(""x"")","say ""hi"", ok",-4.5\r\n');
});
test("food: waste per person and the next amount to cook", () => {
  const m = (o) => A.clean("meals", { id: "F-1234", day: "2026-12-20", meal: "Lunch", mess: "A", people: 200, cooked: 100, left: 12, plate: 8, ...o });
  const s = A.foodStats([m(), m({ people: 100, cooked: 50, left: 6, plate: 4 })]);
  assert.equal(s.gramsEach, 100); assert.equal(s.share, 0.2);
  assert.ok(Math.abs(A.cookFor([m()], 300) - 0.44 * 300 * 1.05) < 1e-9);
  assert.equal(A.foodStats([]), null);
  for (const bad of [{ people: 0 - 0, cooked: "" }, { left: 90, plate: 20 }, { day: "today" }, { people: "" }]) assert.equal(m(bad), null);
});
test("water: reuse is capped by what is treated and by what is needed", () => {
  const r = A.water({ people: 100, perPerson: 100, greyShare: 50, recover: 80, flush: 30, garden: 0, gardenRate: 0 });
  assert.equal(r.used, 10000); assert.equal(r.treated, 4000); assert.equal(r.reused, 3000); assert.equal(r.saved, 0.3); assert.equal(r.tank, 3); assert.equal(r.year, 1095);
  assert.equal(A.water({ people: 100, perPerson: 100, greyShare: 10, recover: 50, flush: 30, garden: 0 }).reused, 500);
  assert.equal(A.water({ people: 0, garden: 0 }).saved, 0);
});
test("no dues is complete only when every office has cleared", () => {
  const d = (...st) => A.duesState(A.clean("dues", { id: "D-1234", steps: st.map((state, i) => ({ office: "O" + i, state })) }));
  assert.equal(d("clear", "waiting").all, false); assert.equal(d("clear", "held").held, 1); assert.equal(d("clear", "clear").all, true); assert.equal(d().all, false);
});
test("GeoJSON has longitude first and only records with a place", () => {
  const g = JSON.parse(A.geojson([{ id: "a", place }, { id: "b", place: null }]));
  assert.equal(g.features.length, 1); assert.deepEqual(g.features[0].geometry.coordinates, [79.49, 29.02]);
});
