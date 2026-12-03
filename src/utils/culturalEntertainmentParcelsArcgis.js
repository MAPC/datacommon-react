import { townNameToProfileSlug } from "./mhcInventoryArcgis";

export const PARCELS_GEOJSON_BASE =
  "https://mapc-parcels-downloads.s3.amazonaws.com/latest";
const municipalityGeojsonCache = new Map();

/**
 * @param {string} slug
 * @returns {string}
 */
export function parcelsGeojsonUrl(slug) {
  return `${PARCELS_GEOJSON_BASE}/${slug}_parcels.geojson`;
}

/**
 * @param {string|number|null|undefined} minLuca
 */
export const CULTURAL_ENTERTAINMENT_LUC_CODES = Array.from(
  { length: 10 },
  (_, index) => String(360 + index),
);

export function isCulturalEntertainmentLandUseCode(minLuca) {
  return culturalEntertainmentLucCodeBucket(minLuca) != null;
}

/**
 * @param {string|number|null|undefined} minLuca
 * @returns {string|null} Three-digit bucket 360–369 when MIN_LUCA matches that range.
 */
export function culturalEntertainmentLucCodeBucket(minLuca) {
  const raw = String(minLuca ?? "").trim();
  if (!raw) return null;
  for (let code = 360; code <= 369; code += 1) {
    if (raw.startsWith(String(code))) return String(code);
  }
  return null;
}

/**
 * @param {string|number|null|undefined} lotSize
 * @returns {number|null}
 */
export function parseLotSizeSqFt(lotSize) {
  if (lotSize == null || lotSize === "") return null;
  const value = Number(lotSize);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * @param {import('geojson').FeatureCollection} municipalityFc
 */
export function summarizeMunicipalityParcels(municipalityFc) {
  const features = municipalityFc?.features || [];
  let culturalParcelCount = 0;
  let municipalityLotSizeSqft = 0;
  let culturalLotSizeSqft = 0;

  for (const feature of features) {
    const props = feature?.properties || {};
    const isCultural = isCulturalEntertainmentLandUseCode(props.MIN_LUCA);
    if (isCultural) culturalParcelCount += 1;

    const lotSize = parseLotSizeSqFt(props.LOT_SIZE);
    if (lotSize != null) {
      municipalityLotSizeSqft += lotSize;
      if (isCultural) culturalLotSizeSqft += lotSize;
    }
  }

  const municipalityParcelCount = features.length;
  const culturalParcelPct =
    municipalityParcelCount > 0
      ? (culturalParcelCount / municipalityParcelCount) * 100
      : null;
  const culturalLotSizePct =
    municipalityLotSizeSqft > 0
      ? (culturalLotSizeSqft / municipalityLotSizeSqft) * 100
      : null;

  return {
    municipality_parcel_count: municipalityParcelCount,
    cultural_parcel_count: culturalParcelCount,
    cultural_parcel_pct: culturalParcelPct,
    municipality_lot_size_sqft: municipalityLotSizeSqft,
    cultural_lot_size_sqft: culturalLotSizeSqft,
    cultural_lot_size_pct: culturalLotSizePct,
  };
}

/**
 * @param {string} slug
 * @returns {Promise<import('geojson').FeatureCollection>}
 */
export async function fetchMunicipalityParcelsGeojson(slug) {
  if (municipalityGeojsonCache.has(slug)) {
    return municipalityGeojsonCache.get(slug);
  }

  const pending = (async () => {
    const url = parcelsGeojsonUrl(slug);
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Parcel GeoJSON HTTP ${res.status} (${url})`);
    }
    return res.json();
  })();

  municipalityGeojsonCache.set(slug, pending);
  try {
    return await pending;
  } catch (err) {
    municipalityGeojsonCache.delete(slug);
    throw err;
  }
}

/**
 * @param {import('geojson').FeatureCollection} municipalityFc
 * @returns {{ MIN_LUCA: string, parcel_count: number }[]}
 */
export function countCulturalParcelsByLucCode(municipalityFc) {
  const counts = Object.fromEntries(
    CULTURAL_ENTERTAINMENT_LUC_CODES.map((code) => [code, 0]),
  );

  for (const feature of municipalityFc?.features || []) {
    const bucket = culturalEntertainmentLucCodeBucket(feature?.properties?.MIN_LUCA);
    if (bucket) counts[bucket] += 1;
  }

  return CULTURAL_ENTERTAINMENT_LUC_CODES.map((code) => ({
    MIN_LUCA: code,
    parcel_count: counts[code],
  }));
}

/**
 * @param {string} municipalityName
 * @returns {Promise<{ MIN_LUCA: string, parcel_count: number, municipality: string }[]>}
 */
export async function fetchCulturalEntertainmentParcelsByLuc(municipalityName) {
  const slug = townNameToProfileSlug(municipalityName);
  if (!slug) {
    return CULTURAL_ENTERTAINMENT_LUC_CODES.map((code) => ({
      municipality: municipalityName,
      MIN_LUCA: code,
      parcel_count: 0,
    }));
  }

  const municipalityFc = await fetchMunicipalityParcelsGeojson(slug);
  return countCulturalParcelsByLucCode(municipalityFc).map((row) => ({
    municipality: municipalityName,
    ...row,
  }));
}

export async function fetchCulturalEntertainmentParcelStats(municipalityName) {
  const slug = townNameToProfileSlug(municipalityName);
  if (!slug) {
    return {
      municipality: municipalityName,
      municipality_parcel_count: 0,
      cultural_parcel_count: 0,
      cultural_parcel_pct: null,
      municipality_lot_size_sqft: 0,
      cultural_lot_size_sqft: 0,
      cultural_lot_size_pct: null,
    };
  }

  const municipalityFc = await fetchMunicipalityParcelsGeojson(slug);
  return {
    municipality: municipalityName,
    ...summarizeMunicipalityParcels(municipalityFc),
  };
}

/**
 * Cultural / entertainment parcels (LUC 360–369) from municipality GeoJSON on S3.
 * @param {string} municipalityName
 * @returns {Promise<import('geojson').FeatureCollection>}
 */
export async function fetchCulturalEntertainmentParcels(municipalityName) {
  const slug = townNameToProfileSlug(municipalityName);
  if (!slug) {
    return { type: "FeatureCollection", features: [] };
  }

  const municipalityFc = await fetchMunicipalityParcelsGeojson(slug);
  const features = (municipalityFc.features || [])
    .filter((feature) =>
      isCulturalEntertainmentLandUseCode(feature.properties?.MIN_LUCA),
    )
    .map((feature) => ({
      type: "Feature",
      geometry: feature.geometry,
      properties: feature.properties,
    }));

  return { type: "FeatureCollection", features };
}