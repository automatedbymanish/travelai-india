# TravelAI India

Mobile-first AI travel planner for trips within India. Built with Next.js, Tailwind CSS, Leaflet and the OpenAI API.

## Run locally

Requires Node.js 20.9 or later.

```bash
npm install
cp .env.example .env.local   # add your OPENAI_API_KEY
npm run dev                  # http://localhost:3000
npm test
```

## Deploy: GitHub and Vercel

1. Create an empty private repository on GitHub named `travelai-india`.
2. In this folder:

```bash
git init
git add .
git commit -m "TravelAI India MVP"
git branch -M main
git remote add origin https://github.com/<your-username>/travelai-india.git
git push -u origin main
```

3. On vercel.com choose **Add New > Project**, import the repository and keep the Next.js defaults.
4. Add environment variables before deploying:

| Name | Required | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | Yes | Server-side OpenAI key |
| `APP_ACCESS_CODE` | Recommended | Stops strangers from spending your OpenAI credit |
| `OPENAI_MODEL` | No | Default `gpt-6.1-terra` |

5. Deploy. On a phone, open the site and use **Add to Home screen**.

Also set a monthly spending limit in your OpenAI account.

## Data sources

| Data | Source | Type |
|---|---|---|
| Location search | Photon (OpenStreetMap) | Map data |
| Road route | OSRM public demo server | Car routing |
| Nearby places, tolls | Overpass API (OpenStreetMap) | Map data, coverage varies |
| Weather | Open-Meteo | Forecast up to 16 days |
| Prices, itinerary, guide | OpenAI | AI estimates |
| Totals | `lib/costs.js` | Calculated from the estimates |

The free map and weather services are meant for light, fair use (Open-Meteo and the OSRM demo server restrict
commercial use). For business or high-traffic use, switch to paid providers. `PHOTON_URL`, `OSRM_URL` and
`OVERPASS_URL` accept compatible replacements. Vercel's free Hobby plan is also for non-commercial use.

## Scope

Included: natural-language request, trip form, route map with place layers, alternative routes, transport comparison,
cost calculator and charts, editable day-wise itinerary, hotels, restaurants, stopovers, destination guide,
AI chat that updates the plan, PDF download, WhatsApp and email sharing, recent trips saved on the device, PWA manifest.

Not included yet: user accounts, database, Excel export, shareable plan links, admin panel, live fares or hotel
availability, offline mode. The request limit in `lib/server.js` works per server instance only.
