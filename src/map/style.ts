import type { LayerSpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { BaseMap } from '../lib/store';
import { CLS, pairs, type Pack } from '../lib/pack';

const line = (c: any, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: c } });
const fc = (features: any[]) => ({ type: 'FeatureCollection', features }) as any;
const EMPTY = fc([]);
export const FONT = ['Noto Sans Regular'], BOLD = ['Noto Sans Bold'];

const relief: LayerSpecification[] = [
  { id: 'relief', type: 'color-relief', source: 'demc', paint: { 'color-relief-opacity': 0.75, 'color-relief-color': ['interpolate', ['linear'], ['elevation'], -10, '#a9c9d8', 0, '#cfe0b8', 300, '#dfe6b4', 700, '#efdf9f', 1200, '#e2bd7f', 1700, '#c8946a', 2300, '#a87a66', 3100, '#f3efec'] } } as any,
  { id: 'shade', type: 'hillshade', source: 'demc', paint: { 'hillshade-exaggeration': 0.55, 'hillshade-shadow-color': '#3b2f2a', 'hillshade-highlight-color': '#fff6e0' } },
];
const demSrc = (pack: boolean): SourceSpecification => pack
  ? { type: 'raster-dem', tiles: ['pack://dem/{z}-{x}-{y}'], tileSize: 256, minzoom: 7, maxzoom: 11, bounds: [104.8, 22.65, 105.65, 23.45], encoding: 'terrarium', attribution: 'Địa hình: Mapzen/AWS' }
  : { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 13, encoding: 'terrarium', attribution: 'Địa hình: Mapzen/AWS' };

let packSrc: Record<string, SourceSpecification> | undefined;
function packSources(P: Pack) {
  return packSrc ??= {
    roads: { type: 'geojson', data: fc(P.edges.map(e => line(pairs(e[8]), { c: e[2], ref: e[5], n: e[6] }))), attribution: 'Overture Maps, © OpenStreetMap' },
    lanes: { type: 'geojson', data: fc(P.lanes.map(l => line(pairs(l)))) },
    rivers: { type: 'geojson', data: fc(P.rivers.map(r => line(r))) },
    water: { type: 'geojson', data: fc(P.water.map(r => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [r] } }))) },
    zones: { type: 'geojson', data: fc(P.zones.map(r => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [r] } }))) },
    towns: { type: 'geojson', data: fc(P.towns.map(t => ({ type: 'Feature', properties: { n: t[0], k: t[3] === 'city' ? 0 : t[3] === 'town' ? 1 : 2 }, geometry: { type: 'Point', coordinates: [t[1], t[2]] } }))) },
  };
}
function packStyle(P: Pack, base: BaseMap): StyleSpecification {
  const sat = base === 'sat', w = (a: number, b: number): any => ['interpolate', ['exponential', 1.5], ['zoom'], 8, ['match', ['get', 'c'], [0, 1], a, [2, 3], a * 0.75, a * 0.4], 16, ['match', ['get', 'c'], [0, 1], b, [2, 3], b * 0.85, b * 0.6]];
  const layers: LayerSpecification[] = [
    { id: 'bg', type: 'background', paint: { 'background-color': sat ? '#1b2a1c' : '#eef0e4' } },
    ...(sat ? [{ id: 'sat', type: 'raster', source: 'sat' } as LayerSpecification] : base === 'terrain' ? relief : [{ id: 'shade', type: 'hillshade', source: 'demc', paint: { 'hillshade-exaggeration': 0.22, 'hillshade-shadow-color': '#7d8a72' } } as LayerSpecification]),
    ...(sat ? [] : [
      { id: 'zones', type: 'fill', source: 'zones', paint: { 'fill-color': '#d9c9b4', 'fill-opacity': 0.6 } },
      { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': '#8fc1dc' } },
      { id: 'rivers', type: 'line', source: 'rivers', paint: { 'line-color': '#8fc1dc', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.8, 14, 4] } },
    ] as LayerSpecification[]),
    { id: 'lanes', type: 'line', source: 'lanes', minzoom: 12, paint: { 'line-color': '#fff', 'line-opacity': sat ? 0.45 : 1, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 16, 4] } },
    { id: 'road-case', type: 'line', source: 'roads', filter: ['any', ['<', ['get', 'c'], 4], ['>=', ['zoom'], 10]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': sat ? '#00000088' : '#8c8778', 'line-width': w(3, 17) } },
    { id: 'road', type: 'line', source: 'roads', filter: ['any', ['<', ['get', 'c'], 4], ['>=', ['zoom'], 10]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'c'], [0, 1], '#f2b134', [2, 3], '#f9dc8a', '#ffffff'], 'line-width': w(1.9, 13) } },
    { id: 'ref', type: 'symbol', source: 'roads', filter: ['!=', ['get', 'ref'], ''], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'ref'], 'text-font': BOLD, 'text-size': 11, 'symbol-spacing': 320, 'text-rotation-alignment': 'viewport' }, paint: { 'text-color': '#fff', 'text-halo-color': '#1f7a4d', 'text-halo-width': 3 } },
    ...[0, 1, 2].map(k => ({ id: 'town' + k, type: 'symbol', source: 'towns', minzoom: [0, 8, 11.5][k], filter: ['==', ['get', 'k'], k], layout: { 'text-field': ['get', 'n'], 'text-font': k < 2 ? BOLD : FONT, 'text-size': [17, 13.5, 12][k], 'text-padding': 6, 'text-max-width': 8 }, paint: { 'text-color': sat ? '#fff' : '#2a2d30', 'text-halo-color': sat ? '#000000b0' : '#ffffffd9', 'text-halo-width': 1.6 } }) as LayerSpecification),
  ];
  return {
    version: 8, layers,
    sources: { ...packSources(P), dem: demSrc(true), demc: demSrc(true), ...(sat ? { sat: { type: 'raster', tiles: ['pack://sat/{z}-{x}-{y}'], tileSize: 512, minzoom: 9, maxzoom: 12, bounds: [104.8, 22.65, 105.65, 23.45], attribution: 'Ảnh: Copernicus Sentinel-2, 11/2025 và 11/2026' } as SourceSpecification } : {}) },
  };
}

