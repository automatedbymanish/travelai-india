"use client";
import { useState } from "react";
import { Donut, Bars, COST_META } from "./Charts";
import { MODE_LABELS, MODE_ICONS, PLACE_TYPES, EMERGENCY } from "@/lib/constants";
import { inr, hoursText, mapsSearch } from "@/lib/format";
import { distanceKm } from "@/lib/geo";

const STATUS = {
  within: ["bg-emerald-50 text-emerald-800", "Within budget"],
  close: ["bg-orange-50 text-orange-800", "Close to budget limit"],
  over: ["bg-red-50 text-red-700", "Over budget"]
};

export function BudgetBanner({ trip, option }) {
  if (!trip.budget) return null;
  const [style, text] = STATUS[option.status];
  return (
    <div className={`card ${style}`}>
      <div className="flex justify-between gap-2 text-sm font-bold">
        <span>{text}</span>
        <span>{option.balance >= 0 ? `${inr(option.balance)} left` : `${inr(-option.balance)} short`}</span>
      </div>
      <div className="mt-2 h-2.5 rounded-full bg-white/80">
        <div className={`h-full rounded-full ${option.status === "over" ? "bg-red-500" : option.status === "close" ? "bg-orange-500" : "bg-emerald-500"}`}
          style={{ width: `${Math.min(100, (option.total / trip.budget) * 100)}%` }} />
      </div>
      <p className="mt-1 text-xs">Estimate {inr(option.total)} of budget {inr(trip.budget)}</p>
    </div>
  );
}

