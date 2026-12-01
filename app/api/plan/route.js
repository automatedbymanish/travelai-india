import { z } from "zod";
import { handler, readJson, AppError } from "@/lib/server";
import { tripSchema, tripDays } from "@/lib/trip";
import { askJson } from "@/lib/openai";
import { planSchema } from "@/lib/aiSchemas";
import { PLAN_PROMPT } from "@/lib/prompts";
import { calculateCosts } from "@/lib/costs";
import { MODES } from "@/lib/constants";

export const maxDuration = 120;

const contextSchema = z.object({
  km: z.number().positive().max(6000),
  hours: z.number().positive().max(200),
  stops: z.array(z.object({
    id: z.string().max(5), name: z.string().max(200), km: z.number(), day: z.number(),
    arrival: z.string().max(10), overnight: z.boolean()
  })).max(12),
  places: z.array(z.object({
    id: z.string().max(30), type: z.string().max(20), name: z.string().max(250),
    info: z.string().max(600).default(""), near: z.string().max(20)
  })).max(600),
  weather: z.array(z.object({
    date: z.string().max(12), max: z.number().nullable(), min: z.number().nullable(), rain: z.number().nullable()
  })).max(16)
});

export const POST = handler("plan", { limit: 6, ai: true }, async (request) => {
  const body = await readJson(request, 300000);
  const trip = tripSchema.parse(body.trip);
  const context = contextSchema.parse(body.context);
  const days = tripDays(trip, context.hours);
  const pick = (type) =>
    context.places
      .filter((p) => p.type === type && p.near === "endpoint")
      .slice(0, 25)
      .map(({ id, name, info }) => ({ place_id: id, name, tags: info }));

  const ai = await askJson({
    name: "travel_plan",
    schema: planSchema,
    instructions: PLAN_PROMPT,
    input: {
      today: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
      trip: { ...trip, source: trip.source.name, destination: trip.destination.name, travelMode: undefined },
      requested_mode: trip.travelMode,
      days,
      road: { one_way_km: context.km, driving_hours: context.hours },
      road_stops: context.stops,
      verified_places: { hotels: pick("hotel"), restaurants: pick("food"), attractions: pick("attraction") },
      forecast: context.weather,
      change_request: String(body.changeRequest || "").slice(0, 800),
      previous_plan: body.changeRequest ? JSON.stringify(body.previous || {}).slice(0, 30000) : ""
    },
    maxTokens: 20000
  });

  // Keep only places that exist in the map data, and one transport entry per mode.
  const byId = new Map(context.places.map((p) => [p.id, p]));
  ai.hotels = ai.hotels.filter((h) => byId.get(h.place_id)?.type === "hotel");
  ai.restaurants = ai.restaurants.filter((r) => byId.get(r.place_id)?.type === "food");
  ai.transport = MODES.map((m) => ai.transport.find((t) => t.mode === m)).filter(Boolean);
  if (!ai.transport.length || !ai.itinerary.length) {
    throw new AppError("The AI plan was incomplete. Please try again.", 502);
  }
  ai.itinerary = ai.itinerary.slice(0, days).map((d, i) => ({ ...d, day: i + 1 }));

  const costs = calculateCosts({
    trip,
    days: ai.itinerary.length,
    roadKm: context.km,
    roadHours: context.hours,
    transport: ai.transport,
    costs: ai.costs
  });

  return { plan: ai, costs, generatedAt: new Date().toISOString() };
});