let liberty: Promise<StyleSpecification> | undefined;
async function liveStyle(base: BaseMap): Promise<StyleSpecification> {
  liberty ??= fetch('https://tiles.openfreemap.org/styles/liberty').then(r => { if (!r.ok) throw new Error('style ' + r.status); return r.json(); });
  let s: StyleSpecification;
  try { s = structuredClone(await liberty); } catch (e) { liberty = undefined; throw e; }
  // nhãn tiếng Việt / tên địa phương thay cho tên Latin hoá
  for (const l of s.layers) if (l.type === 'symbol' && l.layout?.['text-field'] && JSON.stringify(l.layout['text-field']).includes('name')) l.layout['text-field'] = ['coalesce', ['get', 'name:vi'], ['get', 'name']];
  s.sources.dem = demSrc(false); s.sources.demc = demSrc(false);
  if (base === 'terrain') {
    const i = s.layers.findIndex(l => l.type === 'line' || l.type === 'symbol');
    s.layers = [...s.layers.slice(0, i).filter(l => l.type === 'background' || /water/.test(l.id)).flatMap(l => l.type === 'background' ? [l, ...relief] : [l]), ...s.layers.slice(i).filter(l => l.type !== 'fill-extrusion' && !(l.type === 'fill' && !/water/.test(l.id)))];
  }
  if (base === 'sat') {
    s.sources.sat = { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18, attribution: 'Ảnh vệ tinh: Esri, Maxar, Earthstar Geographics' };
    s.layers = [{ id: 'sat', type: 'raster', source: 'sat' }, ...s.layers.filter(l => l.type === 'symbol' || (l.type === 'line' && /road|bridge|tunnel|boundary/.test(l.id))).map(l => {
      if (l.type === 'line') return { ...l, paint: { ...l.paint, 'line-opacity': 0.55 } };
      return { ...l, paint: { ...l.paint, 'text-color': '#fff', 'text-halo-color': '#000000b0', 'text-halo-width': 1.5 } } as LayerSpecification;
    })];
  }
  return s;
}

