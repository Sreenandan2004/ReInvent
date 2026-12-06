import { HISTORICAL_HOTSPOTS } from '../data/hotspots';
import { formatYear, getEraForYear } from '../data/eras';
import {
  AiSettings,
  ChronicleResponse,
  EngineSource,
  HistoricalHotspot,
  NearbyRipple,
  WikiAnchor,
} from '../types/atlas';
import { fetchWikiGeoAnchors, reverseGeocode } from './geoService';

interface GenerateChronicleParams {
  lat: number;
  lng: number;
  year: number;
  knownName?: string;
  aiSettings: AiSettings;
}

interface AiJsonShape {
  placeTitle: string;
  historicalName: string;
  headline: string;
  whatStoodHere: string;
  sensoryScene: {
    sights: string;
    sounds: string;
    dailyLife: string;
  };
  dispatch: {
    authorRole: string;
    dateLabel: string;
    quote: string;
  };
  thenVsNow: {
    then: string;
    now: string;
  };
  nearbyRipples: NearbyRipple[];
}

const CLIENT_SYSTEM_PROMPT = `You are ChronoAtlas, a rigorous yet evocative historical cartographer and spatial historian.
Given coordinates (lat, lng), a modern place name, a target year, and optional Wikipedia geographic context, reconstruct what existed on that exact spot in that year.
Respond ONLY with valid JSON matching:
{
  "placeTitle": "Short evocative historical-geographic title",
  "historicalName": "Polity, culture, or historical name of this region in that year",
  "headline": "One concise editorial sentence capturing this place in that year",
  "whatStoodHere": "2 to 3 crisp sentences describing landscape, settlement, architecture, or geopolitics at these coordinates.",
  "sensoryScene": {
    "sights": "Concrete visual textures, materials, crops, or structures",
    "sounds": "Languages, craft tools, animals, trade, or natural acoustics",
    "dailyLife": "What ordinary people or travelers were doing here in that year"
  },
  "dispatch": {
    "authorRole": "Realistic historical observer role",
    "dateLabel": "Formatted era/season label matching the year",
    "quote": "2 to 3 sentence first-person field note written from this spot in that year."
  },
  "thenVsNow": {
    "then": "One tight sentence summarizing this spot in the selected year",
    "now": "One tight sentence contrasting it with the modern location"
  },
  "nearbyRipples": [
    {
      "name": "Nearby landmark or historical feature within ~50km",
      "lat": 0.0,
      "lng": 0.0,
      "distanceNote": "e.g. 12 km north",
      "eraSignificance": "One sentence on its significance in this era"
    }
  ]
}
Include exactly 3 nearbyRipples with realistic lat/lng within ~0.35 degrees of the target coordinates.`;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestHotspot(lat: number, lng: number): HistoricalHotspot | null {
  let closest: HistoricalHotspot | null = null;
  let bestDist = Infinity;
  for (const spot of HISTORICAL_HOTSPOTS) {
    const d = haversineKm(lat, lng, spot.lat, spot.lng);
    if (d < 45 && d < bestDist) {
      bestDist = d;
      closest = spot;
    }
  }
  return closest;
}

function inferMacroRegion(lat: number, lng: number): string {
  if (lat > 35 && lng >= -12 && lng <= 40) return 'Europe & the Mediterranean Basin';
  if (lat >= 12 && lat <= 38 && lng > 32 && lng <= 62) return 'the Fertile Crescent & Arabian Crossroads';
  if (lat >= 5 && lat <= 36 && lng > 62 && lng <= 96) return 'the Indo-Gangetic & Peninsular Subcontinent';
  if (lat >= 15 && lat <= 48 && lng > 96 && lng <= 145) return 'East Asia & the Pacific Rim';
  if (lat >= -10 && lat < 22 && lng > 94 && lng <= 140) return 'Maritime & Mainland Southeast Asia';
  if (lat >= -35 && lat < 37 && lng >= -18 && lng <= 52) return 'the African Continent & Nile-Saharan Corridors';
  if (lat >= 14 && lat <= 70 && lng < -50 && lng >= -168) return 'North America & Mesoamerica';
  if (lat < 14 && lng < -32 && lng >= -85) return 'South America & the Andean-Amazonian Corridor';
  return 'Oceania & Global Maritime Routes';
}

