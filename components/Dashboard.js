"use client";
import { useEffect, useState } from "react";
import MapView from "./MapView";
import Chat from "./Chat";
import { Overview, Transport, Costs, Itinerary, Stay, Food, Sights, Tips } from "./Tabs";
import { MODE_LABELS, MODE_ICONS } from "@/lib/constants";
import { inr, hoursText } from "@/lib/format";
import { buildPdf } from "@/lib/pdf";

const TABS = [
  ["overview", "Overview"], ["map", "Route Map"], ["transport", "Transport"], ["cost", "Cost"], ["itinerary", "Itinerary"],
  ["stay", "Hotels"], ["food", "Food"], ["places", "Places"], ["tips", "Tips"], ["assistant", "AI Assistant"]
];

function useDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}

export default function Dashboard({ session, busy, onBack, onMode, onUpdate, onDay, onEditDay, onMessages }) {
  const [tab, setTab] = useState("overview");
  const [focus, setFocus] = useState(null);
  const desktop = useDesktop();
  const { trip, route, plan, costs, mode } = session;
  const option = costs.options.find((o) => o.mode === mode);
  const short = (name) => name.split(",")[0];

  const open = (next) => { setTab(next); setFocus(null); window.scrollTo({ top: 0 }); };
  const show = (id) => {
    setFocus({ id, at: Date.now() });
    if (!desktop) { setTab("map"); window.scrollTo({ top: 0 }); }
  };

  const shareText = () =>
    `${trip.source.name} to ${trip.destination.name}\n${plan.itinerary.length} days, ${costs.facts.people} traveller(s), ${MODE_LABELS[mode]}\n` +
    `Estimated cost: ${inr(option.total)}\n\n` + plan.itinerary.map((d) => `Day ${d.day}: ${d.title}`).join("\n");

  const shared = { session, costs, mode, onShow: show, busy };
  const content = {
    overview: <Overview {...shared} />,
    transport: <Transport {...shared} onMode={onMode} onUpdate={onUpdate} />,
    cost: <Costs {...shared} />,
    itinerary: <Itinerary {...shared} onDay={onDay} onEditDay={onEditDay} />,
    stay: <Stay {...shared} />,
    food: <Food {...shared} />,
    places: <Sights {...shared} />,
    tips: <Tips {...shared} />,
    assistant: (
      <Chat session={session} busy={busy} onMessages={onMessages} onUpdate={onUpdate}
        summary={{
          selected_mode: mode, estimated_total: option.total,
          mode_totals: costs.options.map((o) => ({ mode: o.mode, available: o.available, total: o.total })),
          itinerary: plan.itinerary, stopovers: plan.stopovers, unit_costs: plan.costs,
          hotels: plan.hotels.map((h) => route.places.find((p) => p.id === h.place_id)?.name),
          restaurants: plan.restaurants.map((r) => route.places.find((p) => p.id === r.place_id)?.name),
          road_km: route.routes[0].km
        }} />
    )
  };

  const stats = [
    ["Distance", `${route.routes[0].km} km`], ["Time", hoursText(option.duration_hours)], ["Budget est.", inr(option.total)],
    ["Travellers", costs.facts.people], ["Mode", `${MODE_ICONS[mode]} ${MODE_LABELS[mode]}`], ["Days", plan.itinerary.length]
  ];

  return (
    <div className="mx-auto max-w-md pb-24 lg:max-w-6xl">
      <header className="rounded-b-[2rem] bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <div className="flex items-center gap-3">
          <button className="no-print h-10 w-10 shrink-0 rounded-full bg-white/20 text-lg" onClick={onBack} aria-label="Back to search">←</button>
          <h1 className="min-w-0 text-lg font-bold leading-tight">{short(trip.source.name)} → {short(trip.destination.name)}</h1>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 lg:grid-cols-6">
          {stats.map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/15 p-2">
              <dt className="text-[11px] text-indigo-100">{label}</dt>
              <dd className="text-sm font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <nav className="no-print no-scrollbar sticky top-0 z-20 flex gap-2 overflow-x-auto bg-[#eef2f9]/95 px-4 py-3 backdrop-blur">
        {TABS.filter(([key]) => !(desktop && key === "map")).map(([key, label]) => (
          <button key={key} className={`chip ${tab === key ? "chip-on" : ""}`} onClick={() => open(key)}>{label}</button>
        ))}
      </nav>

      <div className="px-4 lg:grid lg:grid-cols-2 lg:gap-5">
        <main className="space-y-3">
          {route.warnings.map((w) => <p key={w} className="rounded-2xl bg-amber-100 px-3 py-2 text-sm text-amber-900">⚠️ {w}</p>)}
          {tab === "map" && !desktop && <MapView trip={trip} route={route} focus={focus} className="h-[calc(100dvh-11rem)] min-h-[480px]" />}
          {content[tab === "map" ? (desktop ? "overview" : "") : tab]}
          {tab === "overview" && (
            <section className="no-print grid grid-cols-2 gap-2">
              <button className="btn-primary col-span-2" onClick={() => buildPdf(session, mode).catch(() => window.alert("The PDF could not be created."))}>⬇️ Download PDF</button>
              <a className="btn-soft" target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text=" + encodeURIComponent(shareText())}>WhatsApp</a>
              <a className="btn-soft" href={`mailto:?subject=${encodeURIComponent("Trip plan")}&body=${encodeURIComponent(shareText())}`}>Email</a>
              <button className="btn-soft col-span-2" onClick={() => window.print()}>🖨️ Print this page</button>
            </section>
          )}
        </main>
        {desktop && (
          <aside className="no-print sticky top-16 h-[calc(100vh-5rem)]">
            <MapView trip={trip} route={route} focus={focus} className="h-full" />
          </aside>
        )}
      </div>

      {tab !== "assistant" && tab !== "map" && (
        <button className="btn-primary no-print fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 !rounded-full" onClick={() => open("assistant")}>💬 Ask AI</button>
      )}
      {busy && <div role="status" className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-sm animate-pulse rounded-2xl bg-slate-900 px-4 py-3 text-center text-sm text-white">{busy}</div>}
    </div>
  );
}
