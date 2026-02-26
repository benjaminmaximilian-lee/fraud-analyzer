export interface CountryCoord {
  lat: number;
  lng: number;
  name: string;
}

export const COUNTRY_COORDS: Record<string, CountryCoord> = {
  BR: { lat: -14.235, lng: -51.9253, name: 'Brazil' },
  US: { lat: 37.0902, lng: -95.7129, name: 'United States' },
  DE: { lat: 51.1657, lng: 10.4515, name: 'Germany' },
  FR: { lat: 46.2276, lng: 2.2137, name: 'France' },
  GB: { lat: 55.3781, lng: -3.436, name: 'United Kingdom' },
  NG: { lat: 9.082, lng: 8.6753, name: 'Nigeria' },
  JP: { lat: 36.2048, lng: 138.2529, name: 'Japan' },
  AR: { lat: -38.4161, lng: -63.6167, name: 'Argentina' },
  MX: { lat: 23.6345, lng: -102.5528, name: 'Mexico' },
  AU: { lat: -25.2744, lng: 133.7751, name: 'Australia' },
  CA: { lat: 56.1304, lng: -106.3468, name: 'Canada' },
  CN: { lat: 35.8617, lng: 104.1954, name: 'China' },
  IN: { lat: 20.5937, lng: 78.9629, name: 'India' },
  RU: { lat: 61.524, lng: 105.3188, name: 'Russia' },
  ZA: { lat: -30.5595, lng: 22.9375, name: 'South Africa' },
  KR: { lat: 35.9078, lng: 127.7669, name: 'South Korea' },
  IT: { lat: 41.8719, lng: 12.5674, name: 'Italy' },
  ES: { lat: 40.4637, lng: -3.7492, name: 'Spain' },
  NL: { lat: 52.1326, lng: 5.2913, name: 'Netherlands' },
  SE: { lat: 60.1282, lng: 18.6435, name: 'Sweden' },
  CH: { lat: 46.8182, lng: 8.2275, name: 'Switzerland' },
  PT: { lat: 39.3999, lng: -8.2245, name: 'Portugal' },
  CO: { lat: 4.5709, lng: -74.2973, name: 'Colombia' },
  CL: { lat: -35.6751, lng: -71.543, name: 'Chile' },
  PE: { lat: -9.19, lng: -75.0152, name: 'Peru' },
};

export function getCountryName(code: string): string {
  return COUNTRY_COORDS[code]?.name || code;
}
