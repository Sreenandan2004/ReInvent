import { WikiAnchor } from '../types/atlas';

export interface PlaceSearchResult {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  type: string;
}

export async function searchPlaces(query: string): Promise<PlaceSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=en&q=${encodeURIComponent(
    trimmed
  )}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];

  const items = (await res.json()) as Array<{
    display_name: string;
    name?: string;
    lat: string;
    lon: string;
    type?: string;
  }>;

  return items.map((item) => ({
    name: item.name || item.display_name.split(',')[0],
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    type: item.type || 'place',
  }));
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat.toFixed(
      5
    )}&lon=${lng.toFixed(5)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      return `${Math.abs(lat).toFixed(2)}°, ${Math.abs(lng).toFixed(2)}°`;
    }
    const data = (await res.json()) as {
      name?: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
        ocean?: string;
        sea?: string;
      };
      display_name?: string;
    };

    const addr = data.address;
    if (addr) {
      const locality = addr.city || addr.town || addr.village || data.name;
      const parts = [locality, addr.state, addr.country].filter(Boolean);
      if (parts.length > 0) return parts.slice(0, 3).join(', ');
      if (addr.sea || addr.ocean) return addr.sea || addr.ocean || 'Open Waters';
    }
    if (data.display_name) {
      return data.display_name.split(',').slice(0, 2).join(',').trim();
    }
  } catch {
    // Silent fallback to coordinates
  }
  return `Sector ${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;
}

export async function fetchWikiGeoAnchors(lat: number, lng: number): Promise<WikiAnchor[]> {
  try {
    const geoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat.toFixed(
      4
    )}|${lng.toFixed(4)}&gsradius=10000&gslimit=4&format=json&origin=*`;
    const geoRes = await fetch(geoUrl);
    if (!geoRes.ok) return [];

    const geoJson = (await geoRes.json()) as {
      query?: {
        geosearch?: Array<{ pageid: number; title: string; dist: number }>;
      };
    };

    const hits = geoJson.query?.geosearch ?? [];
    if (hits.length === 0) return [];

    const pageIds = hits.map((h) => h.pageid).join('|');
    const summaryUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=2&pageids=${pageIds}&format=json&origin=*`;
    const sumRes = await fetch(summaryUrl);
    if (!sumRes.ok) return [];

    const sumJson = (await sumRes.json()) as {
      query?: {
        pages?: Record<
          string,
          { pageid: number; title: string; extract?: string; fullurl?: string }
        >;
      };
    };

    const pages = sumJson.query?.pages ?? {};
    return hits
      .map((hit) => {
        const page = pages[String(hit.pageid)];
        return {
          title: hit.title,
          extract:
            page?.extract?.trim() ||
            `Recorded geographic landmark near ${hit.title}.`,
          url:
            page?.fullurl ||
            `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
          distMeters: Math.round(hit.dist),
        };
      })
      .filter((a) => a.title);
  } catch {
    return [];
  }
}
