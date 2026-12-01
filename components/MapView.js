"use client";
import { useEffect, useRef, useState } from "react";
import { PLACE_TYPES } from "@/lib/constants";
import { mapsRoute, mapsSearch, hoursText } from "@/lib/format";

// Popups are built with DOM nodes so that map data is never parsed as HTML.
function popup(title, lines, links) {
  const box = document.createElement("div");
  const add = (tag, text, style) => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.style.cssText = style || "";
    box.appendChild(el);
    return el;
  };
  add("div", title, "font-weight:700");
  lines.filter(Boolean).forEach((line) => add("div", line, "font-size:12px;color:#475569"));
  links.forEach(([text, href]) => {
    const a = add("a", text, "display:inline-block;margin-top:6px;margin-right:10px;font-size:12px;font-weight:600");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
  return box;
}

export default function MapView({ trip, route, focus, className = "" }) {
  const node = useRef(null);
  const map = useRef(null);
  const leaflet = useRef(null);
  const layers = useRef(null);
  const markers = useRef(new Map());
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(["hotel", "food", "attraction", "toll"]);
  const available = Object.keys(PLACE_TYPES).filter((t) => route.places.some((p) => p.type === t));

  useEffect(() => {
    let disposed = false;
    import("leaflet").then((mod) => {
      if (disposed || !node.current) return;
      const L = mod.default || mod;
      leaflet.current = L;
      map.current = L.map(node.current, { zoomControl: false }).setView([22.5, 79], 5);
      L.control.zoom({ position: "bottomright" }).addTo(map.current);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map.current);
      layers.current = L.layerGroup().addTo(map.current);
      setReady(true);
    });
    return () => { disposed = true; map.current?.remove(); map.current = null; };
  }, []);

  // Fit the map to the route once per route.
  useEffect(() => {
    if (!ready) return;
    const line = route.routes[0].points.map(([lon, lat]) => [lat, lon]);
    map.current.invalidateSize();
    map.current.fitBounds(line, { padding: [30, 30] });
  }, [ready, route]);

  useEffect(() => {
    if (!ready) return;
    const L = leaflet.current;
    layers.current.clearLayers();
    markers.current.clear();

    [...route.routes].reverse().forEach((r, reverseIndex) => {
      const index = route.routes.length - 1 - reverseIndex;
      const line = r.points.map(([lon, lat]) => [lat, lon]);
      if (index === 0) L.polyline(line, { color: "#fff", weight: 9 }).addTo(layers.current);
      L.polyline(line, index === 0 ? { color: "#4f46e5", weight: 5 } : { color: "#64748b", weight: 4, dashArray: "6 8" })
        .bindPopup(popup(index === 0 ? "Recommended route" : `Alternative route ${index}`, [`${r.km} km · ${hoursText(r.hours)}`], []))
        .addTo(layers.current);
    });

    const marker = (key, lat, lon, text, color, content, main) => {
      const icon = L.divIcon({
        className: "",
        html: `<div class="pin ${main ? "pin-main" : ""}" style="--pin:${color}">${text}</div>`,
        iconSize: main ? [38, 38] : [30, 30],
        iconAnchor: main ? [19, 19] : [15, 15]
      });
      const m = L.marker([lat, lon], { icon, zIndexOffset: main ? 1000 : 0 }).bindPopup(content).addTo(layers.current);
      markers.current.set(key, m);
    };

    for (const p of route.places) {
      if (!active.includes(p.type) && focus?.id !== p.id) continue;
      const kind = PLACE_TYPES[p.type];
      const links = [["Open in Google Maps", mapsSearch(`${p.lat},${p.lon}`)]];
      if (p.website) links.push(["Website", p.website]);
      marker(p.id, p.lat, p.lon, kind.icon, kind.color, popup(p.name, [kind.label, p.info], links));
    }
    for (const s of route.stops) {
      marker(s.id, s.lat, s.lon, s.overnight ? "🌙" : "☕", "#f59e0b",
        popup(`${s.id}: ${s.name}`, [`${s.km} km from start`, `Day ${s.day}, about ${s.arrival}`, s.overnight ? "Overnight stay advised" : "Rest break"], []));
    }
    for (const [key, loc, letter, color] of [["source", trip.source, "A", "#059669"], ["destination", trip.destination, "B", "#e11d48"]]) {
      marker(key, loc.lat, loc.lon, letter, color, popup(loc.name, [key === "source" ? "Start" : "Destination"], []), true);
    }
  }, [ready, route, trip, active, focus]);

  useEffect(() => {
    if (!ready || !focus) return;
    const m = markers.current.get(focus.id);
    if (m) {
      map.current.invalidateSize();
      map.current.setView(m.getLatLng(), 14);
      m.openPopup();
    }
  }, [ready, focus, route]);

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {available.map((t) => (
          <button key={t} aria-pressed={active.includes(t)} className={`chip ${active.includes(t) ? "chip-on" : ""}`}
            onClick={() => setActive((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t]))}>
            {PLACE_TYPES[t].icon} {PLACE_TYPES[t].label}
          </button>
        ))}
      </div>
      <div ref={node} className="relative z-0 min-h-[360px] flex-1 overflow-hidden rounded-3xl bg-slate-200" />
      <a className="btn-primary" target="_blank" rel="noopener noreferrer" href={mapsRoute(trip.source, trip.destination)}>
        🧭 Navigate in Google Maps
      </a>
    </div>
  );
}
