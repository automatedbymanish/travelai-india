import { handler, AppError } from "@/lib/server";
import { searchPlaces } from "@/lib/maps";

export const maxDuration = 15;

export const GET = handler("geocode", { limit: 90 }, async (request) => {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 120);
  if (q.length < 3) return { results: [] };
  try {
    return { results: await searchPlaces(q) };
  } catch {
    throw new AppError("Location search is unavailable. Please try again.", 502);
  }
});