function buildKeylessSynthesis(
  lat: number,
  lng: number,
  year: number,
  modernName: string,
  wikiAnchors: WikiAnchor[]
): ChronicleResponse {
  const era = getEraForYear(year);
  const yearLabel = formatYear(year);
  const hotspot = findNearestHotspot(lat, lng);
  const macroRegion = inferMacroRegion(lat, lng);
  const primaryWiki = wikiAnchors[0];

  const isPeakMatch =
    hotspot && year >= hotspot.activeSpan[0] && year <= hotspot.activeSpan[1];

  const placeTitle = hotspot
    ? hotspot.title
    : primaryWiki
    ? `${modernName.split(',')[0]} — ${primaryWiki.title}`
    : modernName.split(',')[0];

  const historicalName = isPeakMatch
    ? hotspot!.historicalName
    : `${era.name} · ${macroRegion.replace(/^the /i, '')}`;

  const headline = isPeakMatch
    ? hotspot!.summary
    : `At ${yearLabel}, this coordinate in ${macroRegion} sits inside the ${era.name.toLowerCase()} landscape.`;

  const wikiContextLine = primaryWiki
    ? ` Modern geographic records near this coordinate highlight ${primaryWiki.title}: ${primaryWiki.extract}`
    : '';

  const whatStoodHere = isPeakMatch
    ? `During ${yearLabel}, ${hotspot!.title} anchored regional ${hotspot!.tags
        .join(', ')
        .toLowerCase()} across ${hotspot!.region}, drawing travelers and craftsmen into its surrounding hinterland.${wikiContextLine}`
    : `In ${yearLabel}, the terrain around ${modernName} reflected the settlement patterns of ${era.name} across ${macroRegion}. ${era.summary}${wikiContextLine}`;

  const sensoryByEra: Record<
    string,
    { sights: string; sounds: string; dailyLife: string; role: string }
  > = {
    bronze: {
      sights: 'Mudbrick walls, reed thatch, hammered copper tools, and earthen storage granaries.',
      sounds: 'River barges creaking at timber landings, stone querns grinding grain, and kiln bellows.',
      dailyLife: 'Artisans, cultivators, and boatmen moving seasonal harvests and early metal ingots.',
      role: 'Riverbank Tally Scribe',
    },
    classical: {
      sights: 'Dressed stone foundations, terracotta tile roofs, milestone markers, and woven linen banners.',
      sounds: 'Iron-rimmed cartwheels on packed earth, market haggling in regional tongues, and lyre or flute rehearsals.',
      dailyLife: 'Merchants weighing silver coinage while civic councils and guilds coordinate regional supply routes.',
      role: 'Provincial Wayfarer',
    },
    medieval: {
      sights: 'Timber-framed workshops, carved stone portals, spice sacks, and parchment scrolls drying in courtyard light.',
      sounds: 'Blacksmith anvils, mule bells along caravan tracks, and scholars reading aloud in covered arcades.',
      dailyLife: 'Caravaneers, weavers, and manuscript copyists connecting regional towns to long-distance overland and monsoon trade.',
      role: 'Caravan Chronicler',
    },
    renaissance: {
      sights: 'Masonry bridges, coastal rigging, broadsheet print, and terraced market squares.',
      sounds: 'Harbor cranes, brass bells marking guild hours, and multilingual crews unloading foreign cargo.',
      dailyLife: 'Mapmakers, metalworkers, and maritime brokers adapting to newly linked global trade corridors.',
      role: 'Harbor Cartographer',
    },
    industrial: {
      sights: 'Brick chimneys, cast-iron trusses, gaslight standards, and freshly surveyed railway embankments.',
      sounds: 'Steam whistles, telegraph keys clicking inside brick depots, and horse-drawn drays on cobblestones.',
      dailyLife: 'Factory shifts, survey engineers, and newspaper runners knitting distant provinces into daily schedules.',
      role: 'Telegraph Station Clerk',
    },
    modern: {
      sights: 'Concrete avenues, steel transit lines, aluminum aircraft contrails, and illuminated glass facades.',
      sounds: 'Commuter traffic, radio broadcasts, and steady urban construction reshaping the skyline.',
      dailyLife: 'Citizens navigating high-speed transit, global communications, and rapidly evolving civic neighborhoods.',
      role: 'Field Geographer',
    },
  };

  const sensory = sensoryByEra[era.id];

  const nearbyRipples: NearbyRipple[] = [
    {
      name: wikiAnchors[0]?.title || `${modernName.split(',')[0]} Ridge`,
      lat: Number((lat + 0.08).toFixed(4)),
      lng: Number((lng + 0.09).toFixed(4)),
      distanceNote: '11 km northeast',
      eraSignificance:
        wikiAnchors[0]?.extract ||
        `Elevated vantage overlooking regional trails during ${yearLabel}.`,
    },
    {
      name: wikiAnchors[1]?.title || 'Old River Crossing',
      lat: Number((lat - 0.07).toFixed(4)),
      lng: Number((lng + 0.06).toFixed(4)),
      distanceNote: '9 km southeast',
      eraSignificance:
        wikiAnchors[1]?.extract ||
        `Natural corridor linking local settlements and seasonal trade in ${era.name}.`,
    },
    {
      name: wikiAnchors[2]?.title || 'Artisan & Caravan Outpost',
      lat: Number((lat + 0.04).toFixed(4)),
      lng: Number((lng - 0.1).toFixed(4)),
      distanceNote: '12 km west',
      eraSignificance:
        wikiAnchors[2]?.extract ||
        `Surrounding agricultural and craft hinterland supplying ${modernName.split(',')[0]}.`,
    },
  ];

  return {
    placeTitle,
    modernName,
    historicalName,
    lat,
    lng,
    year,
    eraName: era.name,
    headline,
    whatStoodHere,
    sensoryScene: {
      sights: sensory.sights,
      sounds: sensory.sounds,
      dailyLife: sensory.dailyLife,
    },
    dispatch: {
      authorRole: sensory.role,
      dateLabel: `${yearLabel} · Field Log`,
      quote: isPeakMatch
        ? `"Standing near ${hotspot!.title} in ${yearLabel}, the air carries the hum of ${hotspot!.tags
            .slice(0, 2)
            .join(' and ')
            .toLowerCase()}. Every road into the district bends toward the same landmark skyline."`
        : `"From this bend near ${modernName.split(',')[0]} in ${yearLabel}, you can trace the rhythm of ${era.name.toLowerCase()} life—${sensory.dailyLife.toLowerCase()}"`,
    },
    thenVsNow: {
      then: isPeakMatch
        ? `${yearLabel}: ${hotspot!.historicalName} at peak activity.`
        : `${yearLabel}: ${era.name} terrain across ${macroRegion}.`,
      now: `2026 CE: ${modernName} (${lat.toFixed(2)}°, ${lng.toFixed(2)}°).`,
    },
    nearbyRipples,
    wikiAnchors,
    engineSource: 'geo-synthesis',
  };
}

