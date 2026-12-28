// Packs the scoring service into one file, so it can be pasted into Supabase's editor as it is.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pins = { "@anthropic-ai/sdk": "npm:@anthropic-ai/sdk@1.25.0", "@anthropic-ai/sdk/helpers/beta/zod": "npm:@anthropic-ai/sdk@1.25.0/helpers/beta/zod", zod: "npm:zod@4.6.7", "@supabase/supabase-js": "npm:@supabase/supabase-js@2" };
export const pack = async () => (await build({
  absWorkingDir: root, entryPoints: ["src/server/main.ts"], bundle: true, write: false, format: "esm", target: "es2022", charset: "utf8", legalComments: "none",
  banner: { js: "// Made by `npm run server` from src/server. Change it there, not here.\n// deno-lint-ignore-file\n// @ts-nocheck" },
  plugins: [{ name: "pins", setup: (b) => b.onResolve({ filter: /^[@a-z]/ }, (x) => (pins[x.path] ? { path: pins[x.path], external: true } : undefined)) }],
})).outputFiles[0].text;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(new URL("../supabase/functions/score/index.ts", import.meta.url), await pack());
}
