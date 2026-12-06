import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getEraForYear, formatYear } from '../data/eras';
import { HISTORICAL_HOTSPOTS } from '../data/hotspots';
import { HistoricalHotspot, NearbyRipple, ThemeMode } from '../types/atlas';

interface ChronoMapProps {
  center: { lat: number; lng: number };
  zoom: number;
  year: number;
  theme: ThemeMode;
  selectedHotspotId: string | null;
  nearbyRipples: NearbyRipple[];
  onMapClick: (lat: number, lng: number) => void;
  onHotspotSelect: (hotspot: HistoricalHotspot) => void;
  onRippleSelect: (ripple: NearbyRipple) => void;
}

const DARK_BASE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const DARK_REF_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}';
const LIGHT_TOPO_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

function createBasemapGroup(theme: ThemeMode): L.LayerGroup {
  if (theme === 'dark') {
    return L.layerGroup([
      L.tileLayer(DARK_BASE_URL, {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 16,
      }),
      L.tileLayer(DARK_REF_URL, {
        maxZoom: 16,
        opacity: 0.75,
      }),
    ]);
  }
  return L.layerGroup([
    L.tileLayer(LIGHT_TOPO_URL, {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 18,
    }),
  ]);
}

export function ChronoMap({
  center,
  zoom,
  year,
  theme,
  selectedHotspotId,
  nearbyRipples,
  onMapClick,
  onHotspotSelect,
  onRippleSelect,
}: ChronoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const targetMarkerRef = useRef<L.Marker | null>(null);
  const hotspotsLayerRef = useRef<L.LayerGroup | null>(null);
  const ripplesLayerRef = useRef<L.LayerGroup | null>(null);

  const onMapClickRef = useRef(onMapClick);
  const onHotspotSelectRef = useRef(onHotspotSelect);
  const onRippleSelectRef = useRef(onRippleSelect);
  onMapClickRef.current = onMapClick;
  onHotspotSelectRef.current = onHotspotSelect;
  onRippleSelectRef.current = onRippleSelect;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      worldCopyJump: true,
      minZoom: 2,
      maxZoom: 17,
    });

    const tiles = createBasemapGroup(theme).addTo(map);

    const hotspotsLayer = L.layerGroup().addTo(map);
    const ripplesLayer = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    tileLayerRef.current = tiles;
    hotspotsLayerRef.current = hotspotsLayer;
    ripplesLayerRef.current = ripplesLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      targetMarkerRef.current = null;
      hotspotsLayerRef.current = null;
      ripplesLayerRef.current = null;
    };
  }, []);

  // Swap map tiles cleanly when light/dark mode toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const nextTiles = createBasemapGroup(theme).addTo(map);
    tileLayerRef.current = nextTiles;
  }, [theme]);

  // Apply atmospheric era filter on tile pane
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const era = getEraForYear(year);
    const pane = map.getPane('tilePane');
    if (pane) {
      pane.style.filter = theme === 'dark' ? era.mapFilterDark : era.mapFilterLight;
    }
  }, [year, theme]);

  // Smoothly pan/zoom to active target & update Astrolabe Pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.flyTo([center.lat, center.lng], zoom, {
      duration: 0.9,
      easeLinearity: 0.28,
    });

    const pinIcon = L.divIcon({
      className: '',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      html: `<div class="chrono-pin-wrap"><span class="chrono-pin-ring"></span><span class="chrono-pin-core"></span></div>`,
    });

    if (targetMarkerRef.current) {
      targetMarkerRef.current.setLatLng([center.lat, center.lng]);
    } else {
      targetMarkerRef.current = L.marker([center.lat, center.lng], {
        icon: pinIcon,
        zIndexOffset: 900,
      }).addTo(map);
    }

    // Offset center slightly right when inspector is open on desktop? Keep pin sharp!
    map.invalidateSize();
  }, [center.lat, center.lng, zoom]);

  // Render curated historical hotspots weighted by active year
  useEffect(() => {
    const layer = hotspotsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const spot of HISTORICAL_HOTSPOTS) {
      const inEra = year >= spot.activeSpan[0] && year <= spot.activeSpan[1];
      const isSelected = spot.id === selectedHotspotId;
      if (isSelected) continue;

      const icon = L.divIcon({
        className: '',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        html: `<div class="hotspot-dot ${inEra ? 'is-active' : 'is-dormant'}"></div>`,
      });

      const marker = L.marker([spot.lat, spot.lng], { icon });
      marker.bindTooltip(`${spot.title} · ${formatYear(spot.peakYear)}`, {
        direction: 'top',
        offset: [0, -8],
        className: 'chrono-tooltip',
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onHotspotSelectRef.current(spot);
      });
      marker.addTo(layer);
    }
  }, [year, selectedHotspotId]);

  // Render dynamic Nearby Ripple markers returned by the AI Historian
  useEffect(() => {
    const layer = ripplesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const ripple of nearbyRipples) {
      const icon = L.divIcon({
        className: '',
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        html: `<div class="ripple-dot"></div>`,
      });

      const marker = L.marker([ripple.lat, ripple.lng], { icon });
      marker.bindTooltip(`${ripple.name} (${ripple.distanceNote})`, {
        direction: 'top',
        offset: [0, -7],
        className: 'chrono-tooltip',
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onRippleSelectRef.current(ripple);
      });
      marker.addTo(layer);
    }
  }, [nearbyRipples]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-0 h-full w-full"
      aria-label="Interactive historical world map"
    />
  );
}
