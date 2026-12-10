import { XMLParser } from 'fast-xml-parser';

import type { Point } from './types';

type RawPoint = {
  '@_lat'?: string;
  '@_lon'?: string;
  ele?: string | number;
  time?: string;
};

const asArray = <T,>(value: T | T[] | undefined): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

/**
 * Extrae el trazado de un archivo GPX (todos los segmentos de todos los tracks).
 * Devuelve los puntos en orden, con altitud y tiempo cuando existen.
 */
export function parseGpx(xml: string): { name: string | null; points: Point[] } {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const doc = parser.parse(xml);
  const gpx = doc?.gpx;
  if (!gpx) throw new Error('El archivo no parece un GPX válido.');

  const tracks = asArray(gpx.trk);
  const points: Point[] = [];

  for (const trk of tracks) {
    for (const seg of asArray(trk.trkseg)) {
      for (const raw of asArray<RawPoint>(seg.trkpt)) {
        const lat = Number(raw['@_lat']);
        const lng = Number(raw['@_lon']);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const ele = raw.ele != null ? Number(raw.ele) : null;
        const t = raw.time ? Date.parse(raw.time) : null;
        points.push({ lat, lng, ele: Number.isFinite(ele) ? ele : null, t: Number.isFinite(t) ? t : null });
      }
    }
  }

  if (points.length < 2) throw new Error('El GPX no contiene un trazado suficiente.');

  const name = tracks[0]?.name ? String(tracks[0].name) : null;
  return { name, points };
}