async function callDirectBrowserAI(
  settings: AiSettings,
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean
): Promise<{ provider: 'gemini' | 'groq'; text: string }> {
  const key = settings.apiKey.trim();
  const useGroq = settings.provider === 'groq' || key.startsWith('gsk_');

  if (useGroq) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.65,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error('Empty Groq response');
    return { provider: 'groq', text };
  }

  const geminiModels = [
    'gemini-3.5-flash-lite',
    'gemini-3-flash',
    'gemini-2.5-flash-lite',
  ];
  for (const model of geminiModels) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        key
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.65,
            ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      }
    );
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) return { provider: 'gemini', text };
  }
  throw new Error('Empty Gemini response');
}

function normalizeAiChronicle(
  raw: Partial<AiJsonShape>,
  lat: number,
  lng: number,
  year: number,
  modernName: string,
  eraName: string,
  wikiAnchors: WikiAnchor[],
  engineSource: EngineSource
): ChronicleResponse {
  const fallback = buildKeylessSynthesis(lat, lng, year, modernName, wikiAnchors);
  const ripples =
    Array.isArray(raw.nearbyRipples) && raw.nearbyRipples.length > 0
      ? raw.nearbyRipples.slice(0, 3).map((r, i) => ({
          name: r.name || fallback.nearbyRipples[i]?.name || 'Nearby Landmark',
          lat: typeof r.lat === 'number' ? r.lat : fallback.nearbyRipples[i].lat,
          lng: typeof r.lng === 'number' ? r.lng : fallback.nearbyRipples[i].lng,
          distanceNote: r.distanceNote || 'Nearby',
          eraSignificance: r.eraSignificance || 'Part of the surrounding era landscape.',
        }))
      : fallback.nearbyRipples;

  return {
    placeTitle: raw.placeTitle || fallback.placeTitle,
    modernName,
    historicalName: raw.historicalName || fallback.historicalName,
    lat,
    lng,
    year,
    eraName,
    headline: raw.headline || fallback.headline,
    whatStoodHere: raw.whatStoodHere || fallback.whatStoodHere,
    sensoryScene: {
      sights: raw.sensoryScene?.sights || fallback.sensoryScene.sights,
      sounds: raw.sensoryScene?.sounds || fallback.sensoryScene.sounds,
      dailyLife: raw.sensoryScene?.dailyLife || fallback.sensoryScene.dailyLife,
    },
    dispatch: {
      authorRole: raw.dispatch?.authorRole || fallback.dispatch.authorRole,
      dateLabel: raw.dispatch?.dateLabel || fallback.dispatch.dateLabel,
      quote: raw.dispatch?.quote || fallback.dispatch.quote,
    },
    thenVsNow: {
      then: raw.thenVsNow?.then || fallback.thenVsNow.then,
      now: raw.thenVsNow?.now || fallback.thenVsNow.now,
    },
    nearbyRipples: ripples,
    wikiAnchors,
    engineSource,
  };
}

