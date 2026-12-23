// Sends notifications. GET gives the app the public key. POST comes from the database only (see the notifications migration).
import { encrypt, newKey, vapid } from "./webpush.js";

const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CONTACT = "https://teerthasrirathod.github.io/gbpuat-pantnagar-digital-twin/app/";
const CORS = { "Access-Control-Allow-Origin": "https://teerthasrirathod.github.io", "Access-Control-Allow-Headers": "apikey, authorization, content-type", "Access-Control-Allow-Methods": "GET" };
const rpc = async (name: string, args: unknown = {}) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
};
const reply = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const same = (a: string, b: string) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const c = await rpc("push_config");
    if (req.method === "GET") {
      if (c.public) return reply({ key: c.public });
      const k = await newKey(); return reply({ key: await rpc("push_set_key", { pub: k.pub, priv: k.priv }) });
    }
    if (req.method !== "POST" || !same(req.headers.get("x-hook") || "", c.hook) || !c.public) return reply({ error: "no" }, 403);
    const { what, id, page } = await req.json(), job = await rpc("push_job", { what, row_id: String(id), page: Number(page) || 0 });
    if (!job) return reply({ sent: 0 });
    const text = JSON.stringify({ title: job.title, body: job.body, url: job.url, tag: job.tag }), signed = new Map<string, Promise<string>>(), gone: string[] = [], list = job.to; let sent = 0, failed = 0;
    const one = async (s: { e: string; k: string; a: string }) => {
      try {
        const o = new URL(s.e).origin; if (!signed.has(o)) signed.set(o, vapid(o, c.public, c.private, CONTACT));
        const r = await fetch(s.e, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000), headers: { Authorization: await signed.get(o)!, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: what === "message" ? "172800" : "86400", Urgency: what === "message" ? "high" : "normal" }, body: await encrypt(text, s.k, s.a) });
        if (r.ok) sent++; else { failed++; if (r.status === 404 || r.status === 410) gone.push(s.e); else console.error("push", o, r.status, (await r.text()).slice(0, 200)); }
      } catch (e) { failed++; console.error("push", String(e).slice(0, 200)); }
    };
    let i = 0; await Promise.all(Array.from({ length: 25 }, async () => { while (i < list.length) await one(list[i++]); }));
    if (gone.length) await rpc("push_gone", { list: gone });
    console.log(JSON.stringify({ what, sent, failed, gone: gone.length })); return reply({ sent, failed });
  } catch (e) { console.error(String(e).slice(0, 300)); return reply({ error: "failed" }, 500); }
});
