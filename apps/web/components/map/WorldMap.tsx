'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import type { Map as MapLibreMap, Marker, GeoJSONSource } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { call } from '@/lib/client';
import { lifeYears } from '@/lib/format';
import type { MapSummary, MemorialCard, Place } from '@/lib/types';
import { Portrait } from '../Portrait';
import { ATTRIBUTION, loadMapLibre, mapStyle } from './basemap';

function bubbleSize(count: number, min: number, max: number): number {
  return Math.round(Math.min(max, min + Math.sqrt(count) * 6));
}

function makeBubble(count: number, label: string, size: number, onClick: () => void): HTMLElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'map-count';
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.fontSize = size > 40 ? '15px' : '12px';
  el.textContent = String(count);
  el.title = label;
  el.setAttribute('aria-label', label);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return el;
}

interface Selection {
  place: Place;
  memorials: MemorialCard[];
}

export function WorldMap({ summary, className = 'h-[460px] sm:h-[560px]' }: { summary: MapSummary; className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let map: MapLibreMap | undefined;
    let cancelled = false;

    async function select(placeId: string) {
      try {
        setSelection(await call<Selection>('GET', `/map/places/${placeId}`));
      } catch {
        setSelection(null);
      }
    }

    (async () => {
      const maplibre = await loadMapLibre();
      const style = await mapStyle();
      if (cancelled || !container.current) return;
      // Start with every remembered place in view, whatever the screen size.
      const points = summary.places.features.map((f) => f.geometry.coordinates as [number, number]);
      const bounds = points.length ? points.reduce((b, p) => b.extend(p), new maplibre.LngLatBounds(points[0], points[0])) : null;
      map = new maplibre.Map({
        container: container.current,
        style,
        ...(bounds ? { bounds, fitBoundsOptions: { padding: 56, maxZoom: 4 } } : { center: [45, 22] as [number, number], zoom: 1.2 }),
        minZoom: -1,
        maxZoom: 11,
        renderWorldCopies: false,
        dragRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        attributionControl: { compact: true, customAttribution: ATTRIBUTION },
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
      const m = map;

      // Places come as clusters that split as the visitor zooms in, down to single towns.
      const markers = new Map<string, Marker>();
      let shown = new Map<string, Marker>();

      function update() {
        const next = new Map<string, Marker>();
        if (m.getSource('places')) {
          for (const f of m.querySourceFeatures('places')) {
            const props = f.properties as { cluster?: boolean; cluster_id?: number; total?: number; id?: string; name?: string; count?: number; countryName?: string };
            const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
            const key = props.cluster ? `cluster-${props.cluster_id}` : `place-${props.id}`;
            if (next.has(key)) continue;
            let marker = markers.get(key);
            if (!marker) {
              const count = props.cluster ? (props.total ?? 0) : (props.count ?? 0);
              const label = props.cluster
                ? `${count} memorials in this area: zoom in`
                : `${props.name}, ${props.countryName}: ${count} memorial${count === 1 ? '' : 's'}`;
              const onClick = props.cluster
                ? async () => {
                    const source = m.getSource('places') as GeoJSONSource;
                    const zoom = await source.getClusterExpansionZoom(props.cluster_id!);
                    m.easeTo({ center: coords, zoom: Math.min(zoom + 0.5, 10) });
                  }
                : () => void select(props.id!);
              marker = new maplibre.Marker({ element: makeBubble(count, label, bubbleSize(count, 28, 60), onClick) }).setLngLat(coords);
              markers.set(key, marker);
            }
            next.set(key, marker);
            if (!shown.has(key)) marker.addTo(m);
          }
        }
        for (const [key, marker] of shown) if (!next.has(key)) marker.remove();
        shown = next;
      }

      m.on('load', () => {
        m.addSource('places', {
          type: 'geojson',
          data: summary.places,
          cluster: true,
          clusterRadius: 48,
          clusterMaxZoom: 9,
          clusterProperties: { total: ['+', ['get', 'count']] },
        });
        // An invisible layer, so that the source's features are loaded and can be read for the markers.
        m.addLayer({ id: 'places-hit', type: 'circle', source: 'places', paint: { 'circle-radius': 1, 'circle-opacity': 0 } });
        update();
      });
      m.on('sourcedata', (e) => {
        if (e.sourceId === 'places' && e.isSourceLoaded) update();
      });
      m.on('moveend', update);
      m.on('zoom', update);
      m.on('error', (e) => console.warn('Map error', e.error));
    })().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) setFailed(true);
    });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [summary]);

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-sandal bg-[#ebe2d2] ${className}`}>
      <div ref={container} className="h-full w-full" aria-label="World map of memorials" role="region" />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-ink-soft">
          The map could not be shown in this browser. You can still find people with the search above.
        </p>
      )}
      {selection && (
        <div className="card absolute inset-x-3 bottom-3 max-h-[70%] overflow-y-auto p-4 shadow-lg sm:inset-x-auto sm:top-3 sm:right-14 sm:bottom-auto sm:left-auto sm:w-80">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Remembered here</p>
              <h3 className="mt-1 font-serif text-xl">{selection.place.name}</h3>
              <p className="text-xs text-ink-faint">{[selection.place.region, selection.place.countryName].filter(Boolean).join(', ')}</p>
            </div>
            <button type="button" onClick={() => setSelection(null)} className="rounded-full p-1 text-ink-faint hover:bg-parchment hover:text-ink" aria-label="Close">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <ul className="mt-3 divide-y divide-sandal">
            {selection.memorials.slice(0, 6).map((m) => (
              <li key={m.id}>
                <Link href={`/m/${m.slug}`} className="flex items-center gap-3 py-2.5 hover:text-maroon">
                  <Portrait name={m.fullName} url={m.portraitUrl} size="sm" className="h-11 w-11 shrink-0 rounded-full" />
                  <span>
                    <span className="block font-serif leading-tight">{m.fullName}</span>
                    <span className="text-xs text-ink-faint">{lifeYears(m.birthYear, m.deathYear)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href={`/places/${selection.place.id}`} className="mt-2 inline-block text-sm font-medium text-maroon hover:underline">
            Everyone remembered in {selection.place.name}
          </Link>
        </div>
      )}
    </div>
  );
}
