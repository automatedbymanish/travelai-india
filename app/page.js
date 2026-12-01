"use client";
import { useEffect, useState } from "react";
import TripForm from "@/components/TripForm";
import Dashboard from "@/components/Dashboard";
import MapView from "@/components/MapView";
import { api, planContext, recentTrips, saveTrip, deleteTrip } from "@/lib/client";
import { tripSchema } from "@/lib/trip";
import { calculateCosts } from "@/lib/costs";
import { hoursText } from "@/lib/format";

const EMPTY = {
  source: null, destination: null, departureDate: "", returnDate: "", days: "", adults: 1, children: 0,
  travelMode: "ai", budget: "", tripType: "round", category: "Standard", food: "Any", purpose: "Family",
  mileage: "", fuelPrice: "", contingency: 10, notes: ""
};

const toMode = (trip, plan) => (trip.travelMode !== "ai" ? trip.travelMode : plan.recommended_mode);

export default function Home() {
  const [form, setForm] = useState(EMPTY);
  const [session, setSession] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    setRecent(recentTrips());
  }, []);

  // Saves every change of the open plan to this device.
  useEffect(() => { if (session) setRecent(saveTrip(session)); }, [session]);

  async function generate(input) {
    setError("");
    const parsed = tripSchema.safeParse({ ...input, source: input.source, destination: input.destination });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    const trip = parsed.data;
    try {
      setBusy("Finding the route and places on the map…");
      const route = await api("/api/route", { trip });
      setPreview({ trip, route });
      window.scrollTo({ top: 0 });
      setBusy("AI is writing your travel plan. This can take up to 2 minutes…");
      const result = await api("/api/plan", { trip, context: planContext(route) });
      setSession({ id: String(Date.now()), trip, route, ...result, mode: toMode(trip, result.plan), chat: [] });
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
      setPreview(null);
    }
  }

  async function ask(text) {
    setError("");
    setBusy("Understanding your request…");
    try {
      const { fields } = await api("/api/parse", { text });
      const { source, destination, ...rest } = fields;
      const find = async (query) => (query ? (await api("/api/geocode?q=" + encodeURIComponent(query))).results[0] || null : null);
      const [from, to] = await Promise.all([find(source), find(destination)]);
      const next = { ...EMPTY, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null)), source: from, destination: to };
      next.notes = (rest.notes || text).slice(0, 800);
      setForm(next);
      if (from && to) await generate(next);
      else setError("Please select the missing source or destination, then generate the plan.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function update(trip, changeRequest) {
    setBusy("Updating your plan…");
    try {
      const current = session;
      const result = await api("/api/plan", {
        trip, context: planContext(current.route), changeRequest,
        previous: { itinerary: current.plan.itinerary, recommended_mode: current.plan.recommended_mode, hotels: current.plan.hotels, restaurants: current.plan.restaurants, costs: current.plan.costs }
      });
      setSession((s) => ({ ...s, trip, ...result, mode: toMode(trip, result.plan) }));
      return true;
    } catch (e) {
      window.alert(e.message);
      return false;
    } finally {
      setBusy("");
    }
  }

  function replaceDay(day) {
    setSession((s) => ({ ...s, plan: { ...s.plan, itinerary: s.plan.itinerary.map((d) => (d.day === day.day ? day : d)) } }));
  }

  async function regenerateDay(number, instruction) {
    setBusy(`Rewriting day ${number}…`);
    try {
      const ids = new Set([...session.plan.hotels, ...session.plan.restaurants].map((x) => x.place_id));
      const { day } = await api("/api/day", {
        trip: session.trip, day: number, instruction, itinerary: session.plan.itinerary,
        places: session.route.places.filter((p) => ids.has(p.id)).map((p) => ({ type: p.type, name: p.name }))
      });
      replaceDay(day);
    } catch (e) {
      window.alert(e.message);
    } finally {
      setBusy("");
    }
  }

  if (session) {
    return (
      <Dashboard
        session={session} busy={busy}
        onBack={() => { setForm({ ...EMPTY, ...Object.fromEntries(Object.entries(session.trip).map(([k, v]) => [k, v ?? ""])) }); setSession(null); }}
        // Costs are recalculated here too, so that saved trips follow the latest formulas.
        onMode={(mode) => setSession((s) => ({ ...s, mode, costs: calculateCosts({ trip: s.trip, days: s.plan.itinerary.length, roadKm: s.route.routes[0].km, roadHours: s.route.routes[0].hours, transport: s.plan.transport, costs: s.plan.costs }) }))}
        onUpdate={update} onDay={regenerateDay} onEditDay={replaceDay}
        onMessages={(chat) => setSession((s) => (s ? { ...s, chat } : s))}
      />
    );
  }

  return (
    <div className="mx-auto max-w-md pb-10">
      <header className="relative overflow-hidden rounded-b-[2.5rem] bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 px-5 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))] text-white">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <p className="text-sm font-bold">📍 TravelAI India</p>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight">Where do you want<br />to go today?</h1>
        <p className="mt-2 text-sm text-indigo-100">Route map, cost estimate and day-wise plan for any trip in India.</p>
      </header>

      <main className="-mt-6 space-y-4 px-4">
        {error && <p role="alert" className="relative rounded-2xl bg-red-100 px-4 py-3 text-sm font-medium text-red-800">{error}</p>}
        {busy && (
          <div role="status" className="card relative flex items-center gap-3">
            <span className="h-6 w-6 shrink-0 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            <p className="text-sm font-semibold">{busy}</p>
          </div>
        )}
        {preview ? (
          <>
            <p className="card relative text-sm"><b>{preview.route.routes[0].km} km</b> by road, about <b>{hoursText(preview.route.routes[0].hours)}</b> of driving.</p>
            <MapView trip={preview.trip} route={preview.route} className="h-[60dvh]" />
          </>
        ) : (
          <>
            <div className="relative"><TripForm form={form} setForm={setForm} onSubmit={generate} onAsk={ask} busy={Boolean(busy)} /></div>
            {recent.length > 0 && (
              <section className="card">
                <h2 className="h2">🕘 Recent trips</h2>
                <p className="text-xs text-slate-400">Saved only on this device.</p>
                <ul className="mt-2 divide-y divide-slate-100">
                  {recent.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 py-2.5">
                      <button className="min-w-0 flex-1 text-left" disabled={Boolean(busy)} onClick={() => { setSession(t); window.scrollTo({ top: 0 }); }}>
                        <b className="block truncate text-sm">{t.trip.source.name.split(",")[0]} → {t.trip.destination.name.split(",")[0]}</b>
                        <span className="text-xs text-slate-500">{t.plan.itinerary.length} days · {new Date(t.generatedAt).toLocaleDateString("en-IN")}</span>
                      </button>
                      <button className="px-2 text-slate-400" aria-label="Delete trip" onClick={() => setRecent(deleteTrip(t.id))}>✕</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
