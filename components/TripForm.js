"use client";
import { useState } from "react";
import LocationInput from "./LocationInput";
import { CATEGORIES, FOODS, PURPOSES, MODES, MODE_LABELS, MODE_ICONS } from "@/lib/constants";
import { MAX_DAYS } from "@/lib/trip";

function Counter({ label, value, min, onChange }) {
  const button = "h-9 w-9 shrink-0 rounded-full bg-white text-lg font-bold text-indigo-700 shadow disabled:opacity-40";
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-1">
        <button type="button" aria-label={`Decrease ${label}`} className={button} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <b>{value}</b>
        <button type="button" aria-label={`Increase ${label}`} className={button} disabled={value >= 20} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}

const Select = ({ label, value, options, onChange }) => (
  <label className="block min-w-0">
    <span className="label">{label}</span>
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  </label>
);

export default function TripForm({ form, setForm, onSubmit, onAsk, busy }) {
  const [ask, setAsk] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const input = (key, label, props) => (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <input className="field" value={form[key] ?? ""} onChange={(e) => set(key)(e.target.value)} {...props} />
    </label>
  );

  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="h2">✨ Tell AI about your trip</h2>
        <textarea
          className="field mt-2 resize-none text-sm"
          rows={3}
          maxLength={800}
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          placeholder="Plan a 5-day family trip from Kolkata to Darjeeling for four people within ₹30,000, including hotels, food and sightseeing."
        />
        <button className="btn-soft mt-2 w-full" disabled={busy || ask.trim().length < 5} onClick={() => onAsk(ask)}>
          Plan from my description
        </button>
      </section>

      <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}>
        <LocationInput label="From" icon="🟢" placeholder="Source city or place" value={form.source} onChange={set("source")} />
        <div className="-my-1 flex justify-end">
          <button type="button" className="text-sm font-semibold text-indigo-600" onClick={() => setForm((f) => ({ ...f, source: f.destination, destination: f.source }))}>⇅ Swap</button>
        </div>
        <LocationInput label="To" icon="🔴" placeholder="Destination" value={form.destination} onChange={set("destination")} />

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
          {[["round", "Round trip"], ["oneway", "One way"]].map(([key, text]) => (
            <button key={key} type="button" onClick={() => set("tripType")(key)}
              className={`rounded-xl py-2 text-sm font-semibold ${form.tripType === key ? "bg-white text-indigo-700 shadow" : "text-slate-500"}`}>
              {text}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {input("departureDate", "Departure date", { type: "date" })}
          {input("returnDate", "Return date", { type: "date", min: form.departureDate || undefined })}
          {input("days", "Number of days", { type: "number", min: 1, max: MAX_DAYS, inputMode: "numeric", placeholder: "Auto" })}
          {input("budget", "Total budget (₹)", { type: "number", min: 500, inputMode: "numeric", placeholder: "Optional" })}
          <Counter label="Adults" value={form.adults} min={1} onChange={set("adults")} />
          <Counter label="Children" value={form.children} min={0} onChange={set("children")} />
        </div>

        <div>
          <span className="label">Travel mode</span>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {["ai", ...MODES].map((m) => (
              <button type="button" key={m} onClick={() => set("travelMode")(m)} className={`chip ${form.travelMode === m ? "chip-on" : ""}`}>
                {MODE_ICONS[m]} {MODE_LABELS[m]}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="w-full text-left text-sm font-semibold text-indigo-600" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
          {advanced ? "▾" : "▸"} Advanced preferences
        </button>
        {advanced && (
          <div className="grid grid-cols-2 gap-3">
            <Select label="Travel category" value={form.category} options={CATEGORIES} onChange={set("category")} />
            <Select label="Food preference" value={form.food} options={FOODS} onChange={set("food")} />
            <Select label="Purpose" value={form.purpose} options={PURPOSES} onChange={set("purpose")} />
            {input("contingency", "Emergency reserve (%)", { type: "number", min: 0, max: 30, inputMode: "numeric" })}
            {input("mileage", "Vehicle mileage (km/l)", { type: "number", min: 3, max: 120, step: "0.1", inputMode: "decimal", placeholder: "Car 15, bike 40" })}
            {input("fuelPrice", "Fuel price (₹/litre)", { type: "number", min: 50, max: 250, step: "0.01", inputMode: "decimal", placeholder: "105" })}
            <label className="col-span-2 block">
              <span className="label">Additional requirements</span>
              <textarea className="field text-sm" rows={2} maxLength={800} value={form.notes} onChange={(e) => set("notes")(e.target.value)} placeholder="Senior citizens, no night travel..." />
            </label>
          </div>
        )}
        <button className="btn-primary w-full text-base" disabled={busy || !form.source || !form.destination}>
          🧭 Generate Travel Plan
        </button>
        {(!form.source || !form.destination) && <p className="text-center text-xs text-slate-400">Select both locations from the suggestions.</p>}
      </form>
    </div>
  );
}
