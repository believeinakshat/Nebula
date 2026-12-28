// Try real accounts without Supabase: a small stand-in for its login service, on this computer only.
//   npm run logins            starts it together with Nebula on port 3001
//   npm run logins -- --only  just the stand-in, with nothing kept afterwards (used by checks)
// To join the platform team, sign up and open http://127.0.0.1:54321/staff?email=you@example.test
// AI scoring needs a Claude key in ANTHROPIC_API_KEY. The checks use a pretend Claude instead.
// Emails aren't sent. They show up at http://127.0.0.1:54321/inbox
import { spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { answer, toClaude, Told } from "../src/server/score.ts";
import { as, asService, openDb } from "../tests/support/db.mjs";
import { fakeClaude } from "../tests/support/claude.mjs";

const only = process.argv.includes("--only");
const PORT = only ? 54322 : 54321; // checks never touch the accounts you try things with
if (!only) mkdirSync(".local", { recursive: true });
const db = await openDb(only ? undefined : ".local/db");
const key = randomBytes(32);
const links = new Map(); // one-time email links
const refresh = new Map();
const inbox = [];

const b64 = (x) => Buffer.from(x).toString("base64url");
const sign = (text) => createHmac("sha256", key).update(text).digest("base64url");
const token = (uid) => { const t = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify({ sub: uid, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }))}`; return `${t}.${sign(t)}`; };
const whose = (req) => {
  const [a, b, c] = (req.headers.authorization ?? "").replace("Bearer ", "").split(".");
  if (!c || sign(`${a}.${b}`) !== c) return null;
  const x = JSON.parse(Buffer.from(b, "base64url"));
  return x.exp > Date.now() / 1000 ? x.sub : null;
};
const hash = (password, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
const fits = (password, kept) => !!kept && timingSafeEqual(Buffer.from(hash(password, kept.split(":")[0])), Buffer.from(kept));
const one = async (sql, args) => (await db.query(sql, args)).rows[0];
const person = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.email_confirmed_at, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() });
const session = (u) => { const r = randomUUID(); refresh.set(r, u.id); return { access_token: token(u.id), refresh_token: r, token_type: "bearer", expires_in: 3600, user: person(u) }; };
const mail = (u, type, to) => { const id = randomUUID(); links.set(id, { uid: u.id, type, to }); inbox.unshift({ to: u.email, type, link: `http://127.0.0.1:${PORT}/auth/v1/verify?token=${id}` }); };
const safe = (s) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
class Refused extends Error { constructor(status, code, message = code) { super(message); this.status = status; this.code = code; } }

const routes = {
  "POST signup": async (b, q) => {
    if (b.password.length < 8) throw new Refused(422, "weak_password");
    const old = await one("select * from auth.users where email = $1", [b.email.toLowerCase()]);
    if (old) return person({ ...old, id: randomUUID() }); // says nothing about who has an account
    const u = await one("insert into auth.users (email, secret) values ($1, $2) returning *", [b.email.toLowerCase(), hash(b.password)]);
    mail(u, "signup", q.get("redirect_to"));
    return person(u);
  },
  "POST token": async (b, q) => {
    if (q.get("grant_type") === "refresh_token") {
      const uid = refresh.get(b.refresh_token); refresh.delete(b.refresh_token);
      if (!uid) throw new Refused(400, "refresh_token_not_found");
      return session(await one("select * from auth.users where id = $1", [uid]));
    }
    const u = await one("select * from auth.users where email = $1", [b.email.toLowerCase()]);
    if (!u || !fits(b.password, u.secret)) throw new Refused(400, "invalid_credentials");
    if (!u.email_confirmed_at) throw new Refused(400, "email_not_confirmed");
    return session(u);
  },
  "POST recover": async (b, q) => { const u = await one("select * from auth.users where email = $1", [b.email.toLowerCase()]); if (u) mail(u, "recovery", q.get("redirect_to")); return {}; },
  "POST logout": async () => ({}),
  "GET user": async (_b, _q, uid) => person(await one("select * from auth.users where id = $1", [uid])),
  "PUT user": async (b, _q, uid) => {
    const u = await one("select * from auth.users where id = $1", [uid]);
    if (fits(b.password, u.secret)) throw new Refused(422, "same_password");
    return person(await one("update auth.users set secret = $2 where id = $1 returning *", [uid, hash(b.password)]));
  },
};

