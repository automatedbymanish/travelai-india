export const MODES = ["flight", "train", "bus", "car", "rental", "bike", "mixed"];

export const MODE_LABELS = {
  ai: "AI Recommended",
  flight: "Flight",
  train: "Train",
  bus: "Bus",
  car: "Private Car",
  rental: "Rental Car",
  bike: "Bike",
  mixed: "Mixed Transport"
};

export const MODE_ICONS = {
  ai: "✨", flight: "✈️", train: "🚆", bus: "🚌", car: "🚗", rental: "🚙", bike: "🏍️", mixed: "🔀"
};

export const CATEGORIES = ["Budget", "Standard", "Luxury"];
export const FOODS = ["Any", "Veg", "Non-Veg", "Jain"];
export const PURPOSES = ["Family", "Solo", "Couple", "Friends", "Business", "Pilgrimage"];

export const PLACE_TYPES = {
  hotel: { label: "Hotels", icon: "🏨", color: "#7c3aed" },
  food: { label: "Food", icon: "🍽️", color: "#ea580c" },
  attraction: { label: "Sights", icon: "📸", color: "#db2777" },
  fuel: { label: "Fuel", icon: "⛽", color: "#0f766e" },
  charging: { label: "EV", icon: "🔌", color: "#16a34a" },
  toilet: { label: "Washroom", icon: "🚻", color: "#0284c7" },
  hospital: { label: "Hospital", icon: "🏥", color: "#dc2626" },
  toll: { label: "Toll", icon: "🛂", color: "#a16207" },
  station: { label: "Rail", icon: "🚉", color: "#4338ca" },
  airport: { label: "Airport", icon: "🛫", color: "#1d4ed8" }
};

export const EMERGENCY = [
  { label: "National emergency", number: "112" },
  { label: "Railway helpline", number: "139" },
  { label: "Tourist helpline", number: "1363" }
];
