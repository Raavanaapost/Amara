// Copies files the maps need into public/vendor, so they are served by the
// site itself: country shapes (Natural Earth, via world-atlas), the MapLibre
// worker and a font for map labels. No tile or font server is needed.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const vendor = path.join(root, 'public/vendor');
const maplibreDir = path.dirname(require.resolve('maplibre-gl/package.json'));
const interDir = path.dirname(require.resolve('@fontsource-variable/inter/package.json'));

const copies = [
  [require.resolve('world-atlas/countries-50m.json'), 'geo/countries-50m.json'],
  [path.join(maplibreDir, 'dist/maplibre-gl-worker.mjs'), 'maplibre/maplibre-gl-worker.mjs'],
  [path.join(interDir, 'files/inter-latin-wght-normal.woff2'), 'fonts/inter-latin.woff2'],
];
for (const [from, to] of copies) {
  const target = path.join(vendor, to);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(from, target);
}