const claude = only ? toClaude("test", `http://127.0.0.1:${PORT}/claude`) : toClaude(process.env.ANTHROPIC_API_KEY);
const desk = (token) => {
  const uid = whose({ headers: { authorization: token } });
  const get = (sql, args) => as(db, uid, `select public.${sql} as x`, args).then((r) => r[0].x, (e) => { throw e.code === "P0001" ? new Told(429, e.message) : e; });
  return { load: () => get("load()"), scores: () => get("scores()"), open: (what) => get("score_open($1)", [what]),
    save: (run, what, rows, spent) => asService(db, "select public.score_save($1, $2, $3, $4)", [run, what, JSON.stringify(rows), JSON.stringify(spent)]) };
};

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const reply = (status, body, type = "application/json") => { res.writeHead(status, { "content-type": type, "access-control-allow-origin": "*", "access-control-allow-headers": "*, authorization, apikey, content-type, x-client-info, x-supabase-api-version", "access-control-allow-methods": "GET, POST, PUT", "access-control-expose-headers": "x-supabase-api-version" }); res.end(type === "text/html" ? body : JSON.stringify(body)); };
  try {
    if (req.method === "OPTIONS") return reply(200, {});
    if (url.pathname === "/inbox.json") return reply(200, inbox);
    if (url.pathname === "/inbox") return reply(200, `<!doctype html><meta charset=utf-8><title>Test inbox</title><body style="font:16px system-ui;max-width:640px;margin:40px auto"><h1>Test inbox</h1><p>Emails Nebula would send. This page only exists on your computer.</p>${inbox.map((m) => `<p><b>${safe(m.to)}</b><br><a href="${safe(m.link)}">${m.type === "signup" ? "Confirm your email" : "Choose a new password"}</a></p>`).join("") || "<p>Nothing yet.</p>"}`, "text/html");
    if (url.pathname === "/staff") { await db.query("insert into public.staff select id from auth.users where email = $1 on conflict do nothing", [url.searchParams.get("email")]); return reply(200, { staff: url.searchParams.get("email") }); }
    let text = ""; for await (const part of req) text += part;
    if (only && url.pathname === "/claude/v1/messages") { const x = fakeClaude(JSON.parse(text)); return reply(x.status, x.body); }
    if (url.pathname === "/functions/v1/score") {
      const r = await answer(new Request(url, { method: "POST", headers: { authorization: req.headers.authorization ?? "" }, body: text }), desk, claude);
      return reply(r.status, await r.json());
    }
    const body = text ? JSON.parse(text) : {};
    const uid = whose(req);
    if (url.pathname === "/auth/v1/verify") {
      const l = links.get(url.searchParams.get("token"));
      const first = l && !l.used; if (l) l.used = true;
      const to = l?.to ?? "http://localhost:3001/";
      if (first) await db.query("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1", [l.uid]);
      const s = first && session(await one("select * from auth.users where id = $1", [l.uid]));
      res.writeHead(303, { location: s ? `${to}#access_token=${s.access_token}&expires_in=3600&refresh_token=${s.refresh_token}&token_type=bearer&type=${l.type}` : `${to}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid` });
      return res.end();
    }
    const auth = url.pathname.match(/^\/auth\/v1\/(\w+)$/);
    if (auth) {
      const run = routes[`${req.method} ${auth[1]}`];
      if (!run || (auth[1] === "user" && !uid)) throw new Refused(401, "bad_jwt");
      return reply(200, await run(body, url.searchParams, uid));
    }
    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
    if (rpc) {
      const names = Object.keys(body);
      if (!names.every((n) => /^[a-z_]+$/.test(n))) throw new Refused(400, "PGRST100");
      const run = only && req.headers.apikey === "test-secret" ? asService.bind(null, db) : as.bind(null, db, uid);
      const rows = await run(`select public.${rpc[1]}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as x`, Object.values(body).map((v) => (typeof v === "object" ? JSON.stringify(v) : v)));
      return reply(200, rows[0]?.x ?? null);
    }
    reply(404, { code: "PGRST202", message: "Not found" });
  } catch (e) {
    reply(e.status ?? 400, { code: e.code ?? "XX000", error_code: e.code, message: e.message, msg: e.message });
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Test logins are on. Emails: http://127.0.0.1:${PORT}/inbox`);
  if (only) return;
  spawn("npx next dev -p 3001", { shell: true, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PORT}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-only" } }).on("exit", () => process.exit());
});
