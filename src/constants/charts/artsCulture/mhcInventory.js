import colors from "../../colors";
import locations from "../../locations";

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

export const mhcInventoryTimeframe = async () => {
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
export const mhcInventoryMuniTableKey = "mapc.mhc_inventory_muni_v2";

export const mhcInventoryMuniTable = {
  columns: mhcInventoryMuniSummaryColumns,
  specialFetch: fetchMhcInventoryMuniForMunicipality,
};

const mhcInventoryMuniSummaryViewColumns = [
  ...mhcInventoryMuniSummaryColumns.filter((column) => !["muni_id", "release_date"].includes(column)),
];

export const mhcInventoryMuniSummaryRowForView = (row) => {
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


export function formatInventoryCount(value) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function inventoryStatusBreakdown(counts, descriptions) {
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

export function pointInventoryStatusCounts(row) {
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

export const mhcInventoryAreasMuniTable = {
  columns: ["municipal", "total_acres", "release_date"],
  specialFetch: fetchMhcInventoryAreasMuniForMunicipality,
};

const mhcInventoryPointCountColumns = ["type", "use_type", "significan", "constructi"];

export const mhcConstructionPeriods = [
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

export const mhcConstructionPeriodForYear = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return mhcNoDatePeriod;
  const year = /^\d{4}$/.test(text) ? Number(text) : NaN;
  if (!Number.isFinite(year)) return null;
  return mhcConstructionPeriods.find((period) => (
    period.min != null && year >= period.min && year <= period.max
  )) || null;
};
export const mhcInventoryPointCountColors = Array.from(colors.CHART.EXTENDED.values());

const mhcInventoryPointCountMethodologyBase =
  "Counts Massachusetts Historical Commission inventory points in the selected municipality. When a point lists multiple values for the selected attribute, separated by semicolons in the source data, it is counted once toward each value.";
const mhcInventoryPointCountMethodologyTopTen =
  "The ten categories with the largest counts are shown; remaining categories are grouped as Other.";

export const mhcInventoryPointCountGroupBy = [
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

export const mhcInventoryPointCountsTable = {
  columns: mhcInventoryPointCountColumns,
  specialFetch: fetchMhcInventoryPointCountsForMunicipality,
};

export const mhcInventoryAreaListTableKey = "mapc.mhc_inventory_poly_list";

export const mhcInventoryAreaListDisplayColumns = [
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

export const mhcInventoryAreaListColumnLabels = {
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

export async function fetchAllMhcInventoryPointsForMunicipality(municipality) {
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

export const mhcInventoryAreaListTable = {
  columns: mhcInventoryAreaListDisplayColumns,
  specialFetch: fetchMhcInventoryAreaListForMunicipality,
};
