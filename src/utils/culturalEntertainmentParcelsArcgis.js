import { townNameToProfileSlug } from "./mhcInventoryArcgis";

export const PARCELS_GEOJSON_BASE =
  "https://mapc-parcels-downloads.s3.amazonaws.com/latest";
const geojsonCache = new Map();

/**
 * @param {string} slug
 * @returns {string[]}
 */
export function parcelsGeojsonUrl(slug) {
  return  `${PARCELS_GEOJSON_BASE}/${slug}_parcels.geojson`;
}

/**
 * @param {string|number|null|undefined} minLuca
 */
function isCulturalEntertainmentLandUseCode(minLuca) {
  const raw = String(minLuca ?? "").trim();
  if (!raw) return false;
  for (let code = 360; code <= 369; code += 1) {
    if (raw.startsWith(String(code))) return true;
  }
  return false;
}


/**
 * @param {string} slug
 * @returns {Promise<import('geojson').FeatureCollection>}
 */
async function fetchMunicipalityParcelsGeojson(slug) {
  const url = parcelsGeojsonUrl(slug);

  const res = await fetch(url);
  if (res.ok) {
    const fc = await res.json();
    return fc;
  }
  throw new Error(`Parcel GeoJSON HTTP ${res.status} (${url})`);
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

  if (geojsonCache.has(slug)) {
    return geojsonCache.get(slug);
  }

  const pending = (async () => {
    const municipalityFc = await fetchMunicipalityParcelsGeojson(slug);
    const features = (municipalityFc.features || [])
      .filter((feature) => {
        const landUseCode = feature.properties.MIN_LUCA;
        return isCulturalEntertainmentLandUseCode(landUseCode);
      })
      .map((feature) => ({
        type: "Feature",
        geometry: feature.geometry,
        properties: feature.properties,
      }));

    return { type: "FeatureCollection", features };
  })();

  geojsonCache.set(slug, pending);
  try {
    return await pending;
  } catch (err) {
    geojsonCache.delete(slug);
    throw err;
  }
}