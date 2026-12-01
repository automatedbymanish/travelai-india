import { handler, readJson, AppError } from "@/lib/server";
import { tripSchema } from "@/lib/trip";
import { askJson } from "@/lib/openai";
import { chatSchema } from "@/lib/aiSchemas";
import { CHAT_PROMPT } from "@/lib/prompts";

export const maxDuration = 60;

export const POST = handler("chat", { limit: 15, ai: true }, async (request) => {
  const body = await readJson(request, 150000);
  const trip = tripSchema.parse(body.trip);
  const message = String(body.message || "").trim().slice(0, 800);
  if (!message) throw new AppError("Please type a message.");
  const history = (Array.isArray(body.history) ? body.history : [])
    .slice(-8)
    .map((m) => ({ role: m.role === "user" ? "user" : "assistant", text: String(m.text || "").slice(0, 800) }));
  return askJson({
    name: "chat_reply",
    schema: chatSchema,
    instructions: CHAT_PROMPT,
    input: { trip, current_plan: JSON.stringify(body.summary || {}).slice(0, 40000), history, message },
    maxTokens: 4000,
    timeoutMs: 55000
  });
});
