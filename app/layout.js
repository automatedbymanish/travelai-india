import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata = {
  title: "TravelAI India",
  description: "AI travel planner for India with route map, cost estimate and day-wise itinerary.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "TravelAI", statusBarStyle: "default" }
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#4338ca" };

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
