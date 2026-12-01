import { handler, readJson, AppError } from "@/lib/server";
import { askJson } from "@/lib/openai";
import { parseSchema } from "@/lib/aiSchemas";
import { PARSE_PROMPT } from "@/lib/prompts";

export const maxDuration = 45;

export const POST = handler("parse", { limit: 10, ai: true }, async (request) => {
  const body = await readJson(request, 5000);
  const text = String(body.text || "").trim().slice(0, 800);
  if (text.length < 5) throw new AppError("Please describe your trip.");
  const fields = await askJson({
    name: "trip_request",
    schema: parseSchema,
    instructions: PARSE_PROMPT,
    input: { today: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }), request: text },
    maxTokens: 2000,
    timeoutMs: 40000
  });
  return { fields };
});
