import { z } from "zod";
import { MODES, CATEGORIES, FOODS, PURPOSES } from "./constants.js";

export const MAX_DAYS = 15;

export const locationSchema = z.object({
  name: z.string().min(1).max(200),
  lat: z.number().min(6).max(37.6),
  lon: z.number().min(68).max(97.6)
});

const optionalDate = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).default("");
const optionalNumber = (min, max) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(min).max(max).nullable()
  );

export const tripSchema = z
  .object({
    source: locationSchema,
    destination: locationSchema,
    departureDate: optionalDate,
    returnDate: optionalDate,
    days: optionalNumber(1, MAX_DAYS),
    adults: z.coerce.number().int().min(1).max(20).default(1),
    children: z.coerce.number().int().min(0).max(20).default(0),
    travelMode: z.enum(["ai", ...MODES]).default("ai"),
    budget: optionalNumber(500, 100000000),
    tripType: z.enum(["oneway", "round"]).default("round"),
    category: z.enum(CATEGORIES).default("Standard"),
    food: z.enum(FOODS).default("Any"),
    purpose: z.enum(PURPOSES).default("Family"),
    mileage: optionalNumber(3, 120),
    fuelPrice: optionalNumber(50, 250),
    contingency: z.coerce.number().min(0).max(30).default(10),
    notes: z.string().max(800).default("")
  })
  .refine((t) => !t.departureDate || !t.returnDate || t.returnDate >= t.departureDate, {
    message: "Return date cannot be before the departure date."
  });

/** Trip length in days: explicit value, then dates, then an estimate from road time. */
export function tripDays(trip, roadHours = 0) {
  if (trip.days) return Math.round(trip.days);
  if (trip.departureDate && trip.returnDate) {
    const diff = (Date.parse(trip.returnDate) - Date.parse(trip.departureDate)) / 86400000;
    return Math.min(MAX_DAYS, Math.max(1, Math.round(diff) + 1));
  }
  const travelDays = Math.max(1, Math.ceil(roadHours / 9));
  const legs = trip.tripType === "round" ? 2 : 1;
  return Math.min(MAX_DAYS, Math.max(2, travelDays * legs + 1));
}
