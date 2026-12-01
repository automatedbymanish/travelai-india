import OpenAI from "openai";
import { AppError } from "./server.js";

export async function askJson({ name, schema, instructions, input, maxTokens = 16000, timeoutMs = 110000 }) {
  if (!process.env.OPENAI_API_KEY) {
    throw new AppError("OPENAI_API_KEY is not configured on the server.", 503);
  }
  const client = new OpenAI({ timeout: timeoutMs, maxRetries: 0 });
  let response;
  try {
    response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.1-terra",
      instructions,
      input: typeof input === "string" ? input : JSON.stringify(input),
      reasoning: { effort: "low" },
      max_output_tokens: maxTokens,
      text: { format: { type: "json_schema", name, strict: true, schema } }
    });
  } catch (error) {
    console.error("[openai]", error?.status || "", error?.message);
    if (error?.status === 401) throw new AppError("The OpenAI API key was rejected.", 502);
    if (error?.status === 429) throw new AppError("OpenAI rate limit or credit limit reached.", 502);
    if (error?.status === 404) throw new AppError("The configured OpenAI model is not available for this key.", 502);
    throw new AppError("The AI service did not respond. Please try again.", 502);
  }
  if (response.status === "incomplete") {
    throw new AppError("The AI response was cut off. Try a shorter trip.", 502);
  }
  try {
    return JSON.parse(response.output_text);
  } catch {
    throw new AppError("The AI returned an unreadable response. Please try again.", 502);
  }
}
