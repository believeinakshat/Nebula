// A real Postgres inside Node, with the small part of Supabase that setup.sql leans on.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const STANDIN = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, secret text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated; -- like older Supabase projects`;

export async function openDb(folder) {
  const db = new PGlite(folder);
  const { rows } = await db.query("select to_regclass('public.agencies') is null as fresh");
  if (rows[0].fresh) {
    await db.exec(STANDIN);
    await db.exec(readFileSync(new URL("../../supabase/setup.sql", import.meta.url), "utf8"));
  }
  return db;
}
/** Runs one query the way Supabase does for a signed-in person, or for a visitor without an account. */
export const as = (db, uid, sql, args = []) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.uid', $1, true)", [uid ?? ""]);
  await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
  return (await tx.query(sql, args)).rows;
});
