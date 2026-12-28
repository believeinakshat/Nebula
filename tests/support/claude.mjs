// A pretend Claude for checks: it answers in the right shape and keeps what it was sent. Its scores mean nothing.
export const sent = [];
export function fakeClaude(body, mood = "") {
  sent.push(body);
  if (mood === "busy") return { status: 429, body: { type: "error", error: { type: "rate_limit_error", message: "busy" } } };
  if (mood === "key") return { status: 401, body: { type: "error", error: { type: "authentication_error", message: "bad key" } } };
  const records = JSON.parse(body.messages[0].content.match(/<records>\n(.*)\n<\/records>/s)[1]);
  const results = records.map((r, i) => ({ id: r.id, score: Math.max(5, 90 - i * 20), why: ["A pretend reason."], next: "Call them." }));
  if (mood === "odd") results.push({ id: "B99", score: 50, why: [], next: "" }, { id: results[0].id, score: 1, why: [], next: "" });
  if (mood === "wild") results[0].score = 900;
  const text = JSON.stringify({ results });
  return { status: 200, body: {
    id: "msg_test", type: "message", role: "assistant", model: body.model, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 50 },
    stop_reason: mood === "refuse" ? "refusal" : mood === "short" ? "schema_enforcement_failed" : "end_turn",
    content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: mood === "short" ? text.slice(0, 30) : text }],
  } };
}
