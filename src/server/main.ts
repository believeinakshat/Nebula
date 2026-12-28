// The entry point on Supabase. `npm run server` packs it into supabase/functions/score/index.ts.
import { createClient } from "@supabase/supabase-js";
import { answer, toClaude, Told, type Desk } from "./score.ts";

declare const Deno: { env: { get(name: string): string | undefined }; serve(run: (req: Request) => Promise<Response>): void };
const env = (name: string) => Deno.env.get(name);
const key = (many: string, old: string) => { const all = JSON.parse(env(many) || "{}") as Record<string, string>; return all.default ?? env(old) ?? ""; };
const URL_ = env("SUPABASE_URL")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

const desk = (token: string): Desk => {
  const person = createClient(URL_, key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), { ...options, global: { headers: { Authorization: token } } });
  const get = async (name: string, args?: object) => {
    const { data, error } = await person.rpc(name, args);
    if (error) throw error.code === "P0001" ? new Told(429, error.message) : error.code?.startsWith("PGRST3") ? new Told(401, "Sign in again.") : new Error(`${name}: ${error.code}`);
    return data;
  };
  return {
    load: () => get("load"), scores: () => get("scores"), open: (what) => get("score_open", { what }),
    async save(run, what, rows, spent) {
      const { error } = await createClient(URL_, key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), options).rpc("score_save", { run, what, results: rows, spent });
      if (error) throw new Error(`score_save: ${error.code}`);
    },
  };
};
const claude = toClaude(env("ANTHROPIC_API_KEY"));
Deno.serve((req) => answer(req, desk, claude));
