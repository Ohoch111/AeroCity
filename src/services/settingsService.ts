export type MapProvider = 'cartodb' | '2gis' | 'mapbox' | 'osm';

export interface AppSettings {
  geminiApiKey: string;
  mapProvider: MapProvider;
  twoGisKey: string;
  mapboxToken: string;
  yandexKey: string;
}

const STORAGE_KEY_SETTINGS = 'aero_astana_settings';

export function getAppSettings(): AppSettings {
  let settings: Partial<AppSettings> = {};

  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (raw) settings = JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to parse settings from localStorage', e);
  }

  // Fallbacks to environment variables
  return {
    geminiApiKey:
      settings.geminiApiKey ||
      localStorage.getItem('aero_astana_gemini_key') ||
      import.meta.env.VITE_GEMINI_API_KEY ||
      '',
    mapProvider:
      settings.mapProvider ||
      (import.meta.env.VITE_MAP_PROVIDER as MapProvider) ||
      'cartodb',
    twoGisKey: settings.twoGisKey || import.meta.env.VITE_2GIS_API_KEY || '',
    mapboxToken: settings.mapboxToken || import.meta.env.VITE_MAPBOX_TOKEN || '',
    yandexKey: settings.yandexKey || import.meta.env.VITE_YANDEX_MAPS_KEY || '',
  };
}

export function saveAppSettings(newSettings: Partial<AppSettings>): void {
  const current = getAppSettings();
  const merged: AppSettings = { ...current, ...newSettings };
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(merged));

  if (merged.geminiApiKey) {
    localStorage.setItem('aero_astana_gemini_key', merged.geminiApiKey);
  } else {
    localStorage.removeItem('aero_astana_gemini_key');
  }
}

/**
 * Returns Leaflet tile layer URL and attribution based on configured map provider and keys
 */
export function getMapTileConfig(): { url: string; attribution: string; subdomains?: string[] } {
  const settings = getAppSettings();

  // 1. 2GIS Tile API if key provided
  if (settings.mapProvider === '2gis' && settings.twoGisKey) {
    return {
      url: `https://tile{s}.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1&key=${settings.twoGisKey}`,
      attribution: '&copy; 2GIS — Карты Астаны',
      subdomains: ['0', '1', '2', '3'],
    };
  }

  // 2. Mapbox if token provided (Dark or Satellite)
  if (settings.mapProvider === 'mapbox' && settings.mapboxToken) {
    return {
      url: `https://api.mapbox.com/styles/v1/mapbox/dark-v11/tiles/{z}/{x}/{y}?access_token=${settings.mapboxToken}`,
      attribution: '&copy; Mapbox &copy; OpenStreetMap',
    };
  }

  // 3. Default: CartoDB Voyager / OpenStreetMap (Free, NO API key required!)
  return {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO (Бесплатно, без API-ключа)',
    subdomains: ['a', 'b', 'c', 'd'],
  };
}