export async function generateChronicle({
  lat,
  lng,
  year,
  knownName,
  aiSettings,
}: GenerateChronicleParams): Promise<ChronicleResponse> {
  const era = getEraForYear(year);
  const yearLabel = formatYear(year);

  const [modernName, wikiAnchors] = await Promise.all([
    knownName ? Promise.resolve(knownName) : reverseGeocode(lat, lng),
    fetchWikiGeoAnchors(lat, lng),
  ]);

  if (aiSettings.provider === 'keyless') {
    return buildKeylessSynthesis(lat, lng, year, modernName, wikiAnchors);
  }

  const wikiSummary = wikiAnchors
    .map((w) => `- ${w.title}: ${w.extract}`)
    .join('\n');

  const payload = {
    lat,
    lng,
    year,
    yearLabel,
    eraName: era.name,
    modernName,
    wikiSummary,
  };

  // 1. Try serverless API route (/api/chronicle) on Vercel
  try {
    const res = await fetch('/api/chronicle', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(aiSettings.apiKey.trim() ? { 'x-ai-key': aiSettings.apiKey.trim() } : {}),
        'x-ai-provider': aiSettings.provider,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        mode: 'ai' | 'no-key' | 'fallback';
        engineSource?: EngineSource;
        data?: Partial<AiJsonShape>;
      };
      if (json.mode === 'ai' && json.data) {
        return normalizeAiChronicle(
          json.data,
          lat,
          lng,
          year,
          modernName,
          era.name,
          wikiAnchors,
          json.engineSource ?? 'gemini'
        );
      }
    }
  } catch {
    // Continue to direct browser key or keyless fallback
  }

  // 2. If running in Vite dev/static without /api, use user-supplied browser key directly
  if (aiSettings.apiKey.trim()) {
    try {
      const userPrompt = [
        `Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        `Modern Location: ${modernName}`,
        `Target Year: ${yearLabel} (numeric: ${year})`,
        `Era: ${era.name}`,
        wikiSummary ? `Nearby Geographic Grounding:\n${wikiSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const { provider, text } = await callDirectBrowserAI(
        aiSettings,
        CLIENT_SYSTEM_PROMPT,
        userPrompt,
        true
      );
      const parsed = JSON.parse(text) as Partial<AiJsonShape>;
      return normalizeAiChronicle(
        parsed,
        lat,
        lng,
        year,
        modernName,
        era.name,
        wikiAnchors,
        provider
      );
    } catch {
      // Fall through cleanly to geo-synthesis
    }
  }

  return buildKeylessSynthesis(lat, lng, year, modernName, wikiAnchors);
}

export async function askEraQuestion(
  question: string,
  chronicle: ChronicleResponse,
  aiSettings: AiSettings
): Promise<{ answer: string; engineSource: EngineSource }> {
  const yearLabel = formatYear(chronicle.year);
  const contextSummary = `${chronicle.headline} ${chronicle.whatStoodHere} Sights: ${chronicle.sensoryScene.sights}`;

  if (aiSettings.provider !== 'keyless') {
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(aiSettings.apiKey.trim() ? { 'x-ai-key': aiSettings.apiKey.trim() } : {}),
          'x-ai-provider': aiSettings.provider,
        },
        body: JSON.stringify({
          question,
          modernName: chronicle.modernName,
          historicalName: chronicle.historicalName,
          yearLabel,
          lat: chronicle.lat,
          lng: chronicle.lng,
          contextSummary,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          mode: 'ai' | 'no-key' | 'fallback';
          answer?: string;
          engineSource?: EngineSource;
        };
        if (json.mode === 'ai' && json.answer) {
          return { answer: json.answer, engineSource: json.engineSource ?? 'gemini' };
        }
      }
    } catch {
      // Fall through
    }

    if (aiSettings.apiKey.trim()) {
      try {
        const sys =
          'You are ChronoAtlas spatial historian. Answer concisely in 3 to 5 grounded sentences for this exact place and year.';
        const prompt = `Place: ${chronicle.modernName} (${chronicle.historicalName}) at ${chronicle.lat.toFixed(
          3
        )}, ${chronicle.lng.toFixed(3)} in ${yearLabel}.\nBrief: ${contextSummary}\nQuestion: ${question}`;
        const { provider, text } = await callDirectBrowserAI(aiSettings, sys, prompt, false);
        return { answer: text.trim(), engineSource: provider };
      } catch {
        // Fall through
      }
    }
  }

  const lower = question.toLowerCase();
  if (lower.includes('language') || lower.includes('speak') || lower.includes('sound')) {
    return {
      answer: `In ${yearLabel} around ${chronicle.placeTitle}, acoustic life centered on ${chronicle.sensoryScene.sounds.toLowerCase()} Local trade and seasonal gatherings kept vernacular speech intertwined with regional merchant dialects.`,
      engineSource: 'geo-synthesis',
    };
  }
  if (lower.includes('later') || lower.includes('after') || lower.includes('future') || lower.includes('today')) {
    return {
      answer: `Compared with ${yearLabel} (${chronicle.thenVsNow.then}), the corridor evolved dramatically into modern ${chronicle.modernName}. Scrubbing the timeline dock forward lets you inspect how nearby landmarks shifted century by century.`,
      engineSource: 'geo-synthesis',
    };
  }

  const anchorNote = chronicle.wikiAnchors[0]
    ? ` Geographic anchors nearby such as ${chronicle.wikiAnchors[0].title} help ground the terrain around these coordinates.`
    : '';

  return {
    answer: `Around ${chronicle.placeTitle} in ${yearLabel}, daily activity focused on ${chronicle.sensoryScene.dailyLife.toLowerCase()} Visually, the terrain featured ${chronicle.sensoryScene.sights.toLowerCase()}${anchorNote}`,
    engineSource: 'geo-synthesis',
  };
}