const ShowOnMap = ({ id, onShow }) => (
  <button className="text-xs font-semibold text-indigo-600" onClick={() => onShow(id)}>🗺️ Show on map</button>
);
const External = ({ href, children }) => (
  <a className="text-xs font-semibold text-indigo-600" href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

export function Overview({ session, costs, mode, onShow }) {
  const { plan, trip, route } = session;
  const picks = [
    ["⭐ Most recommended", plan.recommended_mode, plan.reasons.recommended],
    ["💰 Most economical", costs.economical, plan.reasons.economical],
    ["⚡ Fastest", costs.fastest, plan.reasons.fastest]
  ];
  return (
    <>
      <BudgetBanner trip={trip} option={costs.options.find((o) => o.mode === mode)} />
      <section className="card"><h2 className="h2">Trip summary</h2><p className="mt-1 text-sm leading-relaxed">{plan.summary}</p></section>
      {picks.map(([title, key, reason]) => {
        const option = costs.options.find((o) => o.mode === key);
        if (!option) return null;
        return (
          <section key={title} className="card">
            <p className="text-xs font-bold text-indigo-600">{title}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <h3 className="font-bold">{MODE_ICONS[key]} {MODE_LABELS[key]}</h3>
              <span className="text-right"><b>{inr(option.total)}</b><span className="block text-xs text-slate-400">{hoursText(option.duration_hours)} one way</span></span>
            </div>
            <p className="muted mt-1">{reason}</p>
          </section>
        );
      })}
      {route.stops.length > 0 && <Stopovers session={session} onShow={onShow} />}
    </>
  );
}

function Stopovers({ session, onShow }) {
  const { route, plan } = session;
  return (
    <section className="card">
      <h2 className="h2">☕ Road stopovers</h2>
      <p className="text-xs text-slate-400">Based on a 06:00 start and a break about every 3 hours (wider on very long routes).</p>
      <ol className="mt-3 space-y-4 border-l-2 border-amber-300 pl-4">
        {route.stops.map((s) => {
          const note = plan.stopovers.find((x) => x.stop_id === s.id);
          const nearby = route.places.filter((p) => p.stopId === s.id);
          const counts = Object.keys(PLACE_TYPES).map((t) => [t, nearby.filter((p) => p.type === t).length]).filter(([, n]) => n);
          return (
            <li key={s.id}>
              <p className="font-semibold">{s.overnight ? "🌙" : "☕"} {s.name}</p>
              <p className="text-xs text-slate-500">{s.km} km · Day {s.day}, about {s.arrival} · {s.overnight ? "Overnight stay" : `Rest ${note?.rest_minutes || 30} min`}</p>
              {note && <p className="text-sm">{note.note}</p>}
              <p className="text-xs text-slate-500">{counts.length ? counts.map(([t, n]) => `${PLACE_TYPES[t].icon} ${n}`).join("  ") : "No facilities found in map data"}</p>
              <ShowOnMap id={s.id} onShow={onShow} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Transport({ session, costs, mode, onMode, onUpdate, busy }) {
  const current = costs.options.find((o) => o.mode === mode);
  return (
    <>
      <section className="card">
        <h2 className="h2">Cost comparison</h2>
        <div className="mt-3"><Bars rows={costs.options.filter((o) => o.available).map((o) => ({ label: `${MODE_ICONS[o.mode]} ${MODE_LABELS[o.mode]}`, value: o.total, color: o.mode === mode ? "#4f46e5" : "#cbd5e1" }))} /></div>
      </section>
      {mode !== session.plan.recommended_mode && current.available && (
        <button className="btn-primary w-full" disabled={busy}
          onClick={() => onUpdate({ ...session.trip, travelMode: mode, days: session.plan.itinerary.length }, `Change the travel mode to ${MODE_LABELS[mode]} and adjust the itinerary.`)}>
          Rebuild itinerary for {MODE_LABELS[mode]}
        </button>
      )}
      {costs.options.map((o) => (
        <section key={o.mode} className={`card ${o.mode === mode ? "ring-2 ring-indigo-500" : ""} ${o.available ? "" : "opacity-60"}`}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold">{MODE_ICONS[o.mode]} {MODE_LABELS[o.mode]}
              {o.mode === session.plan.recommended_mode && <span className="tag-ok ml-2">Recommended</span>}
            </h3>
            <span className="tag-est">Estimated Price</span>
          </div>
          {!o.available ? <p className="muted mt-1">Not practical for this route. {o.details}</p> : (
            <>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <p className="rounded-2xl bg-slate-50 p-2"><span className="label">Per person</span><b>{inr(o.perPerson)}</b></p>
                <p className="rounded-2xl bg-slate-50 p-2"><span className="label">Whole trip</span><b>{inr(o.total)}</b></p>
                <p className="rounded-2xl bg-slate-50 p-2"><span className="label">One way time</span><b>{hoursText(o.duration_hours)}</b></p>
                <p className="rounded-2xl bg-slate-50 p-2"><span className="label">Transfers · Comfort</span><b>{o.transfers} · {"★".repeat(Math.min(5, Math.max(1, o.comfort)))}</b></p>
              </div>
              <p className="mt-2 text-sm">{o.details}</p>
              <ul className="mt-2 text-sm">
                {o.pros.map((p) => <li key={p} className="text-emerald-700">＋ {p}</li>)}
                {o.cons.map((c) => <li key={c} className="text-red-600">－ {c}</li>)}
              </ul>
              <button className={`${o.mode === mode ? "btn-primary" : "btn-soft"} mt-3 w-full`} onClick={() => onMode(o.mode)}>
                {o.mode === mode ? "Selected for costs" : "Show costs for this mode"}
              </button>
            </>
          )}
        </section>
      ))}
      <p className="text-center text-xs text-slate-400">Totals include stay, food and other trip expenses. No live fares or train numbers are shown.</p>
    </>
  );
}

export function Costs({ session, costs, mode }) {
  const { trip } = session;
  const option = costs.options.find((o) => o.mode === mode);
  const { facts } = costs;
  const { items } = option.scenarios.recommended;
  const road = ["car", "bike", "rental"].includes(mode);
  return (
    <>
      <BudgetBanner trip={trip} option={option} />
      <div className="grid grid-cols-3 gap-2">
        {[["Minimum", "min"], ["Recommended", "recommended"], ["Maximum", "max"]].map(([text, key]) => (
          <div key={key} className={`card !p-3 text-center ${key === "recommended" ? "ring-2 ring-indigo-500" : ""}`}>
            <p className="text-[11px] text-slate-500">{text}</p><b className="text-sm">{inr(option.scenarios[key].total)}</b>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="card !p-3"><p className="label">Per person</p><b>{inr(option.perPerson)}</b></div>
        <div className="card !p-3"><p className="label">Daily average</p><b>{inr(option.perDay)}</b></div>
      </div>
      <section className="card">
        <h2 className="h2">{MODE_ICONS[mode]} {MODE_LABELS[mode]} breakdown</h2>
        <div className="mt-2"><Donut items={items} total={option.total} /></div>
      </section>
      <section className="card">
        <h2 className="h2">Daily expense</h2>
        <div className="mt-3"><Bars rows={option.daily.map((value, i) => ({ label: `Day ${i + 1}`, value, color: COST_META.accommodation[1] }))} /></div>
      </section>
      <section className="card space-y-1 text-sm">
        <h2 className="h2">Assumptions</h2>
        <p>{facts.people} traveller(s), {facts.days} day(s), {facts.nights} night(s), {facts.rooms} room(s).</p>
        <p>Children count as 60% for food, 50% for sightseeing and full fare for tickets.</p>
        {road && (
          <>
            <p>Fuel price: {inr(trip.fuelPrice || 105)}/litre <span className={trip.fuelPrice ? "tag-user" : "tag-est"}>{trip.fuelPrice ? "User-Provided Price" : "Estimated Price"}</span></p>
            <p>Mileage: your value when it matches the vehicle, otherwise car 15 km/l and bike 40 km/l. Local driving fuel is not included.</p>
          </>
        )}
        <p>Emergency reserve: {trip.contingency}%. All other rates are AI estimates <span className="tag-est">Estimated Price</span></p>
        <p className="text-xs text-slate-400">Generated {new Date(session.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
      </section>
    </>
  );
}

export function Itinerary({ session, costs, mode, onDay, onEditDay, busy }) {
  const option = costs.options.find((o) => o.mode === mode);
  const [openDay, setOpenDay] = useState(1);
  const [editing, setEditing] = useState(null);
  const fields = [["breakfast", "🍳 Breakfast"], ["morning", "🌅 Morning"], ["lunch", "🍛 Lunch"], ["afternoon", "☀️ Afternoon"], ["evening", "🌆 Evening"], ["dinner", "🍽️ Dinner"], ["stay", "🛏️ Stay"]];
  return session.plan.itinerary.map((d, i) => {
    const open = openDay === d.day;
    const edit = editing?.day === d.day ? editing : null;
    return (
      <section key={d.day} className="card">
        <button className="flex w-full items-center gap-3 text-left" aria-expanded={open} onClick={() => setOpenDay(open ? 0 : d.day)}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 font-bold text-white">{d.day}</span>
          <span className="flex-1"><b className="block">{d.title}</b><span className="text-xs text-slate-500">Start {d.start_time} · {Math.round(d.distance_km)} km · {hoursText(d.travel_hours)} · {inr(option.daily[i])}</span></span>
          <span>{open ? "▴" : "▾"}</span>
        </button>
        {open && (
          <div className="mt-3 space-y-3">
            {fields.map(([key, text]) => (
              <div key={key}>
                <span className="label">{text}</span>
                {edit ? <textarea className="field text-sm" rows={2} value={edit[key]} onChange={(e) => setEditing({ ...edit, [key]: e.target.value })} />
                  : <p className="text-sm">{d[key]}</p>}
              </div>
            ))}
            <div className="no-print grid grid-cols-2 gap-2">
              {edit ? (
                <>
                  <button className="btn-soft" onClick={() => setEditing(null)}>Cancel</button>
                  <button className="btn-primary" onClick={() => { onEditDay(edit); setEditing(null); }}>Save</button>
                </>
              ) : (
                <>
                  <button className="btn-soft" disabled={busy} onClick={() => setEditing({ ...d })}>✏️ Edit</button>
                  <button className="btn-soft" disabled={busy} onClick={() => {
                    const wish = window.prompt("What should change on this day?", "Suggest different activities");
                    if (wish !== null) onDay(d.day, wish);
                  }}>🔄 Regenerate</button>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    );
  });
}

function PlaceCard({ place, destination, why, price, onShow }) {
  const km = distanceKm([destination.lon, destination.lat], [place.lon, place.lat]);
  return (
    <section className="card">
      <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{place.name}</h3><span className="tag-ok shrink-0">On map data</span></div>
      <p className="text-xs text-slate-500">{km.toFixed(1)} km from destination centre{place.info ? ` · ${place.info}` : ""}</p>
      {why && <p className="mt-1 text-sm">{why}</p>}
      {price && <p className="mt-1 text-sm"><b>{price}</b> <span className="tag-est">Estimated Price</span></p>}
      <div className="mt-2 flex flex-wrap gap-4">
        <ShowOnMap id={place.id} onShow={onShow} />
        <External href={mapsSearch(`${place.name}, ${destination.name}`)}>Ratings and booking on Google ↗</External>
      </div>
    </section>
  );
}

function MorePlaces({ title, places, onShow }) {
  if (!places.length) return null;
  return (
    <details className="card">
      <summary className="cursor-pointer font-bold">{title} ({places.length})</summary>
      <ul className="mt-2 divide-y divide-slate-100">
        {places.map((p) => (
          <li key={p.id} className="py-2 text-sm">
            <p className="font-semibold">{PLACE_TYPES[p.type].icon} {p.name}</p>
            {p.info && <p className="text-xs text-slate-500">{p.info}</p>}
            <ShowOnMap id={p.id} onShow={onShow} />
          </li>
        ))}
      </ul>
    </details>
  );
}

const picked = (session, picks) =>
  picks.map((p) => ({ ...p, place: session.route.places.find((x) => x.id === p.place_id) })).filter((p) => p.place);
const others = (session, type, near, picks = []) =>
  session.route.places.filter((p) => p.type === type && p.near === near && !picks.some((x) => x.place_id === p.id));

export function Stay({ session, onShow }) {
  const { plan, trip } = session;
  return (
    <>
      <p className="muted">Availability and prices are not confirmed. Check with the hotel before you travel.</p>
      {picked(session, plan.hotels).map((h) => (
        <PlaceCard key={h.place_id} place={h.place} destination={trip.destination} why={`${h.category}: ${h.why}`}
          price={`${inr(plan.costs.room_low)} - ${inr(plan.costs.room_high)} per room per night (typical range)`} onShow={onShow} />
      ))}
      <section className="card">
        <h2 className="h2">Good areas to stay</h2>
        {plan.stay_areas.map((a) => (
          <div key={a.area} className="mt-2 text-sm"><b>{a.area}</b> <span className="tag-est">{a.category}</span><p>{a.why}</p>
            <External href={mapsSearch(`hotels in ${a.area}, ${trip.destination.name}`)}>Search hotels ↗</External></div>
        ))}
      </section>
      <MorePlaces title="More hotels near destination" places={others(session, "hotel", "endpoint", plan.hotels)} onShow={onShow} />
      <MorePlaces title="Hotels along the road" places={others(session, "hotel", "route")} onShow={onShow} />
    </>
  );
}

export function Food({ session, onShow }) {
  const { plan, trip } = session;
  return (
    <>
      <section className="card">
        <h2 className="h2">🍲 Must try dishes</h2>
        {plan.dishes.map((d) => <p key={d.name} className="mt-2 text-sm"><b>{d.name}</b> - {d.description}</p>)}
        <p className="mt-3 text-sm">Food estimate: <b>{inr(plan.costs.food_per_adult_per_day)}</b> per adult per day <span className="tag-est">Estimated Price</span></p>
      </section>
      {["Veg", "Jain"].includes(trip.food) && <p className="card !bg-amber-50 text-sm">Please confirm {trip.food} food with the restaurant. Map data does not always record it.</p>}
      {picked(session, plan.restaurants).map((r) => (
        <PlaceCard key={r.place_id} place={r.place} destination={trip.destination} why={r.why} onShow={onShow} />
      ))}
      <MorePlaces title="More restaurants near destination" places={others(session, "food", "endpoint", plan.restaurants)} onShow={onShow} />
      <MorePlaces title="Dhabas and food on the road" places={others(session, "food", "route")} onShow={onShow} />
    </>
  );
}

export function Sights({ session, onShow }) {
  const { plan, trip } = session;
  return (
    <>
      {plan.attractions.map((a) => (
        <section key={a.name} className="card">
          <div className="flex items-start justify-between gap-2"><h3 className="font-bold">📸 {a.name}</h3><span className="tag-est shrink-0">AI suggestion</span></div>
          {a.hidden && <span className="tag-user">Less crowded</span>}
          <p className="mt-1 text-sm">{a.description}</p>
          <External href={mapsSearch(`${a.name}, ${trip.destination.name}`)}>Verify on Google Maps ↗</External>
        </section>
      ))}
      <MorePlaces title="Sights found in map data" places={others(session, "attraction", "endpoint")} onShow={onShow} />
    </>
  );
}

const WEATHER = (code) => (code === 0 ? "☀️" : code <= 3 ? "⛅" : code <= 48 ? "🌫️" : code <= 67 ? "🌧️" : code <= 77 ? "❄️" : code <= 82 ? "🌦️" : code <= 86 ? "❄️" : "⛈️");

export function Tips({ session }) {
  const { guide } = session.plan;
  const { weather } = session.route;
  const sections = [["Overview", guide.overview], ["Best time to visit", guide.best_time], ["Seasonal weather", guide.seasonal_weather], ["What to wear", guide.clothing], ["Culture", guide.culture], ["Shopping", guide.shopping], ["Permits", guide.permits], ["Local transport", guide.local_transport], ["Safety", guide.safety]];
  return (
    <>
      <section className="card">
        <h2 className="h2">🌤️ Destination forecast</h2>
        {weather.length ? (
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
            {weather.map((w) => (
              <div key={w.date} className="w-20 shrink-0 rounded-2xl bg-sky-50 p-2 text-center text-xs">
                <p>{new Date(w.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                <p className="text-2xl">{WEATHER(w.code)}</p>
                <b>{Math.round(w.max)}° / {Math.round(w.min)}°</b>
                <p className="text-sky-700">Rain {w.rain ?? "-"}%</p>
              </div>
            ))}
          </div>
        ) : <p className="muted mt-1">No live forecast for these dates. Seasonal guidance is shown below.</p>}
        <p className="mt-2 text-xs text-slate-400">Forecast: Open-Meteo. Check official weather alerts before travel.</p>
      </section>
      <section className="card">
        <h2 className="h2">Travel tips</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      {sections.map(([title, text]) => (
        <section key={title} className="card"><h2 className="h2">{title}</h2><p className="mt-1 text-sm leading-relaxed">{text}</p></section>
      ))}
      <section className="card">
        <h2 className="h2">🆘 Emergency numbers</h2>
        {EMERGENCY.map((e) => <a key={e.number} href={`tel:${e.number}`} className="mt-2 flex justify-between text-sm"><span>{e.label}</span><b className="text-indigo-600">{e.number}</b></a>)}
      </section>
    </>
  );
}
