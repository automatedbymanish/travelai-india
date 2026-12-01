import { handler, readJson } from "@/lib/server";
import { tripSchema } from "@/lib/trip";
import { askJson } from "@/lib/openai";
import { daySchema } from "@/lib/aiSchemas";
import { DAY_PROMPT } from "@/lib/prompts";

export const maxDuration = 60;

export const POST = handler("day", { limit: 10, ai: true }, async (request) => {
  const body = await readJson(request, 100000);
  const trip = tripSchema.parse(body.trip);
  const dayNumber = Number(body.day) || 1;
  const day = await askJson({
    name: "itinerary_day",
    schema: daySchema,
    instructions: DAY_PROMPT,
    input: {
      trip,
      day: dayNumber,
      instruction: String(body.instruction || "Suggest a different plan for this day.").slice(0, 500),
      itinerary: JSON.stringify(body.itinerary || []).slice(0, 25000),
      verified_places: JSON.stringify(body.places || []).slice(0, 8000)
    },
    maxTokens: 4000,
    timeoutMs: 55000
  });
  return { day: { ...day, day: dayNumber } };
});
