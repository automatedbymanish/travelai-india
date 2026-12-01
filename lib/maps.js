import { fetchJson, AppError } from "./server.js";
import { downsample, planStops, distanceKm } from "./geo.js";

const PHOTON = () => process.env.PHOTON_URL || "https://photon.komoot.io";
const OSRM = () => process.env.OSRM_URL || "https://router.project-osrm.org";
const OVERPASS = () => process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";

export async function searchPlaces(query) {
  const url = `${PHOTON()}/api/?q=${encodeURIComponent(query)}&limit=15&lang=en&bbox=68,6,97.6,37.6`;
  const data = await fetchJson(url, {}, 8000);
  const seen = new Set();
  const results = [];
  // Towns, cities and districts are listed before roads and shops.
  const features = [...(data.features || [])].sort(
    (a, b) => Number(b.properties?.osm_key === "place") - Number(a.properties?.osm_key === "place")
  );
  for (const f of features) {
    const p = f.properties || {};
    if (p.countrycode !== "IN" || !p.name) continue;
    const detail = [p.city, p.county, p.state].filter((v) => v && v !== p.name);
    const name = [p.name, ...new Set(detail)].join(", ");
    if (seen.has(name)) continue;
    seen.add(name);
    results.push({ name, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] });
  }
  return results.slice(0, 7);
}

async function townName(lat, lon) {
  try {
    const data = await fetchJson(`${PHOTON()}/reverse?lat=${lat}&lon=${lon}&lang=en`, {}, 6000);
    const p = data.features?.[0]?.properties || {};
    return [p.city || p.district || p.county || p.name, p.state].filter(Boolean).join(", ");
  } catch {
    return "";
  }
}

export async function getRoutes(source, destination) {
  const url =
    `${OSRM()}/route/v1/driving/${source.lon},${source.lat};${destination.lon},${destination.lat}` +
    "?overview=full&geometries=geojson&alternatives=true";
  let data;
  try {
    data = await fetchJson(url, {}, 25000);
  } catch {
    throw new AppError("The routing service is unavailable. Please try again shortly.", 502);
  }
  if (data.code !== "Ok" || !data.routes?.length) {
    throw new AppError("No road route was found between these locations.", 422);
  }
  return data.routes.slice(0, 3).map((r) => ({
    km: Math.round(r.distance / 100) / 10,
    hours: Math.round((r.duration / 3600) * 10) / 10,
    points: downsample(r.geometry.coordinates, 1200)
  }));
}

function classify(tags) {
  if (/^(hotel|guest_house|hostel|resort|motel)$/.test(tags.tourism || "")) return "hotel";
  if (/^(attraction|museum|viewpoint)$/.test(tags.tourism || "")) return "attraction";
  if (/^(restaurant|fast_food|cafe)$/.test(tags.amenity || "")) return "food";
  if (tags.amenity === "fuel") return "fuel";
  if (tags.amenity === "charging_station") return "charging";
  if (tags.amenity === "toilets") return "toilet";
  if (tags.amenity === "hospital") return "hospital";
  if (tags.barrier === "toll_booth") return "toll";
  if (tags.railway === "station") return "station";
  if (tags.aeroway === "aerodrome") return "airport";
  return null;
}

const FALLBACK_NAMES = {
  fuel: "Fuel station", charging: "EV charging point", toilet: "Public washroom", toll: "Toll plaza"
};

function toPlace(element, near) {
  const tags = element.tags || {};
  const type = classify(tags);
  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;
  const name = tags["name:en"] || tags.name || FALLBACK_NAMES[type];
  if (!type || !name || lat === undefined) return null;
  const info = [
    tags.cuisine && `Cuisine: ${tags.cuisine.replace(/[;_]/g, " ")}`,
    tags["diet:vegetarian"] === "only" && "Vegetarian only",
    tags["diet:jain"] && "Jain option listed",
    tags.stars && `${tags.stars} star`,
    tags.opening_hours && `Hours: ${tags.opening_hours}`,
    tags.phone && `Phone: ${tags.phone}`
  ].filter(Boolean).join(" · ");
  return {
    id: `${element.type[0]}${element.id}`,
    type, name, lat, lon, info, near,
    website: /^https?:\/\//.test(tags.website || "") ? tags.website : ""
  };
}

