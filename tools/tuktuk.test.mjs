// Checks the tuk-tuk radar's logic on the real campus data, without a browser: node --test tools/tuktuk.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { isSecretKey, liteCampus, packCampus, readCampus, unpackCampus } from "./tuktuk_site.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const D = readCampus(root);
const box = { crypto: globalThis.crypto, console, setInterval, clearInterval, setTimeout, atob, Date, Math, addEventListener() {}, navigator: { onLine: true } };
box.window = box;
vm.createContext(box);
for (const f of ["radarGeo.js", "radarSync.js"]) vm.runInContext(fs.readFileSync(path.join(root, "campus/tuktuk", f), "utf8"), box);
const TT = box.TukTuk, geo = TT.createGeo(D);

test("projection matches the twin and reverses", () => {
  const [x, z] = geo.toXZ(29.0305, 79.5035);
  assert.ok(Math.abs(z + 0.01 * 110540) < 0.01 && Math.abs(x - 0.01 * 111320 * Math.cos((29.0205 * Math.PI) / 180)) < 0.01);
  const [la, lo] = geo.toLL(x, z);
  assert.ok(Math.abs(la - 29.0305) < 1e-9 && Math.abs(lo - 79.5035) < 1e-9);
});
test("all eight one-tap destinations exist in the campus data, in the light copy too", () => {
  const want = ["Chotti Market", "CBSH", "College of Technology", "Tagore Bhawan", "Library", "Stadium", "Hospital", "Nagla"];
  assert.deepEqual([...geo.popular.map((p) => p.label)], want);
  const lite = TT.createGeo(liteCampus(D));
  assert.deepEqual([...lite.popular.map((p) => p.label)], want);
  assert.equal(lite.places.length, geo.places.length);
});
test("the two small map files hold exactly the light copy", () => {
  const wire = (v) => JSON.parse(JSON.stringify(v)), L = wire(liteCampus(D)), { core, blocks } = wire(packCampus(D)), C = unpackCampus(core);
  for (const f of blocks) for (let i = 2; i < f.length; i++) f[i] += f[i - 2];
  const plain = (b) => !b.n && b.t === "b";
  assert.deepEqual(C.graph, L.graph);
  assert.deepEqual([C.roads, C.areas, C.water, C.pois, C.meta], [L.roads, L.areas, L.water, L.pois, L.meta]);
  assert.deepEqual(C.buildings, L.buildings.filter((b) => !plain(b)));
  assert.deepEqual(blocks, L.buildings.filter(plain).map((b) => b.r[0]));
});
test("road distance is at least the straight line, symmetric, and finite in the core", () => {
  const P = geo.popular;
  for (const a of P) for (const b of P) {
    const d = geo.distancesFrom(a.x, a.z)(b.x, b.z), e = geo.distancesFrom(b.x, b.z)(a.x, a.z);
    assert.ok(d >= Math.hypot(a.x - b.x, a.z - b.z) - 1e-6 && Number.isFinite(d), `${a.label} to ${b.label}: ${d}`);
    if (a.kind === "hostel" && b.kind === "hostel") assert.ok(Math.abs(d - e) < 400);
  }
});
test("the soonest free tuk-tuk is asked first, then the next one", () => {
  const t = (id, min, o = {}) => ({ id, min, d: min * 250, seats: "empty", dir: "stopped", to: [], age: 3, ...o });
  const list = [t("far", 9), t("full", 1, { seats: "full" }), t("quiet", 1, { age: 50 }), t("busy", 2, { to: ["w9"] }), t("near", 3), t("away", 3, { dir: "away" })];
  const pick = (tried) => TT.pickTuk(list.slice(), tried, 1e6);
  assert.equal(pick({}).id, "near");
  assert.equal(pick({ near: 1e6 - 1000 }).id, "away");
  assert.equal(pick({ near: 1e6 - 95e3 }).id, "near");
  assert.equal(pick({ near: 1e6 - 3, away: 1e6 - 9, busy: 1e6 - 2, far: 1e6 - 1 }).id, "away");
  assert.equal(TT.pickTuk([list[1], list[2]], {}, 1e6), null);
});
test("a made-up tuk-tuk that says yes really arrives", () => {
  let last = {};
  const sim = TT.createSim(geo, (ev, p) => { if (ev === "ping") last[p.id] = p; }), at = geo.popular.find((p) => p.label === "Library"), r = geo.nearestRoad(at.x, at.z, 300, true);
  sim.come("sim-1", "wait-1", r.x, r.z);
  const c = sim.cars[1], d0 = c.goal(...[geo.GN[geo.GE[c.k][0] * 2], geo.GN[geo.GE[c.k][0] * 2 + 1]]);
  for (let i = 0; i < 900 && !c.there; i++) sim.step(1);
  const v = geo.GE[c.k][c.dir > 0 ? 0 : 1];
  assert.ok(c.there && c.goal(geo.GN[v * 2], geo.GN[v * 2 + 1]) < Math.min(80, d0), "arrives");
});
test("direction: coming, leaving, parked", () => {
  const dist = (x) => Math.abs(x), at = (x, heading, speed) => ({ x, z: 0, heading, speed });
  assert.equal(TT.direction([{ d: 500 }, { d: 420 }], at(420, 270, 5), dist), "toward");
  assert.equal(TT.direction([{ d: 300 }, { d: 380 }], at(380, 90, 5), dist), "away");
  assert.equal(TT.direction([{ d: 300 }], at(300, 270, 5), dist), "toward");
  assert.equal(TT.direction([{ d: 300 }], at(300, 90, 5), dist), "away");
  assert.equal(TT.direction([{ d: 300 }, { d: 302 }], at(300, 90, 0.2), dist), "stopped");
  assert.equal(TT.etaMin(1260, 0), 5);
});
test("demo tuk-tuks stay on roads a tuk-tuk can use", () => {
  const sim = TT.createSim(geo, () => {}), drive = sim.driver();
  assert.ok(sim.ok.size > 200);
  for (const c of sim.cars) assert.ok(geo.drivable[c.k]);
  const f = drive();
  assert.ok(geo.inside(f.lat, f.lng) && geo.nearestRoad(...geo.toXZ(f.lat, f.lng), 5, true));
});
test("nearby waiting students make one stop", () => {
  const g = geo.cluster([{ id: "a", x: 0, z: 0, n: 2 }, { id: "b", x: 30, z: 10, n: 1 }, { id: "c", x: 400, z: 0, n: 4 }]);
  assert.deepEqual([...g.map((c) => c.n)], [3, 4]);
});
test("messages from strangers are cleaned or dropped", () => {
  const p = { id: "abc", lat: 29.02, lng: 79.49, tag: "<img src=x>" + "A".repeat(50), name: "R\u0000am", seats: "lots", speed: 9e9, heading: -90 };
  const c = TT.cleanPing(p, geo.inside);
  assert.ok(c.tag.length <= 14 && !/[<>]/.test(c.tag) && c.name === "Ram" && c.seats === "empty" && c.speed === 25 && c.heading === 270);
  for (const bad of [null, {}, { ...p, id: "a b" }, { ...p, lat: 12 }, { ...p, lat: NaN }, { ...p, lng: "79.4" }]) assert.equal(TT.cleanPing(bad, geo.inside), null);
  assert.equal(TT.cleanWait({ id: "abc", lat: 29.02, lng: 79.49, n: 99, left: 1e9 }, geo.inside).left, 600);
  assert.equal(TT.cleanWait({ id: "abc", lat: 29.02, lng: 79.49, n: 99 }, geo.inside).n, 4);
});
test("late messages, own echoes and endings", () => {
  const s = TT.createSync({ inside: geo.inside }), p = { id: "abc", lat: 29.02, lng: 79.49, seats: "few", ts: 2000 };
  s.receive("ping", p); s.receive("ping", { ...p, seats: "full", ts: 1000 });
  assert.equal(s.tuks.get("abc").seats, "few");
  s.receive("off", { id: "abc" }); assert.equal(s.tuks.size, 0);
  s.own("abc"); s.receive("ping", p); assert.equal(s.tuks.size, 0);
  s.destroy();
});
test("secret Supabase keys are refused", () => {
  const jwt = (role) => "x." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".y";
  for (const f of [isSecretKey, TT.isSecretKey]) { assert.equal(f(jwt("service_role")), true); assert.equal(f("sb_secret_1"), true); assert.equal(f(jwt("anon")), false); assert.equal(f("sb_publishable_1"), false); }
});
