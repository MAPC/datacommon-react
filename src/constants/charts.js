import colors from "./colors";
import locations from "./locations";
import { countByField } from "../utils/charts";
import {
  fetchCulturalEntertainmentParcelStats,
  fetchCulturalEntertainmentParcelsByLuc,
} from "../utils/culturalEntertainmentParcelsArcgis";

const notNothing = (d) => typeof d !== "undefined" && d != null;

const format = {
  string: {
    blank: () => "",
    default: (d) => (notNothing(d) ? String(d) : ""),
  },
  number: {
    thousands: (d) => (notNothing(d) ? `${(d / 1000).toFixed(0)}k` : ""),
    percentage: (d) => (notNothing(d) ? `${d * 100}%` : ""),
    integer: (d) => (notNothing(d) ? d.toFixed(0) : ""),
    nearestTenth: (d) => (notNothing(d) ? d.toFixed(1) : ""),
    ignoreFloat: (d) => (notNothing(d) && d % 1 == 0 ? d.toFixed(0) : ""),
    integerPercentage: (d) => (notNothing(d) ? `${(d * 100).toFixed(0)}%` : ""),
    // For charts where the data is already in percent (0-100), not a ratio (0-1)
    integerPercent: (d) => (notNothing(d) ? `${d.toFixed(0)}%` : ""),
    localeString: (d) => (notNothing(d) ? d.toLocaleString() : ""),
    currency : (d) => (notNothing(d) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD'}).format(d) : "")
  },
};

export const fetchYears = async (schema, table, yearCol, limit, orderDir = "DESC", extraQueryParams = "") => {
  const tabular_api = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=${schema}&table=${table}`;
  let query = `${tabular_api}&columns=DISTINCT(${yearCol}) as latest_year&orderByColumn=${yearCol}&orderByDirection=${orderDir}`;
  if (limit) {
    query = `${query}&limit=${limit}`;
  }
  if (extraQueryParams) {
    const suffix = extraQueryParams.startsWith("&") ? extraQueryParams : `&${extraQueryParams}`;
    query = `${query}${suffix}`;
  }

  try {
    const response = await fetch(query);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = (await response.json()) || {};
    return data.rows?.map((row) => row.latest_year) || [];
  } catch (error) {
    console.error("Error fetching latest year:", error);
    return [];
  }
};

const formatYearRange = (latestYear) => {
  if (latestYear == null || latestYear === "") return null;
  const raw = Array.isArray(latestYear) ? latestYear[0] : latestYear;
  const yearStr = String(raw);
  // Handle ACS year range format (e.g., "2019-23")
  const [startStr, endStr] = yearStr.split("-");
  if (startStr && endStr) {
    const startYear = parseInt(startStr);
    const endYear = parseInt("20" + endStr);
    return `${startYear}-${endYear}`;
  }
  return yearStr;
};

const getFormattedYearRange = async (schema, table, yearCol, limit, orderDir) => {
  const latestYear = await fetchYears(schema, table, yearCol, limit, orderDir);
  return formatYearRange(latestYear);
};

const creativeEnterpriseIndustries = [
  ["aarmanf_sg", "Arts and Architectural Manufacturing"],
  ["archdes_sg", "Architecture and Design"],
  ["artsret_sg", "Arts-related Retail"],
  ["culpres_sg", "Culture and Preservation"],
  ["mchmanf_sg", "Machinery and Communications Manufacturing"],
  ["market_sg", "Marketing"],
  ["mtlmanf_sg", "Materials Manufacturing"],
  ["media_sg", "Media"],
  ["motelep_sg", "Motion Picture and Teleproduction"],
  ["musreco_sg", "Music Recording"],
  ["print_sg", "Printing"],
  ["publish_sg", "Publishing"],
  ["perform_sg", "Visual Arts, Music, and Other Performing Arts"],
  ["wholesa_sg", "Wholesale Art Stores"],
];

const creativeEnterpriseShareColumn = (shareColumn) => shareColumn.replace(/_sg$/, "");

const creativeEnterpriseIndustryOrder = creativeEnterpriseIndustries.map(([, label]) => label);

const creativeEnterpriseShareColumns = new Set(creativeEnterpriseIndustries.map(([column]) => column));
const creativeEnterpriseCountColumns = new Set(
  creativeEnterpriseIndustries.map(([column]) => creativeEnterpriseShareColumn(column)),
);

const creativeEnterpriseColors = Object.fromEntries(
  creativeEnterpriseIndustries.map(([column], index) => {
    const palette = Array.from(colors.CHART.EXTENDED.values());
    return [column, palette[index % palette.length]];
  }),
);

const creativeEnterpriseIndustryValueModes = [
  {
    key: "percent",
    label: "Percent",
    toggleTitle: "Show share of creative enterprises by industry (percent)",
    yAxis: {
      label: "Share (%)",
      format: (d) => (notNothing(d) ? `${(d * 100).toFixed(1)}%` : ""),
    },
  },
  {
    key: "count",
    label: "Count",
    toggleTitle: "Show number of creative enterprises by industry",
    yAxis: {
      label: "Count",
      format: format.number.integer,
      integerTicks: true,
    },
  },
];

const creativeEnterpriseIndustryMetricTransformer = (tables, chart) => {
  const row = tables["tabular.creative_economy_m"]?.[0];
  if (!row) return [];

  const valueMode = chart.valueMode || chart.defaultValueMode || "percent";
  return creativeEnterpriseIndustries.map(([shareColumn, label]) => {
    const dataColumn =
      valueMode === "count" ? creativeEnterpriseShareColumn(shareColumn) : shareColumn;
    const raw = Number(row[dataColumn]);
    const hasValue = Number.isFinite(raw);
    let displayValue = "";
    if (hasValue) {
      displayValue =
        valueMode === "percent"
          ? `${(raw * 100).toFixed(1)}%`
          : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(raw);
    }
    return {
      title: label,
      displayValue,
      showValue: hasValue,
    };
  });
};

const filterCreativeEnterpriseViewData = (rows, chart) => {
  if (!rows?.length) return rows;
  const valueMode = chart.valueMode || chart.defaultValueMode || "percent";
  const keepBase = new Set(["municipal", "data_year", "ceemp", "ceempl_sg"]);
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).filter(([key]) => {
        if (keepBase.has(key)) return true;
        if (valueMode === "percent") return creativeEnterpriseShareColumns.has(key);
        return creativeEnterpriseCountColumns.has(key);
      }),
    ),
  );
};

const creativeEnterpriseColumns = [
  "municipal",
  "data_year",
  "ceemp",
  "ceempl_sg",
  ...creativeEnterpriseIndustries.map(([column]) => column),
  ...creativeEnterpriseIndustries.map(([column]) => creativeEnterpriseShareColumn(column)),
];

const creativeEnterpriseTable = {
  yearCol: "data_year",
  latestYearOnly: true,
  columns: creativeEnterpriseColumns,
};

const creativeEnterpriseTimeframe = async () => {
  const years = await fetchYears("tabular", "creative_economy_m", "data_year", 1);
  return formatYearRange(years);
};

const creativeEnterpriseTimeframeRange = async () => {
  const [earliest] = await fetchYears("tabular", "creative_economy_m", "data_year", 1, "ASC");
  const [latest] = await fetchYears("tabular", "creative_economy_m", "data_year", 1, "DESC");
  if (earliest != null && latest != null && earliest !== latest) {
    return `${earliest}-${latest}`;
  }
  return formatYearRange(latest ?? earliest);
};

const creativeEnterpriseCoreEmployeeTimeseriesTable = {
  yearCol: "data_year",
  latestYearOnly: false,
  columns: ["municipal", "data_year", "ccoemploy"],
  specialFetch: async (municipality, dispatchUpdate) => {
    const columns = ["municipal", "data_year", "ccoemploy"];
    let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=creative_economy_m`;
    url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality}`;
    url = `${url}&orderByColumn=data_year&orderByDirection=ASC`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const payload = (await response.json()) || {};
    dispatchUpdate(payload.rows || []);
  },
};

const GIS_GEOMETRY_COLUMN_NAMES = new Set(["shape", "geom", "geometry"]);

const formatReleaseDateYear = (releaseDate) => {
  if (releaseDate == null || releaseDate === "") return null;
  const str = String(releaseDate).trim();
  const isoPrefix = str.match(/^(\d{4})-/);
  if (isoPrefix) return isoPrefix[1];
  const parsed = Date.parse(str);
  if (!Number.isNaN(parsed)) return String(new Date(parsed).getFullYear());
  return null;
};

const fetchGisdataLatestColumnValue = async (schema, table, column) => {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  const api = `${locations.BROWSER_API}?token=${token}&database=gisdata&schema=${schema}&table=${table}`;
  const url = `${api}&columns=${column}&orderByColumn=${column}&orderByDirection=DESC&limit=1`;

  try {
    const response = await fetch(url);
    const responseBody = await response.text();
    if (!response.ok || responseBody.toLowerCase().includes("not authorized")) {
      return null;
    }
    const payload = responseBody ? JSON.parse(responseBody) : {};
    return payload.rows?.[0]?.[column] ?? null;
  } catch (error) {
    console.error(`Error fetching latest ${column} from gisdata.${schema}.${table}:`, error);
    return null;
  }
};

const mhcInventoryTimeframe = async () => {
  const latestReleaseDate = await fetchGisdataLatestColumnValue(
    "mapc",
    "mhc_inventory_muni",
    "release_date",
  );
  return formatReleaseDateYear(latestReleaseDate) ?? "Unknown";
};

const fetchGisdataTableColumnNames = async (schema, table) => {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  try {
    const res = await fetch(
      `${locations.BROWSER_API}/metadata?token=${token}&database=gisdata&schema=${encodeURIComponent(schema)}&table=${encodeURIComponent(table)}&useNewMetadata=true`,
    );
    if (!res.ok) return null;

    const json = await res.json();
    const metadataContainer = json?.data ?? json;
    let metadataArray = [];
    if (Array.isArray(metadataContainer)) {
      metadataArray = metadataContainer;
    } else {
      const maybeFirst = Object.values(metadataContainer || {})[0];
      metadataArray = Array.isArray(maybeFirst) ? maybeFirst : [];
    }

    const names = metadataArray
      .map((col) => col?.name)
      .filter((name) => name && !GIS_GEOMETRY_COLUMN_NAMES.has(String(name).toLowerCase()));
    return names.length ? names : null;
  } catch (error) {
    console.error(`Error fetching gisdata metadata for ${schema}.${table}:`, error);
    return null;
  }
};

const mhcInventoryMuniSummaryColumns = [
  "muni_id",
  "municipal",
  "total",
  "not_demolished",
  "type_building",
  "type_structure",
  "type_object",
  "type_burial_ground",
  "legend_inventoried",
  "legend_nrhp",
  "legend_nrhp_lhd",
  "legend_lhd",
  "legend_pr",
  "legend_ma_hl",
  "release_date",
];

const fetchMhcInventoryMuniForMunicipality = async (municipality, dispatchUpdate) => {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  const schema = "mapc";
  const table = "mhc_inventory_muni";
  const columnList = (await fetchGisdataTableColumnNames(schema, table)) || mhcInventoryMuniSummaryColumns;
  const api = `${locations.BROWSER_API}?token=${token}&database=gisdata&schema=${schema}&table=${table}`;
  const url = `${api}&columns=${columnList.join(",")}&filters=municipal~${municipality}&orderByColumn=release_date&orderByDirection=DESC&limit=1`;

  const response = await fetch(url);
  const responseBody = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  if (responseBody.toLowerCase().includes("not authorized")) {
    dispatchUpdate([]);
    return;
  }

  let payload = {};
  try {
    payload = responseBody ? JSON.parse(responseBody) : {};
  } catch (error) {
    console.error("Error parsing mhc_inventory_muni response:", error);
    dispatchUpdate([]);
    return;
  }

  dispatchUpdate(payload.rows || []);
};

const fetchMhcInventoryAreasMuniForMunicipality = async (municipality, dispatchUpdate) => {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  const schema = "mapc";
  const table = "mhc_area_muni";
  const columnList = (await fetchGisdataTableColumnNames(schema, table))
    || ["municipal", "total_acres", "release_date"];
  const api = `${locations.BROWSER_API}?token=${token}&database=gisdata&schema=${schema}&table=${table}`;
  const url = `${api}&columns=${columnList.join(",")}&filters=municipal~${municipality}&orderByColumn=release_date&orderByDirection=DESC&limit=1`;

  const response = await fetch(url);
  const responseBody = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  if (responseBody.toLowerCase().includes("not authorized")) {
    dispatchUpdate([]);
    return;
  }

  let payload = {};
  try {
    payload = responseBody ? JSON.parse(responseBody) : {};
  } catch (error) {
    console.error("Error parsing mhc_area_muni response:", error);
    dispatchUpdate([]);
    return;
  }

  dispatchUpdate(payload.rows || []);
};

/** Cache key (GIS table is still `mhc_inventory_muni`; bumped so profiles refetch full summary columns). */
const mhcInventoryMuniTableKey = "mapc.mhc_inventory_muni_v2";

const mhcInventoryMuniTable = {
  columns: mhcInventoryMuniSummaryColumns,
  specialFetch: fetchMhcInventoryMuniForMunicipality,
};

const mhcInventoryMuniSummaryViewColumns = [
  ...mhcInventoryMuniSummaryColumns.filter((column) => !["muni_id", "release_date"].includes(column)),
];

const mhcInventoryMuniSummaryRowForView = (row) => {
  if (!row) return null;
  const out = {};
  mhcInventoryMuniSummaryViewColumns.forEach((column) => {
    const key = Object.keys(row).find((k) => k.toLowerCase() === column.toLowerCase());
    if (key == null) return;
    const value = row[key];
    out[column] = value == null || value === "" || value === " " ? null : value;
  });
  return out;
};

const mhcInventoryStatusMetrics = [
  {
    key: "inventoried",
    label: "Inventoried",
    description: "Inventoried property with no listing, landmark, district, or restriction",
  },
  {
    key: "recognized",
    label: "Recognized",
    description: "National register of historic places",
  },
  {
    key: "protected",
    label: "Protected",
    description: "Local historic district or preservation restriction",
  },
  {
    key: "recognized_protected",
    label: "Recognized and Protected",
    description: "A property that is both recognized and protected",
  },
];


function formatInventoryCount(value) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function inventoryStatusBreakdown(counts, descriptions) {
  if (!counts) return [];
  return mhcInventoryStatusMetrics.map((metric) => ({
    label: metric.label,
    description: descriptions?.[metric.key] || metric.description,
    value: formatInventoryCount(counts[metric.key] || 0),
  }));
}

function rowNumber(row, column) {
  if (!row) return null;
  const key = Object.keys(row).find((candidate) => candidate.toLowerCase() === column.toLowerCase());
  if (key == null || row[key] == null || row[key] === "") return null;
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : null;
}

function pointInventoryStatusCounts(row) {
  const inventoried = rowNumber(row, "legend_inventoried");
  const nrhp = rowNumber(row, "legend_nrhp");
  const nrhpLhd = rowNumber(row, "legend_nrhp_lhd");
  const lhd = rowNumber(row, "legend_lhd");
  const pr = rowNumber(row, "legend_pr");
  const maHl = rowNumber(row, "legend_ma_hl");
  if ([inventoried, nrhp, nrhpLhd, lhd, pr, maHl].every((value) => value == null)) return null;
  const count = (value) => value ?? 0;
  return {
    inventoried: count(inventoried),
    recognized: count(nrhp),
    protected: count(lhd) + count(pr) + count(maHl),
    recognized_protected: count(nrhpLhd) // both recognized and protected
  };
}

const mhcInventoryAreasMuniTable = {
  columns: ["municipal", "total_acres", "release_date"],
  specialFetch: fetchMhcInventoryAreasMuniForMunicipality,
};

const mhcInventoryPointCountColumns = ["type", "use_type", "significan", "constructi"];

const mhcConstructionPeriods = [
  { label: "Contact (1500–1619)", min: 1500, max: 1619, color: "#1F4E46" },
  { label: "Plantation (1620–1674)", min: 1620, max: 1674, color: "#FDD93A" },
  { label: "Colonial (1675–1774)", min: 1675, max: 1774, color: "#287CCB" },
  { label: "Federal (1775–1829)", min: 1775, max: 1829, color: "#A33B32" },
  { label: "Early Industrial (1830–1869)", min: 1830, max: 1869, color: "#8FBF4D" },
  { label: "Late Industrial (1870–1914)", min: 1870, max: 1914, color: "#7A4E9A" },
  { label: "Early Modern (1915–1965)", min: 1915, max: 1965, color: "#3DB5C8" },
  { label: "No Date", color: "#E4E4E4" },
];

const mhcNoDatePeriod = mhcConstructionPeriods[mhcConstructionPeriods.length - 1];

const mhcConstructionPeriodForYear = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return mhcNoDatePeriod;
  const year = /^\d{4}$/.test(text) ? Number(text) : NaN;
  if (!Number.isFinite(year)) return null;
  return mhcConstructionPeriods.find((period) => (
    period.min != null && year >= period.min && year <= period.max
  )) || null;
};
const mhcInventoryPointCountColors = Array.from(colors.CHART.EXTENDED.values());

const mhcInventoryPointCountMethodologyBase =
  "Counts Massachusetts Historical Commission inventory points in the selected municipality. When a point lists multiple values for the selected attribute, separated by semicolons in the source data, it is counted once toward each value.";
const mhcInventoryPointCountMethodologyTopTen =
  "The ten categories with the largest counts are shown; remaining categories are grouped as Other.";

const mhcInventoryPointCountGroupBy = [
  {
    key: "type",
    label: "TYPE"
  },
  {
    key: "use_type",
    label: "USE TYPE",
    maxBars: 10,
    methodology: `${mhcInventoryPointCountMethodologyBase} ${mhcInventoryPointCountMethodologyTopTen}`,
  },
  {
    key: "significan",
    label: "SIGNIFICANCE",
    maxBars: 10,
    methodology: `${mhcInventoryPointCountMethodologyBase} ${mhcInventoryPointCountMethodologyTopTen}`,
  },
];

const fetchMhcInventoryPointCountsForMunicipality = async (municipality, dispatchUpdate) => {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  const schema = "mapc";
  const table = "mhc_inventory_pt";
  const api = `${locations.BROWSER_API}?token=${token}&database=gisdata&schema=${schema}&table=${table}`;
  const url = `${api}&columns=${mhcInventoryPointCountColumns.join(",")}&filters=town_name~${municipality}`;

  const response = await fetch(url);
  const responseBody = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  if (responseBody.toLowerCase().includes("not authorized")) {
    dispatchUpdate([]);
    return;
  }

  let payload = {};
  try {
    payload = responseBody ? JSON.parse(responseBody) : {};
  } catch (error) {
    console.error("Error parsing mhc_inventory_pt response:", error);
    dispatchUpdate([]);
    return;
  }

  dispatchUpdate(payload.rows || []);
};

const mhcInventoryPointCountsTable = {
  columns: mhcInventoryPointCountColumns,
  specialFetch: fetchMhcInventoryPointCountsForMunicipality,
};

const mhcInventoryAreaListTableKey = "mapc.mhc_inventory_poly_list";

const mhcInventoryAreaListDisplayColumns = [
  "historic_n",
  "type",
  "use_type",
  "significan",
  "address",
  "constructi",
  "d_date",
  "legend",
  "n_points",
];

const mhcInventoryAreaPolyColumns = [
  "historic_n",
  "d_date",
  "address",
  "constructi",
  "use_type",
  "significan",
  "legend",
  "type",
  "town_name",
];

const mhcInventoryAreaListColumnLabels = {
  historic_n: "Historic name",
  type: "Resource Type",
  use_type: "Use Type",
  significan: "Significance",
  address: "Address",
  constructi: "Construction",
  d_date: "Date of the corresponding designation",
  legend: "Legend",
  n_points: "Number of historic inventory points",
};

const mhcInventoryPointExportColumns = [
  "objectid",
  "mhcn",
  "demolished",
  "type",
  "designatio",
  "d_date",
  "legend",
  "historic_n",
  "common_nam",
  "address",
  "town_name",
  "constructi",
  "architectu",
  "maker",
  "use_type",
  "significan",
  "geoid20",
  "muni_id",
  "edge_dist_m",
  "release_date",
];

async function fetchAllMhcInventoryPointsForMunicipality(municipality) {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  const api = `${locations.BROWSER_API}?token=${token}&database=gisdata&schema=mapc&table=mhc_inventory_pt`;
  const url = `${api}&columns=${mhcInventoryPointExportColumns.join(",")}&filters=town_name~${municipality}`;
  const response = await fetch(url);
  const responseBody = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  if (responseBody.toLowerCase().includes("not authorized")) return [];
  const payload = responseBody ? JSON.parse(responseBody) : {};
  return payload.rows || [];
}

const gisRowField = (row, name) => {
  if (!row || !name) return undefined;
  const key = Object.keys(row).find((k) => k.toLowerCase() === name);
  return key != null ? row[key] : undefined;
};

const mhcInventoryAreaJoinKey = (row) => {
  const historicName = gisRowField(row, "historic_n");
  const legend = gisRowField(row, "legend");
  const townName = gisRowField(row, "town_name");
  if (historicName == null || historicName === "" || legend == null || legend === "" || townName == null || townName === "") {
    return null;
  }
  return `${String(historicName)}|${String(legend)}|${String(townName)}`;
};

const fetchGisdataTableRows = async (table, columns, municipality) => {
  const token = import.meta.env.VITE_MAPC_API_TOKEN;
  const api = `${locations.BROWSER_API}?token=${token}&database=gisdata&schema=mapc&table=${table}`;
  const url = `${api}&columns=${columns.join(",")}&filters=town_name~${municipality}`;
  const response = await fetch(url);
  const responseBody = await response.text();
  const unauthorized = response.status === 403 || responseBody.toLowerCase().includes("not authorized");
  if (unauthorized) return { authorized: false, rows: [] };
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const payload = responseBody ? JSON.parse(responseBody) : {};
  return { authorized: true, rows: payload.rows || [] };
};

const countInventoryPointsBySite = (rows) => {
  const counts = new Map();
  rows.forEach((row) => {
    const key = mhcInventoryAreaJoinKey(row);
    if (!key) return;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return counts;
};

const fetchMhcInventoryAreaListForMunicipality = async (municipality, dispatchUpdate) => {
  const areasResult = await fetchGisdataTableRows(
    "mhc_inventory_poly",
    mhcInventoryAreaPolyColumns,
    municipality,
  );
  if (!areasResult.authorized) {
    dispatchUpdate([]);
    return;
  }

  const inventoryPoints = await fetchGisdataTableRows(
    "mhc_inventory_pt",
    ["historic_n", "legend", "town_name"],
    municipality,
  );
  if (!inventoryPoints.authorized) {
    throw new Error("Not authorized to count historic inventory points");
  }
  const counts = countInventoryPointsBySite(inventoryPoints.rows);
  const nPointsForSite = (key) => (key && counts.has(key) ? counts.get(key) : null);

  const joined = areasResult.rows.map((area) => {
    const key = mhcInventoryAreaJoinKey(area);
    return {
      historic_n: gisRowField(area, "historic_n"),
      type: gisRowField(area, "type"),
      use_type: gisRowField(area, "use_type"),
      significan: gisRowField(area, "significan"),
      address: gisRowField(area, "address"),
      constructi: gisRowField(area, "constructi"),
      d_date: gisRowField(area, "d_date"),
      legend: gisRowField(area, "legend"),
      n_points: nPointsForSite(key),
    };
  });

  dispatchUpdate(joined);
};

const mhcInventoryAreaListTable = {
  columns: mhcInventoryAreaListDisplayColumns,
  specialFetch: fetchMhcInventoryAreaListForMunicipality,
};

const culturalEntertainmentParcelsStatsTableKey = "external.mapc_parcels_cultural_entertainment";

const culturalEntertainmentParcelsStatsTable = {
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

const culturalEntertainmentParcelsByLucTableKey =
  "external.mapc_parcels_cultural_entertainment_by_luc";

const culturalEntertainmentParcelsByLucTable = {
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

const culturalEntertainmentLucBarColors = Array.from(colors.CHART.EXTENDED.values());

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

const culturalEntertainmentLucLabel = (lucCode) =>
  culturalEntertainmentLucLabels[Number(lucCode)] || String(lucCode ?? "");

const CULTURAL_PARCELS_SQFT_PER_ACRE = 43560;

const culturalEntertainmentLandUseGroupBy = [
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

const culturalEntertainmentLandUseValueModesByGroup = {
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

const culturalEntertainmentParcelsMetricTransformer = (tables, chart, displayName) => {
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

const eduAttainmentByRaceColumns = [
  "municipal",
  "acs_year",
  "nhwlh",
  "nhwlh_me",
  "nhwlh_p",
  "nhwlh_mep",
  "nhwhs",
  "nhwhs_me",
  "nhwhs_p",
  "nhwhs_mep",
  "nhwsc",
  "nhwsc_me",
  "nhwsc_p",
  "nhwsc_mep",
  "nhwbd",
  "nhwbd_me",
  "nhwbd_p",
  "nhwbd_mep",
  "aalh",
  "aalh_me",
  "aalh_p",
  "aalh_mep",
  "aahs",
  "aahs_me",
  "aahs_p",
  "aahs_mep",
  "aasc",
  "aasc_me",
  "aasc_p",
  "aasc_mep",
  "aabd",
  "aabd_me",
  "aabd_p",
  "aabd_mep",
  "nalh",
  "nalh_me",
  "nalh_p",
  "nalh_mep",
  "nahs",
  "nahs_me",
  "nahs_p",
  "nahs_mep",
  "nasc",
  "nasc_me",
  "nasc_p",
  "nasc_mep",
  "nabd",
  "nabd_me",
  "nabd_p",
  "nabd_mep",
  "aslh",
  "aslh_me",
  "aslh_p",
  "aslh_mep",
  "ashs",
  "ashs_me",
  "ashs_p",
  "ashs_mep",
  "assc",
  "assc_me",
  "assc_p",
  "assc_mep",
  "asbd",
  "asbd_me",
  "asbd_p",
  "asbd_mep",
  "pilh",
  "pilh_me",
  "pihs",
  "pihs_me",
  "pihs_p",
  "pihs_mep",
  "pisc",
  "pisc_me",
  "pisc_p",
  "pisc_mep",
  "pibd",
  "pibd_me",
  "pibd_p",
  "pibd_mep",
  "othlh",
  "othlh_me",
  "othlh_p",
  "othlh_mep",
  "othhs",
  "othhs_me",
  "othhs_p",
  "othhs_mep",
  "othsc",
  "othsc_me",
  "othsc_p",
  "othsc_mep",
  "othbd",
  "othbd_me",
  "othbd_p",
  "othbd_mep",
  "mltlh",
  "mltlh_me",
  "mltlh_p",
  "mltlh_mep",
  "mlths",
  "mlths_me",
  "mlths_p",
  "mlths_mep",
  "mltsc",
  "mltsc_me",
  "mltsc_p",
  "mltsc_mep",
  "mltbd",
  "mltbd_me",
  "mltbd_p",
  "mltbd_mep",
  "latlh",
  "latlh_me",
  "latlh_p",
  "latlh_mep",
  "laths",
  "laths_me",
  "laths_p",
  "laths_mep",
  "latsc",
  "latsc_me",
  "latsc_p",
  "latsc_mep",
  "latbd",
  "latbd_me",
  "latbd_p",
  "latbd_mep",
];

const costBurdenColumns = [
  "municipal",
  "acs_year",
  "o_notcb",
  "o_notcbme",
  "o_notcb_p",
  "o_notcbmep",
  "r_notcb",
  "r_notcbme",
  "r_notcb_p",
  "r_notcbmep",
  "ocb3050",
  "ocb3050me",
  "ocb3050_p",
  "ocb3050mep",
  "rcb3050",
  "rcb3050me",
  "rcb3050_p",
  "rcb3050mep",
  "cb_3050",
  "cb_3050_me",
  "cb_3050_p",
  "cb_3050mep",
  "o_cb50",
  "o_cb50me",
  "o_cb50_p",
  "o_cb50_mep",
  "r_cb50",
  "r_cb50me",
  "r_cb50_p",
  "r_cb50_mep",
];

const commuteToWorkColumns = [
  "municipal",
  "acs_year",
  "ctvsngl",
  "ctvsnglme",
  "carpool",
  "carpoolme",
  "pub",
  "pub_me",
  "taxi",
  "taxi_me",
  "mcycle",
  "mcycle_me",
  "bicycle",
  "bicycleme",
  "walk",
  "walk_me",
  "other",
  "other_me",
];

const residentEmploymentColumns = [
  "municipal",
  "acs_year",
  "emp",
  "emp_me",
  "emp_p",
  "emp_mep",
  "unemp",
  "unemp_me",
  "unemp_p",
  "unemp_mep",
  "clf",
  "clf_me",
  "clf_p",
  "clf_mep"
];

const internetUsageByIncomeColumns = [
  "municipal",
  "acs_year",
  "lt20dia",
  "lt20diam",
  "lt20dia_p",
  "lt20dia_mp",
  "lt20nin",
  "lt20ninm",
  "lt20nin_p",
  "lt20nin_mp",
  "i2074di",
  "i2074dim",
  "i2074di_p",
  "i2074di_mp",
  "i2074ni",
  "i2074nim",
  "i2074ni_p",
  "i2074ni_mp",
  "mt74dia",
  "mt74diam",
  "mt74dia_p",
  "mt74dia_mp",
  "mt74nin",
  "mt74ninm",
  "mt74nin_p",
  "mt74nin_mp",
];

const internetSubscriptionTypesColumns = [
  "municipal",
  "acs_year",
  "dialo",
  "dialom",
  "dialo_p",
  "dialo_mp",
  "cdpinto",
  "cdpintom",
  "cdpinto_p",
  "cdpinto_mp",
  "bbfib",
  "bbfibm",
  "bbfib_p",
  "bbfib_mp",
];

const demoRaceByAgeGenderColumns = [
  "municipal",
  "years",
  "race_eth",
  "pop",
  "pop_u18",
  "pop18_24",
  "pop25_34",
  "pop35_39",
  "pop40_44",
  "pop45_49",
  "pop50_54",
  "pop55_59",
  "pop60_64",
  "pop65_69",
  "pop70_74",
  "pop75_79",
  "pop80_84",
  "pop85o",
];

/**
 * True when chart metadata indicates American Community Survey (ACS) data.
 * Used for tooltips: "Estimate" / survey MOE wording instead of "Count" for tallies.
 */
export const chartSourceIsAcs = (chart) => {
  const s = chart?.source;
  if (typeof s !== "string" || !s.trim()) return false;
  return /american community survey/i.test(s) || /\bACS\b/i.test(s);
};

export default {
  demographics: {
    race_ethnicity: {
      type: "stacked-bar",
      title: "Race and Ethnicity",
      tooltip: { type: "countAndPercent" }, // Match Race and Ethnicity tooltip style: count + MOE and percent + percent MOE
      xAxis: { label: "5-Year Estimates" },
      yAxis: { label: "Population", format: format.number.localeString },
      tables: {
        "tabular.b03002_race_ethnicity_acs_m": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: [
            "municipal",
            "acs_year",
            "nhwhi",
            "nhwhi_me",
            "nhwhi_p",
            "nhwhi_mep",
            "nh_mep",
            "nhaa",
            "nhaa_me",
            "nhaa_p",
            "nhaa_mep",
            "nhna",
            "nhna_me",
            "nhna_p",
            "nhna_mep",
            "nhas",
            "nhas_me",
            "nhas_p",
            "nhas_mep",
            "nhpi",
            "nhpi_me",
            "nhpi_p",
            "nhpi_mep",
            "nhoth",
            "nhoth_me",
            "nhoth_p",
            "nhoth_mep",
            "nhmlt",
            "nhmlt_me",
            "nhmlt_p",
            "nhmlt_mep",
            "lat",
            "lat_me",
            "lat_p",
            "lat_mep",
            "totpop",
            "totpop_me",
          ],
        },
      },
      labels: {
        nhwhi: "Non-Hispanic White",
        nhaa: "Non-Hispanic Black or African American",
        nhas: "Non-Hispanic Asian",
        nhpi: "Non-Hispanic Native Hawaiian and Other Pacific Islander",
        nhoth: "Non-Hispanic Some Other Race",
        nhmlt: "Non-Hispanic Two or More Races",
        nhna: "Non-Hispanic American Indian and Alaska Native",
        lat: "Hispanic or Latino",
      },
      colors: {
        nhwhi: colors.CHART.EXTENDED.get("YELLOW"),
        nhaa: colors.CHART.EXTENDED.get("DARK_RED"),
        nhas: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        nhpi: colors.CHART.EXTENDED.get("LIGHT_GREEN"),
        nhoth: colors.CHART.EXTENDED.get("GREEN"),
        nhmlt: colors.CHART.EXTENDED.get("CYAN"),
        nhna: colors.CHART.EXTENDED.get("BLUE"),
        lat: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "American Community Survey",
      timeframe: async () => {
        return await getFormattedYearRange("tabular", "b03002_race_ethnicity_acs_m", "acs_year", 1);
      },
      datasetLinks: { "Race and Ethnicity Estimates (Municipal)": 6 },
      transformer: (tables, chart) => {
        const raceEthnicityData = tables["tabular.b03002_race_ethnicity_acs_m"];
        const tableDef = chart.tables["tabular.b03002_race_ethnicity_acs_m"];
        if (raceEthnicityData.length < 1) {
          return [];
        }
        const row = raceEthnicityData[0];
        const toNumber = (v) => {
          if (v == null || v === "") return undefined;
          const n = Number(v);
          return Number.isFinite(n) ? n : undefined;
        };

        const groupings = {
          nhwhi: { value: toNumber(row.nhwhi), me: toNumber(row.nhwhi_me), pct: toNumber(row.nhwhi_p), pct_me: toNumber(row.nhwhi_mep) },
          nhaa: { value: toNumber(row.nhaa), me: toNumber(row.nhaa_me), pct: toNumber(row.nhaa_p), pct_me: toNumber(row.nhaa_mep) },
          nhas: { value: toNumber(row.nhas), me: toNumber(row.nhas_me), pct: toNumber(row.nhas_p), pct_me: toNumber(row.nhas_mep) },
          nhpi: { value: toNumber(row.nhpi), me: toNumber(row.nhpi_me), pct: toNumber(row.nhpi_p), pct_me: toNumber(row.nhpi_mep) },
          nhoth: { value: toNumber(row.nhoth), me: toNumber(row.nhoth_me), pct: toNumber(row.nhoth_p), pct_me: toNumber(row.nhoth_mep) },
          nhmlt: { value: toNumber(row.nhmlt), me: toNumber(row.nhmlt_me), pct: toNumber(row.nhmlt_p), pct_me: toNumber(row.nhmlt_mep) },
          nhna: { value: toNumber(row.nhna), me: toNumber(row.nhna_me), pct: toNumber(row.nhna_p), pct_me: toNumber(row.nhna_mep) },
          lat: { value: toNumber(row.lat), me: toNumber(row.lat_me), pct: toNumber(row.lat_p), pct_me: toNumber(row.lat_mep) },
        };
        return Object.keys(groupings).reduce(
          (set, key) =>
            tableDef.yearCol == key
              ? set
              : set.concat([
                  {
                    x: row[tableDef.yearCol],
                    y: groupings[key].value,
                    z: chart.labels[key],
                    color: chart.colors[key],
                    me: groupings[key].me,
                    totpop: row.totpop,
                    totpop_me: row.totpop_me,
                    pct: groupings[key].pct,
                    pct_me: groupings[key].pct_me,
                  },
                ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        const maxYear = await fetchYears("tabular", "b03002_race_ethnicity_acs_m", "acs_year", 1);
        const columns = [
          "municipal",
          "acs_year",
          "nhwhi",
          "nhwhi_me",
          "nhwhi_p",
          "nhwhi_mep",
          "nhaa",
          "nhaa_me",
          "nhaa_p",
          "nhaa_mep",
          "nhna",
          "nhna_me",
          "nhna_p",
          "nhna_mep",
          "nhas",
          "nhas_me",
          "nhas_p",
          "nhas_mep",
          "nhpi",
          "nhpi_me",
          "nhpi_p",
          "nhpi_mep",
          "nhoth",
          "nhoth_me",
          "nhoth_p",
          "nhoth_mep",
          "nhmlt",
          "nhmlt_me",
          "nhmlt_p",
          "nhmlt_mep",
          "lat",
          "lat_me",
          "lat_p",
          "lat_mep",
          "totpop",
          "totpop_me",
        ];
        let urlQueryParams = `schema=tabular&table=b03002_race_ethnicity_acs_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId},acs_year:${maxYear[0]}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        const maxYear = await fetchYears("tabular", "b03002_race_ethnicity_acs_m", "acs_year", 1);
        const columns = [
          "municipal",
          "acs_year",
          "nhwhi",
          "nhwhi_me",
          "nhwhi_p",
          "nhwhi_mep",
          "nhaa",
          "nhaa_me",
          "nhaa_p",
          "nhaa_mep",
          "nhna",
          "nhna_me",
          "nhna_p",
          "nhna_mep",
          "nhas",
          "nhas_me",
          "nhas_p",
          "nhas_mep",
          "nhpi",
          "nhpi_me",
          "nhpi_p",
          "nhpi_mep",
          "nhoth",
          "nhoth_me",
          "nhoth_p",
          "nhoth_mep",
          "nhmlt",
          "nhmlt_me",
          "nhmlt_p",
          "nhmlt_mep",
          "lat",
          "lat_me",
          "lat_p",
          "lat_mep",
          "totpop",
          "totpop_me",
        ];
        let urlQueryParams = `schema=tabular&table=b03002_race_ethnicity_acs_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},acs_year:${maxYear[0]}`;
        return urlQueryParams;
      },
    },
    pop_by_age: {
      type: "stacked-bar",
      title: "Population by Age",
      xAxis: { label: "Year" },
      yAxis: { label: "Population", format: format.number.localeString },
      tables: {
        "tabular.demo_race_by_age_gender_m": {
          yearCol: "years",
          latestYearOnly: true,
          columns: demoRaceByAgeGenderColumns,
        },
      },
      labels: {
        pop_u18: "Under 18",
        pop18_24: "18-24",
        pop25_34: "25-34",
        pop35_49: "35-49",
        pop50_64: "50-64",
        pop65_74: "65-74",
        pop75o: "75 and over",
      },
      source: "2020 Census",
      timeframe: async () => {
        return await getFormattedYearRange("tabular", "demo_race_by_age_gender_m", "years", 1);
      },
      datasetLinks: { "Race and Ethnicity by Gender and Age Groups (Municipal)": 315 },
      transformer: (tables, chart) => {
        const popData = tables["tabular.demo_race_by_age_gender_m"];
        if (popData.length < 1) {
          return [];
        }
        // For aggregated data (subregion/RPA), race_eth is already filtered in query
        // For municipal data, filter for "All Race/Ethnicity"
        const row = popData.filter((r) => r.race_eth === "All Race/Ethnicity")[0] || popData[0];

        const data = {
          pop_u18: row.pop_u18,
          pop18_24: row.pop18_24,
          pop25_34: row.pop25_34,
          pop35_49: row.pop35_39 + row.pop40_44 + row.pop45_49,
          pop50_64: row.pop50_54 + row.pop55_59 + row.pop60_64,
          pop65_74: row.pop65_69 + row.pop70_74,
          pop75o: row.pop75_79 + row.pop80_84 + row.pop85o,
        };
        return Object.keys(data).map((k) => ({
          x: row[chart.tables["tabular.demo_race_by_age_gender_m"].yearCol],
          y: data[k],
          z: chart.labels[k],
          totpop: row.pop,
        }));
      },
      subregionDataQuery: async (subregionId) => {
        const selectList = demoRaceByAgeGenderColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=demo_race_by_age_gender_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=years&orderByDirection=DESC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId},race_eth:All Race/Ethnicity`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const selectList = demoRaceByAgeGenderColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=demo_race_by_age_gender_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=years&orderByDirection=DESC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},race_eth:All Race/Ethnicity`;
        return urlQueryParams;
      },
    },
  },
  "digital-equity": {
    no_computer_access: {
      type: "gauge",
      title: "Percent Household Has No Computer Devices",
      minValue: 0,
      maxValue: 100,
      valueColor: "#44aa44",
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tables: {
        "tabular.s2801_computer_internet_acs_m_noint": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: [ "municipal", "acs_year", "nocmp_p", "nocmp_mp"],
          specialFetch: async (municipality, dispatchUpdate) => {
            // TODO: Maybe make backend improvement to prevent 3 requests here
            let countyIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=county_id`;
            countyIdsApi = `${countyIdsApi}&filters=muni_name~${municipality}`;
            const countyIdResp = await fetch(countyIdsApi);
            const countyIdData = (await countyIdResp.json()) || {};
            const countyId = countyIdData.rows?.length ? countyIdData.rows[0].county_id : "unknown";

            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            const columns = ["municipal", "acs_year", "nocmp", "nocmpm", "nocmp_p", "nocmp_mp"];
            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${columns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year}`;
            mainDataApi = `${mainDataApi}&orFilters=muni_id:${countyId},muni_id:353,municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows || [];

            // Sort rows by muni_id ascending
            rows.sort((a, b) => {
              const aId = Number(a.muni_id);
              const bId = Number(b.muni_id);
              if (Number.isNaN(aId) || Number.isNaN(bId)) {
                return 0;
              }
              return aId - bId;
            });

            dispatchUpdate(rows);
          },
        },
      },
      source: "American Community Survey (ACS)",
      datasetLinks: {
        "Computers and Internet Subscriptions (Municipal)": 455,
      },
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] || "N/A";
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_noint"];
        if (!data || data.length < 1) {
          return [{ value: 0, marginOfError: null }];
        }
        const row = data[0];
        const noComputer = parseFloat(row.nocmp_p) || 0;
        const marginOfError = row.nocmp_mp !== null && row.nocmp_mp !== undefined ? parseFloat(row.nocmp_mp) : null;
        const value = Math.max(0, Math.min(100, noComputer));
        const count = row.nocmp !== null && row.nocmp !== undefined ? parseFloat(row.nocmp) : null;
        const countMarginOfError = row.nocmpm !== null && row.nocmpm !== undefined ? parseFloat(row.nocmpm) : null;
        return [{ value, marginOfError, count, countMarginOfError }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "nocmp", "nocmpm", "nocmp_p", "nocmp_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaRegion) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "nocmp", "nocmpm", "nocmp_p", "nocmp_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaRegion}`;
        return queryString;
      },
    },
    internet_access: {
      type: "gauge",
      title: "Percent Household Has No Internet",
      minValue: 0,
      maxValue: 100,
      valueColor: "#44aa44",
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tables: {
        "tabular.s2801_computer_internet_acs_m_no_internet": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: ["municipal", "acs_year", "noint_p", "noint_mp"],
          specialFetch: async (municipality, dispatchUpdate) => {
            // TODO: Maybe make backend improvement to prevent 3 requests here
            let countyIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=county_id`;
            countyIdsApi = `${countyIdsApi}&filters=muni_name~${municipality}`;
            const countyIdResp = await fetch(countyIdsApi);
            const countyIdData = (await countyIdResp.json()) || {};
            const countyId = countyIdData.rows?.length ? countyIdData.rows[0].county_id : "unknown";

            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            const columns = ["municipal", "acs_year", "noint", "nointm", "noint_p", "noint_mp"];
            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${columns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year}`;
            mainDataApi = `${mainDataApi}&orFilters=muni_id:${countyId},muni_id:353,municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows || [];

            rows.sort((a, b) => {
              const aId = Number(a.muni_id);
              const bId = Number(b.muni_id);
              if (Number.isNaN(aId) || Number.isNaN(bId)) {
                return 0;
              }
              return aId - bId;
            });
            dispatchUpdate(rows);
          },
        },
      },
      source: "American Community Survey (ACS)",
      datasetLinks: {
        "Computers and Internet Subscriptions (Municipal)": 455,
      },
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] || "N/A";
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_no_internet"];
        if (!data || data.length < 1) {
          return [{ value: 0, marginOfError: null }];
        }
        const row = data[0];
        const noInternet = row.noint_p !== null && row.noint_p !== undefined ? parseFloat(row.noint_p) : 0;
        const marginOfError = row.noint_mp !== null && row.noint_mp !== undefined ? parseFloat(row.noint_mp) : null;
        const value = isNaN(noInternet) ? 0 : Math.max(0, Math.min(100, noInternet));
        const count = row.noint !== null && row.noint !== undefined ? parseFloat(row.noint) : null;
        const countMarginOfError = row.nointm !== null && row.nointm !== undefined ? parseFloat(row.nointm) : null;
        return [{ value, marginOfError, count, countMarginOfError }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "noint", "nointm", "noint_p", "noint_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "noint", "nointm", "noint_p", "noint_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaId}`;
        return queryString;
      },
    },
    smartphone_only: {
      type: "gauge",
      title: "Percent Has One or More Types of Computing Devices: Smartphone Only",
      minValue: 0,
      maxValue: 100,
      valueColor: "#44aa44",
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tables: {
        "tabular.s2801_computer_internet_acs_m_smartphone": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: ["municipal", "acs_year", "moblo_p", "moblo_mp"],
          specialFetch: async (municipality, dispatchUpdate) => {
            // TODO: Maybe make backend improvement to prevent 3 requests here
            let countyIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=county_id`;
            countyIdsApi = `${countyIdsApi}&filters=muni_name~${municipality}`;
            const countyIdResp = await fetch(countyIdsApi);
            const countyIdData = (await countyIdResp.json()) || {};
            const countyId = countyIdData.rows?.length ? countyIdData.rows[0].county_id : "unknown";

            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            const columns = ["municipal", "acs_year", "moblo", "moblom", "moblo_p", "moblo_mp"];
            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${columns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year}`;
            mainDataApi = `${mainDataApi}&orFilters=muni_id:${countyId},muni_id:353,municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows || [];
            rows.sort((a, b) => {
              const aId = Number(a.muni_id);
              const bId = Number(b.muni_id);
              if (Number.isNaN(aId) || Number.isNaN(bId)) {
                return 0;
              }
              return aId - bId;
            });

            dispatchUpdate(rows);
          },
        },
      },
      source: "American Community Survey (ACS)",
      datasetLinks: {
        "Computers and Internet Subscriptions (Municipal)": 455,
      },
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] || "N/A";
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_smartphone"];
        if (!data || data.length < 1) {
          return [{ value: 0, marginOfError: null }];
        }
        const row = data[0];
        const smartphoneOnly = row.moblo_p !== null && row.moblo_p !== undefined ? parseFloat(row.moblo_p) : 0;
        const marginOfError = row.moblo_mp !== null && row.moblo_mp !== undefined ? parseFloat(row.moblo_mp) : null;
        const value = isNaN(smartphoneOnly) ? 0 : Math.max(0, Math.min(100, smartphoneOnly));
        const marginOfErrorSafe = isNaN(marginOfError) ? null : marginOfError;
        const count = row.moblo !== null && row.moblo !== undefined ? parseFloat(row.moblo) : null;
        const countMarginOfError = row.moblom !== null && row.moblom !== undefined ? parseFloat(row.moblom) : null;
        return [{ value, marginOfError: marginOfErrorSafe, count, countMarginOfError }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "moblo", "moblom", "moblo_p", "moblo_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "moblo", "moblom", "moblo_p", "moblo_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaId}`;
        return queryString;
      },
    },
    internet_usage_by_income: {
      type: "stacked-bar",
      title: "Lack of Access to Internet by Income Level",
      tooltip: { type: "percentAndCount" },
      xAxis: {
        label: "Household Income Level",
        format: format.string.default,
        sort: (a, b) => {
          const order = ["Below $20000", "$20000 - $74999", "$75000+"];
          return order.indexOf(a) - order.indexOf(b);
        },
      },
      yAxis: {
        label: "Percent of Household",
        format: (d) => {
          if (d == null || isNaN(d)) return "";
          const num = Number(d);
          return `${num.toFixed(1)}%`;
        },
      },
      tables: {
        // Use a dedicated cache key so we always fetch income columns (gauges use same table but different columns and would otherwise overwrite cache)
        "tabular.s2801_computer_internet_acs_m_income": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: internetUsageByIncomeColumns,
          specialFetch: async (municipality, dispatchUpdate) => {
            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${internetUsageByIncomeColumns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year},municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      labels: {
        "dial-up only": "Dial-up only",
        "no internet": "No internet",
      },
      datasetLinks: { "Computers and Internet Subscriptions (Municipal)": 455 },
      source: "American Community Survey (ACS)",
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] ? formatYearRange(years[0]) : "N/A";
      },
      transformer: (tables, chart) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_income"];
        if (!data || data.length < 1) {
          return [];
        }
        const row = data[0];
        const parse = (v) => {
          if (v == null || v === "" || v === undefined) return 0;
          const parsed = parseFloat(v);
          return isNaN(parsed) ? 0 : parsed;
        };
        const parseMe = (v) => {
          if (v == null || v === "" || v === undefined) return undefined;
          const parsed = parseFloat(v);
          return isNaN(parsed) ? undefined : parsed;
        };
        const categories = [
          {
            x: "Below $20000",
            dialUp: "lt20dia_p",
            noInternet: "lt20nin_p",
            dialUpMe: "lt20dia_mp",
            noInternetMe: "lt20nin_mp",
            dialUpCount: "lt20dia",
            noInternetCount: "lt20nin",
            dialUpCountMe: "lt20diam",
            noInternetCountMe: "lt20ninm",
          },
          {
            x: "$20000 - $74999",
            dialUp: "i2074di_p",
            noInternet: "i2074ni_p",
            dialUpMe: "i2074di_mp",
            noInternetMe: "i2074ni_mp",
            dialUpCount: "i2074di",
            noInternetCount: "i2074ni",
            dialUpCountMe: "i2074dim",
            noInternetCountMe: "i2074nim",
          },
          {
            x: "$75000+",
            dialUp: "mt74dia_p",
            noInternet: "mt74nin_p",
            dialUpMe: "mt74dia_mp",
            noInternetMe: "mt74nin_mp",
            dialUpCount: "mt74dia",
            noInternetCount: "mt74nin",
            dialUpCountMe: "mt74diam",
            noInternetCountMe: "mt74ninm",
          },
        ];
        const dialUpLabel = chart.labels && chart.labels["dial-up only"] ? chart.labels["dial-up only"] : "Dial-up only";
        const noInternetLabel = chart.labels && chart.labels["no internet"] ? chart.labels["no internet"] : "No internet";
        const zOrder = { [dialUpLabel]: 0, [noInternetLabel]: 1 };
        const parseCount = (v) => {
          if (v == null || v === "" || v === undefined) return undefined;
          const parsed = parseFloat(v);
          return isNaN(parsed) ? undefined : parsed;
        };
        return categories.flatMap((cat) => [
          {
            x: cat.x,
            y: parse(row[cat.dialUp]),
            z: dialUpLabel,
            order: zOrder[dialUpLabel],
            me: parseMe(row[cat.dialUpMe]),
            count: parseCount(row[cat.dialUpCount]),
            countMarginOfError: parseCount(row[cat.dialUpCountMe]),
          },
          {
            x: cat.x,
            y: parse(row[cat.noInternet]),
            z: noInternetLabel,
            order: zOrder[noInternetLabel],
            me: parseMe(row[cat.noInternetMe]),
            count: parseCount(row[cat.noInternetCount]),
            countMarginOfError: parseCount(row[cat.noInternetCountMe]),
          },
        ]);
      },
      subregionDataQuery: async (subregionId) => {
        const selectList = internetUsageByIncomeColumns.join(",");
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        const selectList = internetUsageByIncomeColumns.join(",");
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaId}`;
        return queryString;
      },
    },
    internet_subscription_types: {
      type: "grouped-bar",
      title: "Internet Subscription Types",
      tooltip: { type: "percentAndCount" }, // Used by GroupedBarChart to format percent + margin-of-error + counts
      xAxis: {
        label: "Subscription Type",
        format: format.string.default,
        sort: (a, b) => {
          const order = ["Broadband (Cable, DSL)", "Cellular Plan", "Dial-up"];
          return order.indexOf(a) - order.indexOf(b);
        },
      },
      yAxis: {
        label: "Percent (%)",
        format: (d) => {
          if (d == null || isNaN(d)) return "";
          const num = Number(d);
          return `${num.toFixed(1)}%`;
        },
      },
      tables: {
        "tabular.s2801_computer_internet_acs_m_subscription": {
          columns: internetSubscriptionTypesColumns,
          specialFetch: async (municipality, dispatchUpdate) => {
            let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            yearAPIReq = `${yearAPIReq}&columns=acs_year`;
            yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
            const yearResp = await fetch(yearAPIReq);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
            const [start, end] = latestYear.split('-');
            const earliestYear = `${start- 5}-${end -5}`;

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${internetSubscriptionTypesColumns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${municipality},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      datasetLinks: { "Computers and Internet Subscriptions (Municipal)": 455 },
      source: "American Community Survey (ACS)",
      timeframe: async () => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const response = await fetch(yearAPIReq);
        const payload = (await response.json()) || {};
        const latestYear = payload?.rows?.length > 0 ? payload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        return `${earliestYear} and ${latestYear}`;
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_subscription"];
        if (!data || data.length == 0) {
          return [];
        }

        // const firstAndLastData = [data[0], data[data.length - 1]];
        const formatYearRange = (yearStr) => {
          const [start, end] = yearStr.split("-");
          return `${start}-20${end}`;
        };
        const subscriptionTypes = [
          {
            x: "Broadband (Cable, DSL)",
            column: "bbfib_p",
            meColumn: "bbfib_mp",
            countColumn: "bbfib",
            countMeColumn: "bbfibm",
          },
          {
            x: "Cellular Plan",
            column: "cdpinto_p",
            meColumn: "cdpinto_mp",
            countColumn: "cdpinto",
            countMeColumn: "cdpintom",
          },
          {
            x: "Dial-up",
            column: "dialo_p",
            meColumn: "dialo_mp",
            countColumn: "dialo",
            countMeColumn: "dialom",
          },
        ];
        return data.flatMap((row) => {
          const yearRange = formatYearRange(row.acs_year);
          return subscriptionTypes.map((type) => ({
            x: type.x,
            y: row[type.column],
            z: yearRange,
            me: row[type.meColumn],
            count: row[type.countColumn],
            countMarginOfError: row[type.countMeColumn],
            order: yearRange === "2020-2024" ? 0 : 1,
          }));
        });
      },
      subregionDataQuery: async (subregionId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        
        const selectList = internetSubscriptionTypesColumns.join(",");
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=muni_id:${subregionId},acs_year:${earliestYear},acs_year:${latestYear}`;
        queryString = `${queryString}&orderByColumn=acs_year&orderByDirection=DESC`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        
        const selectList = internetSubscriptionTypesColumns.join(",");
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=muni_id:${rpaId},acs_year:${earliestYear},acs_year:${latestYear}`;
        queryString = `${queryString}&orderByColumn=acs_year&orderByDirection=DESC`;
        return queryString;
      },
    },
  },
  economy: {
    resident_employment: {
      type: "stacked-bar",
      title: "Employment of Residents",
      tooltip: { type: "countAndPercent", showTotals: true },
      xAxis: { label: "5-Year Estimates", format: format.string.default },
      yAxis: { label: "Population", format: format.number.localeString },
      tables: {
        "tabular.b23025_employment_acs_m": {
          columns: residentEmploymentColumns,
          yearCol: 'acs_year',
          specialFetch: async (municipality, dispatchUpdate) => {
            let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
            yearAPIReq = `${yearAPIReq}&columns=acs_year`;
            yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
            const yearResp = await fetch(yearAPIReq);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
            const [start, end] = latestYear.split('-');
            const earliestYear = `${start- 5}-${end -5}`;

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${residentEmploymentColumns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${municipality},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      labels: {
        emp: "Employed",
        unemp: "Unemployed",
      },
      source: "American Community Survey",
      timeframe: async () => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const response = await fetch(yearAPIReq);
        const payload = (await response.json()) || {};
        const latestYear = payload?.rows?.length > 0 ? payload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        return `${earliestYear} and ${latestYear} 5-Year Estimates`;
      },
      datasetLinks: { "Labor Force (Municipal)": 129 },
      transformer: (tables, chart) => {
        const empData = tables["tabular.b23025_employment_acs_m"];
        if (empData.length < 1) {
          return [];
        }
        const transformedData = empData.reduce(
          (acc, row) =>
            acc.concat(
              Object.keys(chart.labels).map((key) => ({
                x: row[chart.tables["tabular.b23025_employment_acs_m"].yearCol],
                y: row[key],
                z: chart.labels[key],
                me: row[`${key}_me`],
                pct: row[`${key}_p`],
                pct_me: row[`${key}_mep`],
                totpop: row.clf,
                totpop_me: row.clf_me,
              })),
            ),
          [],
        );
        return transformedData;
      },
      subregionDataQuery: async (subregionId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;

        let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        mainDataApi = `${mainDataApi}&columns=${residentEmploymentColumns.join(",")}`;
        mainDataApi = `${mainDataApi}&filters=muni_id:${subregionId},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
        return mainDataApi;
      },
      rparegionDataQuery: async (rpaId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;

        let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        mainDataApi = `${mainDataApi}&columns=${residentEmploymentColumns.join(",")}`;
        mainDataApi = `${mainDataApi}&filters=muni_id:${rpaId},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
        return mainDataApi;
      },
    },
    emp_by_sector: {
      type: "stacked-area",
      title: "Employment by Industry",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: {
        label: "Employment by Industry",
        format: format.number.localeString,
      },
      tables: {
        "tabular.econ_es202_naics_2d_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "naicstitle", "naicscode", "avgemp"],
        },
      },
      labels: {
        "11+21": "Agriculture, Forestry, Fishing, Hunting, and Mining",
        23: "Construction",
        "31-33": "Manufacturing",
        "42+44-45": "Wholesale and Retail Trade",
        "22+48-49": "Transportation, warehousing, and utilities",
        51: "Information",
        "52+53": "Finance, Insurance, Real Estate, and Rental and Leasing",
        "54+55+56": "Professional, technical, management, administrative, and waste management services",
        "61+62": "Education, health, and social services",
        "71+72": "Arts, entertainment, recreation, accommodation, and food services",
        81: "Other services (other than public administration)",
        92: "Public administration",
      },
      source: "Executive Office of Labor and Workforce Development (EOLWD)",
      timeframe: async () => {
        const years = await fetchYears("tabular", "econ_es202_naics_2d_m", "cal_year", null, "ASC");
        if (!years || years.length === 0) return "";
        return `${years[0]}-${years[years.length - 1]}`;
      },
      datasetLinks: {
        "2 Digit Sector: Employment & Avg Wkly Wages (Municipal)": 387,
      },
      transformer: (tables, chart) => {
        const indData = tables["tabular.econ_es202_naics_2d_m"];
        if (indData.length < 1) {
          return [];
        }
        const mapping = {};
        indData.forEach((row) => {
          if (!mapping[row.cal_year]) {
            mapping[row.cal_year] = {};
          }
          mapping[row.cal_year][row.naicscode] = row.avgemp || 0;
        });

        const combineCategories = (year) => {
          const getOrZero = (obj, key) => obj[key] || 0;
          return {
            "11+21": getOrZero(year, "11") + getOrZero(year, "21"),
            23: getOrZero(year, "23"),
            "31-33": getOrZero(year, "31-33"),
            "42+44-45": getOrZero(year, "42") + getOrZero(year, "44-45"),
            "22+48-49": getOrZero(year, "22") + getOrZero(year, "48-49"),
            51: getOrZero(year, "51"),
            "52+53": getOrZero(year, "52") + getOrZero(year, "53"),
            "54+55+56": getOrZero(year, "54") + getOrZero(year, "55") + getOrZero(year, "56"),
            "61+62": getOrZero(year, "61") + getOrZero(year, "62"),
            "71+72": getOrZero(year, "71") + getOrZero(year, "72"),
            81: getOrZero(year, "81"),
            92: getOrZero(year, "92"),
          };
        };
        const data = Object.keys(mapping).reduce((acc, year) => {
          const yearData = combineCategories(mapping[year]);
          return acc.concat(
            Object.keys(yearData).map((key) => ({
              x: parseInt(year),
              y: yearData[key],
              z: chart.labels[key],
            })),
          );
        }, []);
        return data;
      },
      subregionDataQuery: (subregionId) => {
        const columns = ["municipal", "cal_year", "naicstitle", "naicscode", "avgemp"];
        let urlQueryParams = `&schema=tabular&table=econ_es202_naics_2d_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=cal_year&orderByDirection=ASC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const columns = ["municipal", "cal_year", "naicstitle", "naicscode", "avgemp"];
        let urlQueryParams = `&schema=tabular&table=econ_es202_naics_2d_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=cal_year&orderByDirection=ASC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}`;
        return urlQueryParams;
      },
    },
  },
  education: {
    school_enrollment: {
      type: "stacked-bar",
      title: "School Enrollment",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: { label: "Enrollment", format: format.string.default },
      tables: {
        "tabular.educ_enrollment_by_year_districts": {
          specialFetch: async (municipality, dispatchUpdate) => {
            const gis_query =
              // Use a hardcoded named query on the backend for a complex gis spatial query
              `${locations.BROWSER_API}/named-query?token=${import.meta.env.VITE_MAPC_API_TOKEN}&queryName=enrolment-by-districts-gis&municipality=${municipality}`;

            const gis_response = await fetch(gis_query);
            if (!gis_response.ok) {
              throw new Error(`HTTP error! status: ${gis_response.status}`);
            }

            const gis_payload = (await gis_response.json()) || {};
            if (!gis_payload.rows || gis_payload.rows.length < 1) {
              return dispatchUpdate([]);
            }
            const districtIds = gis_payload.rows.map((district) => district.districtid);
            const districtIdsAsFilters = districtIds.map((did) => `districtid:${did}`);

            const columns = [
              "district",
              "districtid",
              "schoolyear",
              "grade_k",
              "grade_1",
              "grade_2",
              "grade_3",
              "grade_4",
              "grade_5",
              "grade_6",
              "grade_7",
              "grade_8",
              "grade_9",
              "grade_10",
              "grade_11",
              "grade_12",
            ];
            let mainQuery = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=educ_enrollment_by_year_districts`;
            mainQuery = `${mainQuery}&columns=${columns.join(",")}&filters=${districtIdsAsFilters.join(",")}`;
            const response = await fetch(mainQuery);

            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }

            const payload = (await response.json()) || {};
            return dispatchUpdate(payload.rows);
          },
        },
      },
      labels: {
        grade_k: { label: "Kindergarden", order: 0 },
        grade_1: { label: "1st Grade", order: 1 },
        grade_2: { label: "2nd Grade", order: 2 },
        grade_3: { label: "3rd Grade", order: 3 },
        grade_4: { label: "4th Grade", order: 4 },
        grade_5: { label: "5th Grade", order: 5 },
        grade_6: { label: "6th Grade", order: 6 },
        grade_7: { label: "7th Grade", order: 7 },
        grade_8: { label: "8th Grade", order: 8 },
        grade_9: { label: "9th Grade", order: 9 },
        grade_10: { label: "10th Grade", order: 10 },
        grade_11: { label: "11th Grade", order: 11 },
        grade_12: { label: "12th Grade", order: 12 },
      },
      source: "MA Department of Elementary and Secondary Education",
      timeframe: async () => {
        const years = await fetchYears("tabular", "educ_enrollment_by_year_districts", "schoolyear");
        if (!years || years.length === 0) return "";

        const oldestYear = years[years.length - 1];
        const latestYear = years[0];
        return `${oldestYear.split("-")[0]}-${"20" + latestYear.split("-")[1]}`;
      },
      datasetLinks: { "Enrollment by School Year (School Districts)": 320 },
      transformer: (tables, chart) => {
        const rows = tables["tabular.educ_enrollment_by_year_districts"];
        if (rows.length < 1) {
          return [];
        }
        const data = rows.reduce(
          (acc, district) =>
            acc.concat(
              Object.keys(district).reduce(
                (group, key) =>
                  key == "district" || key == "districtid" || key == "schoolyear"
                    ? group
                    : group.concat([
                        {
                          x: `${district.schoolyear} ${district.district}`,
                          y: district[key],
                          z: chart.labels[key].label,
                          order: chart.labels[key].order,
                        },
                      ]),
                [],
              ),
            ),
          [],
        );
        return data;
      },
      subregionDataQuery: (subregionId) => {
        // School enrollment data is complex - it requires spatial joins to get districts
        // For now, returning empty query as this needs special handling for subregions
        const queryString = ``;
        return queryString;
      },
      rparegionDataQuery: (rpaId) => {
        // School enrollment data is complex - it requires spatial joins to get districts
        // For now, returning empty query as this needs special handling for RPA regions
        const queryString = ``;
        return queryString;
      },
    },
    edu_attainment_by_race: {
      type: "grouped-bar",
      title: "Educational Attainment by Race",
      tooltip: { type: "percentAndCount" },
      xAxis: {
        label: "Level of Education",
        format: format.string.default,
        sort: (a, b) => {
          const order = ["Less than high school diploma", "High school diploma", "Some college or associate degree", "Bachelor degree or higher"];
          return order.indexOf(a) - order.indexOf(b);
        },
      },
      yAxis: {
        label: "Attainment (%)",
        format: (d) => {
          if (d == null || isNaN(d)) return "";
          const num = Number(d);
          return `${num.toFixed(1)}%`;
        },
      },
      tables: {
        "tabular.c15002_educational_attainment_by_race_acs_m": {
          yearCol: "acs_year",
          columns: eduAttainmentByRaceColumns,
        },
      },
      labels: {
        lh: "Less than high school diploma",
        hs: "High school diploma",
        sc: "Some college or associate degree",
        bd: "Bachelor degree or higher",
        nhw: "Non-Hispanic White",
        aa: "Black or African American",
        na: "American Indian and Alaska Native",
        as: "Asian",
        pi: "Pacific Islander",
        oth: "Other race",
        mlt: "Multi-race",
        lat: "Hispanic or Latino",
      },
      colors: {
        nhw: colors.CHART.EXTENDED.get("YELLOW"),
        aa: colors.CHART.EXTENDED.get("DARK_RED"),
        na: colors.CHART.EXTENDED.get("BLUE"),
        as: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        pi: colors.CHART.EXTENDED.get("LIGHT_GREEN"),
        oth: colors.CHART.EXTENDED.get("CYAN"),
        mlt: colors.CHART.EXTENDED.get("LIGHT_BLUE"),
        lat: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "American Community Survey",
      timeframe: async () => {
        const years = await fetchYears("tabular", "c15002_educational_attainment_by_race_acs_m", "acs_year", 1);
        return formatYearRange(years);
      },
      datasetLinks: { "Educational Attainment by Race (Municipal)": 202 },
      transformer: (tables, chart) => {
        const eduData = tables["tabular.c15002_educational_attainment_by_race_acs_m"];
        if (!eduData || eduData.length < 1) return [];

        const row = eduData[eduData.length - 1];
        const raceKeys = ["nhw", "aa", "na", "as", "pi", "oth", "mlt", "lat"];
        const eduKeys = ["lh", "hs", "sc", "bd"];

        const toNumber = (v) => {
          if (v == null || v === "") return 0;
          const n = Number(v);
          return Number.isFinite(n) ? n : 0;
        };

        const toMeNumber = (v) => {
          if (v == null || v === "") return undefined;
          const n = Number(v);
          return Number.isFinite(n) ? n : undefined;
        };

        // One bar per (education level, race). Bars are colored by race.
        return raceKeys.reduce((raceAcc, race, raceIdx) => {
          return raceAcc.concat(
            eduKeys.reduce((eduAcc, edu) => {
              return eduAcc.concat([
                {
                  x: chart.labels[edu],
                  y: toNumber(row[`${race}${edu}_p`]), // attainment percent (0-100)
                  z: chart.labels[race],
                  me: toMeNumber(row[`${race}${edu}_mep`]), // percent margin of error
                  count: toNumber(row[`${race}${edu}`]),
                  countMarginOfError: toMeNumber(row[`${race}${edu}_me`]),
                  color: chart.colors?.[race],
                  order: raceIdx,
                },
              ]);
            }, []),
          );
        }, []);
      },
      subregionDataQuery: (subregionId) => {
        const selectList = eduAttainmentByRaceColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=c15002_educational_attainment_by_race_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=acs_year&orderByDirection=DESC&limit=1`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const selectList = eduAttainmentByRaceColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=c15002_educational_attainment_by_race_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=acs_year&orderByDirection=DESC&limit=1`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}`;
        return urlQueryParams;
      },
    },
  },
  environment: {
    water_usage_per_cap: {
      type: "line",
      title: "Water Usage per Capita",
      xAxis: { label: "Year", format: format.number.integer, ticks: 7 },
      yAxis: {
        label: "Resident Gallons per Capita Day",
        format: format.number.nearestTenth,
        min: 0,
      },
      tables: {
        "tabular.env_dep_reviewed_water_demand_m": {
          columns: ["municipal", "rgpcd2009", "rgpcd2010", "rgpcd2011", "rgpcd2012", "rgpcd2013", "rgpcd2014", "rgpcd2015"],
        },
      },
      labels: {},
      source: "MassDEP",
      timeframe: "2009-15",
      datasetLinks: { "Annual Average Residential Water Use (Municipal)": 260 },
      transformer: (tables) => {
        const waterData = tables["tabular.env_dep_reviewed_water_demand_m"];
        if (waterData.length < 1) {
          return [{ label: "Water Useage per Capita", values: [] }];
        }
        const totals = {
          rgpcd2009: 0,
          rgpcd2010: 0,
          rgpcd2011: 0,
          rgpcd2012: 0,
          rgpcd2013: 0,
          rgpcd2014: 0,
          rgpcd2015: 0,
        };
        waterData.forEach((row) => {
          Object.entries(row).forEach(([key, value]) => {
            totals[key] += value;
          });
        });
        const pairs = [
          [2009, "rgpcd2009"],
          [2010, "rgpcd2010"],
          [2011, "rgpcd2011"],
          [2012, "rgpcd2012"],
          [2013, "rgpcd2013"],
          [2014, "rgpcd2014"],
          [2015, "rgpcd2015"],
        ];
        return [
          {
            label: "Water Usage per Capita",
            values: pairs.reduce((acc, [year, key]) => (totals[key] ? acc.concat([[year, totals[key]]]) : acc), []),
          },
        ];
      },
      // TODO: These are per-capita rates and can't be summed or averaged to get a value at the subregion or region level
      // subregionDataQuery: async (subregionId) => {
      //   // TODO: Maybe make backend improvement to prevent 2 requests here?
      //   let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
      //   muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
      //   const muniIdsResp = await fetch(muniIdsApi);
      //   const muniIdData = (await muniIdsResp.json()) || {};
      //   const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

      //   const columns = ["municipal", "rgpcd2009", "rgpcd2010", "rgpcd2011", "rgpcd2012", "rgpcd2013", "rgpcd2014", "rgpcd2015"];
      //   let urlQueryParams = `&schema=tabular&table=env_dep_reviewed_water_demand_m&columns=${columns.join(",")}`;
      //   urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
      //   return urlQueryParams;
      // },
      // rparegionDataQuery: async (rpaId) => {
      //   let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
      //   muniIdsApi = `${muniIdsApi}&filters=subrg_id:${rpaId}`;
      //   const muniIdsResp = await fetch(muniIdsApi);
      //   const muniIdData = (await muniIdsResp.json()) || {};
      //   const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

      //   const columns = ["municipal", "rgpcd2009", "rgpcd2010", "rgpcd2011", "rgpcd2012", "rgpcd2013", "rgpcd2014", "rgpcd2015"];
      //   let urlQueryParams = `&schema=tabular&table=env_dep_reviewed_water_demand_m&columns=${columns.join(",")}`;
      //   urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
      //   return urlQueryParams;
      // },
    },
    energy_usage_gas: {
      type: "stacked-area",
      title: "Thermal Energy Usage (Gas, oil, etc.)",
      xAxis: { label: "Year", format: format.number.ignoreFloat, ticks: 3 },
      yAxis: { label: "Energy Costs ($)" },
      tables: {
        "tabular.energy_masssave_elec_gas_ci_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
        "tabular.energy_masssave_elec_gas_res_li_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
      },
      labels: {
        therm_use: "Annual Therm Usage",
      },
      source: "MassSave",
      timeframe: async () => {
        const years = await fetchYears("tabular", "energy_masssave_elec_gas_ci_consumption_m", "cal_year");
        const earliestyear = years.length ? years[years.length - 1] : "unknown";
        const latestYear = years.length ? years[0] : "unknown";
        return `${earliestyear}-${latestYear}`;
      },
      datasetLinks: {
        "MassSave Comm & Industrial Incentives and Savings (Municipal)": 251,
        "MassSave Res & Low Income Incentives and Savings (Municipal)": 252,
      },
      transformer: (tables, chart) => {
        const commData = tables["tabular.energy_masssave_elec_gas_ci_consumption_m"];
        const resData = tables["tabular.energy_masssave_elec_gas_res_li_consumption_m"];
        const rows = commData.concat(resData);
        if (rows.length < 1) {
          return [];
        }
        const totals = {}; // map of "cal_year.sector" to the sector and totals for mwh_use and therm_use
        rows.forEach((row) => {
          const key = `${row.cal_year}.${row.sector}`;
          if (!totals[key] && row.cal_year && row.sector) {
            totals[key] = { mwh_use: 0, therm_use: 0 };
          }
          totals[key].mwh_use += row.mwh_use;
          totals[key].therm_use += row.therm_use;
        });

        const data = Object.entries(totals).map(([key, data]) => {
          const [year, sector] = key.split(".");
          return { x: year, y: data.therm_use, z: `${sector} ${chart.labels.therm_use}` };
        });
        return data;
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here?
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
      rparegionDataQuery: async (rpaId) => {
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${rpaId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
    },
    energy_usage_electricity: {
      type: "stacked-area",
      title: "Electrical Energy Usage",
      xAxis: { label: "Year", format: format.number.ignoreFloat },
      yAxis: { label: "Energy Costs ($)" },
      tables: {
        "tabular.energy_masssave_elec_gas_ci_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
        "tabular.energy_masssave_elec_gas_res_li_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
      },
      labels: {
        mwh_use: "Annual MWh Usage",
      },
      source: "MassSave",
      timeframe: async () => {
        const years = await fetchYears("tabular", "energy_masssave_elec_gas_ci_consumption_m", "cal_year");
        const earliestyear = years.length ? years[years.length - 1] : "unknown";
        const latestYear = years.length ? years[0] : "unknown";
        return `${earliestyear}-${latestYear}`;
      },
      datasetLinks: {
        "MassSave Comm & Industrial Incentives and Savings (Municipal)": 251,
        "MassSave Res & Low Income Incentives and Savings (Municipal)": 252,
      },
      transformer: (tables, chart) => {
        const commData = tables["tabular.energy_masssave_elec_gas_ci_consumption_m"];
        const resData = tables["tabular.energy_masssave_elec_gas_res_li_consumption_m"];
        const rows = commData.concat(resData);
        if (rows.length < 1) {
          return [];
        }
        const totals = {}; // map of "cal_year.sector" to the sector and totals for mwh_use and therm_use
        rows.forEach((row) => {
          const key = `${row.cal_year}.${row.sector}`;
          if (!totals[key] && row.cal_year && row.sector) {
            totals[key] = { mwh_use: 0, therm_use: 0 };
          }
          totals[key].mwh_use += row.mwh_use;
          totals[key].therm_use += row.therm_use;
        });

        const data = Object.entries(totals).map(([key, data]) => {
          const [year, sector] = key.split(".");
          return { x: year, y: data.mwh_use, z: `${sector} ${chart.labels.mwh_use}` };
        });
        return data;
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here?
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
      rparegionDataQuery: async (rpaId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here?
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${rpaId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
    },
  },
  housing: {
    cost_burden: {
      type: "grouped-bar",
      title: "Housing Cost Burden",
      tooltip: { type: "percentAndCount" },
      xAxis: { label: "Cost Burden Categories" },
      yAxis: {
        label: "Owner-Renter Ratio",
        format: format.number.integerPercent,
      },
      tables: {
        "tabular.b25091_b25070_costburden_acs_m": {
          yearCol: "acs_year",
          years: async () => {
            const years = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
            return years;
          },
          columns: costBurdenColumns,
        },
      },
      labels: {
        not_cb: "Not Cost Burdened",
        p3050: "Paying 30-50% of Income",
        "p50+": "Paying 50%+ of Income",
        owner: "Owner Occupied",
        renter: "Renter Occupied",
      },
      source: "American Community Survey",
      timeframe: async () => {
        const years = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
        return formatYearRange(years);
      },
      datasetLinks: { "Cost Burdened Households (Municipal)": 185 },
      transformer: (tables, chart) => {
        const costData = tables["tabular.b25091_b25070_costburden_acs_m"];
        if (costData.length < 1) {
          return [];
        }
        const row = costData[0];
        return [
          {
            // % of Owner not cost burdened
            x: chart.labels.not_cb,
            y: row.o_notcb_p,
            // Percentage MOE
            me: row.o_notcbmep,
            count: row.o_notcb,
            // Count MOE
            countMarginOfError: row.o_notcbme,
            z: chart.labels.owner,
          },
          {
            // % of Renter not cost burdened
            x: chart.labels.not_cb,
            y: row.r_notcb_p,
            me: row.r_notcbmep,
            count: row.r_notcb,
            countMarginOfError: row.r_notcbme,
            z: chart.labels.renter,
          },
          {
            // %  of Owner paying 30-50% of income
            x: chart.labels.p3050,
            y: row.ocb3050_p,
            me: row.ocb3050mep,
            count: row.ocb3050,
            countMarginOfError: row.ocb3050me,
            z: chart.labels.owner,
          },
          {
            // % of Renter paying 30-50% of income
            x: chart.labels.p3050,
            y: row.rcb3050_p,
            me: row.rcb3050mep,
            count: row.rcb3050,
            countMarginOfError: row.rcb3050me,
            z: chart.labels.renter,
          },
          {
            // % of Owner paying 50%+ of income
            x: chart.labels["p50+"],
            y: row.o_cb50_p,
            me: row.o_cb50_mep,
            count: row.o_cb50,
            countMarginOfError: row.o_cb50me,
            z: chart.labels.owner,
          },
          {
            // % of Renter paying 50%+ of income
            x: chart.labels["p50+"],
            y: row.r_cb50_p,
            me: row.r_cb50_mep,
            count: row.r_cb50,
            countMarginOfError: row.r_cb50me,
            z: chart.labels.renter,
          },
        ];
      },
      subregionDataQuery: async (subregionId) => {
        const yearResp = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
        const maxYear = yearResp.length ? yearResp[0] : "unknown";

        const selectList = costBurdenColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=b25091_b25070_costburden_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId},acs_year:${maxYear}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        const yearResp = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
        const maxYear = yearResp.length ? yearResp[0] : "unknown";

        const selectList = costBurdenColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=b25091_b25070_costburden_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},acs_year:${maxYear}`;
        return urlQueryParams;
      },
    },
    units_permitted: {
      type: "stacked-area",
      title: "Housing Units Permitted",
      xAxis: {
        label: "Year",
        format: format.string.default,
        sort: (a, b) => parseInt(a) - parseInt(b),
      },
      yAxis: { label: "Units Permitted" },
      tables: {
        "tabular.hous_building_permits_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "months_rep", "sf_units", "mf_units"],
        },
      },
      labels: {
        sf_units: "Single Family Units",
        mf_units: "Multi Family Units",
      },
      source: "Census Building Permit Survey",
      caveat: "*Ignoring years for which the municipality did not report all 12 months.",
      timeframe: async () => {
        const years = await fetchYears("tabular", "hous_building_permits_m", "cal_year");
        const yearsPost2000 = years.filter((y) => y > 2000);
        const latestYear = yearsPost2000.length ? yearsPost2000[0] : "unknown";
        const earliestYear = yearsPost2000.length ? yearsPost2000[yearsPost2000.length - 1] : "unknown";
        return `${earliestYear}-${latestYear}`;
      },
      datasetLinks: { "Building Permits by Type and Year (Municipal)": 384 },
      transformer: (tables, chart) => {
        const permitData = tables["tabular.hous_building_permits_m"].filter((row) => row.months_rep === 12);
        const tableDef = chart.tables["tabular.hous_building_permits_m"];
        if (permitData.length < 1) {
          return [];
        }

        const allData = [];
        let expectedYear = 2001; // start in 2001, go until most recent data
        const currentYear = new Date().getFullYear();
        const recentPermitData = permitData.filter((pd) => pd[tableDef.yearCol] > 2000);
        recentPermitData.forEach((permitData) => {
          // add 0's for missing years
          while (permitData[tableDef.yearCol] !== expectedYear) {
            if (expectedYear > currentYear) {
              break; // for safety to prevent inifnite loop.
            }
            allData.push({
              [tableDef.yearCol]: `${expectedYear}*`,
              mf_units: 0,
              sf_units: 0,
            });
            expectedYear++;
          }
          // year is not missing:
          allData.push(permitData);
          expectedYear++;
        });
        return allData.reduce(
          (acc, year) =>
            acc.concat([
              {
                x: String(year[tableDef.yearCol]),
                y: year.mf_units,
                z: chart.labels.mf_units,
              },
              {
                x: String(year[tableDef.yearCol]),
                y: year.sf_units,
                z: chart.labels.sf_units,
              },
            ]),
          [],
        );
      },
      subregionDataQuery: (subregionId) => {
        const columns = ["municipal", "cal_year", "12 as months_rep", "sf_units", "mf_units"];
        let urlQueryParams = `&schema=tabular&table=hous_building_permits_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const columns = ["municipal", "cal_year", "12 as months_rep", "sf_units", "mf_units"];
        let urlQueryParams = `&schema=tabular&table=hous_building_permits_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}`;
        return urlQueryParams;
      },
    },
  },
  "public-health": {
    premature_mortality_rate: {
      type: "stacked-bar",
      title: "Premature Mortality Rate by Race",
      xAxis: { label: "Race" },
      yAxis: {
        label: "Age Adjusted Rate per 100,000",
        format: (d) => {
          if (d == null || d === "") return d;
          const num = Number(d);
          if (isNaN(num)) return d;
          // Only show 2 decimals if there is a decimal part
          return num % 1 === 0 ? num.toString() : num.toFixed(2);
        },
      },
      tables: {
        "tabular.health_premature_mortality_race_m": {
          yearCol: "years",
          years: async () => {
            const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
            return years;
          },
          columns: [
            "municipal",
            "years",
            "whi_art",
            "whi_artlci",
            "whi_artuci",
            "aa_art",
            "aa_artlci",
            "aa_artuci",
            "api_art",
            "api_artlci",
            "api_artuci",
            "na_art",
            "na_artlci",
            "na_artuci",
            "oth_art",
            "oth_artlci",
            "oth_artuci",
            "lat_art",
            "lat_artlci",
            "lat_artuci",
          ],
        },
      },
      abbreviations: {
        whi_art: "W",
        aa_art: "B & AA",
        api_art: "A & PA",
        na_art: "NA",
        oth_art: "Other",
        lat_art: "H & L",
      },
      labels: {
        whi_art: "White (W)",
        aa_art: "Black and African American (B & AA)",
        api_art: "Asian and Pacific Islander (A & PA)",
        na_art: "Native American (NA)",
        oth_art: "Other (Other)",
        lat_art: "Hispanic and Latino (H & L)",
      },
      colors: {
        whi_art: colors.CHART.EXTENDED.get("YELLOW"),
        aa_art: colors.CHART.EXTENDED.get("DARK_RED"),
        api_art: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        na_art: colors.CHART.EXTENDED.get("CYAN"),
        oth_art: colors.CHART.EXTENDED.get("BLUE"),
        lat_art: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "MA Dept. of Public Health",
      timeframe: async () => {
        const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
        const year = years.length ? years[0] : "unknown";
        return year + " 5-year averages";
      },
      datasetLinks: { "Premature Mortality (Municipal)": 386 },
      transformer: (tables, chart) => {
        const premoData = tables["tabular.health_premature_mortality_race_m"];
        if (premoData.length < 1) {
          return [];
        }

        const totals = {
          // TODO: These shouldn't be averaged b/c they are rates and we should weight them by population
          // to calculate averages.
          whi_art: { total: 0, count: 0 },
          aa_art: { total: 0, count: 0 },
          api_art: { total: 0, count: 0 },
          na_art: { total: 0, count: 0 },
          oth_art: { total: 0, count: 0 },
          lat_art: { total: 0, count: 0 },
        };
        const raceKeys = ["whi_art", "aa_art", "api_art", "na_art", "oth_art", "lat_art"];
        premoData.forEach((row) => {
          Object.entries(row).forEach(([key, value]) => {
            if (value && raceKeys.includes(key)) {
              // TODO should we count rows where value is 0 instead of null??
              totals[key].total += value;
              totals[key].count += 1;
            }
          });
        });

        return raceKeys.reduce(
          (acc, key) =>
            acc.concat([
              {
                x: chart.abbreviations[key],
                y: totals[key].total / (totals[key].count || 1) || 0, // prevent div by 0
                z: chart.labels[key],
                color: chart.colors[key],
              },
            ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: we are currently fetching the rates for each muni in the subregion then averaging them together
        //       that is incorrect since it weights the rate from each muni equally when it should be weighted by population. 
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "years", "whi_art", "aa_art", "api_art", "na_art", "oth_art", "lat_art"];
        let urlQueryParams = `&schema=tabular&table=health_premature_mortality_race_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")},years:${year}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        // This query is good b/c we have a row for MAPC in the datasets itself. 
        const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "years", "whi_art", "aa_art", "api_art", "na_art", "oth_art", "lat_art"];
        let urlQueryParams = `&schema=tabular&table=health_premature_mortality_race_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},years:${year}`;
        return urlQueryParams;
      },
    },
    hospitalizations: {
      type: "stacked-bar",
      title: "Hypertension Hospitalizations by Race",
      xAxis: { label: "Race", format: format.string.default },
      yAxis: {
        label: "Age Adjusted Rate per 100,000",
        format: (d) => {
          if (d == null || d === "") return "";
          const num = parseFloat(d);
          if (isNaN(num)) return d;
          // Only show 2 decimals if there is a decimal part
          if (num % 1 === 0) {
            return num.toFixed(0);
          }
          return num.toFixed(2);
        },
      },
      tables: {
        // TODO: Heart failure data not loaded at this time.
        // 'tabular.health_hospitalizations_heart_failure_m': {
        //   yearCol: 'cal_years',
        //   columns: [
        //     'cal_years',
        //     'whi_num',
        //     'aa_num',
        //     'api_num',
        //     'na_num',
        //     'oth_num',
        //     'lat_num',
        //   ],
        // },
        "tabular.health_hospitalizations_hypertension_m": {
          yearCol: "cal_years",
          years: async () => {
            const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
            return years;
          },
          columns: ["municipal", "cal_years", "whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"],
        },
      },
      abbreviations: {
        whi_arte: "W",
        aa_arte: "B & AA",
        api_arte: "A & PA",
        na_arte: "NA",
        oth_arte: "Other",
        lat_arte: "H & L",
      },
      labels: {
        whi_arte: "White (W)",
        aa_arte: "Black and African American (B & AA)",
        api_arte: "Asian and Pacific Islander (A & PA)",
        na_arte: "Native American (NA)",
        oth_arte: "Other (Other)",
        lat_arte: "Hispanic and Latino (H & L)",
      },
      colors: {
        whi_arte: colors.CHART.EXTENDED.get("YELLOW"),
        aa_arte: colors.CHART.EXTENDED.get("DARK_RED"),
        api_arte: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        na_arte: colors.CHART.EXTENDED.get("CYAN"),
        oth_arte: colors.CHART.EXTENDED.get("BLUE"),
        lat_arte: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "MA Dept. of Public Health",
      timeframe: async () => {
        const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
        const year = years.length ? years[0] : "unknown";
        return year + " 5-year averages";
      },
      datasetLinks: {
        "Hypertension Related Hospitalizations (Municipal)": 385,
      },
      transformer: (tables, chart) => {
        const hyperData = tables["tabular.health_hospitalizations_hypertension_m"];
        if (hyperData.length < 1) {
          return [];
        }

        const totals = {
          // to calculate averages.
          whi_arte: { total: 0, count: 0 },
          aa_arte: { total: 0, count: 0 },
          api_arte: { total: 0, count: 0 },
          na_arte: { total: 0, count: 0 },
          oth_arte: { total: 0, count: 0 },
          lat_arte: { total: 0, count: 0 },
        };
        const raceKeys = ["whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"];
        hyperData.forEach((row) => {
          Object.entries(row).forEach(([key, value]) => {
            if (value && raceKeys.includes(key)) {
              // TODO should we count rows where value is 0 instead of null??
              totals[key].total += value;
              totals[key].count += 1;
            }
          });
        });

        return raceKeys.reduce(
          (acc, key) =>
            acc.concat([
              {
                x: chart.abbreviations[key],
                y: totals[key].total / (totals[key].count || 1) || 0,
                z: chart.labels[key],
                color: chart.colors[key],
              },
            ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: This is incorrect since we are fetching the rates for each muni and doing a raw average 
        //       we should be doing a weighted average based on the muni's population. 
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "cal_years", "whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"];
        let urlQueryParams = `&schema=tabular&table=health_hospitalizations_hypertension_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")},cal_years:${year}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "cal_years", "whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"];
        let urlQueryParams = `&schema=tabular&table=health_hospitalizations_hypertension_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},cal_years:${year}`;
        return urlQueryParams;
      },
    },
  },
  transportation: {
    daily_vmt: {
      type: "stacked-area",
      title: "Daily Vehicle Miles Traveled per Household",
      xAxis: { label: "Year", format: format.string.default, ticks: 3 },
      yAxis: { label: "Daily household vehicle miles traveled" },
      tables: {
        "tabular.trans_mavc_public_summary_m": {
          columns: ["municipal", "quarter", "hh_est", "pass_vmt", "comm_vmt"],
        },
      },
      labels: {
        pass_vmt_hh: "Passenger vehicles",
        comm_vmt_hh: "Commercial vehicles",
      },
      source: "MAPC and MA RMV",
      timeframe: async () => {
        const years = await fetchYears("tabular", "trans_mavc_public_summary_m", "quarter");
        const latestYear = years.length ? years[0].substring(0, 4) : "unknown";
        const earliersYear = years.length ? years[years.length - 1].substring(0, 4) : "unknown";
        return `${earliersYear}-${latestYear}`;
      },
      datasetLinks: {
        "Massachusetts Vehicle Municipal Summary Statistics (Municipal)": 330,
      },
      transformer: (tables, chart) => {
        const vmtData = tables["tabular.trans_mavc_public_summary_m"];
        if (vmtData.length < 1) {
          return [];
        }

        const quarterToYear = (quarter) => {
          const [year, fourth] = quarter.split("_q");
          return parseInt(year) + parseInt(fourth) / 4;
        };

        const totalsByYear = {};
        vmtData.forEach((vmtRow) => {
          const rowYear = quarterToYear(vmtRow.quarter);
          if (!totalsByYear[rowYear]) {
            totalsByYear[rowYear] = { pass_vmt: 0, hh_est: 0, comm_vmt: 0 };
          }
          totalsByYear[rowYear].pass_vmt += vmtRow.pass_vmt;
          totalsByYear[rowYear].comm_vmt += vmtRow.comm_vmt;
          totalsByYear[rowYear].hh_est += vmtRow.hh_est;
        });
        const vmtDataTotals = Object.entries(totalsByYear).map(([year, totals]) => {
          return { year: year, ...totals };
        });
        return vmtDataTotals.reduce(
          (acc, row) =>
            acc.concat([
              {
                x: row.year,
                y: row.pass_vmt / row.hh_est,
                z: chart.labels.pass_vmt_hh,
              },
              {
                x: row.year,
                y: row.comm_vmt / row.hh_est,
                z: chart.labels.comm_vmt_hh,
              },
            ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "quarter", "hh_est", "pass_vmt", "comm_vmt"];
        let urlQueryParams = `&schema=tabular&table=trans_mavc_public_summary_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=region_id:${rpaId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "quarter", "hh_est", "pass_vmt", "comm_vmt"];
        let urlQueryParams = `&schema=tabular&table=trans_mavc_public_summary_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
        return urlQueryParams;
      },
    },
    commute_to_work: {
      type: "pie",
      title: "Commute to Work",
      tables: {
        "tabular.b08301_means_transportation_to_work_by_residence_acs_m": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: commuteToWorkColumns,
        },
      },
      labels: {
        ctvsngl: "Drive alone to work",
        carpool: "Carpool",
        pub: "Public transportation",
        taxi: "Taxi",
        mcycle: "Motorcycle",
        bicycle: "Bicycle",
        walk: "Walk",
        other: "Other",
      },
      source: "American Community Survey",
      timeframe: async () => {
        const years = await fetchYears("tabular", "b08301_means_transportation_to_work_by_residence_acs_m", "acs_year", 1);
        return formatYearRange(years);
      },
      datasetLinks: { "Transportation to Work from Residence (Municpal)": 38 },
      transformer: (tables, chart) => {
        const commData = tables["tabular.b08301_means_transportation_to_work_by_residence_acs_m"];
        if (commData.length < 1) {
          return [];
        }
        const row = commData[0];

        return Object.keys(chart.labels).map((key) => ({
          value: row[key],
          label: chart.labels[key],
          count: row[key],
          countMarginOfError: row[`${key}me`] !== undefined ? row[`${key}me`] : row[`${key}_me`],
        }));
      },
      subregionDataQuery: (subregionId) => {
        const selectList = commuteToWorkColumns.join(", ");
        let urlQueryParams = `&schema=tabular&table=b08301_means_transportation_to_work_by_residence_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}&orderByColumn=acs_year&orderbyDirection=DESC&limit=1`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const selectList = commuteToWorkColumns.join(", ");
        let urlQueryParams = `&schema=tabular&table=b08301_means_transportation_to_work_by_residence_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}&orderByColumn=acs_year&orderbyDirection=DESC&limit=1`;
        return urlQueryParams;
      },
    },
  },
  "arts-culture": {
    creative_employees: {
      type: "profile-metric",
      title: "Creative industry employees",
      hideOuterTitle: true,
      tables: {
        "tabular.creative_economy_m": creativeEnterpriseTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframe,
      datasetLinks: { "Creative Enterprises": 501 },
      transformer: (tables) => {
        const row = tables["tabular.creative_economy_m"]?.[0];
        const rawValue = row?.ceemp;
        if (rawValue == null || rawValue === "") return [{ displayValue: "" }];
        const value = Number(rawValue);
        if (!Number.isFinite(value)) return [{ displayValue: "" }];
        return [{
          displayValue: new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 0,
          }).format(value),
        }];
      },
    },
    creative_employee_share: {
      type: "profile-metric",
      title: "Share of employees in creative industries",
      hideOuterTitle: true,
      tables: {
        "tabular.creative_economy_m": creativeEnterpriseTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframe,
      datasetLinks: { "Creative Enterprises": 501 },
      transformer: (tables) => {
        const row = tables["tabular.creative_economy_m"]?.[0];
        const rawValue = row?.ceempl_sg;
        if (rawValue == null || rawValue === "") return [{ displayValue: "" }];
        const value = Number(rawValue);
        if (!Number.isFinite(value)) return [{ displayValue: "" }];
        return [{ displayValue: `${(value * 100).toFixed(1)}%` }];
      },
    },
    industry_share: {
      type: "stacked-bar",
      title: "Creative Enterprises by Industry",
      showBarEndLabels: true,
      horizontalBandPadding: 0.08,
      horizontalMinBarHeight: 18,
      horizontalCategoryLabelWrap: 40,
      height: 420,
      hideLegend: true,
      columnsPerRow: 4,
      metricTransformer: creativeEnterpriseIndustryMetricTransformer,
      valueModeOptions: creativeEnterpriseIndustryValueModes,
      defaultValueMode: "percent",
      valueModeCompact: true,
      valueModePlacement: "above-title",
      valueModeToolbarLabel: "MEASURE BY",
      valueModeToolbarStacked: true,
      valueModeToggleAriaLabel: "Creative enterprises by industry: percent or count",
      filterViewData: filterCreativeEnterpriseViewData,
      xAxis: {
        label: "Industry",
        format: format.string.default,
        sort: (a, b) =>
          creativeEnterpriseIndustryOrder.indexOf(a) - creativeEnterpriseIndustryOrder.indexOf(b),
      },
      yAxis: creativeEnterpriseIndustryValueModes[0].yAxis,
      colors: creativeEnterpriseColors,
      tables: {
        "tabular.creative_economy_m": creativeEnterpriseTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframe,
      datasetLinks: { "Creative Enterprises": 501 },
      transformer: (tables, chart) => {
        const row = tables["tabular.creative_economy_m"]?.[0];
        if (!row) return [];

        const valueMode = chart.valueMode || chart.defaultValueMode || "percent";
        return creativeEnterpriseIndustries.map(([shareColumn, label], order) => {
          const dataColumn =
            valueMode === "count" ? creativeEnterpriseShareColumn(shareColumn) : shareColumn;
          return {
            x: label,
            y: Number(row[dataColumn]) || 0,
            z: label,
            color: chart.colors[shareColumn],
            order,
          };
        });
      },
    },
    industry_share_map_config: {
      title: "Creative Enterprises Map",
      database: "ds",
      schema: "tabular",
      table: "creative_economy_ct",
      queryYearColumn: "data_year",
      geographyType: "census_tracts",
      defaultMapVariable: "ceestb",
      datasetId: 501,
      source: "InfoGroup/Data Axle",
    },
    creative_core_employee_count: {
      type: "line",
      title: "Creative Economy Core Employee Count",
      xAxis: { label: "Year", format: format.number.integer, useDataYears: true },
      yAxis: {
        label: "Core creative industry employees",
        format: format.number.localeString,
        min: 0,
      },
      tables: {
        "tabular.creative_economy_m_ccoemploy_ts": creativeEnterpriseCoreEmployeeTimeseriesTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframeRange,
      datasetLinks: { "Creative Enterprises (Municipal)": 501 },
      transformer: (tables) => {
        const rows = tables["tabular.creative_economy_m_ccoemploy_ts"];
        if (!rows?.length) {
          return [{ label: "Creative Economy Core Employee Count", values: [] }];
        }
        const values = rows
          .map((row) => {
            const year = Number(row.data_year);
            const count = Number(row.ccoemploy);
            if (!Number.isFinite(year) || !Number.isFinite(count)) return null;
            return [year, count];
          })
          .filter(Boolean)
          .sort((a, b) => a[0] - b[0]);
        return [{ label: "Core employees", values }];
      },
    },
    cultural_entertainment_land_use: {
      type: "cultural-parcels-metric",
      title: "Cultural and Entertainment Properties",
      metricToolbarVariant: "cultural-parcels",
      groupByOptions: culturalEntertainmentLandUseGroupBy,
      defaultGroupBy: "parcels",
      groupByToggleAriaLabel: "Measure cultural and entertainment properties by parcel count or land area",
      valueModeOptionsByGroup: culturalEntertainmentLandUseValueModesByGroup,
      defaultValueMode: "count",
      valueModeCompact: true,
      valueModeToggleAriaLabel: "Show cultural and entertainment metric as total or share of town",
      hideTimeframe: true,
      hideMethodology: true,
      tables: {
        [culturalEntertainmentParcelsStatsTableKey]: culturalEntertainmentParcelsStatsTable,
      },
      source: "MAPC Massachusetts Land Parcels",
      timeframe: async () => "Latest",
      methodology:
        "Cultural and entertainment parcels are identified using the minimum land use code (MIN_LUCA) values 360 through 369. Land area uses the deed lot size field (LOT_SIZE), converted to acres for display.",
      metricTransformer: culturalEntertainmentParcelsMetricTransformer,
      transformer: culturalEntertainmentParcelsMetricTransformer,
    },
    cultural_entertainment_luc_parcel_counts: {
      type: "stacked-bar",
      title: "Parcel Count by Cultural and Entertainment Land Use Type",
      hideLegend: true,
      hideTimeframe: true,
      horizontalBandPadding: 0.08,
      horizontalMinBarHeight: 18,
      horizontalCategoryLabelWrap: 40,
      height: 340,
      xAxis: {
        label: "Land use type",
        format: format.string.default,
      },
      yAxis: {
        label: "Parcel count",
        format: format.number.integer,
        integerTicks: true,
        min: 0,
      },
      tables: {
        [culturalEntertainmentParcelsByLucTableKey]: culturalEntertainmentParcelsByLucTable,
      },
      source: "MAPC Massachusetts Land Parcels",
      timeframe: async () => "Latest",
      methodology:
        "Parcel counts for each MIN_LUCA land use code from 360 through 369 in the municipality parcel file.",
      filterViewData: (rows) =>
        (rows || []).map((row) => {
          const minLuca = row.MIN_LUCA 
          return {
            municipality: row.municipality,
            min_luca: minLuca,
            land_use_type: culturalEntertainmentLucLabel(minLuca),
            parcel_count: Number.isFinite(Number(row.parcel_count))
              ? Math.max(0, Math.round(Number(row.parcel_count)))
              : 0,
          };
        }),
      transformer: (tables) => {
        const rows = tables[culturalEntertainmentParcelsByLucTableKey] || [];
        return rows.map((row, order) => {
          const lucCode = String(row.MIN_LUCA ?? row.luc_code ?? "");
          const label = culturalEntertainmentLucLabel(lucCode);
          const count = Number(row.parcel_count);
          const parcelCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
          return {
            x: label,
            y: parcelCount,
            z: label,
            luc_code: lucCode,
            xOrder: Number(lucCode) - 360,
            order,
            color:
              culturalEntertainmentLucBarColors[
                order % culturalEntertainmentLucBarColors.length
              ],
          };
        });
      },
    },
    mhc_inventory_points: {
      type: "profile-metric",
      title: (municipality) => `Total count of historic inventory points in ${municipality}`,
      hideOuterTitle: true,
      tables: {
        [mhcInventoryMuniTableKey]: mhcInventoryMuniTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      filterViewData: (rows) => (rows || []).map((row) => {
        const counts = pointInventoryStatusCounts(row);
        if (!counts) return row;
        return {
          ...row,
          inventoried: counts.inventoried,
          recognized: counts.recognized,
          protected: counts.protected,
          recognized_protected: counts.recognized_protected,
        };
      }),
      transformer: (tables) => {
        const row = tables[mhcInventoryMuniTableKey]?.[0];
        const rawValue = row?.total;
        if (rawValue == null || rawValue === "") return [{ displayValue: "" }];
        const value = Number(rawValue);
        if (!Number.isFinite(value)) return [{ displayValue: "" }];
        const counts = pointInventoryStatusCounts(row);
        return [{
          displayValue: formatInventoryCount(value),
          breakdown: inventoryStatusBreakdown(counts)
        }];
      },
    },
    mhc_inventory_areas: {
      type: "profile-metric",
      title: (municipality) => `Total Acres of Historic Inventory Areas in ${municipality}`,
      hideOuterTitle: true,
      tables: {
        "mapc.mhc_area_muni_v2": mhcInventoryAreasMuniTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      transformer: (tables) => {
        const row = tables["mapc.mhc_area_muni_v2"]?.[0];
        const rawValue = row?.total_acres;
        let displayValue = "";
        if (rawValue != null && rawValue !== "") {
          const value = Number(rawValue);
          if (Number.isFinite(value)) {
            displayValue = new Intl.NumberFormat("en-US", {
              maximumFractionDigits: 1,
              minimumFractionDigits: 0,
            }).format(value);
          }
        }
        return [{ displayValue }];
      },
    },
    mhc_inventory_point_counts: {
      type: "stacked-bar",
      title: "Count of Historic Inventory Points by Type",
      showBarEndLabels: true,
      horizontalBandPadding: 0.12,
      horizontalMinBarHeight: 32,
      alwaysWrapHorizontalCategoryLabels: true,
      horizontalCategoryLabelWrap: 42,
      rotateHorizontalXTicks: true,
      groupByOptions: mhcInventoryPointCountGroupBy,
      defaultGroupBy: "type",
      groupByTitle: (label) => `Count of Historic Inventory Points by ${label}`,
      hideLegend: true,
      xAxis: {
        label: "TYPE",
        format: format.string.default,
      },
      yAxis: {
        label: "Count",
        format: format.number.localeString,
      },
      tables: {
        "mapc.mhc_inventory_pt": mhcInventoryPointCountsTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      transformer: (tables, chart) => {
        const rows = tables["mapc.mhc_inventory_pt"];
        const options = chart.groupByOptions || mhcInventoryPointCountGroupBy;
        const groupBy = chart.groupBy || chart.defaultGroupBy || "type";
        const option = options.find((entry) => entry.key === groupBy) || options[0];
        const counts = countByField(rows, option.key, { maxBars: option.maxBars });
        return counts.map(([label, count], order) => ({
          x: label,
          y: count,
          z: label,
          xOrder: order,
          order,
          color: mhcInventoryPointCountColors[order % mhcInventoryPointCountColors.length],
        }));
      },
    },
    mhc_inventory_point_type_pie: {
      type: "pie",
      title: "Percentage of Historic Inventory Points by Resource Type",
      tables: {
        "mapc.mhc_inventory_pt": mhcInventoryPointCountsTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      transformer: (tables) => {
        const rows = tables["mapc.mhc_inventory_pt"];
        return countByField(rows, "type").map(([label, count]) => ({
          value: count,
          label,
          count,
          y: count,
        }));
      },
    },
    mhc_inventory_construction_pie: {
      type: "pie",
      title: "Known Historic Resources by Year of Construction",
      preserveSliceOrder: true,
      legendShowsCount: true,
      pieMaxWidth: 280,
      tables: {
        "mapc.mhc_inventory_pt": mhcInventoryPointCountsTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      methodology:
        "Counts Massachusetts Historical Commission inventory points by construction year. Each year is assigned to one period: Contact (1500–1619), Plantation (1620–1674), Colonial (1675–1774), Federal (1775–1829), Early Industrial (1830–1869), Late Industrial (1870–1914), or Early Modern (1915–1965). No Date includes only points with an empty construction year. Points with a year outside these periods are not shown.",
      transformer: (tables) => {
        const rows = tables["mapc.mhc_inventory_pt"] || [];
        const counts = new Map(mhcConstructionPeriods.map((period) => [period.label, 0]));
        rows.forEach((row) => {
          const period = mhcConstructionPeriodForYear(row.constructi ?? row.CONSTRUCTI);
          if (!period) return;
          counts.set(period.label, (counts.get(period.label) || 0) + 1);
        });
        return mhcConstructionPeriods
          .filter((period) => counts.get(period.label) > 0)
          .map((period) => ({
            label: period.label,
            value: counts.get(period.label),
            count: counts.get(period.label),
            y: counts.get(period.label),
            color: period.color,
            hatch: Boolean(period.hatch),
          }));
      },
    },
    mhc_inventory_muni_summary: {
      type: "profile-accordion-table",
      title: (municipality) => `Historic inventory summary for ${municipality}`,
      hideViewDataButton: true,
      metadataTableKey: "mapc.mhc_inventory_muni",
      tables: {
        [mhcInventoryMuniTableKey]: mhcInventoryMuniTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      methodology:
        "Municipality-level totals from a summary table aggregated by MAPC based on Massachusetts Historical Commission inventory data, including counts by resource type and map legend category.",
      filterViewData: (rows) =>
        (rows || []).map(mhcInventoryMuniSummaryRowForView).filter(Boolean),
      transformer: (tables) => tables[mhcInventoryMuniTableKey] || [],
    },
    mhc_inventory_areas_table: {
      type: "profile-data-table",
      title: (municipality) => `Historic inventory areas in ${municipality}`,
      hideOuterTitle: true,
      metadataTableKey: "mapc.mhc_inventory_poly",
      accordionTitle: "Inventory areas table",
      accordionDefaultOpen: false,
      displayColumns: mhcInventoryAreaListDisplayColumns,
      columnLabels: mhcInventoryAreaListColumnLabels,
      pageSize: 100,
      hideViewDataButton: true,
      hideImageDownload: true,
      hideCopyImage: true,
      downloadCsvRows: fetchAllMhcInventoryPointsForMunicipality,
      csvFilename: "historic-inventory-points",
      defaultSortColumn: "historic_n",
      rowNounSingular: "area",
      rowNounPlural: "areas",
      loadingStatus: "Loading inventory areas…",
      emptyStatus: "No historic inventory areas for this municipality.",
      tables: {
        [mhcInventoryAreaListTableKey]: mhcInventoryAreaListTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      methodology:
        "Area-level Massachusetts Historical Commission inventory records for the selected municipality. Number of points is the count of inventory points in that historic site, matched on historic name, legend, and municipality.",
      filterViewData: (rows, chart) =>
        (rows || []).map((row) => {
          const out = {};
          (chart.displayColumns || []).forEach((column) => {
            const key = Object.keys(row).find((k) => k.toLowerCase() === column.toLowerCase());
            const value = key != null ? row[key] : undefined;
            out[column] = value == null || value === "" || value === " " ? null : value;
          });
          return out;
        }),
      transformer: (tables) => tables[mhcInventoryAreaListTableKey] || [],
    },
  },
  "municipal-finance": {
    bond_rating_sp: {
      type: "profile-metric",
      title: "Bond rating (S&P)",
      hideOuterTitle: true,
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.muni_finance_m_bond_rating": {
          yearCol: "fiscal_yr",
          latestYearOnly: false,
          columns: ["municipal", "fiscal_yr", "bnd_sprt"],
          specialFetch: async (municipality, dispatchUpdate) => {
            let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
            latestYearUrl =` ${latestYearUrl}&filters=bnd_sprt!!,municipal~${municipality}`;
            const yearResp = await fetch(latestYearUrl);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

            const columns = ["municipal", "fiscal_yr","bnd_sprt"];
            let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=bnd_sprt!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_bond_rating"];
        if (!data?.length) return [{ displayValue: "" }];
        const raw = data[0].bnd_sprt;
        if (raw == null || String(raw).trim() === "") return [{ displayValue: "" }];
        return [{ displayValue: String(raw).trim() }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "muni_finance_m", "fiscal_yr", 1, "DESC");
        const fiscalYear = years[0] != null ? Number(years[0]) - 1 : "";
        return `&schema=tabular&table=muni_finance_m&columns=fiscal_yr,municipal,bnd_sprt&filters=muni_id:${subregionId},fiscal_yr:${fiscalYear}&limit=1`;
      },
    },
    cpa_annual_spending: {
      type: "profile-metric",
      title: "Annual Community Preservation Act Revenue",
      hideOuterTitle: true,
      tables: {
        "tabular.muni_finance_m_cpa_spending": {
          yearCol: "fiscal_yr",
          latestYearOnly: false,
          columns: ["municipal", "fiscal_yr", "src_entcpa"],
          specialFetch: async (municipality, dispatchUpdate) => {
            let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
            latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!,municipal~${municipality}`;
            const yearResp = await fetch(latestYearUrl);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

            const columns = ["municipal", "fiscal_yr", "src_entcpa"];
            let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_cpa_spending"];
        if (!data?.length) return [{ displayValue: "" }];
        const n = Number(data[0].src_entcpa);
        if (!Number.isFinite(n)) return [{ displayValue: "" }];
        return [
          {
            displayValue: new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 0,
            }).format(n),
          },
        ];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "muni_finance_m", "fiscal_yr", 1, "DESC");
        const fiscalYear = years[0] ?? "";
        return `&schema=tabular&table=muni_finance_m&columns=fiscal_yr,municipal,src_entcpa&filters=muni_id:${subregionId},fiscal_yr:${fiscalYear}&limit=1`;
      },
    },
    total_employees_finance: {
      type: "profile-metric",
      title: "Total employees",
      hideOuterTitle: true,
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.muni_finance_m_total_employees": {
          yearCol: "fiscal_yr",
          latestYearOnly: false,
          columns: ["municipal", "fiscal_yr", "fte_employ"],
          specialFetch: async (municipality, dispatchUpdate) => {
            let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
            latestYearUrl =` ${latestYearUrl}&filters=fte_employ!!,municipal~${municipality}`;
            const yearResp = await fetch(latestYearUrl);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

            const columns = ["municipal", "fiscal_yr", "fte_employ"];
            let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=fte_employ!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_total_employees"];
        if (!data?.length) return [{ displayValue: "" }];
        const n = Number(data[0].fte_employ);
        if (!Number.isFinite(n)) return [{ displayValue: "" }];
        return [{ displayValue: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n) }];
      },
      subregionDataQuery: async (subregionId) => {
       let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=fte_employ!!&municipal~${municipality}`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

        return `&schema=tabular&table=muni_finance_m&columns=fiscal_yr,municipal,fte_employ&filters=muni_id:${subregionId},fiscal_yr:${latestYear}&limit=1`;
      },
    },
    fund_revenue: {
      type: "tree-map",
      title: "Total Receipts by Source",
      // Area ∝ dollars. Large tiles show title + amount; small ones use legend/tooltip.
      treemapTrueProportions: true,
      treemapExternalLabels: true,
      treemapMinLabelWidth: 88,
      treemapMinLabelHeight: 52,
      // Five CVD-friendlier colors: keep blue/cyan/green/dark red; use orange instead of pink/red.
      colors: [
        colors.CHART.PRIMARY.get("BLUE"),
        colors.CHART.PRIMARY.get("CYAN"),
        colors.CHART.PRIMARY.get("GREEN"),
        "#C2410C",
        colors.CHART.PRIMARY.get("DARK_RED"),
      ],
      valueFormatter: (v) => {
        const n = typeof v === "number" ? v : Number(v);
        if (!Number.isFinite(n)) return "—";
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        }).format(n);
      },
      tooltip: { type: "percentAndCount" },
      tables: {
        "tabular.muni_finance_m": (() => {
          const columnList = ["municipal", "fiscal_yr", "src_taxlvy", "src_state", "src_locrpt", "src_other", "src_entcpa", "src_totrc"];
          return {
            yearCol: "fiscal_yr",
            latestYearOnly: true,
            columns: columnList,
            specialFetch: async (municipality, dispatchUpdate) => {
              let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
              latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!,src_taxlvy!!,municipal~${municipality}`;
              const yearResp = await fetch(latestYearUrl);
              const yearPayload = (await yearResp.json()) || {};
              const latestYear =  yearPayload.rows[0].fiscal_yr

              let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              url = `${url}&columns=${columnList.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
              const response = await fetch(url);
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
              }
              const payload = (await response.json()) || {};
              dispatchUpdate(payload.rows || []);
            },
          };
        })(),
      },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!,src_taxlvy!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m"];
        if (!data || data.length < 1) {
          return [];
        }
        const row = data[0];
        const categories = [
          { key: "src_taxlvy", value: Number(row.src_taxlvy), label: "Tax Levy", group: "Fund Revenue" },
          { key: "src_state", value: Number(row.src_state), label: "State Aid", group: "Fund Revenue" },
          { key: "src_locrpt", value: Number(row.src_locrpt), label: "Local Receipt", group: "Fund Revenue" },
          { key: "src_entcpa", value: Number(row.src_entcpa), label: "Entreprise and CPA", group: "Fund Revenue" },
          { key: "src_other", value: Number(row.src_other), label: "All Other", group: "Fund Revenue" },
        ];
        const totRev = Number(row.src_totrc);
        return [
          {
            summaryOnly: true,
            key: "tot_rev_display",
            label: "Total Receipts",
            value: totRev,
            group: "Fund Revenue",
          },
          ...categories,
        ];
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      xAxis: {
        label: "Fund Revenue",
        format: format.string.default,
      },
    },
    levy_share_gauge: {
      type: "multi-gauge",
      title: "Percent Property Class of New Growth Applied to Levy Limit",
      minValue: 0,
      maxValue: 100,
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tooltip: { type: "percentAndCount" },
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.muni_finance_m_levy_share": (() => {
          const columnList = ["municipal", "fiscal_yr", "nwg_res_p", "nwg_cip_p"];
          return {
            yearCol: "fiscal_yr",
            latestYearOnly: true,
            columns: columnList,
            specialFetch: async (municipality, dispatchUpdate) => {
              const muniName = String(municipality || "").replace(/'/g, "''");
              const selectList = columnList.join(",");

              let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
              latestYearUrl =` ${latestYearUrl}&filters=nwg_res_p!!,nwg_cip_p!!&municipal~${municipality}`;
              const yearResp = await fetch(latestYearUrl);
              const yearPayload = (await yearResp.json()) || {};
              const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

              let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              mainDataApi = `${mainDataApi}&columns=${selectList}`;
              mainDataApi = `${mainDataApi}&filters=fiscal_yr:${latestYear},municipal~${muniName}`;

              const response = await fetch(mainDataApi);
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
              }
              const payload = (await response.json()) || {};
              dispatchUpdate(payload.rows || []);
            },
          };
        })(),
      },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=nwg_res_p!!,nwg_cip_p!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_levy_share"];
        if (!data || data.length < 1) {
          return [{ value: 0, }];
        }
        const row = data[0];
        const resAndOpenSpaceLevyPct =
          row.nwg_res_p !== null && row.nwg_res_p !== undefined
            ? parseFloat(row.nwg_res_p)
            : 0;
        const comercialResIndLevyPct =
          row.nwg_cip_p !== null && row.nwg_cip_p !== undefined
            ? parseFloat(row.nwg_cip_p)
            : 0;

        const roValue = isNaN(resAndOpenSpaceLevyPct) ? 0 : Math.max(0, Math.min(100, resAndOpenSpaceLevyPct));
        const criValue = isNaN(comercialResIndLevyPct) ? 0 : Math.max(0, Math.min(100, comercialResIndLevyPct));
        
        return [
          { value: roValue, label: "Residential & Open Space New Growth" },
          { value: criValue, label: "Commercial, Industrial, & Personal New Growth" },
        ];
      },
      source:"MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      legend: [
        {
          key: "nwg_res_p",
          label: "Residential & Open Space New Growth Percent",
          color: colors.CHART.PRIMARY.get("YELLOW"),
        },
        {
          key: "nwg_cip_p",
          label: "Commercial, Industrial, & Personal New Growth Percent",
          color: colors.CHART.PRIMARY.get("DARK_RED"),
        },
      ],
    },
    taxes_share_gauge: {
      type: "multi-gauge",
      title: "Property Class Percent of Total Tax Levy",
      minValue: 0,
      maxValue: 100,
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tooltip: { type: "percentAndCount" },
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.econ_municipal_taxes_revenue_m_tax_share": (() => {
          const columnList = ["municipal", "fy", "res_os_p", "cip_p"];
          return {
            yearCol: "fy",
            latestYearOnly: true,
            columns: columnList,
            specialFetch: async (municipality, dispatchUpdate) => {
              const muniName = String(municipality || "").replace(/'/g, "''");
              const selectList = columnList.join(",");

              let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=econ_municipal_taxes_revenue_m`;
              latestYearUrl =` ${latestYearUrl}&columns=fy&orderByColumn=fy&orderByDirection=DESC&limit=1`;
              latestYearUrl =` ${latestYearUrl}&filters=res_os_p!!,cip_p!!&municipal~${municipality}`;
              const yearResp = await fetch(latestYearUrl);
              const yearPayload = (await yearResp.json()) || {};
              const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fy : 2023;

              let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=econ_municipal_taxes_revenue_m`;
              mainDataApi = `${mainDataApi}&columns=${selectList}`;
              mainDataApi = `${mainDataApi}&filters=fy:${latestYear},municipal~${muniName}`;

              const response = await fetch(mainDataApi);
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
              }
              const payload = (await response.json()) || {};
              dispatchUpdate(payload.rows || []);
            },
          };
        })(),
      },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=econ_municipal_taxes_revenue_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fy&orderByColumn=fy&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=res_os_p!!,cip_p!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fy : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.econ_municipal_taxes_revenue_m_tax_share"];
        if (!data || data.length < 1) {
          return [{ value: 0, }];
        }
        const row = data[0];
        const resAndOpenSpaceTaxPct =
          row.res_os_p !== null && row.res_os_p !== undefined
            ? parseFloat(row.res_os_p)
            : 0;
        const comercialResIndTaxPct =
          row.cip_p !== null && row.cip_p !== undefined
            ? parseFloat(row.cip_p)
            : 0;

        const roValue = isNaN(resAndOpenSpaceTaxPct) ? 0 : Math.max(0, Math.min(100, resAndOpenSpaceTaxPct));
        const criValue = isNaN(comercialResIndTaxPct) ? 0 : Math.max(0, Math.min(100, comercialResIndTaxPct));
        return [
          { value: roValue, label: "Residential & Open Space Tax Percentage" },
          { value: criValue, label: "Commercial, Industrial, & Personal Tax Percentage" },
        ];
      },
      source:"MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      legend: [
        {
          key: "res_os_p",
          label: "Residential & Open Space Tax Percentage",
          color: colors.CHART.PRIMARY.get("YELLOW"),
        },
        {
          key: "cip_p",
          label: "Commercial, Industrial, & Personal Tax Percentage",
          color: colors.CHART.PRIMARY.get("DARK_RED"),
        },
      ],
    },
    overrides_win_loss_bar: {
      type: "stacked-bar",
      title: "Override Wins and Losses",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: { label: "Win / Loss Ammount (2024 USD)", format: format.number.currency },
      noDataMessage: "No override data found in this timeframe.",
      tables: {
        "tabular.muni_finance_m_override_win_loss": {
          yearCol: "fiscal_yr",
          specialFetch: async (municipality, dispatchUpdate) => {
            const columnList = ["municipal", "fiscal_yr", "ovr_winamt", "ovr_losamt"];
            const muniName = String(municipality || "").replace(/'/g, "''");
            const selectList = columnList.join(",");

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            mainDataApi = `${mainDataApi}&columns=${selectList}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${muniName}`;

            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows.filter(row => row.fiscal_yr >= 2000); // always start chart in 2000
            dispatchUpdate(rows || []);
          },
        },
      },
      labels: {
        ovr_winamt: "Win Amount",
        ovr_losamt: "Loss Amount",
      },
      timeframe: async () => {
        let yearsUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        yearsUrl =` ${yearsUrl}&columns=DISTINCT(fiscal_yr)&orderByColumn=fiscal_yr&orderByDirection=DESC`;
        yearsUrl =` ${yearsUrl}&filters=ovr_winamt!!,ovr_losamt!!`;
        const yearResp = await fetch(yearsUrl);
        const yearPayload = (await yearResp.json()) || {};
        const years = yearPayload.rows.filter(row => row.fiscal_yr >= 2000).map(row => row.fiscal_yr); // always start chart in 2000
        
        const latest = years.length ? years[0] : 'unknown';
        const earliest = years.length ? years[years.length - 1] : 'unknown';

        return `${earliest} - ${latest}`;
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      transformer: (tables, chart) => {
        const overrideData = tables["tabular.muni_finance_m_override_win_loss"];
        if (overrideData.length < 1) {
          return [];
        }

        return overrideData.reduce(
          (acc, row) =>
            acc.concat(
              Object.keys(chart.labels).map((key) => ({
                x: row[chart.tables["tabular.muni_finance_m_override_win_loss"].yearCol].toString(),
                y: row[key],
                z: chart.labels[key],
              })),
            ),
          [],
        );
      },
    },
    excess_levy_capacity_stacked_area: {
      type: "stacked-area",
      title: "Prop 2 1/2 Levy Ceiling and Levy Limit",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: {
        label: "2024 USD",
        format: format.number.currency,
      },
      colors: ['#1F4E46', '#FDD93A', '#287CCB', '#053959', '#d57c76'],
      tables: {
        "tabular.muni_finance_m_excess_capacity_area": {
          yearCol: "fiscal_yr",
          columns: ["municipal", "fiscal_yr", "p2h_taxlvy", "p2h_exlvyc", "p2h_ovrcap", "p2h_lc", "p2h_max_ll"],
          specialFetch: async (municipality, dispatchUpdate) => {
            const columnList = ["municipal", "fiscal_yr", "p2h_taxlvy", "p2h_exlvyc", "p2h_ovrcap", "p2h_lc", "p2h_max_ll"];
            const muniName = String(municipality || "").replace(/'/g, "''");
            const selectList = columnList.join(",");

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            mainDataApi = `${mainDataApi}&columns=${selectList}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${muniName}`;

            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows.filter(row => row.fiscal_yr >= 2000); // always start chart in 2000
            dispatchUpdate(rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      timeframe: async () => {
        let yearsUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        yearsUrl =` ${yearsUrl}&columns=DISTINCT(fiscal_yr)&orderByColumn=fiscal_yr&orderByDirection=DESC`;
        yearsUrl =` ${yearsUrl}&filters=p2h_taxlvy!!,p2h_lc!!`;
        const yearResp = await fetch(yearsUrl);
        const yearPayload = (await yearResp.json()) || {};
        const years = yearPayload.rows.filter(row => row.fiscal_yr >= 2000).map(row => row.fiscal_yr); // always start chart in 2000
        
        const latest = years.length ? years[0] : 'unknown';
        const earliest = years.length ? years[years.length - 1] : 'unknown';

        return `${earliest} - ${latest}`;
      },
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      transformer: (tables, chart) => {
        const respData = tables["tabular.muni_finance_m_excess_capacity_area"];
        if (respData.length < 1) {
          return [];
        }

        const filtered = respData.filter(row => row.p2h_taxlvy || row.p2h_exlvyc || row.p2h_ovrcap || row.p2h_lc || row.p2h_max_ll)
        const mappedData = [];
        filtered.forEach(row => {
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_taxlvy, z: "Total Tax Levy", order: 1});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_exlvyc, z: "Excess Levy Limit", order: 2});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_ovrcap, z: "Override Capacity", order: 3});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_lc, z: "Levy Ceiling", order: 4, type: 'dashed-line'});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_max_ll, z: "Max Levy Limit", order: 5, type: 'dashed-line'})
        });
        
        return mappedData;
      },
    },
    overrides_map_config: {
      mapTitleTemplate: "{year} Municipal Override Map",
      yearColumn: "fiscal_yr",
      tableSchema: "tabular",
      tableName: "muni_finance_m",
      mapColumns: ["municipal", "fiscal_yr", "rev_total", "exp_total", "ovr_winamt", "ovr_losamt"],
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      useTimeframeInDatasetLink: true,
      legend: [
        {
          key: "success",
          label: "Successful override",
          color: colors.CHART.EXTENDED.get("GREEN"),
        },
        {
          key: "loss_only",
          label: "No successful override",
          color: "#D81B60",
        },
        {
          key: "no_overrides_attempted",
          label: "No overrides attempted",
          color: "#E0E0E0",
        },
      ],
    },
  },
};
