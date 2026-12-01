import test from "node:test";
import assert from "node:assert/strict";
import { calculateCosts, budgetStatus } from "../lib/costs.js";
import { planStops } from "../lib/geo.js";
import { tripSchema, tripDays } from "../lib/trip.js";

const place = { name: "Kolkata", lat: 22.57, lon: 88.36 };
const trip = tripSchema.parse({
  source: place, destination: place, adults: 2, children: 2, days: 5,
  mileage: 15, fuelPrice: 105, budget: 50000, contingency: 10
});
const costs = {
  room_low: 1000, room_typical: 1500, room_high: 2500, food_per_adult_per_day: 500,
  local_transport_per_day: 400, sightseeing_per_adult_total: 800, parking_per_day: 100,
  misc_per_day: 200, toll_one_way_car: 700
};
const base = { available: true, duration_hours: 10, fare_low: 0, fare_typical: 0, fare_high: 0,
  rental_per_day: 0, driver_per_day: 0, fuel_included: false, tolls_included: false };
const run = (transport) => calculateCosts({ trip, days: 5, roadKm: 600, roadHours: 13, transport, costs });

test("car trip applies the fuel formula and sums every item", () => {
  const car = run([{ ...base, mode: "car" }]).options[0];
  const items = car.scenarios.recommended.items;
  assert.equal(items.fuel, Math.round((1200 / 15) * 105));
  assert.equal(items.toll, 1400);
  assert.equal(items.accommodation, 1500 * 2 * 4);
  assert.equal(items.food, 500 * 3.2 * 5);
  assert.equal(Object.values(items).reduce((a, b) => a + b, 0), car.total);
  assert.ok(car.scenarios.min.total <= car.total && car.total <= car.scenarios.max.total);
  assert.ok(Math.abs(car.daily.reduce((a, b) => a + b, 0) - car.total) <= 5);
  assert.equal(car.balance, 50000 - car.total);
});

test("rental package does not double count fuel and tolls", () => {
  const rental = run([{ ...base, mode: "rental", rental_per_day: 3000, fuel_included: true, tolls_included: true }]).options[0];
  const items = rental.scenarios.recommended.items;
  assert.equal(items.fuel, 0);
  assert.equal(items.toll, 0);
  assert.equal(items.transport, 15000);
});

test("public fares are per person for both legs and picks are computed", () => {
  const result = run([
    { ...base, mode: "train", fare_low: 400, fare_typical: 600, fare_high: 900, duration_hours: 12 },
    { ...base, mode: "flight", fare_low: 4000, fare_typical: 5000, fare_high: 8000, duration_hours: 4 }
  ]);
  assert.equal(result.options[0].scenarios.recommended.items.transport, 600 * 4 * 2);
  assert.equal(result.economical, "train");
  assert.equal(result.fastest, "flight");
});

test("budget status, trip days and stop planning", () => {
  assert.equal(budgetStatus(80, 100), "within");
  assert.equal(budgetStatus(95, 100), "close");
  assert.equal(budgetStatus(101, 100), "over");
  assert.equal(tripDays({ departureDate: "2026-12-10", returnDate: "2026-12-14", tripType: "round" }), 5);
  const stops = planStops([[88, 22], [88, 27]], 600, 13);
  assert.deepEqual(stops.map((s) => [s.id, s.arrival, s.overnight]),
    [["S1", "09:00", false], ["S2", "12:30", false], ["S3", "16:00", true], ["S4", "09:00", false]]);
  assert.ok(planStops([[77, 28], [77, 8]], 2800, 48).length <= 9);
});

test("locations outside India are rejected", () => {
  assert.throws(() => tripSchema.parse({ source: { name: "London", lat: 51, lon: 0 }, destination: place }));
});
