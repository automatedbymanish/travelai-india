export function distanceKm([lon1, lat1], [lon2, lat2]) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

/** Keeps at most `max` points, always including both ends. */
export function downsample(points, max) {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

export function pointAtFraction(points, fraction) {
  let total = 0;
  const lengths = [];
  for (let i = 1; i < points.length; i++) {
    const d = distanceKm(points[i - 1], points[i]);
    lengths.push(d);
    total += d;
  }
  let remaining = total * Math.min(1, Math.max(0, fraction));
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i]) {
      const t = lengths[i] ? remaining / lengths[i] : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * t,
        points[i][1] + (points[i + 1][1] - points[i][1]) * t
      ];
    }
    remaining -= lengths[i];
  }
  return points[points.length - 1];
}

const clock = (hour) => {
  const total = Math.round(hour * 60);
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * Plans a break every 3 driving hours with a 9 hour daily limit, starting at 06:00.
 * Very long routes use wider spacing so that at most `maxStops` stops are listed.
 */
export function planStops(points, roadKm, roadHours, maxStops = 9) {
  let interval = 3;
  if ((roadHours - 0.75) / interval > maxStops) interval = 9;
  const stops = [];
  for (let n = 1; n * interval < roadHours - 0.75 && stops.length < maxStops; n++) {
    const driven = n * interval;
    const overnight = driven % 9 === 0;
    const day = Math.ceil(driven / 9);
    const hoursToday = driven - (day - 1) * 9;
    const breaksBefore = interval === 3 ? hoursToday / 3 - 1 : 2;
    const [lon, lat] = pointAtFraction(points, driven / roadHours);
    stops.push({
      id: `S${n}`,
      lat,
      lon,
      km: Math.round((roadKm * driven) / roadHours),
      day,
      arrival: clock(6 + hoursToday + breaksBefore * 0.5),
      overnight
    });
  }
  return stops;
}
