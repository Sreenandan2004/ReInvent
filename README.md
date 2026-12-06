# ChronoAtlas — Google Maps for History

Explore any place on Earth across **3000 BCE → 2026 CE**. Built for the **RE:INVENT AI Product Innovation Challenge**.

**Live Prototype:** https://re-invent-azure.vercel.app

## Features

- **Interactive World Atlas:** Search any city, landmark, or river via OpenStreetMap Nominatim, or click any coordinate on Earth. Toggle between light topographic cartography and dark observatory mode.
- **Era-Weighted Time Scrubber:** Scrub 1:1 across 5,000 years (Bronze & Early Iron, Classical Antiquity, Medieval & Silk Road, Renaissance, Industrial, and Modern) or run time-lapse playback while curated global hotspots light up in their active eras.
- **AI Spatial Historian (`/api/chronicle`):** Reconstructs what stood at a coordinate in the selected year, ground-level sights/sounds/daily life, a first-person field dispatch (with browser Web Speech API audio narration), a "Then & Now" comparison, and 3 clickable nearby historical ripple markers.
- **In-Context Era Q&A (`/api/ask`):** Ask follow-up questions about the active location and year.
- **Resilient Hybrid AI Engine:** Uses Google Gemini (`gemini-3.5-flash-lite`) or Groq (`llama-3.3-70b-versatile`) via Vercel Serverless Functions or optional in-app BYOK settings, grounded with live Wikipedia GeoSearch and a built-in Geo-Synthesis fallback.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Leaflet, Motion, Lucide React
- **APIs & Grounding:** Google Gemini API, Groq API, OpenStreetMap Nominatim, Wikipedia GeoSearch API, Web Speech API
- **Deployment:** Vercel (`vercel.json` + serverless `/api/*` functions)

## Local Development

```bash
npm install
npm run dev
```

Optionally copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` or `GROQ_API_KEY` when running with `vercel dev`, or configure a key directly in the app's **Hybrid AI** modal.

## Production Build

```bash
npm run build
```
