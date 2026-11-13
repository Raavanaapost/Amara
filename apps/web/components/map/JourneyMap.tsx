'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { JourneyStop } from '@/lib/types';
import { ATTRIBUTION, journeyArc, loadMapLibre, MAP_COLORS, mapStyle } from './basemap';

interface Stop {
  key: string;
  numbers: number[];
  names: string[];
  lngLats: [number, number][];
}

/** One marker per place, numbered by the order of the stops there ("1 · 4"). */
function groupStops(stops: JourneyStop[]): Stop[] {
  const byPlace = new Map<string, Stop>();
  stops.forEach((s, i) => {
    const existing = byPlace.get(s.place.id);
    if (existing) existing.numbers.push(i + 1);
    else byPlace.set(s.place.id, { key: s.place.id, numbers: [i + 1], names: [s.place.name], lngLats: [[s.place.longitude, s.place.latitude]] });
  });
  return [...byPlace.values()];
}

/** "1 · 2", or "1–4 · 7" when a run is longer. */
function numberLabel(numbers: number[]): string {
  const sorted = [...numbers].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j]! + 1) j++;
    if (j - i >= 2) parts.push(`${sorted[i]}–${sorted[j]}`);
    else for (let k = i; k <= j; k++) parts.push(String(sorted[k]));
    i = j + 1;
  }
  return parts.join(' · ');
}

/** Places that would sit on top of each other at the current zoom share one marker. */
function mergeOnScreen(map: MapLibreMap, stops: Stop[], radius = 40): Stop[] {
  const merged: { stop: Stop; x: number; y: number }[] = [];
  for (const s of stops) {
    const p = map.project(s.lngLats[0]!);
    const near = merged.find((m) => Math.hypot(m.x - p.x, m.y - p.y) < radius);
    if (near) {
      near.stop = {
        key: `${near.stop.key}+${s.key}`,
        numbers: [...near.stop.numbers, ...s.numbers],
        names: [...near.stop.names, ...s.names],
        lngLats: [...near.stop.lngLats, ...s.lngLats],
      };
    } else merged.push({ stop: s, x: p.x, y: p.y });
  }
  return merged.map((m) => m.stop);
}

/** The legs between consecutive stops in different places. */
function legs(stops: JourneyStop[]): [number, number][][] {
  const lines: [number, number][][] = [];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!.place;
    const b = stops[i]!.place;
    if (a.id === b.id) continue;
    lines.push(journeyArc([a.longitude, a.latitude], [b.longitude, b.latitude]));
  }
  return lines;
}

export function JourneyMap({ stops, className = 'h-[340px] sm:h-[420px]' }: { stops: JourneyStop[]; className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let map: MapLibreMap | undefined;
    let cancelled = false;
    (async () => {
      const maplibre = await loadMapLibre();
      const style = await mapStyle();
      if (cancelled || !container.current || stops.length === 0) return;
      const grouped = groupStops(stops);
      const lines = legs(stops);

      const bounds = new maplibre.LngLatBounds();
      for (const line of lines) for (const p of line) bounds.extend(p);
      for (const s of grouped) bounds.extend(s.lngLats[0]!);
      map = new maplibre.Map({
        container: container.current,
        style,
        bounds,
        fitBoundsOptions: { padding: { top: 60, bottom: 60, left: 90, right: 90 }, maxZoom: 7 },
        renderWorldCopies: false,
        dragRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        attributionControl: { compact: true, customAttribution: ATTRIBUTION },
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
      const m = map;

      m.on('load', () => {
        m.addSource('journey', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: lines.map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })),
          },
        });
        m.addLayer({
          id: 'journey-glow',
          type: 'line',
          source: 'journey',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': MAP_COLORS.marigold, 'line-width': 6, 'line-opacity': 0.25 },
        });
        m.addLayer({
          id: 'journey-line',
          type: 'line',
          source: 'journey',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': MAP_COLORS.maroon, 'line-width': 2, 'line-dasharray': [2, 2] },
        });
      });

      let markers: Marker[] = [];
      let shownKeys = '';
      function placeMarkers() {
        const visible = mergeOnScreen(m, grouped);
        const keys = visible.map((v) => v.key).join(',');
        if (keys === shownKeys) return;
        shownKeys = keys;
        for (const marker of markers) marker.remove();
        markers = visible.map((stop) => {
          const many = stop.names.length > 1;
          const el = document.createElement(many ? 'button' : 'div');
          el.className = 'flex flex-col items-center';
          const badge = document.createElement('span');
          badge.className = 'map-count px-2 h-7 min-w-7 text-[12px]';
          badge.textContent = numberLabel(stop.numbers);
          const label = document.createElement('span');
          label.className = 'mt-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-ink shadow-sm whitespace-nowrap';
          label.textContent = many ? `${stop.names[0]} +${stop.names.length - 1}` : stop.names[0]!;
          el.append(badge, label);
          el.setAttribute('aria-label', `${numberLabel(stop.numbers)}: ${stop.names.join(', ')}${many ? '. Zoom in to see each place' : ''}`);
          if (many) {
            el.title = stop.names.join(', ');
            el.addEventListener('click', () => {
              const b = new maplibre.LngLatBounds();
              for (const p of stop.lngLats) b.extend(p);
              m.fitBounds(b, { padding: 80, maxZoom: 12 });
            });
          }
          return new maplibre.Marker({ element: el, anchor: 'top', offset: [0, -14] }).setLngLat(stop.lngLats[0]!).addTo(m);
        });
      }
      m.on('load', placeMarkers);
      m.on('zoomend', placeMarkers);
    })().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [stops]);

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-sandal bg-[#ebe2d2] ${className}`}>
      <div ref={container} className="h-full w-full" role="region" aria-label="Map of their life journey" />
      {failed && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-ink-soft">The map could not be shown in this browser.</p>}
    </div>
  );
}
