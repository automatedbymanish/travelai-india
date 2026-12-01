export const inr = (value) =>
  "₹" + Math.round(Number(value) || 0).toLocaleString("en-IN");

export const hoursText = (hours) => {
  if (!Number.isFinite(hours) || hours <= 0) return "-";
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h}h${m ? " " + m + "m" : ""}` : `${m}m`;
};

export const mapsSearch = (query) =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);

export const mapsRoute = (source, destination, mode = "driving") =>
  "https://www.google.com/maps/dir/?api=1" +
  `&origin=${source.lat},${source.lon}` +
  `&destination=${destination.lat},${destination.lon}` +
  `&travelmode=${mode}`;
