'use client';

import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import type { Place } from '@/lib/types';
import { ATTRIBUTION, loadMapLibre, mapStyle } from '../map/basemap';
import { PlacePicker } from './PlacePicker';

/**
 * Adds a village that is not in the gazetteer. The family names the nearest
 * town we know, which places the pin; they can then drag it to the village.
 */
export function AddPlace({ initialName, onAdded, onCancel }: { initialName: string; onAdded: (p: Place) => void; onCancel: () => void }) {
  const [name, setName] = useState(initialName);
  const [near, setNear] = useState<Place | null>(null);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ map: MapLibreMap; marker: Marker } | null>(null);

  useEffect(() => {
    if (!near || !container.current) return;
    const center: [number, number] = [near.longitude, near.latitude];
    setPoint(center);
    if (mapRef.current) {
      mapRef.current.marker.setLngLat(center);
      mapRef.current.map.jumpTo({ center, zoom: 9 });
      return;
    }
    let cancelled = false;
    (async () => {
      const maplibre = await loadMapLibre();
      const style = await mapStyle();
      if (cancelled || !container.current) return;
      const map = new maplibre.Map({
        container: container.current,
        style,
        center,
        zoom: 9,
        dragRotate: false,
        attributionControl: { compact: true, customAttribution: ATTRIBUTION },
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
      const marker = new maplibre.Marker({ draggable: true, color: '#7a1f2b' }).setLngLat(center).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLngLat();
        setPoint([p.lng, p.lat]);
      });
      map.on('click', (e) => {
        marker.setLngLat(e.lngLat);
        setPoint([e.lngLat.lng, e.lngLat.lat]);
      });
      mapRef.current = { map, marker };
    })().catch(() => setError('The map could not be shown. The village will be placed at the town you chose.'));
    return () => {
      cancelled = true;
    };
  }, [near]);

  useEffect(
    () => () => {
      mapRef.current?.map.remove();
      mapRef.current = null;
    },
    [],
  );

  async function save() {
    if (!near || !point) return;
    setBusy(true);
    setError(null);
    try {
      const place = await call<Place>('POST', '/places', {
        name: name.trim(),
        region: near.region ?? undefined,
        countryCode: near.countryCode,
        latitude: Number(point[1].toFixed(5)),
        longitude: Number(point[0].toFixed(5)),
        kind: 'village',
      });
      onAdded(place);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'Please sign in to add a place.' : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 grid gap-3 rounded-2xl border border-sandal bg-parchment/60 p-4" role="group" aria-label="Add a place">
      <p className="text-sm font-medium">Add a village or town</p>
      <label>
        <span className="label">Its name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} />
      </label>
      <PlacePicker label="The nearest town we know" value={near} onChange={setNear} placeholder="e.g. Jaffna, Kumbakonam" hint="We put the pin there first. You can then drag it to the right spot." />
      {near && (
        <div className="relative h-56 overflow-hidden rounded-xl border border-sandal bg-[#ebe2d2]">
          <div ref={container} className="h-full w-full" aria-label="Drag the pin to the village" role="region" />
        </div>
      )}
      {error && <p className="error-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={busy || !near || name.trim().length < 2} onClick={save}>
          {busy ? 'Adding…' : `Add ${name.trim() || 'the place'}`}
        </button>
        <button type="button" className="btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