async function overpass(statements) {
  const query = `[out:json][timeout:25];${statements.join("")}`;
  const data = await fetchJson(
    OVERPASS(),
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query)
    },
    30000
  );
  return data.elements || [];
}

const block = (filter, radius, at, count) => `nwr${filter}(around:${radius},${at.lat},${at.lon});out center ${count};`;

export async function getTripPlaces(source, destination, stops, points) {
  const dest = [
    block('["tourism"~"^(hotel|guest_house|hostel|resort|motel)$"]["name"]', 8000, destination, 30),
    block('["amenity"~"^(restaurant|fast_food|cafe)$"]["name"]', 8000, destination, 30),
    block('["tourism"~"^(attraction|museum|viewpoint)$"]["name"]', 15000, destination, 25),
    block('["amenity"="hospital"]["name"]', 8000, destination, 6),
    ...[source, destination].flatMap((at) => [
      block('["railway"="station"]["name"]', 15000, at, 5),
      block('["aeroway"="aerodrome"]["iata"]', 120000, at, 3)
    ])
  ];
  const along = stops.flatMap((s) => [
    block('["amenity"="fuel"]', 5000, s, 4),
    block('["amenity"~"^(restaurant|fast_food)$"]["name"]', 5000, s, 5),
    block('["tourism"~"^(hotel|guest_house|motel)$"]["name"]', 6000, s, 3),
    block('["amenity"="charging_station"]', 8000, s, 2),
    block('["amenity"="toilets"]', 5000, s, 2),
    block('["amenity"="hospital"]["name"]', 8000, s, 2)
  ]);
  const line = downsample(points, 350).map(([lon, lat]) => `${lat.toFixed(5)},${lon.toFixed(5)}`).join(",");
  along.push(`node["barrier"="toll_booth"](around:400,${line});out 60;`);

  const results = await Promise.allSettled([overpass(dest), overpass(along)]);
  const places = new Map();
  results.forEach((result, index) => {
    if (result.status !== "fulfilled") return;
    for (const element of result.value) {
      const place = toPlace(element, index === 0 ? "endpoint" : "route");
      if (!place || places.has(place.id)) continue;
      if (index === 1 && place.type !== "toll") {
        let best = null;
        for (const s of stops) {
          const d = distanceKm([s.lon, s.lat], [place.lon, place.lat]);
          if (!best || d < best.d) best = { d, id: s.id };
        }
        place.stopId = best?.id;
      }
      places.set(place.id, place);
    }
  });
  return { places: [...places.values()], failed: results.filter((r) => r.status === "rejected").length };
}

export async function getWeather(destination, from, days) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${destination.lat}&longitude=${destination.lon}` +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
    "&timezone=Asia%2FKolkata&forecast_days=16";
  const data = await fetchJson(url, {}, 8000);
  const d = data.daily;
  const start = from || d.time[0];
  const rows = d.time.map((date, i) => ({
    date,
    code: d.weather_code[i],
    max: d.temperature_2m_max[i],
    min: d.temperature_2m_min[i],
    rain: d.precipitation_probability_max[i]
  }));
  return rows.filter((r) => r.date >= start).slice(0, Math.max(days, 1));
}

export async function buildRouteData(trip, days) {
  const routes = await getRoutes(trip.source, trip.destination);
  const main = routes[0];
  const stops = planStops(main.points, main.km, main.hours);
  const warnings = [];

  const [placesResult, weatherResult, names] = await Promise.all([
    getTripPlaces(trip.source, trip.destination, stops, main.points).catch(() => null),
    getWeather(trip.destination, trip.departureDate, days || 5).catch(() => null),
    Promise.all(stops.map((s) => townName(s.lat, s.lon)))
  ]);

  if (!placesResult || placesResult.failed) {
    warnings.push("Some nearby places could not be loaded from the map service.");
  }
  if (!weatherResult) warnings.push("Live weather is unavailable right now.");

  return {
    routes,
    stops: stops.map((s, i) => ({ ...s, name: names[i] || `Point at ${s.km} km` })),
    places: placesResult?.places || [],
    weather: weatherResult || [],
    warnings,
    updatedAt: new Date().toISOString()
  };
}
