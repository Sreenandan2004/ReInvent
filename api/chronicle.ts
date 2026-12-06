import type { VercelRequest, VercelResponse } from '@vercel/node';
import { callStructuredAI, resolveCredentials } from './_ai.js';

interface ChronicleRequestBody {
  lat: number;
  lng: number;
  year: number;
  yearLabel: string;
  eraName: string;
  modernName: string;
  wikiSummary?: string;
}

const SYSTEM_PROMPT = `You are ChronoAtlas, a rigorous yet evocative historical cartographer and spatial historian.
Given coordinates (lat, lng), a modern place name, a target year, and optional Wikipedia geographic context, reconstruct what existed on that exact spot in that year.
Be historically honest: if a site was rural forest, steppe, river floodplain, or indigenous territory rather than a stone metropolis in that year, depict that accurately and vividly.
Respond ONLY with valid JSON matching this exact schema:
{
  "placeTitle": "Short evocative historical-geographic title",
  "historicalName": "Polity, culture, or historical name of this region in that year",
  "headline": "One concise editorial sentence capturing this place in that year",
  "whatStoodHere": "2 to 3 crisp sentences describing landscape, settlement, architecture, or geopolitics at these coordinates.",
  "sensoryScene": {
    "sights": "Concrete visual textures, materials, crops, or structures visible here",
    "sounds": "Languages, craft tools, animals, trade, or natural acoustics",
    "dailyLife": "What ordinary people or travelers were doing here in that year"
  },
  "dispatch": {
    "authorRole": "Realistic historical observer role (e.g. River barge scribe, Bronze caster, Telegraph clerk)",
    "dateLabel": "Formatted era/season label matching the year",
    "quote": "2 to 3 sentence first-person journal or field note written from this spot in that year."
  },
  "thenVsNow": {
    "then": "One tight sentence summarizing this spot in the selected year",
    "now": "One tight sentence contrasting it with the modern location"
  },
  "nearbyRipples": [
    {
      "name": "Real or historically grounded nearby landmark/settlement/feature within ~50km",
      "lat": 0.0,
      "lng": 0.0,
      "distanceNote": "e.g. 12 km north",
      "eraSignificance": "One sentence on its significance in this era"
    }
  ]
}
Include exactly 3 items in nearbyRipples with realistic lat/lng offsets within ~0.35 degrees of the input coordinates.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const creds = resolveCredentials(req);
  if (!creds) {
    return res.status(200).json({ mode: 'no-key' });
  }

  try {
    const body = req.body as ChronicleRequestBody;
    const userPrompt = [
      `Coordinates: ${body.lat.toFixed(4)}, ${body.lng.toFixed(4)}`,
      `Modern Location: ${body.modernName}`,
      `Target Year: ${body.yearLabel} (numeric: ${body.year})`,
      `Era: ${body.eraName}`,
      body.wikiSummary ? `Nearby Geographic Grounding:\n${body.wikiSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const raw = await callStructuredAI(creds, SYSTEM_PROMPT, userPrompt, true);
    const parsed = JSON.parse(raw);

    return res.status(200).json({
      mode: 'ai',
      engineSource: creds.provider,
      data: parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI synthesis failed';
    return res.status(200).json({ mode: 'fallback', error: message });
  }
}
