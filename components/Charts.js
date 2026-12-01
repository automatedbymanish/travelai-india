import { inr } from "@/lib/format";

export const COST_META = {
  transport: ["Tickets / rental", "#4f46e5"],
  fuel: ["Fuel", "#0d9488"],
  toll: ["Tolls", "#a16207"],
  accommodation: ["Accommodation", "#7c3aed"],
  food: ["Food", "#ea580c"],
  local: ["Local transport", "#0284c7"],
  sightseeing: ["Sightseeing", "#db2777"],
  parking: ["Parking", "#64748b"],
  misc: ["Miscellaneous", "#84cc16"],
  contingency: ["Emergency reserve", "#dc2626"]
};

export function Donut({ items, total }) {
  let offset = 0;
  const entries = Object.entries(items).filter(([, v]) => v > 0);
  return (
    <div>
      <svg viewBox="0 0 42 42" className="mx-auto w-52" role="img" aria-label="Expense distribution">
        {entries.map(([key, value]) => {
          const share = (value / total) * 100;
          const circle = (
            <circle key={key} cx="21" cy="21" r="15.915" fill="none" stroke={COST_META[key][1]} strokeWidth="6"
              strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={25 - offset} />
          );
          offset += share;
          return circle;
        })}
        <text x="21" y="20.5" textAnchor="middle" fontSize="4.6" fontWeight="800" fill="#0f172a">{inr(total)}</text>
        <text x="21" y="25" textAnchor="middle" fontSize="2.6" fill="#64748b">estimated total</text>
      </svg>
      <ul className="mt-3 space-y-2">
        {entries.map(([key, value]) => (
          <li key={key} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: COST_META[key][1] }} />
            <span className="flex-1">{COST_META[key][0]}</span>
            <span className="text-xs text-slate-400">{Math.round((value / total) * 100)}%</span>
            <b className="w-20 text-right">{inr(value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="flex justify-between gap-2"><span>{r.label}</span><b>{inr(r.value)}</b></div>
          <div className="mt-1 h-2.5 rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color || "#6366f1" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
