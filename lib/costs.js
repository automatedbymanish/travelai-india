// Deterministic cost engine. The AI supplies unit prices; every total is calculated here.

export const DEFAULTS = { fuelPrice: 105, carMileage: 15, bikeMileage: 40 };

const PRIVATE = new Set(["car", "bike", "rental"]);
const SCENARIOS = ["min", "recommended", "max"];

const positive = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

function tier(low, typical, high) {
  const t = positive(typical);
  return {
    min: positive(low) ? Math.min(low, t || low) : t * 0.85,
    recommended: t,
    max: Math.max(positive(high), t)
  };
}

export function budgetStatus(total, budget) {
  if (!budget) return "none";
  if (total > budget) return "over";
  return total > budget * 0.9 ? "close" : "within";
}

export function groupFacts(trip, days) {
  const people = trip.adults + trip.children;
  return {
    people,
    days,
    nights: Math.max(0, days - 1),
    legs: trip.tripType === "round" ? 2 : 1,
    rooms: Math.max(1, Math.ceil((trip.adults + trip.children * 0.5) / 2)),
    foodUnits: trip.adults + trip.children * 0.6,
    sightUnits: trip.adults + trip.children * 0.5
  };
}

function modeCost(option, ctx, scenario) {
  const { trip, facts, costs, roadKm } = ctx;
  const { people, days, nights, legs, rooms, foodUnits, sightUnits } = facts;
  const mode = option.mode;
  const spread = { min: 0.85, recommended: 1, max: 1.25 }[scenario];
  const fuelSpread = { min: 0.92, recommended: 1, max: 1.12 }[scenario];

  const items = {
    transport: 0, fuel: 0, toll: 0, accommodation: 0, food: 0,
    local: 0, sightseeing: 0, parking: 0, misc: 0, contingency: 0
  };

  if (PRIVATE.has(mode)) {
    const isBike = mode === "bike";
    const vehicles = Math.ceil(people / (isBike ? 2 : 5));
    const userMileageApplies = trip.mileage && (isBike ? trip.travelMode === "bike" : trip.travelMode !== "bike");
    const mileage = userMileageApplies ? trip.mileage : isBike ? DEFAULTS.bikeMileage : DEFAULTS.carMileage;
    const price = trip.fuelPrice || DEFAULTS.fuelPrice;
    const isRental = mode === "rental";

    if (isRental) {
      items.transport =
        (positive(option.rental_per_day) + positive(option.driver_per_day)) * days * vehicles * spread;
    }
    if (!(isRental && option.fuel_included)) {
      items.fuel = ((roadKm * legs) / mileage) * price * vehicles * fuelSpread;
    }
    if (!isBike && !(isRental && option.tolls_included)) {
      items.toll = positive(costs.toll_one_way_car) * legs * vehicles * fuelSpread;
    }
    items.parking = positive(costs.parking_per_day) * days * vehicles * spread;
  } else {
    const fare = tier(option.fare_low, option.fare_typical, option.fare_high);
    items.transport = fare[scenario] * people * legs;
  }

  const room = tier(costs.room_low, costs.room_typical, costs.room_high);
  items.accommodation = room[scenario] * rooms * nights;
  items.food = positive(costs.food_per_adult_per_day) * foodUnits * days * spread;
  // A private vehicle covers most local movement, so only a quarter of local transport is counted.
  items.local = positive(costs.local_transport_per_day) * days * (PRIVATE.has(mode) ? 0.25 : 1) * spread;
  items.sightseeing = positive(costs.sightseeing_per_adult_total) * sightUnits * spread;
  items.misc = positive(costs.misc_per_day) * days * spread;

  for (const key of Object.keys(items)) items[key] = Math.round(items[key]);
  const subtotal = Object.values(items).reduce((a, b) => a + b, 0);
  items.contingency = Math.round((subtotal * trip.contingency) / 100);
  return { items, total: subtotal + items.contingency };
}

function dailyBreakdown(items, facts) {
  const { days, nights, legs } = facts;
  const list = [];
  for (let d = 1; d <= days; d++) {
    let amount = (items.food + items.local + items.sightseeing + items.parking + items.misc + items.contingency) / days;
    if (d <= nights) amount += items.accommodation / nights;
    const travel = items.transport + items.fuel + items.toll;
    if (legs === 1) {
      if (d === 1) amount += travel;
    } else {
      if (d === 1) amount += travel / 2;
      if (d === days) amount += travel / 2;
    }
    list.push(Math.round(amount));
  }
  return list;
}

export function calculateCosts({ trip, days, roadKm, roadHours, transport, costs }) {
  const facts = groupFacts(trip, days);
  const ctx = { trip, facts, costs, roadKm };

  const options = transport.map((option) => {
    const scenarios = Object.fromEntries(SCENARIOS.map((s) => [s, modeCost(option, ctx, s)]));
    const total = scenarios.recommended.total;
    let duration = positive(option.duration_hours);
    if (option.mode === "car" || option.mode === "rental") duration = roadHours;
    if (option.mode === "bike") duration = roadHours * 1.15;
    return {
      ...option,
      duration_hours: duration,
      scenarios,
      total,
      perPerson: Math.round(total / facts.people),
      perDay: Math.round(total / days),
      daily: dailyBreakdown(scenarios.recommended.items, facts),
      balance: trip.budget ? Math.round(trip.budget - total) : null,
      status: budgetStatus(total, trip.budget)
    };
  });

  const usable = options.filter((o) => o.available);
  const pick = (score) =>
    usable.reduce((best, o) => (score(o) > 0 && (!best || score(o) < score(best)) ? o : best), null)?.mode || null;

  return {
    facts,
    options,
    economical: pick((o) => o.total),
    fastest: pick((o) => o.duration_hours)
  };
}
