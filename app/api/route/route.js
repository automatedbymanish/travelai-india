import { handler, readJson } from "@/lib/server";
import { tripSchema, tripDays } from "@/lib/trip";
import { buildRouteData } from "@/lib/maps";

export const maxDuration = 60;

export const POST = handler("route", { limit: 10, ai: true }, async (request) => {
  const body = await readJson(request, 20000);
  const trip = tripSchema.parse(body.trip);
  const forecastDays = trip.days || (trip.departureDate && trip.returnDate) ? tripDays(trip) : 7;
  return buildRouteData(trip, forecastDays);
});
