import { Building, Point } from '../types';

export interface BoundingBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

/**
 * Fetches real building footprints in Astana from OpenStreetMap Overpass API
 */
export async function fetchAstanaBuildingsFromOSM(bbox: BoundingBox): Promise<Building[]> {
  const query = `
    [out:json][timeout:15];
    (
      way["building"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
      relation["building"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
    );
    out geom;
  `;

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `data=${encodeURIComponent(query)}`,
    });

    if (!response.ok) {
      throw new Error(`Overpass API responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    return parseOsmData(data, bbox);
  } catch (err) {
    console.warn('OSM Overpass API fetch failed, falling back to procedural Astana block', err);
    return generateFallbackAstanaBlock();
  }
}

function parseOsmData(data: any, bbox: BoundingBox): Building[] {
  const buildings: Building[] = [];
  const elements = data.elements || [];

  const latSpan = bbox.north - bbox.south;
  const lonSpan = bbox.east - bbox.west;

  for (const el of elements) {
    if (!el.geometry || el.geometry.length < 3) continue;

    const points: Point[] = el.geometry.map((pt: { lat: number; lon: number }) => {
      // Normalize longitude to [0, 1] (X) and latitude to [0, 1] (Y, inverted so North is at the top)
      const x = Math.max(0.02, Math.min(0.98, (pt.lon - bbox.west) / lonSpan));
      const y = Math.max(0.02, Math.min(0.98, (bbox.north - pt.lat) / latSpan));
      return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
    });

    const tags = el.tags || {};
    const name = tags['name:ru'] || tags.name || tags['addr:housenumber'] ? `Дом ${tags['addr:housenumber'] || ''}` : `Здание ${buildings.length + 1}`;
    const levels = parseInt(tags['building:levels'] || '9', 10);

    buildings.push({
      id: `osm-${el.id || Math.random()}`,
      name,
      type: 'residential',
      height: levels * 3,
      color: '#cbd5e1',
      points,
    });
  }

  return buildings.length > 0 ? buildings : generateFallbackAstanaBlock();
}

function generateFallbackAstanaBlock(): Building[] {
  return [
    {
      id: 'astana-fb-1',
      name: 'Блок 1 (Северный)',
      type: 'residential',
      height: 36,
      points: [
        { x: 0.18, y: 0.22 },
        { x: 0.45, y: 0.22 },
        { x: 0.45, y: 0.32 },
        { x: 0.18, y: 0.32 },
      ],
    },
    {
      id: 'astana-fb-2',
      name: 'Блок 2 (Восточный)',
      type: 'residential',
      height: 48,
      points: [
        { x: 0.65, y: 0.25 },
        { x: 0.78, y: 0.25 },
        { x: 0.78, y: 0.75 },
        { x: 0.65, y: 0.75 },
      ],
    },
    {
      id: 'astana-fb-3',
      name: 'Блок 3 (Южный)',
      type: 'residential',
      height: 30,
      points: [
        { x: 0.25, y: 0.68 },
        { x: 0.55, y: 0.68 },
        { x: 0.55, y: 0.78 },
        { x: 0.25, y: 0.78 },
      ],
    },
  ];
}
