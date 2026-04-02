import type { NearbyAmenities } from "./utils";

const PLACES_BASE = "https://maps.googleapis.com/maps/api/place/nearbysearch/json";
const GEOCODE_BASE = "https://maps.googleapis.com/maps/api/geocode/json";

interface PlaceResult {
  name: string;
  geometry: { location: { lat: number; lng: number } };
  rating?: number;
}

interface GeocodedLocation {
  lat: number;
  lng: number;
  neighborhood?: string;
  district?: string;
}

interface AddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

export async function geocodeAddress(
  address: string
): Promise<GeocodedLocation | null> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    console.warn("GOOGLE_PLACES_API_KEY not set");
    return null;
  }

  const url = new URL(GEOCODE_BASE);
  url.searchParams.set("address", `${address}, Israel`);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("language", "he");

  const res = await fetch(url.toString());
  if (!res.ok) return null;

  const json = await res.json();
  const result = json?.results?.[0];
  if (!result) return null;

  const location = result.geometry?.location;
  if (!location) return null;

  const components: AddressComponent[] = result.address_components ?? [];

  const neighborhood =
    components.find((c) => c.types.includes("neighborhood"))?.long_name ??
    components.find((c) => c.types.includes("sublocality_level_1"))?.long_name ??
    components.find((c) => c.types.includes("sublocality"))?.long_name;

  const district =
    components.find((c) => c.types.includes("sublocality_level_1"))?.long_name ??
    components.find((c) => c.types.includes("administrative_area_level_2"))?.long_name;

  return { lat: location.lat, lng: location.lng, neighborhood, district };
}

export async function fetchNearbyAmenities(
  lat: number,
  lng: number
): Promise<NearbyAmenities> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return emptyAmenities();
  }

  const [schools, trainStations, busStops, shopping, hospitals, parks] =
    await Promise.all([
      fetchPlaces(lat, lng, "school", 1000, apiKey),
      fetchPlaces(lat, lng, "train_station", 1000, apiKey),
      fetchPlacesCount(lat, lng, "bus_station", 500, apiKey),
      fetchPlaces(lat, lng, "shopping_mall", 1000, apiKey),
      fetchPlaces(lat, lng, "hospital", 1000, apiKey),
      fetchPlaces(lat, lng, "park", 1000, apiKey),
    ]);

  return {
    schools: schools
      .slice(0, 5)
      .map((p) => ({
        name: p.name,
        distance: Math.round(haversineDistance(lat, lng, p.geometry.location.lat, p.geometry.location.lng)),
        rating: p.rating,
      })),
    trainStations: trainStations
      .slice(0, 3)
      .map((p) => ({
        name: p.name,
        distance: Math.round(haversineDistance(lat, lng, p.geometry.location.lat, p.geometry.location.lng)),
      })),
    busStops,
    shopping: shopping
      .slice(0, 3)
      .map((p) => ({
        name: p.name,
        distance: Math.round(haversineDistance(lat, lng, p.geometry.location.lat, p.geometry.location.lng)),
      })),
    hospitals: hospitals
      .slice(0, 2)
      .map((p) => ({
        name: p.name,
        distance: Math.round(haversineDistance(lat, lng, p.geometry.location.lat, p.geometry.location.lng)),
      })),
    parks: parks
      .slice(0, 3)
      .map((p) => ({
        name: p.name,
        distance: Math.round(haversineDistance(lat, lng, p.geometry.location.lat, p.geometry.location.lng)),
      })),
  };
}

async function fetchPlaces(
  lat: number,
  lng: number,
  type: string,
  radius: number,
  apiKey: string
): Promise<PlaceResult[]> {
  try {
    const url = new URL(PLACES_BASE);
    url.searchParams.set("location", `${lat},${lng}`);
    url.searchParams.set("radius", String(radius));
    url.searchParams.set("type", type);
    url.searchParams.set("key", apiKey);
    url.searchParams.set("language", "he");

    const res = await fetch(url.toString());
    if (!res.ok) return [];

    const json = await res.json();
    return json?.results ?? [];
  } catch {
    return [];
  }
}

async function fetchPlacesCount(
  lat: number,
  lng: number,
  type: string,
  radius: number,
  apiKey: string
): Promise<number> {
  const results = await fetchPlaces(lat, lng, type, radius, apiKey);
  return results.length;
}

function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function emptyAmenities(): NearbyAmenities {
  return {
    schools: [],
    trainStations: [],
    busStops: 0,
    shopping: [],
    hospitals: [],
    parks: [],
  };
}