const src = (): SourceSpecification => ({ type: 'geojson', data: EMPTY });
/** Lớp riêng của app, nằm trên mọi kiểu nền. */
function overlay(s: StyleSpecification, live: boolean): StyleSpecification {
  const get = (k: string): any => ['get', k];
  const label = { 'text-font': live ? FONT : BOLD, 'text-size': 12.5, 'text-anchor': 'top', 'text-offset': [0, 1.25], 'text-max-width': 9, 'text-optional': true } as any;
  const halo = { 'text-color': '#1c1f22', 'text-halo-color': '#fff', 'text-halo-width': 1.8 };
  return {
    ...s, sky: { 'sky-color': '#7fb4d8', 'horizon-color': '#dfe9ee', 'fog-color': '#dfe9ee', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 },
    sources: { ...s.sources, ...Object.fromEntries(['x-radar', 'x-tracks', 'x-trips', 'x-stops', 'x-pois', 'x-places', 'x-sel', 'x-me', 'x-rec'].map(k => [k, src()])), 'x-sea': { type: 'geojson', data: fc([['Quần đảo Hoàng Sa\n(Việt Nam)', 112.0, 16.5], ['Quần đảo Trường Sa\n(Việt Nam)', 113.8, 9.6]].map(([n, x, y]) => ({ type: 'Feature', properties: { n }, geometry: { type: 'Point', coordinates: [x, y] } }))) } },
    layers: [...s.layers,
      { id: 'x-sea', type: 'symbol', source: 'x-sea', maxzoom: 9, layout: { 'text-field': get('n'), 'text-font': FONT, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#2b5d86', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } },
      { id: 'x-radar', type: 'fill', source: 'x-radar', paint: { 'fill-color': '#d7263d', 'fill-opacity': 0.07 } },
      { id: 'x-radar-l', type: 'line', source: 'x-radar', paint: { 'line-color': '#d7263d', 'line-width': 1.6, 'line-dasharray': [3, 2] } },
      { id: 'x-tracks-c', type: 'line', source: 'x-tracks', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 8 } },
      { id: 'x-tracks', type: 'line', source: 'x-tracks', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': get('c'), 'line-width': 5 } },
      { id: 'x-trips-c', type: 'line', source: 'x-trips', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 8 } },
      { id: 'x-trips', type: 'line', source: 'x-trips', filter: ['!', get('s')], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': get('c'), 'line-width': 5 } },
      { id: 'x-trips-s', type: 'line', source: 'x-trips', filter: get('s'), paint: { 'line-color': get('c'), 'line-width': 4, 'line-dasharray': [1.6, 1.2] } },
      { id: 'x-rec-c', type: 'line', source: 'x-rec', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } },
      { id: 'x-rec', type: 'line', source: 'x-rec', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#d7263d', 'line-width': 6 } },
      { id: 'x-pois', type: 'symbol', source: 'x-pois', layout: { 'icon-image': get('i'), 'icon-size': 0.72, 'symbol-sort-key': get('o'), 'icon-padding': 0, 'text-field': get('n'), ...label, 'text-size': 11.5, 'text-offset': [0, 1] }, paint: halo },
      { id: 'x-places', type: 'symbol', source: 'x-places', layout: { 'icon-image': get('i'), 'icon-size': 1, 'icon-allow-overlap': true, 'text-field': get('n'), ...label }, paint: halo },
      { id: 'x-stops-c', type: 'circle', source: 'x-stops', paint: { 'circle-radius': 12, 'circle-color': get('c'), 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } },
      { id: 'x-stops', type: 'symbol', source: 'x-stops', layout: { 'text-field': get('i'), 'text-font': BOLD, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } },
      { id: 'x-stops-n', type: 'symbol', source: 'x-stops', layout: { 'text-field': get('n'), ...label, 'text-offset': [0, 1.3] }, paint: halo },
      { id: 'x-sel', type: 'circle', source: 'x-sel', paint: { 'circle-radius': 16, 'circle-color': '#f7c62f55', 'circle-stroke-color': '#22262a', 'circle-stroke-width': 2.5 } },
      { id: 'x-me-a', type: 'circle', source: 'x-me', paint: { 'circle-radius': 20, 'circle-color': '#1c5fa8', 'circle-opacity': 0.2 } },
      { id: 'x-me', type: 'symbol', source: 'x-me', layout: { 'icon-image': 'x-arrow', 'icon-rotate': get('h'), 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true } },
    ] as LayerSpecification[],
  };
}
export async function buildStyle(base: BaseMap, pack: Pack | null): Promise<StyleSpecification> {
  return overlay(pack ? packStyle(pack, base) : await liveStyle(base), !pack);
}
/** Nền tối giản khi không tải được bản đồ: chuyến đi và địa điểm đã lưu vẫn xem được. */
export const fallbackStyle = () => { const s = overlay({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef0e4' } }] }, false); return s; };
export { fc, CLS };
