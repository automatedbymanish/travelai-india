const CODE_KEY = "travelai.code";
const TRIPS_KEY = "travelai.trips";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; the app still works without it.
  }
};

export const recentTrips = () => read(TRIPS_KEY, []);

export function saveTrip(entry) {
  const list = [entry, ...recentTrips().filter((t) => t.id !== entry.id)].slice(0, 5);
  write(TRIPS_KEY, list);
  return list;
}

export function deleteTrip(id) {
  const list = recentTrips().filter((t) => t.id !== id);
  write(TRIPS_KEY, list);
  return list;
}

export async function api(path, body, retried = false) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "x-access-code": read(CODE_KEY, "") },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && !retried) {
    const code = window.prompt("Enter the app access code");
    if (code) {
      write(CODE_KEY, code.trim());
      return api(path, body, true);
    }
  }
  if (!response.ok) {
    throw new Error(data.error || (response.status === 504 ? "The request took too long. Please try again." : "Request failed. Please try again."));
  }
  return data;
}

/** The parts of the route data that the planner needs. */
export const planContext = (route) => ({
  km: route.routes[0].km,
  hours: route.routes[0].hours,
  stops: route.stops.map(({ id, name, km, day, arrival, overnight }) => ({ id, name, km, day, arrival, overnight })),
  places: route.places.map(({ id, type, name, info, near }) => ({ id, type, name: name.slice(0, 250), info: info.slice(0, 600), near })),
  weather: route.weather.map(({ date, max, min, rain }) => ({ date, max, min, rain }))
});
