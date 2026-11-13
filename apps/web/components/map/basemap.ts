/**
 * Shared MapLibre setup. The default basemap is drawn from Natural Earth
 * country shapes served by the site itself, so maps work without a tile
 * server. Set NEXT_PUBLIC_MAP_STYLE_URL to use a full basemap instead.
 */
import type { FeatureCollection } from 'geojson';
import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { withBase } from '@/lib/base-path';

export type MapLibre = typeof import('maplibre-gl');

let library: Promise<MapLibre> | null = null;
let countries: Promise<FeatureCollection> | null = null;

export function loadMapLibre(): Promise<MapLibre> {
  library ??= import('maplibre-gl').then((m) => {
    // The worker ships next to the page in public/vendor (see scripts/copy-assets.mjs).
    m.setWorkerUrl(withBase('/vendor/maplibre/maplibre-gl-worker.mjs'));
    return m;
  });
  return library;
}

/** Antarctica is left out: it fills the bottom of a flat map and no one is remembered there. */
const ANTARCTICA = '010';

/**
 * The shapes are cut at the 180° meridian for globe rendering, which leaves
 * rings (Russia, Fiji) that jump from 180° to -180°. On a flat map those
 * jumps draw lines across the world, so each ring is unwrapped to run on
 * past 180°, where the map simply clips it.
 */
function unwrapRing(ring: number[][]): number[][] {
  const out = [ring[0]!.slice()];
  for (let i = 1; i < ring.length; i++) {
    const prev = out[i - 1]![0]!;
    let lng = ring[i]![0]!;
    while (lng - prev > 180) lng -= 360;
    while (lng - prev < -180) lng += 360;
    out.push([lng, ring[i]![1]!]);
  }
  return out;
}

function flatMapShapes(collection: FeatureCollection): FeatureCollection {
  const features = collection.features
    .filter((f) => String(f.id) !== ANTARCTICA)
    .map((f) => {
      const g = f.geometry;
      if (g.type === 'Polygon') return { ...f, geometry: { ...g, coordinates: g.coordinates.map(unwrapRing) } };
      if (g.type === 'MultiPolygon') return { ...f, geometry: { ...g, coordinates: g.coordinates.map((p) => p.map(unwrapRing)) } };
      return f;
    });
  return { ...collection, features };
}

function loadCountries(): Promise<FeatureCollection> {
  countries ??= fetch(withBase('/vendor/geo/countries-50m.json'))
    .then((r) => r.json() as Promise<Topology<{ countries: GeometryCollection }>>)
    .then((topo) => flatMapShapes(feature(topo, topo.objects.countries) as FeatureCollection));
  return countries;
}

export const MAP_COLORS = {
  sea: '#ebe2d2',
  land: '#fcfaf5',
  border: '#d8c7aa',
  maroon: '#7a1f2b',
  marigold: '#e0912f',
};

export async function mapStyle(): Promise<StyleSpecification | string> {
  const custom = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
  if (custom) return custom;
  return {
    version: 8,
    sources: { countries: { type: 'geojson', data: await loadCountries() } },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': MAP_COLORS.sea } },
      { id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': MAP_COLORS.land } },
      { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': MAP_COLORS.border, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 6, 1.1] } },
    ],
  };
}

export const ATTRIBUTION = 'Country shapes: Natural Earth · Places: GeoNames';

/**
 * A gentle arc from a to b for drawing a journey: a curve bowed towards the
 * north, which reads better on a flat map than a true great circle.
 */
export function journeyArc(a: [number, number], b: [number, number], steps = 48): [number, number][] {
  // The map does not repeat the world sideways, so lines stay between -180° and 180°.
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (length < 0.05) return [a, [bx, by]];
  let nx = -dy / length;
  let ny = dx / length;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const bow = Math.min(length * 0.22, 25);
  const cx = (ax + bx) / 2 + nx * bow;
  const cy = (ay + by) / 2 + ny * bow;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    points.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]);
  }
  return points;
}

export function onceLoaded(map: MapLibreMap): Promise<void> {
  return map.loaded() ? Promise.resolve() : new Promise((resolve) => map.once('load', () => resolve()));
}
