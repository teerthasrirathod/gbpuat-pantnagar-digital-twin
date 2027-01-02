// A throwaway database in memory: Postgres itself (PGlite), the stand-ins for Supabase, then every file in supabase/migrations.
// It never opens a connection to anywhere.
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";

const HERE = new URL("./", import.meta.url), FILES = new URL("../../supabase/migrations/", HERE);

// The first files were written while the app was live. Several share a date, and by name alone some come before what they need.
// This is the order they were made in. Newer files follow by name: give two files of one day names that sort the right way.
const FIRST = [
  "20261223_people_and_market", "20261223_notifications", "20261223_register_with_password",
  "20261224_who_you_are_and_groups", "20261224_public_or_private_feedback_dashboard", "20261224_icons_study_groups_surveys", "20261224_talk", "20261224_talk_at_once",
  "20261225_wanted_and_bids", "20261225_proofread_and_direct_messages",
  "20261226_hostels_societies_faces", "20261226_study_papers", "20261226_student_ids", "20261226_team", "20261226_chat", "20261226_more_groups", "20261226_safety",
  "20261226_shops", "20261226_id_by_phone", "20261226_mail_names", "20261226_usage", "20261226_hostels_closed_until_checked", "20261226_survey_for_market",
  "20261227_team_mail",
].map((f) => f + ".sql");

export async function migrations() {
  const all = (await readdir(FILES)).filter((f) => f.endsWith(".sql")).sort();
  const lost = FIRST.filter((f) => !all.includes(f));
  if (lost.length) throw new Error(`Not in supabase/migrations: ${lost.join(", ")}. If it has a new name, change it in tools/db/database.mjs too.`);
  return [...FIRST, ...all.filter((f) => !FIRST.includes(f))];
}

export async function build() {
  const db = await PGlite.create();
  await db.exec(await readFile(new URL("stand-in.sql", HERE), "utf8"));
  for (const f of await migrations()) {
    // pg_net cannot be loaded here; stand-in.sql has its one function that is used.
    const sql = (await readFile(new URL(f, FILES), "utf8")).replace("create extension if not exists pg_net;", "");
    try { await db.exec(sql); } catch (e) { await db.close(); throw new Error(`${f}: ${e.message}`, { cause: e }); }
  }
  return db;
}
