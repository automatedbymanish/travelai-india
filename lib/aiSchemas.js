import { MODES, CATEGORIES } from "./constants.js";

const str = { type: "string" };
const num = { type: "number" };
const int = { type: "integer" };
const bool = { type: "boolean" };
const list = (items) => ({ type: "array", items });
const oneOf = (values) => ({ type: "string", enum: values });
const obj = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false
});
const maybe = (schema) => ({ anyOf: [schema, { type: "null" }] });

export const daySchema = obj({
  day: int, title: str, start_time: str, breakfast: str, morning: str, lunch: str,
  afternoon: str, evening: str, dinner: str, stay: str, distance_km: num, travel_hours: num
});

export const planSchema = obj({
  summary: str,
  recommended_mode: oneOf(MODES),
  reasons: obj({ recommended: str, economical: str, fastest: str }),
  transport: list(obj({
    mode: oneOf(MODES), available: bool, duration_hours: num,
    fare_low: num, fare_typical: num, fare_high: num,
    rental_per_day: num, driver_per_day: num, fuel_included: bool, tolls_included: bool,
    transfers: int, comfort: int, details: str, pros: list(str), cons: list(str)
  })),
  costs: obj({
    room_low: num, room_typical: num, room_high: num,
    food_per_adult_per_day: num, local_transport_per_day: num,
    sightseeing_per_adult_total: num, parking_per_day: num, misc_per_day: num,
    toll_one_way_car: num
  }),
  itinerary: list(daySchema),
  hotels: list(obj({ place_id: str, category: str, why: str })),
  stay_areas: list(obj({ area: str, category: str, why: str })),
  restaurants: list(obj({ place_id: str, why: str })),
  dishes: list(obj({ name: str, description: str })),
  attractions: list(obj({ name: str, description: str, hidden: bool })),
  stopovers: list(obj({ stop_id: str, rest_minutes: int, note: str })),
  guide: obj({
    overview: str, best_time: str, culture: str, shopping: str, seasonal_weather: str,
    clothing: str, permits: str, local_transport: str, safety: str, tips: list(str)
  })
});

export const parseSchema = obj({
  source: maybe(str), destination: maybe(str), days: maybe(int), adults: maybe(int),
  children: maybe(int), budget: maybe(num), departureDate: maybe(str), returnDate: maybe(str),
  travelMode: maybe(oneOf(MODES)), tripType: maybe(oneOf(["oneway", "round"])),
  category: maybe(oneOf(CATEGORIES)), food: maybe(oneOf(["Any", "Veg", "Non-Veg", "Jain"])),
  purpose: maybe(oneOf(["Family", "Solo", "Couple", "Friends", "Business", "Pilgrimage"])),
  notes: maybe(str)
});

export const chatSchema = obj({
  reply: str,
  needs_update: bool,
  change_request: str,
  updates: obj({
    travelMode: maybe(oneOf(["ai", ...MODES])), days: maybe(int), adults: maybe(int),
    children: maybe(int), budget: maybe(num), category: maybe(oneOf(CATEGORIES)),
    food: maybe(oneOf(["Any", "Veg", "Non-Veg", "Jain"])),
    tripType: maybe(oneOf(["oneway", "round"]))
  })
});
