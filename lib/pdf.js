import { MODE_LABELS } from "./constants.js";
import { hoursText, mapsRoute } from "./format.js";

// The built-in PDF font has no rupee sign or non-Latin glyphs.
const clean = (value) =>
  String(value ?? "")
    .replace(/₹/g, "Rs ")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
const rs = (n) => "Rs " + Math.round(n).toLocaleString("en-IN");

export async function buildPdf(session, mode) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const { trip, route, plan, costs } = session;
  const option = costs.options.find((o) => o.mode === mode);
  const doc = new jsPDF();
  let y = 18;

  const text = (value, size = 10, bold = false) => {
    doc.setFontSize(size).setFont("helvetica", bold ? "bold" : "normal");
    for (const line of doc.splitTextToSize(clean(value), 182)) {
      if (y > 282) { doc.addPage(); y = 18; }
      doc.text(line, 14, y);
      y += size * 0.48;
    }
    y += 1.5;
  };
  const heading = (value) => { y += 3; if (y > 265) { doc.addPage(); y = 18; } text(value, 13, true); };
  const table = (head, body) => {
    autoTable(doc, {
      startY: y, head: [head], body: body.map((r) => r.map(clean)),
      styles: { fontSize: 8, cellPadding: 1.8 }, headStyles: { fillColor: [67, 56, 202] }, margin: { left: 14, right: 14 }
    });
    y = doc.lastAutoTable.finalY + 6;
  };

  text("TravelAI India - Trip Plan", 18, true);
  text(`${trip.source.name} to ${trip.destination.name}`, 12, true);
  text(`${trip.adults} adult(s), ${trip.children} child(ren) | ${plan.itinerary.length} day(s) | ${trip.tripType === "round" ? "Round trip" : "One way"} | ${MODE_LABELS[mode]}`);
  text(`Road distance one way: ${route.routes[0].km} km (${hoursText(route.routes[0].hours)})`);
  text(`Route: ${mapsRoute(trip.source, trip.destination)}`, 8);
  text(plan.summary);

  heading("Estimated expenses");
  table(["Item", "Amount"], [
    ...Object.entries(option.scenarios.recommended.items).filter(([, v]) => v > 0).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), rs(v)]),
    ["Recommended total", rs(option.total)],
    ["Range", `${rs(option.scenarios.min.total)} to ${rs(option.scenarios.max.total)}`],
    ["Per person", rs(option.perPerson)]
  ]);

  heading("Transport comparison");
  table(["Mode", "Total", "One way time", "Notes"], costs.options.filter((o) => o.available).map((o) => [MODE_LABELS[o.mode], rs(o.total), hoursText(o.duration_hours), o.details]));

  heading("Day-wise itinerary");
  for (const d of plan.itinerary) {
    text(`Day ${d.day}: ${d.title} (start ${d.start_time})`, 11, true);
    for (const key of ["breakfast", "morning", "lunch", "afternoon", "evening", "dinner", "stay"]) {
      text(`${key[0].toUpperCase() + key.slice(1)}: ${d[key]}`, 9);
    }
    text(`Estimated spend: ${rs(option.daily[d.day - 1] || 0)}`, 9);
  }

  const named = (list) => list.map((x) => [route.places.find((p) => p.id === x.place_id)?.name || "", x.why]).filter((r) => r[0]);
  if (plan.hotels.length) { heading("Accommodation (availability not confirmed)"); table(["Hotel", "Why"], named(plan.hotels)); }
  if (plan.restaurants.length) { heading("Restaurants"); table(["Restaurant", "Why"], named(plan.restaurants)); }
  if (route.stops.length) {
    heading("Road stopovers");
    table(["Place", "Km", "Day / time", "Note"], route.stops.map((s) => [s.name, s.km, `Day ${s.day} ${s.arrival}`, plan.stopovers.find((x) => x.stop_id === s.id)?.note || ""]));
  }
  heading("Travel tips");
  plan.guide.tips.forEach((t) => text("- " + t, 9));
  text("Emergency: 112 | Railway: 139 | Tourist helpline: 1363", 9, true);
  text("All prices are estimates. Verify fares, hotel availability, road conditions and weather before travel. Map data: OpenStreetMap contributors.", 8);

  doc.save("travel-plan.pdf");
}
