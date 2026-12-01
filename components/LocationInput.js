"use client";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/client";

export default function LocationInput({ label, icon, value, onChange, placeholder }) {
  const [text, setText] = useState(value?.name || "");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const id = useId();

  useEffect(() => {
    setText(value?.name || "");
  }, [value]);

  useEffect(() => {
    if (!open || text.trim().length < 3) return setResults([]);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await api("/api/geocode?q=" + encodeURIComponent(text.trim()));
        if (!cancelled) {
          setResults(data.results);
          setError(data.results.length ? "" : "No matching place found in India.");
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [text, open]);

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 focus-within:border-indigo-500 focus-within:bg-white">
        <span aria-hidden>{icon}</span>
        <input
          id={id}
          className="w-full min-w-0 bg-transparent py-3 text-base outline-none"
          value={text}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          onChange={(e) => { setText(e.target.value); setOpen(true); setError(""); if (value) onChange(null); }}
        />
        {value && <span className="text-emerald-600" title="Location selected">✓</span>}
      </div>
      {open && !value && (results.length > 0 || error) && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-xl">
          {results.map((r) => (
            <li key={r.name + r.lat}>
              <button
                type="button"
                className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-indigo-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(r); setText(r.name); setOpen(false); }}
              >
                📍 {r.name}
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-2 text-sm text-slate-500">{error}</li>}
        </ul>
      )}
    </div>
  );
}
