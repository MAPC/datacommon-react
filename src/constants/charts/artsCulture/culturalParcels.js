import colors from "../../colors";
import {
  fetchCulturalEntertainmentParcelStats,
  fetchCulturalEntertainmentParcelsByLuc,
} from "../../../utils/culturalEntertainmentParcelsArcgis";

export const culturalEntertainmentParcelsStatsTableKey = "external.mapc_parcels_cultural_entertainment";

export const culturalEntertainmentParcelsStatsTable = {
  specialFetch: async (municipality, dispatchUpdate) => {
    try {
      const stats = await fetchCulturalEntertainmentParcelStats(municipality);
      dispatchUpdate([stats]);
    } catch (error) {
      console.error("Error fetching cultural entertainment parcel stats:", error);
      dispatchUpdate([]);
    }
  },
};

export const culturalEntertainmentParcelsByLucTableKey =
  "external.mapc_parcels_cultural_entertainment_by_luc";

export const culturalEntertainmentParcelsByLucTable = {
  specialFetch: async (municipality, dispatchUpdate) => {
    try {
      const rows = await fetchCulturalEntertainmentParcelsByLuc(municipality);
      dispatchUpdate(rows);
    } catch (error) {
      console.error("Error fetching cultural entertainment parcels by LUC:", error);
      dispatchUpdate([]);
    }
  },
};

export const culturalEntertainmentLucBarColors = Array.from(colors.CHART.EXTENDED.values());

const culturalEntertainmentLucLabels = {
  360: "Museums",
  361: "Art Galleries",
  362: "Motion Picture Theaters",
  363: "Drive-In Movies",
  364: "Legitimate Theaters",
  365: "Stadiums",
  366: "Arenas and Field Houses",
  367: "Race Tracks",
  368: "Fairgrounds and Amusement Parks",
  369: "Other Cultural and Entertainment Properties",
};

export const culturalEntertainmentLucLabel = (lucCode) =>
  culturalEntertainmentLucLabels[Number(lucCode)] || String(lucCode ?? "");

const CULTURAL_PARCELS_SQFT_PER_ACRE = 43560;

export const culturalEntertainmentLandUseGroupBy = [
  {
    key: "parcels",
    label: "Number of parcels",
    methodology:
      "Percent equals cultural/entertainment parcel count (MIN_LUCA 360–369) divided by the total number of parcels in the municipality.",
  },
  {
    key: "land_area",
    label: "Land area",
    methodology:
      "Percent equals the sum of cultural/entertainment deed lot area (LOT_SIZE) divided by the sum of deed lot area for all parcels in the municipality.",
  },
];

export const culturalEntertainmentLandUseValueModesByGroup = {
  parcels: [
    { key: "count", label: "Count" },
    { key: "percent", label: "Share of municipality" },
  ],
  land_area: [
    { key: "count", label: "Acres" },
    { key: "percent", label: "Share of municipality" },
  ],
};

const formatCulturalParcelsCount = (value) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

const formatCulturalParcelsAcresFromSqft = (sqft) => {
  const acres = Number(sqft) / CULTURAL_PARCELS_SQFT_PER_ACRE;
  if (!Number.isFinite(acres)) return "";
  if (acres < 10) return acres.toFixed(1);
  return formatCulturalParcelsCount(Math.round(acres));
};

const formatCulturalParcelsSharePercent = (pct) => {
  if (pct == null || !Number.isFinite(pct)) return "";
  if (pct > 0 && pct < 0.1) return "< 0.1%";
  return `${pct.toFixed(1)}%`;
};

const culturalEntertainmentParcelCountPercent = (row) => {
  const culturalCount = Number(row?.cultural_parcel_count);
  const municipalityCount = Number(row?.municipality_parcel_count);
  if (!Number.isFinite(culturalCount) || !Number.isFinite(municipalityCount) || municipalityCount <= 0) {
    return null;
  }
  return (culturalCount / municipalityCount) * 100;
};

const culturalEntertainmentLandAreaPercent = (row) => {
  const culturalSqft = Number(row?.cultural_lot_size_sqft);
  const municipalitySqft = Number(row?.municipality_lot_size_sqft);
  if (!Number.isFinite(culturalSqft) || !Number.isFinite(municipalitySqft) || municipalitySqft <= 0) {
    return null;
  }
  return (culturalSqft / municipalitySqft) * 100;
};

export const culturalEntertainmentParcelsMetricTransformer = (tables, chart, displayName) => {
  const row = tables[culturalEntertainmentParcelsStatsTableKey]?.[0];
  if (!row) {
    return [{ hasData: false }];
  }

  const groupBy = chart.groupBy || chart.defaultGroupBy || "parcels";
  const valueMode = chart.valueMode || chart.defaultValueMode || "count";
  const municipality = displayName || row.municipality || "this municipality";


  if (groupBy === "land_area") {
    const culturalSqft = Number(row.cultural_lot_size_sqft);
    const totalSqft = Number(row.municipality_lot_size_sqft);
    const pct = culturalEntertainmentLandAreaPercent(row);
    const culturalAcres = formatCulturalParcelsAcresFromSqft(culturalSqft);
    const totalAcres = formatCulturalParcelsAcresFromSqft(totalSqft);

    if (valueMode === "percent") {
      const primaryValue = formatCulturalParcelsSharePercent(pct);
      const hasData = Boolean(primaryValue && culturalAcres && totalAcres);
      return [{
        cardTitle: `Land used for culture and entertainment in ${municipality}`,
        primaryValue,
        primarySuffix: "of total land area",
        secondaryLine: hasData ? `${culturalAcres} of ${totalAcres} acres` : "",
        hasData,
      }];
    }

    const hasData = Boolean(culturalAcres && totalAcres);
    return [{
      cardTitle: `Land used for culture and entertainment in ${municipality}`,
      primaryValue: culturalAcres,
      primarySuffix: "acres",
      secondaryLine: hasData ? `out of ${totalAcres} acres`:"",
      hasData,
    }];
  }

  const culturalCount = Number(row.cultural_parcel_count);
  const totalCount = Number(row.municipality_parcel_count);
  const pct = culturalEntertainmentParcelCountPercent(row);
  const totalFormatted = Number.isFinite(totalCount) ? formatCulturalParcelsCount(totalCount) : "";

  if (valueMode === "percent") {
    const primaryValue = formatCulturalParcelsSharePercent(pct);
    const culturalFormatted = Number.isFinite(culturalCount) ? formatCulturalParcelsCount(culturalCount) : "";
    const hasData = Boolean(primaryValue && culturalFormatted && totalFormatted);
    return [{
      cardTitle: `Cultural and entertainment parcels in ${municipality}`,
      primaryValue,
      primarySuffix: `of all parcels`,
      secondaryLine: hasData ? `${culturalFormatted} of ${totalFormatted} parcels` : "",
      hasData,
    }];
  }

  const hasData = Number.isFinite(culturalCount) && totalFormatted;
  const parcelWord = culturalCount === 1 ? "parcel" : "parcels";
  return [{
    cardTitle: `Cultural and entertainment parcels in ${municipality}`,
    primaryValue: Number.isFinite(culturalCount) ? formatCulturalParcelsCount(culturalCount) : "",
    primarySuffix: parcelWord,
    secondaryLine: hasData ? `out of ${totalFormatted} parcels` : "",
    hasData: Boolean(hasData),
  }];
};
